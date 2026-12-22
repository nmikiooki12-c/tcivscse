// 共學筆記（notes/{id}）：資訊科成員分享的筆記，連結或自己寫的 markdown。
//   kind（link / markdown）, title, url（連結型）, body（markdown 型）, tag（科目，選填）,
//   authorUid, authorName（顯示用的名字快照）, createdAt, updatedAt
// 只有資訊科的人讀得到、發得了（firestore.rules 的 isCseMember）；自己能改刪自己的，科幹以上能下架。
// 發表時同一批寫入 noteLimits/{uid}（lastAt、noteId），規則用它限制同一個帳號 30 秒一則。
import { computed, effectScope, ref, watch } from 'vue'
import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  limit,
  onSnapshot,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  writeBatch
} from 'firebase/firestore'
import { db, isFirebaseReady } from '@/firebase'
import { NOTE } from '@/constants/notes'
import { useAuth } from './auth'

const scope = effectScope(true)
const data = ref([])
// 'guest'（沒登入）| 'other'（登入但不是資訊科）| 'loading' | 'ready' | 'error'
const status = ref('loading')
let started = false
let unsub = null

function mapNote(snap) {
  const d = snap.data()
  return {
    id: snap.id,
    kind: d.kind === 'link' ? 'link' : 'markdown',
    title: d.title ?? '',
    url: d.url ?? '',
    body: d.body ?? '',
    tag: d.tag ?? '',
    authorUid: d.authorUid ?? '',
    authorName: d.authorName ?? '',
    createdAt: d.createdAt?.toDate?.() ?? null,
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
        query(collection(db, 'notes'), orderBy('createdAt', 'desc')),
        (snap) => {
          data.value = snap.docs.map(mapNote).filter((n) => n.title)
          status.value = 'ready'
        },
        (err) => {
          console.error(err)
          data.value = []
          // 規則還沒部署前一律被拒：當成還沒有筆記
          status.value = err?.code === 'permission-denied' ? 'ready' : 'error'
        }
      )
    },
    { immediate: true }
  )
}

/** 共學筆記列表：notes（新的在前）、tags（有用到的科目）、status */
export function useNotes() {
  if (!started) {
    started = true
    scope.run(start)
  }
  const notes = computed(() => data.value)
  const tags = computed(() => [...new Set(notes.value.map((n) => n.tag).filter(Boolean))])
  return { notes, tags, status }
}

/** 單篇筆記：status = 'loading' | 'ready' | 'missing' | 'locked' | 'error' */
export function useNote(idRef, onCleanup) {
  const item = ref(null)
  const status2 = ref('loading')
  const { state } = useAuth()
  let unsub2 = null

  watch(
    [() => (typeof idRef === 'function' ? idRef() : idRef?.value ?? idRef), () => state.ready],
    ([id, ready]) => {
      unsub2?.()
      unsub2 = null
      item.value = null
      status2.value = 'loading'
      if (!ready || !id || !isFirebaseReady) {
        if (ready && !isFirebaseReady) status2.value = 'missing'
        return
      }
      unsub2 = onSnapshot(
        doc(db, 'notes', id),
        (snap) => {
          item.value = snap.exists() ? mapNote(snap) : null
          status2.value = snap.exists() ? 'ready' : 'missing'
        },
        (err) => {
          item.value = null
          status2.value = err?.code === 'permission-denied' ? 'locked' : 'error'
          if (status2.value === 'error') console.error(err)
        }
      )
    },
    { immediate: true }
  )
  onCleanup?.(() => unsub2?.())
  return { item, status: status2 }
}

/** 上一次發表的時間（沒發過是 null），用來提早提醒要等幾秒 */
export async function myLastNoteAt() {
  const { state } = useAuth()
  if (!isFirebaseReady || !state.user) return null
  try {
    const snap = await getDoc(doc(db, 'noteLimits', state.user.uid))
    return snap.exists() ? snap.data().lastAt?.toDate?.() ?? null : null
  } catch {
    return null
  }
}

// 依類型整理出要存的欄位（連結型清空 body、markdown 型清空 url，配合規則）
function noteFields(form) {
  const kind = form.kind === 'link' ? 'link' : 'markdown'
  return {
    kind,
    title: String(form.title ?? '').trim().slice(0, NOTE.MAX_TITLE),
    url: kind === 'link' ? String(form.url ?? '').trim().slice(0, NOTE.MAX_URL) : '',
    body: kind === 'markdown' ? String(form.body ?? '').slice(0, NOTE.MAX_BODY) : '',
    tag: String(form.tag ?? '').trim().slice(0, NOTE.MAX_TAG)
  }
}

/** 發表一則筆記：同一批寫入 notes 和 noteLimits（規則用 noteLimits 限頻率） */
export async function createNote(form) {
  const { state } = useAuth()
  const ref2 = doc(collection(db, 'notes'))
  const batch = writeBatch(db)
  batch.set(ref2, {
    ...noteFields(form),
    authorUid: state.user.uid,
    authorName: state.user.displayName || state.user.email || '匿名',
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp()
  })
  batch.set(doc(db, 'noteLimits', state.user.uid), { lastAt: serverTimestamp(), noteId: ref2.id })
  await batch.commit()
  return ref2.id
}

/** 改自己的筆記（authorUid、authorName、createdAt 不動；規則會擋別人改） */
export async function updateNote(id, form) {
  await updateDoc(doc(db, 'notes', id), { ...noteFields(form), updatedAt: serverTimestamp() })
}

/** 刪除／下架（作者本人或科幹以上） */
export function deleteNote(id) {
  return deleteDoc(doc(db, 'notes', id))
}

/** 檢舉一則筆記 */
export async function reportNote(noteId, { reason, detail }) {
  const { state } = useAuth()
  // id 固定「筆記id_自己uid」：同一則只能檢舉一次（規則也這樣限制）
  await setDoc(doc(db, 'noteReports', `${noteId}_${state.user.uid}`), {
    uid: state.user.uid,
    email: state.user.email,
    noteId,
    reason,
    detail: String(detail ?? '').trim().slice(0, 500),
    status: 'open',
    createdAt: serverTimestamp()
  })
}

// ---------- 後台（科幹以上）：檢舉處理 ----------
export async function listNoteReports() {
  const snap = await getDocs(query(collection(db, 'noteReports'), orderBy('createdAt', 'desc'), limit(300)))
  return snap.docs.map((d) => ({ id: d.id, ...d.data(), createdAt: d.data().createdAt?.toDate?.() ?? null }))
}
export const setNoteReportStatus = (id, s) => updateDoc(doc(db, 'noteReports', id), { status: s })
export const deleteNoteReport = (id) => deleteDoc(doc(db, 'noteReports', id))

/** 後台看檢舉時，抓那一則筆記的內容（可能已被刪） */
export async function getNoteOnce(id) {
  try {
    const snap = await getDoc(doc(db, 'notes', id))
    return snap.exists() ? mapNote(snap) : null
  } catch {
    return null
  }
}
