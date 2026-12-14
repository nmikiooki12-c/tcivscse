// 科費收支（fees/{id}）：科學會的科費帳本，給全校帳號看。
//   term（學年度，例如 "115"）, seq（帳本裡的順序）, date（選填）, title（用途）,
//   kind（opening 上期結餘 / income 收入 / expense 支出）, amount（整數，元）, note（選填）
//   updatedAt, updatedBy（最後是誰改的）
// 帳本來源是科學會的 Google 試算表（用途、餘額、收入、支出、結算），後台可以整份貼上匯入。
// 只有校內帳號讀得到，科幹以上才能寫（firestore.rules）。程式裡不放任何金額。
import { computed, effectScope, ref, watch } from 'vue'
import { addDoc, collection, deleteDoc, doc, onSnapshot, serverTimestamp, setDoc, Timestamp, writeBatch } from 'firebase/firestore'
import { db, isFirebaseReady } from '@/firebase'
import { useAuth } from './auth'

const scope = effectScope(true)
const data = ref([])
// 'guest'（沒登入，看不到）| 'loading' | 'ready' | 'error'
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
  const { state, isSchoolMember } = useAuth()
  watch(
    () => (state.ready ? isSchoolMember.value : undefined),
    (school) => {
      if (school === undefined) return
      unsub?.()
      unsub = null
      data.value = []
      if (!isFirebaseReady || !school) {
        status.value = isFirebaseReady ? 'guest' : 'ready'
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

export const formatMoney = (n) => `$${Math.abs(n).toLocaleString('en-US')}`
export const signedMoney = (n) => `${n < 0 ? '−' : ''}${formatMoney(n)}`

const toInt = (v) => {
  const t = String(v ?? '').replace(/[,\s$＄元]/g, '').replace(/^[−–]/, '-')
  if (t === '' || t === '-') return 0
  return /^-?\d+$/.test(t) ? Number(t) : NaN
}

/**
 * 解析從試算表複製（Tab 分隔）或 CSV 的帳本。
 * 認得的欄位：用途（或項目）、餘額、收入、支出、結算；第一列要是標題。
 * 回傳 { rows: [{ title, kind, amount }], opening, closing, problems: [字串] }
 */
export function parseLedger(text) {
  const lines = String(text ?? '').replace(/\r/g, '').split('\n').filter((l) => l.trim())
  const problems = []
  if (!lines.length) return { rows: [], opening: 0, closing: null, problems: ['沒有貼上任何內容'] }
  const sep = lines[0].includes('\t') ? '\t' : ','
  const split = (l) => l.split(sep).map((c) => c.trim().replace(/^"|"$/g, ''))
  const head = split(lines[0])
  const col = (...names) => head.findIndex((h) => names.some((n) => h.includes(n)))
  const iTitle = col('用途', '項目', '說明')
  const iOpen = col('餘額')
  const iIn = col('收入')
  const iOut = col('支出')
  const iEnd = col('結算', '結餘')
  if (iTitle < 0 || iIn < 0 || iOut < 0) {
    return { rows: [], opening: 0, closing: null, problems: ['第一列要有「用途」「收入」「支出」這幾個標題，請連標題一起複製'] }
  }
  const rows = []
  let opening = 0
  let run = null
  let closing = null
  lines.slice(1).forEach((line, i) => {
    const c = split(line)
    const n = i + 2
    const title = (c[iTitle] ?? '').slice(0, 100)
    const inc = toInt(c[iIn])
    const out = toInt(c[iOut])
    const end = iEnd >= 0 ? toInt(c[iEnd]) : NaN
    if (!title && !inc && !out) return
    if (Number.isNaN(inc) || Number.isNaN(out) || inc < 0 || out < 0) {
      problems.push(`第 ${n} 列「${title || '（沒有用途）'}」的金額看不懂，要是整數`)
      return
    }
    if (!title) problems.push(`第 ${n} 列沒有用途，先寫成「未填用途」`)
    if (run === null) {
      opening = iOpen >= 0 ? toInt(c[iOpen]) : 0
      if (Number.isNaN(opening)) {
        problems.push(`第 ${n} 列的餘額看不懂，上期結餘先當 0`)
        opening = 0
      }
      run = opening
    }
    const name = title || '未填用途'
    if (inc) rows.push({ title: name, kind: 'income', amount: inc })
    if (out) rows.push({ title: name, kind: 'expense', amount: out })
    run += inc - out
    if (!Number.isNaN(end)) {
      if (end !== run) problems.push(`第 ${n} 列「${name}」試算表寫結算 ${signedMoney(end)}，照前面加減應該是 ${signedMoney(run)}`)
      closing = end
    }
  })
  if (!rows.length && !problems.length) problems.push('沒有找到任何一筆收入或支出')
  return { rows, opening, closing, problems }
}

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
    return id
  }
  return (await addDoc(collection(db, 'fees'), fields)).id
}

export function removeFee(id) {
  return deleteDoc(doc(db, 'fees', id))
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
  return all.length
}
