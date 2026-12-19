// 科費收支（fees/{id}）：科學會的科費帳本，給全校帳號看。
//   term（學年度，例如 "115"）, seq（帳本裡的順序）, date（選填）, title（用途）,
//   kind（opening 上期結餘 / income 收入 / expense 支出）, amount（整數，元）, note（選填）
//   updatedAt, updatedBy（最後是誰改的）
// 帳本來源是科學會的 Google 試算表（用途、餘額、收入、支出、結算），後台可以整份貼上匯入。
// 只有資訊科的人讀得到（firestore.rules 的 isCseMember），科幹以上才能寫。程式裡不放任何金額。
import { computed, effectScope, ref, watch } from 'vue'
import { addDoc, collection, deleteDoc, doc, onSnapshot, serverTimestamp, setDoc, Timestamp, writeBatch } from 'firebase/firestore'
import { db, isFirebaseReady } from '@/firebase'
import { useAuth } from './auth'
import { logAction, logged } from './admin'

const scope = effectScope(true)
const data = ref([])
// 'guest'（沒登入，看不到）| 'other'（登入了但不是資訊科）| 'loading' | 'ready' | 'error'
const status = ref('loading')
let started = false
let unsub = null

function mapFee(snap) {
  const d = snap.data()
  return {
    id: snap.id,
    term: String(d.term ?? ''),
    seq: Number(d.seq ?? 0),
    date: d.date?.toDate?.() ?? null,
    title: d.title ?? '',
    kind: ['opening', 'income'].includes(d.kind) ? d.kind : 'expense',
    amount: Number(d.amount ?? 0),
    note: d.note ?? '',
    updatedAt: d.updatedAt?.toDate?.() ?? null
  }
}

function start() {
  const { state, isSignedIn, isCseMember } = useAuth()
  watch(
    () => (state.ready ? (isCseMember.value ? 'cse' : isSignedIn.value ? 'other' : 'guest') : undefined),
    (who) => {
      if (who === undefined) return
      unsub?.()
      unsub = null
      data.value = []
      if (!isFirebaseReady || who !== 'cse') {
        status.value = isFirebaseReady ? who : 'ready'
        return
      }
      status.value = 'loading'
      unsub = onSnapshot(
        collection(db, 'fees'),
        (snap) => {
          data.value = snap.docs.map(mapFee).filter((f) => f.term && f.title)
          status.value = 'ready'
        },
        (err) => {
          console.error(err)
          data.value = []
          // 規則還沒部署前一律被拒：當成還沒有紀錄
          status.value = err?.code === 'permission-denied' ? 'ready' : 'error'
        }
      )
    },
    { immediate: true }
  )
}

/** 科費收支：fees（照帳本順序）、terms（有資料的學年度，新的在前）、status */
export function useFees() {
  if (!started) {
    started = true
    scope.run(start)
  }
  const fees = computed(() => [...data.value].sort((a, b) => b.term - a.term || a.seq - b.seq || (a.date ?? 0) - (b.date ?? 0)))
  const terms = computed(() => [...new Set(fees.value.map((f) => f.term))].filter(Boolean).sort((a, b) => b - a))
  return { fees, terms, status }
}

const sumOf = (list, kind) => list.filter((f) => f.kind === kind).reduce((n, f) => n + f.amount, 0)

/** 合計：上期結餘、收入、支出、結餘（= 上期結餘 + 收入 − 支出） */
export function totalsOf(list) {
  const opening = sumOf(list, 'opening')
  const income = sumOf(list, 'income')
  const expense = sumOf(list, 'expense')
  return { opening, income, expense, balance: opening + income - expense }
}

/** 每一筆後面的結算（跟試算表的「結算」欄一樣，一路往下加減） */
export function withRunning(list) {
  let run = 0
  return list.map((f) => {
    run += f.kind === 'expense' ? -f.amount : f.amount
    return { ...f, running: run }
  })
}

export { formatMoney, signedMoney, parseLedger } from '@/utils/ledger'

// ---------- 後台 ----------
function feeFields(form) {
  const { state } = useAuth()
  const fields = {
    term: String(form.term),
    seq: Math.round(Number(form.seq ?? 0)),
    title: form.title.trim(),
    kind: form.kind,
    amount: Math.round(Number(form.amount)),
    note: (form.note ?? '').trim(),
    updatedAt: serverTimestamp(),
    updatedBy: state.user?.uid ?? ''
  }
  if (form.date) fields.date = Timestamp.fromDate(form.date)
  return fields
}

export async function saveFee(id, form) {
  const fields = feeFields(form)
  if (id) {
    await setDoc(doc(db, 'fees', id), fields)
    logAction('fee.save', fields.title, `${fields.amount} 元`)
    return id
  }
  const newId = (await addDoc(collection(db, 'fees'), fields)).id
  logAction('fee.save', fields.title, `新增・${fields.amount} 元`)
  return newId
}

export function removeFee(id, title = '') {
  return logged(deleteDoc(doc(db, 'fees', id)), 'fee.delete', title || id)
}

/**
 * 匯入一整份帳本到某個學年度：上期結餘（seq 0）＋每一筆（seq 1, 2, 3…）。
 * replaceIds：要先刪掉的舊紀錄（同一個學年度原本的帳）。一次寫完，不會只寫一半。
 */
export async function importLedger(term, ledger, replaceIds = []) {
  const batch = writeBatch(db)
  replaceIds.forEach((id) => batch.delete(doc(db, 'fees', id)))
  const all = [{ title: '上期結餘', kind: 'opening', amount: ledger.opening }, ...ledger.rows]
  all.forEach((r, i) => batch.set(doc(collection(db, 'fees')), feeFields({ ...r, term, seq: i })))
  await batch.commit()
  logAction('fee.import', `${term} 學年度`, `${all.length} 筆`)
  return all.length
}
