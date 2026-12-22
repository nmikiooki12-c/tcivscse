import { readFileSync } from 'node:fs'
import { afterAll, beforeAll, beforeEach, describe, it } from 'vitest'
import { initializeTestEnvironment, assertFails, assertSucceeds } from '@firebase/rules-unit-testing'
import {
  doc,
  deleteField,
  getDoc,
  setDoc,
  updateDoc,
  deleteDoc,
  collection,
  getDocs,
  query,
  where,
  serverTimestamp,
  Timestamp,
  Bytes,
  writeBatch
} from 'firebase/firestore'

const PROJECT_ID = 'demo-tcivs-cse'
let testEnv

// ---------- 測試用身分 ----------
// 正式站只開 Google 登入，所以測試身分預設都是「用 Google 登入」
const google = { firebase: { sign_in_provider: 'google.com' } }
const school = (email) => ({ email, email_verified: true, ...google })

const users = {
  student: { uid: 'student1', token: school('student1@tcivs.tc.edu.tw'), role: 'student' },
  officer: { uid: 'officer1', token: school('officer1@tcivs.tc.edu.tw'), role: 'officer' },
  admin: { uid: 'admin1', token: school('admin1@tcivs.tc.edu.tw'), role: 'admin' },
  outsider: { uid: 'outsider1', token: { email: 'someone@gmail.com', email_verified: true, ...google } },
  lookalike: { uid: 'lookalike1', token: { email: 'x@tcivs.tc.edu.tw.evil.com', email_verified: true, ...google } },
  unverified: { uid: 'unverified1', token: { email: 'fake@tcivs.tc.edu.tw', email_verified: false, ...google } },
  newbie: { uid: 'newbie1', token: school('newbie1@tcivs.tc.edu.tw') },
  // 學生格式的帳號（u＋數字開頭）和老師格式的帳號
  pupil: { uid: 'pupil1', token: school('u410612@tcivs.tc.edu.tw') },
  teacher: { uid: 'teacher1', token: school('linjl@tcivs.tc.edu.tw') },
  // 內測只開放資訊科：資訊科乙班學生、其他科學生（班級代碼不是 06／07）
  csePupil: { uid: 'csepupil1', token: school('u310705@tcivs.tc.edu.tw') },
  otherPupil: { uid: 'otherpupil1', token: school('u410112@tcivs.tc.edu.tw') },
  // 學校 email，但不是用 Google 登入（例如有人在後台誤開 email／密碼登入、或用匿名登入）
  password: { uid: 'password1', token: { email: 'pw1@tcivs.tc.edu.tw', email_verified: true, firebase: { sign_in_provider: 'password' } } },
  anonymous: { uid: 'anon1', token: { firebase: { sign_in_provider: 'anonymous' } } }
}

function dbAs(name) {
  const u = users[name]
  return testEnv.authenticatedContext(u.uid, u.token).firestore()
}
const guestDb = () => testEnv.unauthenticatedContext().firestore()

const now = () => Timestamp.now()
// 內測名單在 2026-12-14 18:40 凍結（firestore.rules 的 betaMembersUntil）：測試用的帳號都當成之前就登入過
const joinedEarly = () => Timestamp.fromDate(new Date('2026-12-01T00:00:00+08:00'))

function announcement(overrides = {}) {
  return {
    title: '測試公告',
    body: '內容',
    category: '行政',
    pinned: false,
    audience: 'public',
    createdAt: now(),
    updatedAt: now(),
    authorUid: 'officer1',
    ...overrides
  }
}

beforeAll(async () => {
  testEnv = await initializeTestEnvironment({
    projectId: PROJECT_ID,
    firestore: { rules: readFileSync('firestore.rules', 'utf8') }
  })
})

afterAll(async () => {
  await testEnv?.cleanup()
})

// 每個測試前重設資料：三種角色的 users 文件、一則公開公告、一則校內公告
beforeEach(async () => {
  await testEnv.clearFirestore()
  await testEnv.withSecurityRulesDisabled(async (ctx) => {
    const db = ctx.firestore()
    for (const key of ['student', 'officer', 'admin']) {
      const u = users[key]
      await setDoc(doc(db, 'users', u.uid), {
        email: u.token.email,
        displayName: key,
        role: u.role,
        createdAt: joinedEarly()
      })
    }
    // 名單凍結前就登入過的資訊科學生
    await setDoc(doc(db, 'users', users.pupil.uid), { email: users.pupil.token.email, displayName: 'pupil', role: 'student', createdAt: joinedEarly() })
    // 校外帳號就算有人偷塞 admin 文件，也不能有任何權限
    await setDoc(doc(db, 'users', users.outsider.uid), {
      email: users.outsider.token.email,
      displayName: 'outsider',
      role: 'admin',
      createdAt: joinedEarly()
    })
    await setDoc(doc(db, 'announcements', 'public1'), announcement({ audience: 'public' }))
    await setDoc(doc(db, 'announcements', 'school1'), announcement({ audience: 'school' }))
    await setDoc(doc(db, 'events', 'e1'), { title: '段考', type: 'exam', start: now() })
  })
})

describe('校外帳號被擋', () => {
  it('gmail 帳號不能建立 users 文件', async () => {
    const db = dbAs('outsider')
    await assertFails(
      setDoc(doc(db, 'users', 'outsider2'), {
        email: 'someone@gmail.com',
        displayName: 'x',
        role: 'student',
        createdAt: serverTimestamp(),
        termsVersion: '2026-12-21',
        termsAt: serverTimestamp()
      })
    )
  })

  it('gmail 帳號讀不到校內公告', async () => {
    await assertFails(getDoc(doc(dbAs('outsider'), 'announcements', 'school1')))
  })

  it('gmail 帳號就算 users 文件寫著 admin，也不能寫入或改權限', async () => {
    const db = dbAs('outsider')
    await assertFails(setDoc(doc(db, 'announcements', 'x'), announcement({ authorUid: users.outsider.uid })))
    await assertFails(updateDoc(doc(db, 'users', 'student1'), { role: 'admin' }))
  })

  it('假冒網域（tcivs.tc.edu.tw.evil.com）被擋', async () => {
    await assertFails(getDoc(doc(dbAs('lookalike'), 'announcements', 'school1')))
  })

  it('email 未驗證的帳號被擋', async () => {
    await assertFails(getDoc(doc(dbAs('unverified'), 'announcements', 'school1')))
  })
})

describe('訪客', () => {
  it('可以讀公開公告、行事曆', async () => {
    await assertSucceeds(getDoc(doc(guestDb(), 'announcements', 'public1')))
    await assertSucceeds(getDoc(doc(guestDb(), 'events', 'e1')))
  })

  it('讀不到校內公告', async () => {
    await assertFails(getDoc(doc(guestDb(), 'announcements', 'school1')))
  })

  it('列表查詢要加 audience == public 才會成功', async () => {
    const col = collection(guestDb(), 'announcements')
    await assertSucceeds(getDocs(query(col, where('audience', '==', 'public'))))
    await assertFails(getDocs(col))
  })

  it('不能寫入任何東西', async () => {
    await assertFails(setDoc(doc(guestDb(), 'events', 'x'), { title: 'x', type: 'exam', start: now() }))
  })
})

describe('第一次登入建立 users 文件', () => {
  it('老師格式的新帳號可以建立自己的文件，role 是 student', async () => {
    const db = dbAs('newbie')
    await assertSucceeds(
      setDoc(doc(db, 'users', 'newbie1'), {
        email: 'newbie1@tcivs.tc.edu.tw',
        displayName: '新同學',
        role: 'student',
        createdAt: serverTimestamp(),
        termsVersion: '2026-12-21',
        termsAt: serverTimestamp()
      })
    )
  })

  // 2026-12-21 08:00 正式開放後（firestore.rules 的 cseOnly() 變 false），學生的新帳號可以建立自己的文件
  it('正式開放後，學生的新帳號可以建立自己的文件', async () => {
    await assertSucceeds(
      setDoc(doc(dbAs('csePupil'), 'users', 'csepupil1'), {
        email: 'u310705@tcivs.tc.edu.tw',
        displayName: '新同學',
        role: 'student',
        createdAt: serverTimestamp(),
        termsVersion: '2026-12-21',
        termsAt: serverTimestamp()
      })
    )
  })

  it('建立時不能把自己設成 officer 或 admin', async () => {
    const db = dbAs('newbie')
    for (const role of ['officer', 'admin']) {
      await assertFails(
        setDoc(doc(db, 'users', 'newbie1'), {
          email: 'newbie1@tcivs.tc.edu.tw',
          displayName: '新同學',
          role,
          createdAt: serverTimestamp(),
          termsVersion: '2026-12-21',
          termsAt: serverTimestamp()
        })
      )
    }
  })

  it('不能替別人建立文件', async () => {
    await assertFails(
      setDoc(doc(dbAs('newbie'), 'users', 'someone-else'), {
        email: 'newbie1@tcivs.tc.edu.tw',
        displayName: 'x',
        role: 'student',
        createdAt: serverTimestamp(),
        termsVersion: '2026-12-21',
        termsAt: serverTimestamp()
      })
    )
  })
})

describe('學生', () => {
  it('可以讀校內公告', async () => {
    await assertSucceeds(getDoc(doc(dbAs('student'), 'announcements', 'school1')))
  })

  it('不能寫入公告、行事曆、科幹、網站設定', async () => {
    const db = dbAs('student')
    await assertFails(setDoc(doc(db, 'announcements', 'x'), announcement({ authorUid: 'student1' })))
    await assertFails(updateDoc(doc(db, 'announcements', 'public1'), { pinned: true }))
    await assertFails(deleteDoc(doc(db, 'announcements', 'public1')))
    await assertFails(setDoc(doc(db, 'events', 'x'), { title: 'x', type: 'exam', start: now() }))
    await assertFails(setDoc(doc(db, 'officers', 'x'), { name: 'x', position: 'x', order: 1, term: '115' }))
    await assertFails(setDoc(doc(db, 'settings', 'site'), { examDate: now() }))
  })

  it('不能改自己的 role', async () => {
    const db = dbAs('student')
    await assertFails(updateDoc(doc(db, 'users', 'student1'), { role: 'officer' }))
    await assertFails(updateDoc(doc(db, 'users', 'student1'), { role: 'admin' }))
  })

  it('不能用整份覆寫的方式偷改 role', async () => {
    await assertFails(
      setDoc(doc(dbAs('student'), 'users', 'student1'), {
        email: 'student1@tcivs.tc.edu.tw',
        displayName: 'student',
        role: 'admin',
        createdAt: now()
      })
    )
  })

  it('可以改自己的 displayName', async () => {
    await assertSucceeds(updateDoc(doc(dbAs('student'), 'users', 'student1'), { displayName: '新名字' }))
  })

  it('看不到別人的 users 文件', async () => {
    await assertFails(getDoc(doc(dbAs('student'), 'users', 'officer1')))
  })

  it('可以換自己的頭像（壓好的 JPEG），也可以改回空白（用 Google 頭像）', async () => {
    const db = dbAs('student')
    await assertSucceeds(updateDoc(doc(db, 'users', 'student1'), { photo: 'data:image/jpeg;base64,' + 'A'.repeat(40000) }))
    await assertSucceeds(updateDoc(doc(db, 'users', 'student1'), { photo: '' }))
  })

  it('頭像太大、不是 JPEG、外部網址、換別人的頭像都被擋', async () => {
    const db = dbAs('student')
    await assertFails(updateDoc(doc(db, 'users', 'student1'), { photo: 'data:image/jpeg;base64,' + 'A'.repeat(60000) }))
    await assertFails(updateDoc(doc(db, 'users', 'student1'), { photo: 'data:image/svg+xml;base64,PHN2Zz4=' }))
    await assertFails(updateDoc(doc(db, 'users', 'student1'), { photo: 'https://evil.example/a.jpg' }))
    await assertFails(updateDoc(doc(db, 'users', 'officer1'), { photo: '' }))
    await assertFails(updateDoc(doc(dbAs('outsider'), 'users', 'outsider1'), { photo: '' }))
  })

  it('換頭像時不能順便改 role', async () => {
    await assertFails(updateDoc(doc(dbAs('student'), 'users', 'student1'), { photo: '', role: 'admin' }))
  })

  it('我的帳號：可以一起改名字和班級，班級只能選資訊科六個班或空白', async () => {
    const db = dbAs('pupil')
    await assertSucceeds(updateDoc(doc(db, 'users', 'pupil1'), { displayName: '小明', classCode: 'C305201' }))
    await assertSucceeds(updateDoc(doc(db, 'users', 'pupil1'), { classCode: '' }))
    await assertFails(updateDoc(doc(db, 'users', 'pupil1'), { classCode: 'C305999' }))
    await assertFails(updateDoc(doc(db, 'users', 'pupil1'), { classCode: 'C30521' }))
    await assertFails(updateDoc(doc(db, 'users', 'pupil1'), { displayName: '' }))
    await assertFails(updateDoc(doc(db, 'users', 'pupil1'), { classCode: 'C305101', role: 'officer' }))
    await assertFails(updateDoc(doc(db, 'users', 'pupil1'), { email: 'other@tcivs.tc.edu.tw' }))
  })

  it('不是資訊科學生的帳號不能選資訊科的班（不然收得到那班的通知），只能清空；改別的欄位不受影響', async () => {
    const db = dbAs('student') // student1@ 是老師格式的帳號
    await assertFails(updateDoc(doc(db, 'users', 'student1'), { classCode: 'C305201' }))
    await assertSucceeds(updateDoc(doc(db, 'users', 'student1'), { classCode: '' }))
    await assertSucceeds(updateDoc(doc(db, 'users', 'student1'), { displayName: '小明' }))
  })

  it('我的帳號：可以存首頁倒數和要收起來的區塊，格式不對就不行', async () => {
    const db = dbAs('student')
    const ref = doc(db, 'users', 'student1')
    await assertSucceeds(updateDoc(ref, { prefs: { countdowns: ['exam', 'ev:期末考', 'c:2027-01-20:寒假'], hide: ['ticker', 'terminal'] } }))
    await assertSucceeds(updateDoc(ref, { prefs: { countdowns: [], hide: [] } }))
    await assertSucceeds(updateDoc(ref, { prefs: { countdowns: ['exam'] } }))
    // 倒數最多 4 個、每個最多 80 字、只能是字串
    await assertFails(updateDoc(ref, { prefs: { countdowns: ['a', 'b', 'c', 'd', 'e'], hide: [] } }))
    await assertFails(updateDoc(ref, { prefs: { countdowns: ['x'.repeat(81)], hide: [] } }))
    await assertFails(updateDoc(ref, { prefs: { countdowns: [1], hide: [] } }))
    await assertFails(updateDoc(ref, { prefs: { countdowns: [''], hide: [] } }))
    // 區塊只能是固定那幾個
    await assertFails(updateDoc(ref, { prefs: { countdowns: [], hide: ['admin'] } }))
    // 不能多塞別的欄位、不能是字串
    await assertFails(updateDoc(ref, { prefs: { countdowns: [], hide: [], role: 'admin' } }))
    await assertFails(updateDoc(ref, { prefs: 'exam' }))
    // 不能順便改 role
    await assertFails(updateDoc(ref, { prefs: { countdowns: ['exam'], hide: [] }, role: 'admin' }))
    // 別人的不能改
    await assertFails(updateDoc(doc(dbAs('officer'), 'users', 'student1'), { prefs: { countdowns: [], hide: [] } }))
  })
})

describe('科幹', () => {
  it('可以新增、修改、刪除公告', async () => {
    const db = dbAs('officer')
    await assertSucceeds(setDoc(doc(db, 'announcements', 'new1'), announcement({ authorUid: 'officer1' })))
    await assertSucceeds(updateDoc(doc(db, 'announcements', 'new1'), { pinned: true, updatedAt: now() }))
    await assertSucceeds(deleteDoc(doc(db, 'announcements', 'new1')))
  })

  it('公告的分類、對象必須是允許的值', async () => {
    const db = dbAs('officer')
    await assertFails(setDoc(doc(db, 'announcements', 'bad1'), announcement({ category: '八卦' })))
    await assertFails(setDoc(doc(db, 'announcements', 'bad2'), announcement({ audience: 'everyone' })))
  })

  it('可以新增行事曆和科幹資料', async () => {
    const db = dbAs('officer')
    await assertSucceeds(setDoc(doc(db, 'events', 'e2'), { title: '成果展', type: 'activity', start: now(), end: null, note: '' }))
    await assertSucceeds(
      setDoc(doc(db, 'officers', 'o1'), { name: '王小明', position: '會長', duty: '', photo: '/images/a.jpg', order: 1, term: '115' })
    )
  })

  it('科幹資料的幹介貼文連結只能是 https 網址', async () => {
    const db = dbAs('officer')
    const base = { name: '王小明', position: '會長', order: 1, term: '115' }
    await assertSucceeds(setDoc(doc(db, 'officers', 'p1'), { ...base, postUrl: 'https://www.instagram.com/p/abc/' }))
    await assertSucceeds(setDoc(doc(db, 'officers', 'p2'), { ...base, postUrl: '' }))
    await assertFails(setDoc(doc(db, 'officers', 'p3'), { ...base, postUrl: 'javascript:alert(1)' }))
    await assertFails(setDoc(doc(db, 'officers', 'p4'), { ...base, postUrl: 'http://example.com/' }))
  })

  it('不能改任何人的 role', async () => {
    const db = dbAs('officer')
    await assertFails(updateDoc(doc(db, 'users', 'student1'), { role: 'officer' }))
    await assertFails(updateDoc(doc(db, 'users', 'officer1'), { role: 'admin' }))
  })
})

describe('管理員', () => {
  it('可以改別人的 role', async () => {
    await assertSucceeds(updateDoc(doc(dbAs('admin'), 'users', 'student1'), { role: 'officer' }))
  })

  it('role 只能是三種值之一', async () => {
    await assertFails(updateDoc(doc(dbAs('admin'), 'users', 'student1'), { role: 'superuser' }))
  })

  it('不能改自己的 role（避免把自己降級後沒有管理員）', async () => {
    await assertFails(updateDoc(doc(dbAs('admin'), 'users', 'admin1'), { role: 'student' }))
  })

  it('可以用 email 搜尋使用者', async () => {
    const col = collection(dbAs('admin'), 'users')
    await assertSucceeds(getDocs(query(col, where('email', '==', 'student1@tcivs.tc.edu.tw'))))
  })

  it('學生不能列出使用者', async () => {
    await assertFails(getDocs(collection(dbAs('student'), 'users')))
  })

  it('後台學生名單：只有管理員能列出所有使用者，科幹、訪客都不行', async () => {
    await assertSucceeds(getDocs(collection(dbAs('admin'), 'users')))
    await assertFails(getDocs(collection(dbAs('officer'), 'users')))
    await assertFails(getDocs(collection(guestDb(), 'users')))
    await assertFails(getDoc(doc(dbAs('officer'), 'users', 'student1')))
  })
})

// ---------- 老師介紹、網站內容（後台「老師」「網站內容」分頁） ----------
const teacher = (overrides = {}) => ({
  name: '劉政鑫',
  title: '科主任',
  education: '國立臺北科技大學自動化所碩士',
  certificates: '電腦硬體裝修乙級',
  photo: '',
  order: 1,
  retired: false,
  ...overrides
})
const content = (uid, overrides = {}) => ({
  items: [{ label: '學校首頁', url: 'https://tcivs.tc.edu.tw/' }],
  updatedAt: serverTimestamp(),
  updatedBy: uid,
  ...overrides
})

describe('老師介紹與網站內容', () => {
  it('訪客可以讀老師和網站內容', async () => {
    await assertSucceeds(getDoc(doc(guestDb(), 'teachers', 't1')))
    await assertSucceeds(getDoc(doc(guestDb(), 'content', 'links')))
  })

  it('學生不能新增老師、不能改網站內容', async () => {
    const db = dbAs('student')
    await assertFails(setDoc(doc(db, 'teachers', 't1'), teacher()))
    await assertFails(setDoc(doc(db, 'content', 'links'), content(users.student.uid)))
  })

  it('共學社群頁（content/sig）：科幹可以改三塊、教學和常見問題，學生不行；三塊最多 60 項', async () => {
    const sig = (uid, overrides = {}) => ({
      lead: '一起學、一起解題',
      modules: [{ id: 'oj', label: '解題系統', tag: 'Online Judge', lead: '寫完馬上知道對不對', points: ['線上作答'], url: 'https://judge.tcivs.org' }],
      steps: [{ title: '打開解題系統', text: '右上角按登入' }],
      faq: [{ q: '登入不了', a: '換學校帳號' }],
      updatedAt: serverTimestamp(),
      updatedBy: uid,
      ...overrides
    })
    await assertSucceeds(setDoc(doc(dbAs('officer'), 'content', 'sig'), sig(users.officer.uid)))
    await assertFails(setDoc(doc(dbAs('student'), 'content', 'sig'), sig(users.student.uid)))
    await assertFails(setDoc(doc(dbAs('officer'), 'content', 'sig'), sig(users.officer.uid, { modules: Array(61).fill({ label: 'x' }) })))
    await assertFails(setDoc(doc(dbAs('officer'), 'content', 'sig'), sig(users.officer.uid, { hack: true })))
    await assertSucceeds(getDoc(doc(guestDb(), 'content', 'sig')))
  })

  it('競賽成績（content/awards）：科幹可以改、可以恢復預設，學生不行；欄位和清單長度有限制', async () => {
    const awards = (uid, overrides = {}) => ({
      craft: [{ year: 115, venue: '', category: '電腦軟體設計', name: '洪舜乙', rank: 9, teacher: '陳龍昇' }],
      skills: [{ edition: 56, year: 115, stage: 'national', category: 'security', name: '范揚健', rank: 1, teacher: '' }],
      fair: [{ year: 2027, group: '', title: '', names: '', teacher: '', rank: '即將參展' }],
      updatedAt: serverTimestamp(),
      updatedBy: uid,
      ...overrides
    })
    const uid = users.officer.uid
    await assertSucceeds(setDoc(doc(dbAs('officer'), 'content', 'awards'), awards(uid)))
    await assertSucceeds(getDoc(doc(guestDb(), 'content', 'awards')))
    await assertFails(setDoc(doc(dbAs('student'), 'content', 'awards'), awards(users.student.uid)))
    await assertFails(setDoc(doc(guestDb(), 'content', 'awards'), awards('nobody')))
    await assertFails(setDoc(doc(dbAs('officer'), 'content', 'awards'), awards(uid, { hack: true })))
    await assertFails(setDoc(doc(dbAs('officer'), 'content', 'awards'), awards(uid, { craft: Array(301).fill({ year: 1 }) })))
    await assertFails(setDoc(doc(dbAs('officer'), 'content', 'awards'), awards(uid, { skills: 'x' })))
    await assertFails(setDoc(doc(dbAs('officer'), 'content', 'awards'), awards(uid, { updatedBy: 'admin1' })))
    // 用其他區塊的欄位寫進來也不行
    await assertFails(setDoc(doc(dbAs('officer'), 'content', 'awards'), { items: [], updatedAt: serverTimestamp(), updatedBy: uid }))
    await assertSucceeds(deleteDoc(doc(dbAs('officer'), 'content', 'awards')))
  })

  it('訪客不能改網站內容', async () => {
    await assertFails(setDoc(doc(guestDb(), 'content', 'links'), content('nobody')))
  })

  it('科幹可以新增、修改、刪除老師', async () => {
    const db = dbAs('officer')
    await assertSucceeds(setDoc(doc(db, 'teachers', 't1'), teacher()))
    await assertSucceeds(setDoc(doc(db, 'teachers', 't1'), teacher({ retired: true })))
    await assertSucceeds(deleteDoc(doc(db, 'teachers', 't1')))
  })

  it('老師資料格式不對會被擋（照片不是 /images/、多出欄位）', async () => {
    const db = dbAs('officer')
    await assertFails(setDoc(doc(db, 'teachers', 't1'), teacher({ photo: 'https://evil.com/x.jpg' })))
    await assertFails(setDoc(doc(db, 'teachers', 't1'), teacher({ role: 'admin' })))
  })

  it('科幹可以改網站內容，也可以刪掉恢復預設', async () => {
    const db = dbAs('officer')
    await assertSucceeds(setDoc(doc(db, 'content', 'links'), content(users.officer.uid)))
    await assertSucceeds(
      setDoc(doc(db, 'content', 'intro'), content(users.officer.uid, { items: [], lead: '資訊科學的是軟體＋硬體', topics: [] }))
    )
    await assertSucceeds(deleteDoc(doc(db, 'content', 'links')))
  })

  it('網站內容只能寫在規定的區塊，欄位和長度也有限制', async () => {
    const db = dbAs('officer')
    const uid = users.officer.uid
    await assertFails(setDoc(doc(db, 'content', 'anything'), content(uid)))
    await assertFails(setDoc(doc(db, 'content', 'links'), content(uid, { script: 'x' })))
    await assertFails(setDoc(doc(db, 'content', 'links'), content(uid, { items: Array.from({ length: 61 }, () => ({})) })))
    // 不能冒用別人的名字
    await assertFails(setDoc(doc(db, 'content', 'links'), content(uid, { updatedBy: 'admin1' })))
  })
})

// ---------- 活動紀錄與影片（影片切段存在 activities/{id}/videoChunks） ----------
describe('活動紀錄', () => {
  const activity = (overrides = {}) => ({
    title: '資訊科迎新',
    date: now(),
    note: '在資訊大樓 4 樓',
    photo: '',
    videoUrl: '',
    updatedAt: serverTimestamp(),
    ...overrides
  })
  const video = { key: 'abcd1234efgh', type: 'video/mp4', size: 1800000, chunks: 2 }
  const chunk = (n) => ({ data: Bytes.fromUint8Array(new Uint8Array(n)) })

  // 影片段要寫進「已經登記過 key」的活動紀錄底下：測試前先用不檢查規則的方式放一筆
  async function seedActivity(id, extra = {}) {
    await testEnv.withSecurityRulesDisabled(async (ctx) => {
      await setDoc(doc(ctx.firestore(), 'activities', id), { title: 'x', date: now(), updatedAt: now(), ...extra })
    })
  }

  it('訪客可以讀活動紀錄和影片', async () => {
    await assertSucceeds(getDoc(doc(guestDb(), 'activities', 'a1')))
    await assertSucceeds(getDoc(doc(guestDb(), 'activities', 'a1', 'videoChunks', 'abcd1234efgh_0')))
  })

  it('科幹可以新增活動紀錄、上傳影片、刪除', async () => {
    const db = dbAs('officer')
    await assertSucceeds(setDoc(doc(db, 'activities', 'a1'), activity({ uploadKey: 'abcd1234efgh' })))
    await assertSucceeds(setDoc(doc(db, 'activities', 'a1', 'videoChunks', 'abcd1234efgh_0'), chunk(900000)))
    await assertSucceeds(setDoc(doc(db, 'activities', 'a1'), activity({ video })))
    await assertSucceeds(setDoc(doc(db, 'activities', 'a1', 'videoChunks', 'abcd1234efgh_1'), chunk(10)))
    await assertSucceeds(setDoc(doc(db, 'activities', 'a2'), activity({ videoUrl: 'https://youtu.be/abc' })))
    await assertSucceeds(deleteDoc(doc(db, 'activities', 'a1', 'videoChunks', 'abcd1234efgh_0')))
    await assertSucceeds(deleteDoc(doc(db, 'activities', 'a1')))
  })

  it('學生和訪客不能新增活動紀錄或上傳影片', async () => {
    await seedActivity('a1', { uploadKey: 'abcd1234efgh' })
    await assertFails(setDoc(doc(dbAs('student'), 'activities', 'a1'), activity()))
    await assertFails(setDoc(doc(dbAs('student'), 'activities', 'a1', 'videoChunks', 'abcd1234efgh_0'), chunk(10)))
    await assertFails(setDoc(doc(guestDb(), 'activities', 'a1'), activity()))
  })

  it('格式不對會被擋：影片段太大、不是二進位、影片資訊不對、網址不是 https', async () => {
    await seedActivity('a1', { uploadKey: 'abcd1234efgh' })
    const db = dbAs('officer')
    await assertFails(setDoc(doc(db, 'activities', 'a1', 'videoChunks', 'abcd1234efgh_0'), chunk(960000)))
    await assertFails(setDoc(doc(db, 'activities', 'a1', 'videoChunks', 'abcd1234efgh_0'), { data: 'AAAA' }))
    await assertFails(setDoc(doc(db, 'activities', 'a1', 'videoChunks', 'evil'), chunk(10)))
    await assertFails(setDoc(doc(db, 'activities', 'a1'), activity({ video: { ...video, type: 'text/html' } })))
    await assertFails(setDoc(doc(db, 'activities', 'a1'), activity({ video: { ...video, chunks: 99 } })))
    await assertFails(setDoc(doc(db, 'activities', 'a1'), activity({ videoUrl: 'javascript:alert(1)' })))
    await assertFails(setDoc(doc(db, 'activities', 'a1'), activity({ extra: 1 })))
    await assertFails(setDoc(doc(db, 'activities', 'a1'), activity({ uploadKey: '../x' })))
  })

  it('影片段只能寫進登記過的影片，而且每支最多 20 段', async () => {
    await seedActivity('a1', { uploadKey: 'abcd1234efgh' })
    const db = dbAs('officer')
    await assertSucceeds(setDoc(doc(db, 'activities', 'a1', 'videoChunks', 'abcd1234efgh_19'), chunk(10)))
    await assertFails(setDoc(doc(db, 'activities', 'a1', 'videoChunks', 'abcd1234efgh_20'), chunk(10)))
    await assertFails(setDoc(doc(db, 'activities', 'a1', 'videoChunks', 'zzzz9999zzzz_0'), chunk(10)))
    // 活動紀錄不存在的話完全不能寫
    await assertFails(setDoc(doc(db, 'activities', 'nope', 'videoChunks', 'abcd1234efgh_0'), chunk(10)))
  })
})

// ---------- 後台上傳的照片（瀏覽器壓縮後存成 data:image/...;base64） ----------
describe('上傳的照片', () => {
  const officerBase = { name: '江丞宇', position: '總幹', duty: '', order: 1, term: '115', postUrl: '' }
  const smallJpeg = 'data:image/jpeg;base64,' + 'A'.repeat(40000)

  it('科幹可以存壓縮過的照片，也可以存 /images/ 路徑', async () => {
    const db = dbAs('officer')
    await assertSucceeds(setDoc(doc(db, 'officers', 'ph1'), { ...officerBase, photo: smallJpeg }))
    await assertSucceeds(setDoc(doc(db, 'officers', 'ph2'), { ...officerBase, photo: '/images/officers/a.jpg' }))
    await assertSucceeds(setDoc(doc(db, 'teachers', 'ph3'), teacher({ photo: smallJpeg })))
  })

  it('太大的照片、不是圖片的 data 網址、外部網址都被擋', async () => {
    const db = dbAs('officer')
    const tooBig = 'data:image/jpeg;base64,' + 'A'.repeat(130000)
    await assertFails(setDoc(doc(db, 'officers', 'ph4'), { ...officerBase, photo: tooBig }))
    await assertFails(setDoc(doc(db, 'officers', 'ph5'), { ...officerBase, photo: 'data:text/html;base64,PHNjcmlwdD4=' }))
    await assertFails(setDoc(doc(db, 'officers', 'ph6'), { ...officerBase, photo: 'https://evil.com/a.jpg' }))
    await assertFails(setDoc(doc(db, 'teachers', 'ph7'), teacher({ photo: tooBig })))
  })

  it('學生不能上傳照片', async () => {
    await assertFails(setDoc(doc(dbAs('student'), 'officers', 'ph8'), { ...officerBase, photo: smallJpeg }))
  })
})

// ---------- 公告內文圖片、活動照片（一張一份文件，id 要先登記在上層清單） ----------
describe('公告圖片與活動照片', () => {
  const img = (chars = 1000) => ({ data: 'data:image/jpeg;base64,' + 'A'.repeat(chars) })
  const imgId = 'img12345abcd'
  async function seed(path, data) {
    await testEnv.withSecurityRulesDisabled(async (ctx) => {
      await setDoc(doc(ctx.firestore(), ...path), data)
    })
  }
  const activityDoc = (overrides = {}) => ({ title: '迎新', date: now(), updatedAt: serverTimestamp(), ...overrides })

  it('科幹可以存帶圖片清單的公告，並上傳登記過的圖片（大到約 450 KB）', async () => {
    const db = dbAs('officer')
    await assertSucceeds(setDoc(doc(db, 'announcements', 'n1'), announcement({ images: [imgId] })))
    await assertSucceeds(setDoc(doc(db, 'announcements', 'n1', 'images', imgId), img(590000)))
    await assertSucceeds(deleteDoc(doc(db, 'announcements', 'n1', 'images', imgId)))
  })

  it('沒登記的圖片、太大的圖片、不是 JPEG 的圖片、多餘欄位都被擋', async () => {
    await seed(['announcements', 'n1'], announcement({ images: [imgId] }))
    const db = dbAs('officer')
    await assertFails(setDoc(doc(db, 'announcements', 'n1', 'images', 'notListed123'), img()))
    await assertFails(setDoc(doc(db, 'announcements', 'n1', 'images', imgId), img(610000)))
    await assertFails(setDoc(doc(db, 'announcements', 'n1', 'images', imgId), { data: 'data:text/html;base64,PHNjcmlwdD4=' }))
    await assertFails(setDoc(doc(db, 'announcements', 'n1', 'images', imgId), { ...img(), extra: 1 }))
    await assertFails(setDoc(doc(db, 'announcements', 'nope', 'images', imgId), img()))
  })

  it('公告最多 9 張圖', async () => {
    const db = dbAs('officer')
    const ten = Array.from({ length: 10 }, (_, i) => `imgaaaaaaa${i}`)
    await assertFails(setDoc(doc(db, 'announcements', 'n2'), announcement({ images: ten })))
    await assertSucceeds(setDoc(doc(db, 'announcements', 'n2'), announcement({ images: ten.slice(0, 9) })))
  })

  it('學生和訪客不能上傳圖片', async () => {
    await seed(['announcements', 'n1'], announcement({ images: [imgId] }))
    await assertFails(setDoc(doc(dbAs('student'), 'announcements', 'n1', 'images', imgId), img()))
    await assertFails(setDoc(doc(guestDb(), 'announcements', 'n1', 'images', imgId), img()))
  })

  it('校內公告的圖片，訪客看不到；公開公告的圖片訪客看得到', async () => {
    await seed(['announcements', 'pub'], announcement({ images: [imgId] }))
    await seed(['announcements', 'pub', 'images', imgId], img())
    await seed(['announcements', 'sch'], announcement({ audience: 'school', images: [imgId] }))
    await seed(['announcements', 'sch', 'images', imgId], img())
    await assertSucceeds(getDoc(doc(guestDb(), 'announcements', 'pub', 'images', imgId)))
    await assertFails(getDoc(doc(guestDb(), 'announcements', 'sch', 'images', imgId)))
    await assertSucceeds(getDoc(doc(dbAs('student'), 'announcements', 'sch', 'images', imgId)))
  })

  it('活動紀錄：科幹可以登記照片、選封面、上傳照片；大家都看得到', async () => {
    const db = dbAs('officer')
    await assertSucceeds(setDoc(doc(db, 'activities', 'a9'), activityDoc({ photos: [imgId], coverId: imgId })))
    await assertSucceeds(setDoc(doc(db, 'activities', 'a9', 'photos', imgId), img(5000)))
    await assertSucceeds(getDoc(doc(guestDb(), 'activities', 'a9', 'photos', imgId)))
    await assertSucceeds(deleteDoc(doc(db, 'activities', 'a9', 'photos', imgId)))
  })

  it('活動照片：沒登記、超過 30 張、封面 id 不對、學生上傳都被擋', async () => {
    await seed(['activities', 'a9'], activityDoc({ photos: [imgId] }))
    const db = dbAs('officer')
    await assertFails(setDoc(doc(db, 'activities', 'a9', 'photos', 'notListed123'), img()))
    await assertFails(setDoc(doc(dbAs('student'), 'activities', 'a9', 'photos', imgId), img()))
    const many = Array.from({ length: 31 }, (_, i) => `photoaaaaa${i}`)
    await assertFails(setDoc(doc(db, 'activities', 'a8'), activityDoc({ photos: many })))
    await assertFails(setDoc(doc(db, 'activities', 'a8'), activityDoc({ coverId: '../x' })))
  })
})

describe('問題回報', () => {
  const report = (who, overrides = {}) => ({
    uid: users[who].uid,
    email: users[who].token.email,
    kind: 'bug',
    text: '首頁的倒數數字跑版',
    page: '/',
    device: 'test',
    status: 'open',
    createdAt: serverTimestamp(),
    ...overrides
  })
  // 網站送出的方式：回報和頻率限制（reportLimits/{uid}）同一批寫入
  function send(who, id = 'r1', overrides = {}, limitOverrides = {}) {
    const db = dbAs(who)
    const batch = writeBatch(db)
    batch.set(doc(db, 'reports', id), report(who, overrides))
    batch.set(doc(db, 'reportLimits', users[who].uid), { lastAt: serverTimestamp(), reportId: id, ...limitOverrides })
    return batch.commit()
  }

  it('校內學生可以送出自己的回報', async () => {
    await assertSucceeds(send('student'))
  })

  it('頻率限制：沒有一起寫限制、限制指到別則、1 分鐘內再送一則都被擋', async () => {
    await assertFails(setDoc(doc(dbAs('student'), 'reports', 'r1'), report('student')))
    await assertFails(send('student', 'r1', {}, { reportId: 'other' }))
    await assertSucceeds(send('student', 'r1'))
    await assertFails(send('student', 'r2'))
    // 也不能只改限制文件把時間往回調
    await assertFails(setDoc(doc(dbAs('student'), 'reportLimits', users.student.uid), { lastAt: serverTimestamp(), reportId: 'r1' }))
  })

  it('訪客、校外帳號、冒用別人名字、多餘欄位、太長、空白都被擋', async () => {
    await assertFails(setDoc(doc(guestDb(), 'reports', 'r1'), report('student')))
    await assertFails(send('outsider'))
    await assertFails(send('student', 'r1', { uid: 'officer1' }))
    await assertFails(send('student', 'r1', { email: 'officer1@tcivs.tc.edu.tw' }))
    await assertFails(send('student', 'r1', { extra: 1 }))
    await assertFails(send('student', 'r1', { text: 'x'.repeat(2001) }))
    await assertFails(send('student', 'r1', { text: '' }))
    await assertFails(send('student', 'r1', { status: 'done' }))
  })

  it('截圖：送出的人能上傳登記過的截圖；別人、沒登記、超過 3 張都被擋；只有科幹看得到', async () => {
    const shot = { data: 'data:image/jpeg;base64,' + 'A'.repeat(1000) }
    const sid = 'shotaaaaaa1'
    await assertSucceeds(send('student', 'r2', { shots: [sid] }))
    await assertSucceeds(setDoc(doc(dbAs('student'), 'reports', 'r2', 'shots', sid), shot))
    await assertFails(setDoc(doc(dbAs('student'), 'reports', 'r2', 'shots', 'notlisted12'), shot))
    await assertFails(setDoc(doc(dbAs('officer'), 'reports', 'r2', 'shots', sid), shot))
    await assertFails(setDoc(doc(dbAs('student'), 'reports', 'r2', 'shots', sid), { data: 'data:image/png;base64,AAAA' }))
    await assertFails(getDoc(doc(dbAs('student'), 'reports', 'r2', 'shots', sid)))
    await assertSucceeds(getDoc(doc(dbAs('officer'), 'reports', 'r2', 'shots', sid)))
    await assertFails(send('pupil', 'r3', { shots: ['a1234567', 'b1234567', 'c1234567', 'd1234567'] }))
  })

  it('學生看不到回報；科幹看得到、能標成已處理但不能改內容；只有 admin 能刪', async () => {
    await assertSucceeds(send('student'))
    await assertFails(getDoc(doc(dbAs('student'), 'reports', 'r1')))
    await assertSucceeds(getDoc(doc(dbAs('officer'), 'reports', 'r1')))
    await assertSucceeds(updateDoc(doc(dbAs('officer'), 'reports', 'r1'), { status: 'done' }))
    await assertFails(updateDoc(doc(dbAs('officer'), 'reports', 'r1'), { text: '改掉' }))
    await assertFails(deleteDoc(doc(dbAs('officer'), 'reports', 'r1')))
    await assertSucceeds(deleteDoc(doc(dbAs('admin'), 'reports', 'r1')))
  })
})

// ---------- 科費收支 ----------
describe('科費收支', () => {
  const fee = (uid, overrides = {}) => ({
    term: '115',
    seq: 1,
    date: now(),
    title: '科費收入',
    kind: 'income',
    amount: 1200,
    note: '',
    updatedAt: serverTimestamp(),
    updatedBy: uid,
    ...overrides
  })

  it('只有資訊科的人看得到：資訊科學生、科幹、管理員、管理員認證過的老師帳號；訪客、校外帳號看不到', async () => {
    await testEnv.withSecurityRulesDisabled(async (ctx) => {
      const db = ctx.firestore()
      await setDoc(doc(db, 'fees', 'f1'), fee('officer1', { updatedAt: now() }))
      await setDoc(doc(db, 'users', users.teacher.uid), { email: users.teacher.token.email, displayName: 'teacher', role: 'student', teacher: '林老師', createdAt: joinedEarly() })
      await setDoc(doc(db, 'access', users.teacher.uid), { state: 'teacher', email: users.teacher.token.email, by: users.admin.uid, at: now() })
    })
    await assertSucceeds(getDocs(collection(dbAs('pupil'), 'fees')))
    await assertSucceeds(getDocs(collection(dbAs('officer'), 'fees')))
    await assertSucceeds(getDocs(collection(dbAs('admin'), 'fees')))
    await assertSucceeds(getDocs(collection(dbAs('teacher'), 'fees')))
    await assertFails(getDocs(collection(guestDb(), 'fees')))
    await assertFails(getDocs(collection(dbAs('outsider'), 'fees')))
  })

  it('不是資訊科的校內帳號看不到：其他科學生（就算被允許使用）、還沒選老師或選「不是老師」的帳號', async () => {
    await testEnv.withSecurityRulesDisabled(async (ctx) => {
      const db = ctx.firestore()
      await setDoc(doc(db, 'fees', 'f1'), fee('officer1', { updatedAt: now() }))
      await setDoc(doc(db, 'users', users.otherPupil.uid), { email: users.otherPupil.token.email, displayName: 'other', role: 'student', createdAt: joinedEarly() })
      await setDoc(doc(db, 'access', users.otherPupil.uid), { state: 'allowed' })
      await setDoc(doc(db, 'users', users.teacher.uid), { email: users.teacher.token.email, displayName: 'teacher', role: 'student', teacher: 'none', createdAt: joinedEarly() })
    })
    await assertFails(getDocs(collection(dbAs('otherPupil'), 'fees')))
    await assertFails(getDocs(collection(dbAs('teacher'), 'fees')))
    // student1@ 是老師格式的帳號，還沒選是哪位老師
    await assertFails(getDocs(collection(dbAs('student'), 'fees')))
  })

  it('老師格式的帳號自己選了老師名字但管理員沒認證：看不到（誰都能自己選名字）', async () => {
    await testEnv.withSecurityRulesDisabled(async (ctx) => {
      const db = ctx.firestore()
      await setDoc(doc(db, 'fees', 'f1'), fee('officer1', { updatedAt: now() }))
      await setDoc(doc(db, 'users', users.teacher.uid), { email: users.teacher.token.email, displayName: 'teacher', role: 'student', teacher: '林老師', createdAt: joinedEarly() })
    })
    await assertFails(getDocs(collection(dbAs('teacher'), 'fees')))
    // 自己把名字改掉也一樣
    await assertSucceeds(updateDoc(doc(dbAs('teacher'), 'users', users.teacher.uid), { teacher: '陳老師' }))
    await assertFails(getDocs(collection(dbAs('teacher'), 'fees')))
  })

  it('科幹可以新增、修改、刪除；學生不行', async () => {
    const db = dbAs('officer')
    await assertSucceeds(setDoc(doc(db, 'fees', 'a'), fee('officer1')))
    await assertSucceeds(setDoc(doc(db, 'fees', 'a'), fee('officer1', { kind: 'expense', amount: 350, note: '膠帶' })))
    await assertSucceeds(deleteDoc(doc(db, 'fees', 'a')))
    await assertFails(setDoc(doc(dbAs('student'), 'fees', 'b'), fee('student1')))
  })

  it('金額要是正整數、類型只能是收入或支出、不能冒用別人、不能多欄位', async () => {
    const db = dbAs('officer')
    await assertFails(setDoc(doc(db, 'fees', 'c1'), fee('officer1', { amount: 0 })))
    await assertFails(setDoc(doc(db, 'fees', 'c2'), fee('officer1', { amount: 12.5 })))
    await assertFails(setDoc(doc(db, 'fees', 'c3'), fee('officer1', { amount: '100' })))
    await assertFails(setDoc(doc(db, 'fees', 'c4'), fee('officer1', { kind: 'refund' })))
    await assertFails(setDoc(doc(db, 'fees', 'c5'), fee('admin1')))
    await assertFails(setDoc(doc(db, 'fees', 'c6'), fee('officer1', { receipt: 'x' })))
    await assertFails(setDoc(doc(db, 'fees', 'c7'), fee('officer1', { term: 'abc' })))
    await assertFails(setDoc(doc(db, 'fees', 'c8'), fee('officer1', { seq: 1.5 })))
    await assertFails(setDoc(doc(db, 'fees', 'c9'), fee('officer1', { kind: 'expense', amount: -30 })))
    await assertFails(setDoc(doc(db, 'fees', 'c10'), fee('officer1', { date: '2026-12-01' })))
  })

  it('照試算表匯入：沒有日期也行，上期結餘可以是 0', async () => {
    const db = dbAs('officer')
    const { date, ...noDate } = fee('officer1', { title: '飲料錢', kind: 'expense', amount: 160, seq: 12 })
    await assertSucceeds(setDoc(doc(db, 'fees', 'd1'), noDate))
    await assertSucceeds(setDoc(doc(db, 'fees', 'd2'), fee('officer1', { title: '上期結餘', kind: 'opening', amount: 67686, seq: 0 })))
    await assertSucceeds(setDoc(doc(db, 'fees', 'd3'), fee('officer1', { title: '上期結餘', kind: 'opening', amount: 0, seq: 0 })))
  })
})

// ---------- 2026-12-14 資安加強 ----------
describe('不是用 Google 登入的帳號被擋', () => {
  it('學校 email ＋ 密碼登入：不能建立 users 文件、讀不到校內公告和科費', async () => {
    const db = dbAs('password')
    await assertFails(
      setDoc(doc(db, 'users', 'password1'), {
        email: 'pw1@tcivs.tc.edu.tw',
        displayName: 'x',
        role: 'student',
        createdAt: serverTimestamp(),
        termsVersion: '2026-12-21',
        termsAt: serverTimestamp()
      })
    )
    await assertFails(getDoc(doc(db, 'announcements', 'school1')))
    await assertFails(getDocs(collection(db, 'fees')))
  })

  it('就算資料庫裡有寫著 admin 的文件，不是用 Google 登入也沒有任何權限', async () => {
    await testEnv.withSecurityRulesDisabled((ctx) =>
      setDoc(doc(ctx.firestore(), 'users', 'password1'), {
        email: 'pw1@tcivs.tc.edu.tw',
        displayName: 'x',
        role: 'admin',
        createdAt: now()
      })
    )
    const db = dbAs('password')
    await assertFails(setDoc(doc(db, 'announcements', 'x'), announcement({ authorUid: 'password1' })))
    await assertFails(updateDoc(doc(db, 'users', 'student1'), { role: 'admin' }))
    await assertFails(getDocs(collection(db, 'users')))
  })

  it('匿名登入跟訪客一樣：只看得到公開內容', async () => {
    const db = dbAs('anonymous')
    await assertSucceeds(getDoc(doc(db, 'announcements', 'public1')))
    await assertFails(getDoc(doc(db, 'announcements', 'school1')))
    await assertFails(setDoc(doc(db, 'events', 'x'), { title: 'x', type: 'exam', start: now() }))
  })
})

// 有人用 mitmproxy 之類的工具把網站收到的回應改成 admin，畫面會出現後台按鈕，
// 但資料庫是照 users/{uid}.role 判斷的，所以每一個管理動作都還是被擋。
describe('前端被改成 admin 也沒用（學生帳號直接打資料庫）', () => {
  it('列出使用者、讀別人的資料、改任何人的 role 都被擋', async () => {
    const db = dbAs('student')
    await assertFails(getDocs(collection(db, 'users')))
    await assertFails(getDoc(doc(db, 'users', 'admin1')))
    await assertFails(updateDoc(doc(db, 'users', 'student1'), { role: 'admin' }))
    await assertFails(updateDoc(doc(db, 'users', 'officer1'), { role: 'student' }))
    await assertFails(setDoc(doc(db, 'users', 'student1'), { email: 'student1@tcivs.tc.edu.tw', displayName: 'x', role: 'admin', createdAt: now() }))
    await assertFails(deleteDoc(doc(db, 'users', 'student1')))
  })

  it('改名字時夾帶 role、email 也會被擋', async () => {
    const db = dbAs('student')
    await assertFails(updateDoc(doc(db, 'users', 'student1'), { displayName: '新名字', role: 'admin' }))
    await assertFails(updateDoc(doc(db, 'users', 'student1'), { displayName: '新名字', email: 'admin1@tcivs.tc.edu.tw' }))
    await assertFails(updateDoc(doc(db, 'users', 'student1'), { displayName: '新名字', createdAt: now() }))
  })

  it('後台的寫入全部被擋：公告、行事曆、科幹、老師、網站內容、設定、活動紀錄、科費', async () => {
    const db = dbAs('student')
    await assertFails(setDoc(doc(db, 'announcements', 'x'), announcement({ authorUid: 'student1' })))
    await assertFails(updateDoc(doc(db, 'announcements', 'public1'), { pinned: true }))
    await assertFails(deleteDoc(doc(db, 'announcements', 'public1')))
    await assertFails(deleteDoc(doc(db, 'events', 'e1')))
    await assertFails(setDoc(doc(db, 'officers', 'x'), { name: 'x', position: 'x', order: 1, term: '115' }))
    await assertFails(setDoc(doc(db, 'teachers', 'x'), { name: 'x', order: 1 }))
    await assertFails(setDoc(doc(db, 'content', 'links'), { items: [], updatedAt: serverTimestamp(), updatedBy: 'student1' }))
    await assertFails(setDoc(doc(db, 'settings', 'site'), { igUrl: 'https://example.com' }))
    await assertFails(setDoc(doc(db, 'activities', 'x'), { title: 'x', date: now(), updatedAt: serverTimestamp() }))
    await assertFails(setDoc(doc(db, 'fees', 'x'), { term: '115', seq: 1, title: 'x', kind: 'income', amount: 1, updatedAt: serverTimestamp(), updatedBy: 'student1' }))
  })

  it('後台才看得到的資料讀不到：問題回報、學生名單', async () => {
    await testEnv.withSecurityRulesDisabled((ctx) =>
      setDoc(doc(ctx.firestore(), 'reports', 'r9'), {
        uid: 'officer1', email: 'officer1@tcivs.tc.edu.tw', kind: 'bug', text: 'x', page: '/', device: 'x', status: 'open', createdAt: now()
      })
    )
    const db = dbAs('student')
    await assertFails(getDoc(doc(db, 'reports', 'r9')))
    await assertFails(getDocs(collection(db, 'reports')))
    await assertFails(getDocs(query(collection(db, 'users'), where('role', '==', 'admin'))))
  })

  it('規則沒寫到的集合一律擋掉', async () => {
    const db = dbAs('admin')
    await assertFails(setDoc(doc(db, 'secrets', 'x'), { a: 1 }))
    await assertFails(getDoc(doc(db, 'secrets', 'x')))
  })
})


describe('老師帳號：我是哪位老師（users/{uid}.teacher）', () => {
  beforeEach(async () => {
    await testEnv.withSecurityRulesDisabled(async (ctx) => {
      const db = ctx.firestore()
      for (const key of ['pupil', 'teacher']) {
        const u = users[key]
        await setDoc(doc(db, 'users', u.uid), { email: u.token.email, displayName: key, role: 'student', createdAt: joinedEarly() })
      }
    })
  })

  it('老師格式的帳號可以選自己是哪位老師，也可以選不是老師', async () => {
    const ref = doc(dbAs('teacher'), 'users', 'teacher1')
    await assertSucceeds(updateDoc(ref, { teacher: '林居利' }))
    await assertSucceeds(updateDoc(ref, { teacher: 'none' }))
  })

  it('學生格式的帳號不能假裝是老師', async () => {
    await assertFails(updateDoc(doc(dbAs('pupil'), 'users', 'pupil1'), { teacher: '林居利' }))
  })

  it('名字空白、太長、不是字串，或順便改 role 都被擋', async () => {
    const ref = doc(dbAs('teacher'), 'users', 'teacher1')
    await assertFails(updateDoc(ref, { teacher: '' }))
    await assertFails(updateDoc(ref, { teacher: 'x'.repeat(21) }))
    await assertFails(updateDoc(ref, { teacher: 1 }))
    await assertFails(updateDoc(ref, { teacher: '林居利', role: 'officer' }))
  })

  it('選了老師之後權限跟學生一樣：不能寫公告、不能列出使用者', async () => {
    const db = dbAs('teacher')
    await assertSucceeds(updateDoc(doc(db, 'users', 'teacher1'), { teacher: '林居利' }))
    await assertFails(setDoc(doc(db, 'announcements', 'x'), announcement({ authorUid: 'teacher1' })))
    await assertFails(getDocs(collection(db, 'users')))
    await assertFails(getDoc(doc(db, 'users', 'pupil1')))
  })

  it('不能替別人選', async () => {
    await assertFails(updateDoc(doc(dbAs('teacher'), 'users', 'pupil1'), { teacher: '林居利' }))
  })
})

describe('彩蛋解鎖紀錄（users/{uid}/eggs）', () => {
  it('可以記自己的彩蛋，時間一定是伺服器時間', async () => {
    const db = dbAs('pupil')
    await assertSucceeds(setDoc(doc(db, 'users', 'pupil1', 'eggs', 'snake'), { at: serverTimestamp() }))
    await assertSucceeds(getDocs(collection(db, 'users', 'pupil1', 'eggs')))
    await assertFails(setDoc(doc(db, 'users', 'pupil1', 'eggs', 'merge'), { at: Timestamp.fromDate(new Date('2020-01-01')) }))
  })

  it('不在清單的彩蛋、多塞欄位、改或刪紀錄都被擋', async () => {
    const db = dbAs('pupil')
    await assertFails(setDoc(doc(db, 'users', 'pupil1', 'eggs', 'fake'), { at: serverTimestamp() }))
    // 2026-12-15 拿掉的彩蛋（連點 logo、狂切主題）不能再記
    await assertFails(setDoc(doc(db, 'users', 'pupil1', 'eggs', 'logo'), { at: serverTimestamp() }))
    await assertFails(setDoc(doc(db, 'users', 'pupil1', 'eggs', 'theme'), { at: serverTimestamp() }))
    await assertFails(setDoc(doc(db, 'users', 'pupil1', 'eggs', 'night'), { at: serverTimestamp(), score: 999 }))
    await assertSucceeds(setDoc(doc(db, 'users', 'pupil1', 'eggs', 'night'), { at: serverTimestamp() }))
    await assertFails(setDoc(doc(db, 'users', 'pupil1', 'eggs', 'night'), { at: serverTimestamp() }))
    await assertFails(deleteDoc(doc(db, 'users', 'pupil1', 'eggs', 'night')))
  })

  it('不能替別人記、不能看別人的；管理員看得到；校外和沒登入的都不行', async () => {
    await assertFails(setDoc(doc(dbAs('teacher'), 'users', 'pupil1', 'eggs', 'snake'), { at: serverTimestamp() }))
    await testEnv.withSecurityRulesDisabled(async (ctx) => {
      await setDoc(doc(ctx.firestore(), 'users', 'pupil1', 'eggs', 'snake'), { at: now() })
    })
    await assertFails(getDocs(collection(dbAs('teacher'), 'users', 'pupil1', 'eggs')))
    await assertSucceeds(getDocs(collection(dbAs('admin'), 'users', 'pupil1', 'eggs')))
    await assertFails(setDoc(doc(dbAs('outsider'), 'users', 'outsider1', 'eggs', 'snake'), { at: serverTimestamp() }))
    await assertFails(getDocs(collection(guestDb(), 'users', 'pupil1', 'eggs')))
  })
})

// 2026-12-21 08:00 正式開放：cseOnly() 自動變 false，內測期間的限制都不再適用（改成測開放後的行為）
describe('正式開放後（內測限制結束）', () => {
  const newUser = (key) => ({ email: users[key].token.email, displayName: key, role: 'student', createdAt: serverTimestamp(), termsVersion: '2026-12-21', termsAt: serverTimestamp() })

  it('名單凍結前登入過的資訊科學生可以看校內公告、記彩蛋', async () => {
    await testEnv.withSecurityRulesDisabled(async (ctx) => {
      await setDoc(doc(ctx.firestore(), 'users', 'csepupil1'), { email: users.csePupil.token.email, displayName: 'x', role: 'student', createdAt: joinedEarly() })
    })
    const db = dbAs('csePupil')
    await assertSucceeds(getDoc(doc(db, 'announcements', 'school1')))
    await assertSucceeds(setDoc(doc(db, 'users', 'csepupil1', 'eggs', 'snake'), { at: serverTimestamp() }))
  })

  it('新的資訊科學生：可以建帳號、看校內內容、記彩蛋', async () => {
    const db = dbAs('csePupil')
    await assertSucceeds(setDoc(doc(db, 'users', 'csepupil1'), newUser('csePupil')))
    await assertSucceeds(getDoc(doc(db, 'announcements', 'school1')))
    await assertSucceeds(setDoc(doc(db, 'users', 'csepupil1', 'eggs', 'snake'), { at: serverTimestamp() }))
  })

  it('其他科學生：可以建帳號、看校內公告，但看不到科費（只給資訊科）', async () => {
    const db = dbAs('otherPupil')
    await assertSucceeds(setDoc(doc(db, 'users', 'otherpupil1'), newUser('otherPupil')))
    await assertSucceeds(getDoc(doc(db, 'announcements', 'school1')))
    await assertFails(getDocs(collection(db, 'fees')))
    await assertSucceeds(getDoc(doc(db, 'announcements', 'public1')))
  })

  it('以前登入過的其他科學生：可以改自己的名字、看校內內容，但讀不到別人的文件', async () => {
    await testEnv.withSecurityRulesDisabled(async (ctx) => {
      await setDoc(doc(ctx.firestore(), 'users', 'otherpupil1'), { email: users.otherPupil.token.email, displayName: 'x', role: 'student', createdAt: joinedEarly() })
    })
    const db = dbAs('otherPupil')
    await assertSucceeds(getDoc(doc(db, 'users', 'otherpupil1')))
    await assertSucceeds(updateDoc(doc(db, 'users', 'otherpupil1'), { displayName: '新名字' }))
    await assertSucceeds(getDoc(doc(db, 'announcements', 'school1')))
    await assertFails(getDoc(doc(db, 'users', 'student1')))
  })

  it('其他科的科幹不受影響', async () => {
    await testEnv.withSecurityRulesDisabled(async (ctx) => {
      await setDoc(doc(ctx.firestore(), 'users', 'otherpupil1'), { email: users.otherPupil.token.email, displayName: 'x', role: 'officer', createdAt: joinedEarly() })
    })
    const db = dbAs('otherPupil')
    await assertSucceeds(getDoc(doc(db, 'announcements', 'school1')))
    await assertSucceeds(setDoc(doc(db, 'announcements', 'x'), announcement({ authorUid: 'otherpupil1' })))
  })

  it('老師格式的帳號：選了老師或「不是老師」都可以用', async () => {
    await testEnv.withSecurityRulesDisabled(async (ctx) => {
      await setDoc(doc(ctx.firestore(), 'users', 'teacher1'), { email: users.teacher.token.email, displayName: 't', role: 'student', createdAt: joinedEarly() })
    })
    const db = dbAs('teacher')
    await assertSucceeds(getDoc(doc(db, 'announcements', 'school1')))
    await assertSucceeds(updateDoc(doc(db, 'users', 'teacher1'), { teacher: '林居利' }))
    await assertSucceeds(getDoc(doc(db, 'announcements', 'school1')))
    await testEnv.withSecurityRulesDisabled(async (ctx) => {
      await updateDoc(doc(ctx.firestore(), 'users', 'teacher1'), { teacher: 'none' })
    })
    await assertSucceeds(getDoc(doc(db, 'announcements', 'school1')))
    await assertSucceeds(getDoc(doc(db, 'users', 'teacher1')))
  })

  it('名單確定後才第一次登入的老師帳號照樣能建帳號、選老師、看校內內容', async () => {
    const db = dbAs('teacher')
    await assertSucceeds(setDoc(doc(db, 'users', 'teacher1'), newUser('teacher')))
    await assertSucceeds(updateDoc(doc(db, 'users', 'teacher1'), { teacher: '林居利' }))
    await assertSucceeds(getDoc(doc(db, 'announcements', 'school1')))
  })
})

describe('內測被擋紀錄（betaBlocked）', () => {
  const rec = (key, overrides = {}) => ({ email: users[key].token.email, reason: 'other', at: serverTimestamp(), ...overrides })

  it('被擋的人可以記自己的一筆，admin 看得到、刪得掉', async () => {
    await assertSucceeds(setDoc(doc(dbAs('otherPupil'), 'betaBlocked', 'otherpupil1'), rec('otherPupil')))
    await assertSucceeds(setDoc(doc(dbAs('csePupil'), 'betaBlocked', 'csepupil1'), rec('csePupil', { reason: 'late' })))
    await assertSucceeds(getDocs(collection(dbAs('admin'), 'betaBlocked')))
    await assertSucceeds(deleteDoc(doc(dbAs('admin'), 'betaBlocked', 'otherpupil1')))
  })

  it('不能替別人記、冒用 email、亂填原因或時間、多塞欄位；學生和科幹看不到', async () => {
    await assertFails(setDoc(doc(dbAs('otherPupil'), 'betaBlocked', 'student1'), rec('otherPupil')))
    await assertFails(setDoc(doc(dbAs('otherPupil'), 'betaBlocked', 'otherpupil1'), rec('otherPupil', { email: 'admin1@tcivs.tc.edu.tw' })))
    await assertFails(setDoc(doc(dbAs('otherPupil'), 'betaBlocked', 'otherpupil1'), rec('otherPupil', { reason: 'admin' })))
    await assertFails(setDoc(doc(dbAs('otherPupil'), 'betaBlocked', 'otherpupil1'), rec('otherPupil', { at: now() })))
    await assertFails(setDoc(doc(dbAs('otherPupil'), 'betaBlocked', 'otherpupil1'), rec('otherPupil', { role: 'admin' })))
    await assertFails(setDoc(doc(dbAs('outsider'), 'betaBlocked', 'outsider1'), rec('outsider')))
    await assertFails(getDocs(collection(dbAs('student'), 'betaBlocked')))
    await assertFails(getDocs(collection(dbAs('officer'), 'betaBlocked')))
    await assertFails(getDoc(doc(dbAs('otherPupil'), 'betaBlocked', 'otherpupil1')))
  })
})

describe('使用條款（新帳號要同意才建得了）', () => {
  const base = { email: 'newbie1@tcivs.tc.edu.tw', displayName: '新老師', role: 'student', createdAt: serverTimestamp() }

  it('有同意這一版條款、時間是伺服器時間才建得了', async () => {
    const db = dbAs('newbie')
    await assertFails(setDoc(doc(db, 'users', 'newbie1'), base))
    await assertFails(setDoc(doc(db, 'users', 'newbie1'), { ...base, termsVersion: '2020-01-01', termsAt: serverTimestamp() }))
    await assertFails(setDoc(doc(db, 'users', 'newbie1'), { ...base, termsVersion: '2026-12-21', termsAt: Timestamp.fromDate(new Date('2026-01-01')) }))
    await assertSucceeds(setDoc(doc(db, 'users', 'newbie1'), { ...base, termsVersion: '2026-12-21', termsAt: serverTimestamp() }))
  })

  it('同意的紀錄不能自己改', async () => {
    const db = dbAs('newbie')
    await assertSucceeds(setDoc(doc(db, 'users', 'newbie1'), { ...base, termsVersion: '2026-12-21', termsAt: serverTimestamp() }))
    await assertFails(updateDoc(doc(db, 'users', 'newbie1'), { termsAt: serverTimestamp() }))
  })

  it('條款更新後，舊帳號可以重新同意新版（只能改成現在的版本、時間是伺服器時間、同一版不能再改時間）', async () => {
    await testEnv.withSecurityRulesDisabled(async (ctx) => {
      await updateDoc(doc(ctx.firestore(), 'users', 'student1'), { termsVersion: '2026-12-14' })
    })
    const db = dbAs('student')
    await assertFails(updateDoc(doc(db, 'users', 'student1'), { termsVersion: '2020-01-01', termsAt: serverTimestamp() }))
    await assertFails(updateDoc(doc(db, 'users', 'student1'), { termsVersion: '2026-12-21', termsAt: Timestamp.fromDate(new Date('2026-01-01')) }))
    await assertSucceeds(updateDoc(doc(db, 'users', 'student1'), { termsVersion: '2026-12-21', termsAt: serverTimestamp() }))
    await assertFails(updateDoc(doc(db, 'users', 'student1'), { termsAt: serverTimestamp() }))
  })

  it('正式開放後，學校帳號看得到校內公告；校外帳號看不到', async () => {
    await assertSucceeds(getDoc(doc(dbAs('newbie'), 'announcements', 'school1')))
    await assertFails(getDoc(doc(dbAs('outsider'), 'announcements', 'school1')))
  })
})

// ---------- 資安回報（/security） ----------
describe('資安回報（securityReports）', () => {
  const sec = (key, overrides = {}) => ({
    uid: users[key].uid,
    email: users[key].token.email,
    where: '/fees',
    text: '沒登入也看得到科費',
    device: 'test',
    status: 'open',
    createdAt: serverTimestamp(),
    ...overrides
  })
  // 網站送出的方式：回報和頻率限制同一批寫入
  function send(key, id = 's1', overrides = {}, limitOverrides = {}) {
    const db = dbAs(key)
    const batch = writeBatch(db)
    batch.set(doc(db, 'securityReports', id), sec(key, overrides))
    batch.set(doc(db, 'securityReportLimits', users[key].uid), { lastAt: serverTimestamp(), reportId: id, ...limitOverrides })
    return batch.commit()
  }

  it('學校帳號可以送；不是資訊科（內測被擋的）也可以', async () => {
    await assertSucceeds(send('student'))
    await assertSucceeds(send('otherPupil', 's2'))
  })

  it('訪客、校外帳號、冒用別人、多餘欄位、空白、太長、狀態不是 open 都被擋', async () => {
    await assertFails(setDoc(doc(guestDb(), 'securityReports', 's1'), sec('student')))
    await assertFails(send('outsider'))
    await assertFails(send('student', 's1', { uid: 'officer1' }))
    await assertFails(send('student', 's1', { email: 'officer1@tcivs.tc.edu.tw' }))
    await assertFails(send('student', 's1', { extra: 1 }))
    await assertFails(send('student', 's1', { text: '' }))
    await assertFails(send('student', 's1', { text: 'x'.repeat(4001) }))
    await assertFails(send('student', 's1', { status: 'done' }))
  })

  it('沒有一起寫頻率限制，或限制指到別則、時間不對，都被擋', async () => {
    await assertFails(setDoc(doc(dbAs('student'), 'securityReports', 's1'), sec('student')))
    await assertFails(send('student', 's1', {}, { reportId: 'other' }))
    await assertFails(send('student', 's1', {}, { lastAt: Timestamp.fromDate(new Date('2026-01-01')) }))
    // 也不能只寫限制文件（例如把時間往回改）
    await assertFails(setDoc(doc(dbAs('student'), 'securityReportLimits', users.student.uid), { lastAt: serverTimestamp(), reportId: 'x' }))
  })

  it('同一個帳號 10 分鐘內不能再送；超過 10 分鐘可以', async () => {
    await assertSucceeds(send('student', 's1'))
    await assertFails(send('student', 's2'))
    await testEnv.withSecurityRulesDisabled((ctx) =>
      setDoc(doc(ctx.firestore(), 'securityReportLimits', users.student.uid), { lastAt: Timestamp.fromMillis(Date.now() - 11 * 60000), reportId: 's1' })
    )
    await assertSucceeds(send('student', 's3'))
  })

  it('只有 admin 讀得到、能標已處理、能刪；科幹和送出的人都看不到', async () => {
    await assertSucceeds(send('student'))
    await assertFails(getDoc(doc(dbAs('student'), 'securityReports', 's1')))
    await assertFails(getDoc(doc(dbAs('officer'), 'securityReports', 's1')))
    await assertFails(getDocs(collection(dbAs('officer'), 'securityReports')))
    await assertSucceeds(getDoc(doc(dbAs('admin'), 'securityReports', 's1')))
    await assertFails(updateDoc(doc(dbAs('officer'), 'securityReports', 's1'), { status: 'done' }))
    await assertSucceeds(updateDoc(doc(dbAs('admin'), 'securityReports', 's1'), { status: 'done' }))
    await assertFails(updateDoc(doc(dbAs('admin'), 'securityReports', 's1'), { text: '改掉' }))
    await assertFails(deleteDoc(doc(dbAs('officer'), 'securityReports', 's1')))
    await assertSucceeds(deleteDoc(doc(dbAs('admin'), 'securityReports', 's1')))
  })

  it('自己看得到自己的頻率限制，別人看不到', async () => {
    await assertSucceeds(send('student'))
    await assertSucceeds(getDoc(doc(dbAs('student'), 'securityReportLimits', users.student.uid)))
    await assertFails(getDoc(doc(dbAs('officer'), 'securityReportLimits', users.student.uid)))
  })
})

describe('帳號封鎖／允許（access）', () => {
  const acc = (key, state, overrides = {}) => ({
    state,
    email: users[key].token.email,
    note: '',
    by: users.admin.uid,
    at: serverTimestamp(),
    ...overrides
  })
  const seedAccess = (key, state) =>
    testEnv.withSecurityRulesDisabled((ctx) =>
      setDoc(doc(ctx.firestore(), 'access', users[key].uid), { state, email: users[key].token.email, by: users.admin.uid, at: now() })
    )

  it('只有管理員能封鎖、允許、解封別人；科幹、學生、校外帳號都不行', async () => {
    await assertSucceeds(setDoc(doc(dbAs('admin'), 'access', users.student.uid), acc('student', 'banned')))
    await assertSucceeds(setDoc(doc(dbAs('admin'), 'access', users.otherPupil.uid), acc('otherPupil', 'allowed')))
    await assertSucceeds(setDoc(doc(dbAs('admin'), 'access', users.teacher.uid), acc('teacher', 'teacher')))
    await assertFails(setDoc(doc(dbAs('officer'), 'access', users.teacher.uid), acc('teacher', 'teacher', { by: users.officer.uid })))
    await assertFails(setDoc(doc(dbAs('teacher'), 'access', users.teacher.uid), acc('teacher', 'teacher', { by: users.teacher.uid })))
    await assertSucceeds(deleteDoc(doc(dbAs('admin'), 'access', users.student.uid)))
    await assertFails(setDoc(doc(dbAs('officer'), 'access', users.student.uid), acc('student', 'banned', { by: users.officer.uid })))
    await assertFails(setDoc(doc(dbAs('student'), 'access', users.student.uid), acc('student', 'allowed', { by: users.student.uid })))
    await assertFails(setDoc(doc(dbAs('outsider'), 'access', users.student.uid), acc('student', 'banned', { by: users.outsider.uid })))
    await assertFails(deleteDoc(doc(dbAs('officer'), 'access', users.otherPupil.uid)))
  })

  it('管理員不能封鎖自己；狀態、欄位、操作人、時間不對都被擋', async () => {
    await assertFails(setDoc(doc(dbAs('admin'), 'access', users.admin.uid), acc('admin', 'banned')))
    await assertFails(setDoc(doc(dbAs('admin'), 'access', users.student.uid), acc('student', 'gone')))
    await assertFails(setDoc(doc(dbAs('admin'), 'access', users.student.uid), acc('student', 'banned', { extra: 1 })))
    await assertFails(setDoc(doc(dbAs('admin'), 'access', users.student.uid), acc('student', 'banned', { by: users.officer.uid })))
    await assertFails(setDoc(doc(dbAs('admin'), 'access', users.student.uid), acc('student', 'banned', { at: now() })))
    await assertFails(setDoc(doc(dbAs('admin'), 'access', users.student.uid), acc('student', 'banned', { note: 'x'.repeat(201) })))
  })

  it('自己讀得到自己的狀態（被封鎖也讀得到），別人讀不到；只有管理員能列出', async () => {
    await seedAccess('student', 'banned')
    await assertSucceeds(getDoc(doc(dbAs('student'), 'access', users.student.uid)))
    await assertFails(getDoc(doc(dbAs('officer'), 'access', users.student.uid)))
    await assertFails(getDocs(collection(dbAs('officer'), 'access')))
    await assertSucceeds(getDocs(collection(dbAs('admin'), 'access')))
  })

  it('被封鎖的學生讀不到校內公告、不能改自己的資料、不能送資安回報；自己的 users 文件還讀得到', async () => {
    await seedAccess('student', 'banned')
    const db = dbAs('student')
    await assertFails(getDoc(doc(db, 'announcements', 'school1')))
    await assertFails(updateDoc(doc(db, 'users', users.student.uid), { displayName: '改名' }))
    await assertSucceeds(getDoc(doc(db, 'users', users.student.uid)))
    const batch = writeBatch(db)
    batch.set(doc(db, 'securityReports', 's1'), { uid: users.student.uid, email: users.student.token.email, where: '', text: 'x', device: 't', status: 'open', createdAt: serverTimestamp() })
    batch.set(doc(db, 'securityReportLimits', users.student.uid), { lastAt: serverTimestamp(), reportId: 's1' })
    await assertFails(batch.commit())
    // 公開頁面照樣看得到（跟訪客一樣）
    await assertSucceeds(getDoc(doc(db, 'announcements', 'public1')))
  })

  it('封鎖比身分優先：被封鎖的科幹不能寫公告，被封鎖的管理員不能改權限', async () => {
    await seedAccess('officer', 'banned')
    await assertFails(setDoc(doc(dbAs('officer'), 'announcements', 'x'), announcement()))
    await seedAccess('admin', 'banned')
    await assertFails(updateDoc(doc(dbAs('admin'), 'users', users.student.uid), { role: 'officer' }))
    await assertFails(getDocs(collection(dbAs('admin'), 'users')))
  })

  it('被封鎖的老師帳號不能建立 users 文件', async () => {
    await seedAccess('teacher', 'banned')
    await assertFails(
      setDoc(doc(dbAs('teacher'), 'users', users.teacher.uid), {
        email: users.teacher.token.email,
        displayName: '林老師',
        role: 'student',
        createdAt: serverTimestamp(),
        termsVersion: '2026-12-21',
        termsAt: serverTimestamp()
      })
    )
  })

  it('解封後恢復正常', async () => {
    await seedAccess('student', 'banned')
    await assertFails(getDoc(doc(dbAs('student'), 'announcements', 'school1')))
    await assertSucceeds(deleteDoc(doc(dbAs('admin'), 'access', users.student.uid)))
    await assertSucceeds(getDoc(doc(dbAs('student'), 'announcements', 'school1')))
  })

  it('正式開放後：其他科學生不用允許也能建帳號、讀校內公告；被封鎖就不行', async () => {
    const newUser = (key) => ({
      email: users[key].token.email,
      displayName: '化工同學',
      role: 'student',
      createdAt: serverTimestamp(),
      termsVersion: '2026-12-21',
      termsAt: serverTimestamp()
    })
    await assertSucceeds(setDoc(doc(dbAs('otherPupil'), 'users', users.otherPupil.uid), newUser('otherPupil')))
    await assertSucceeds(getDoc(doc(dbAs('otherPupil'), 'announcements', 'school1')))
    await seedAccess('otherPupil', 'banned')
    await assertFails(getDoc(doc(dbAs('otherPupil'), 'announcements', 'school1')))
  })

  it('允許不會多給權限：被允許的學生還是不能寫公告', async () => {
    await seedAccess('otherPupil', 'allowed')
    await assertFails(setDoc(doc(dbAs('otherPupil'), 'announcements', 'x'), announcement({ authorUid: users.otherPupil.uid })))
  })
})

describe('通知（notifications）', () => {
  const notif = (overrides = {}) => ({
    title: '明天停課',
    body: '颱風假',
    kind: 'important',
    aud: ['all'],
    audLabel: '全部',
    link: '/calendar',
    createdAt: serverTimestamp(),
    by: users.admin.uid,
    ...overrides
  })
  const seed = (id, data) =>
    testEnv.withSecurityRulesDisabled((ctx) => setDoc(doc(ctx.firestore(), 'notifications', id), { ...data, createdAt: now() }))
  const myKeys = (key, extra = []) => ['all', `u:${users[key].uid}`, `role:${users[key].role ?? 'student'}`, ...extra]
  // 老師帳號、資訊科學生帳號：名單凍結前就登入過
  beforeEach(async () => {
    await testEnv.withSecurityRulesDisabled(async (ctx) => {
      const db = ctx.firestore()
      await setDoc(doc(db, 'users', users.teacher.uid), { email: users.teacher.token.email, displayName: '林老師', role: 'student', teacher: '林老師', createdAt: joinedEarly() })
      await setDoc(doc(db, 'users', users.csePupil.uid), { email: users.csePupil.token.email, displayName: '乙班', role: 'student', createdAt: joinedEarly() })
    })
  })

  it('只有管理員能發通知；科幹、學生、校外帳號都不行', async () => {
    await assertSucceeds(setDoc(doc(dbAs('admin'), 'notifications', 'n1'), notif()))
    await assertFails(setDoc(doc(dbAs('officer'), 'notifications', 'n2'), notif({ by: users.officer.uid })))
    await assertFails(setDoc(doc(dbAs('student'), 'notifications', 'n3'), notif({ by: users.student.uid })))
    await assertFails(setDoc(doc(dbAs('outsider'), 'notifications', 'n4'), notif({ by: users.outsider.uid })))
  })

  it('欄位、類型、對象、連結、發送人、時間不對都被擋；發出去就不能改，只有管理員能刪', async () => {
    const db = dbAs('admin')
    await assertFails(setDoc(doc(db, 'notifications', 'b1'), notif({ kind: 'spam' })))
    await assertFails(setDoc(doc(db, 'notifications', 'b2'), notif({ aud: [] })))
    await assertFails(setDoc(doc(db, 'notifications', 'b3'), notif({ title: '' })))
    await assertFails(setDoc(doc(db, 'notifications', 'b4'), notif({ link: 'https://evil.example' })))
    // 站內連結不能是 // 開頭（會被當成別的網站）
    await assertFails(setDoc(doc(db, 'notifications', 'b4b'), notif({ link: '//evil.example/x' })))
    await assertFails(setDoc(doc(db, 'notifications', 'b5'), notif({ by: users.officer.uid })))
    await assertFails(setDoc(doc(db, 'notifications', 'b6'), notif({ createdAt: now() })))
    await assertFails(setDoc(doc(db, 'notifications', 'b7'), notif({ extra: 1 })))
    await assertFails(setDoc(doc(db, 'notifications', 'b8'), notif({ body: 'x'.repeat(501) })))
    await seed('s1', notif())
    await assertFails(updateDoc(doc(db, 'notifications', 's1'), { title: '改掉' }))
    await assertFails(deleteDoc(doc(dbAs('officer'), 'notifications', 's1')))
    await assertSucceeds(deleteDoc(doc(db, 'notifications', 's1')))
  })

  it('每個人只讀得到寄給自己的：全部、指定自己、自己的身分、老師帳號', async () => {
    await seed('all', notif())
    await seed('toStudent', notif({ aud: [`u:${users.student.uid}`] }))
    await seed('toOfficers', notif({ aud: ['role:officer'] }))
    await seed('toStaff', notif({ aud: ['staff'] }))
    const st = dbAs('student')
    await assertSucceeds(getDoc(doc(st, 'notifications', 'all')))
    await assertSucceeds(getDoc(doc(st, 'notifications', 'toStudent')))
    await assertFails(getDoc(doc(st, 'notifications', 'toOfficers')))
    await assertSucceeds(getDoc(doc(dbAs('officer'), 'notifications', 'toOfficers')))
    await assertFails(getDoc(doc(dbAs('officer'), 'notifications', 'toStudent')))
    await assertSucceeds(getDoc(doc(dbAs('teacher'), 'notifications', 'toStaff')))
    await assertFails(getDoc(doc(dbAs('csePupil'), 'notifications', 'toStaff')))
    await assertSucceeds(getDoc(doc(dbAs('csePupil'), 'notifications', 'all')))
    await assertFails(getDoc(doc(guestDb(), 'notifications', 'all')))
    await assertFails(getDoc(doc(dbAs('outsider'), 'notifications', 'all')))
  })

  it('列出自己的通知要照自己的對象查；查別人的、不加條件都被擋（管理員可以全部列出）', async () => {
    await seed('all', notif())
    await assertSucceeds(getDocs(query(collection(dbAs('student'), 'notifications'), where('aud', 'array-contains-any', myKeys('student')))))
    await assertSucceeds(getDocs(query(collection(dbAs('teacher'), 'notifications'), where('aud', 'array-contains-any', myKeys('teacher', ['staff'])))))
    await assertFails(getDocs(query(collection(dbAs('student'), 'notifications'), where('aud', 'array-contains-any', ['role:admin']))))
    await assertFails(getDocs(query(collection(dbAs('student'), 'notifications'), where('aud', 'array-contains-any', [`u:${users.officer.uid}`]))))
    await assertFails(getDocs(collection(dbAs('student'), 'notifications')))
    await assertSucceeds(getDocs(collection(dbAs('admin'), 'notifications')))
  })

  it('已讀記在自己的帳號：時間只能是現在、清單最多 100 個；改不了別人的', async () => {
    const st = dbAs('student')
    const me = doc(st, 'users', users.student.uid)
    await assertSucceeds(updateDoc(me, { notifReadAt: serverTimestamp(), notifRead: [] }))
    await assertSucceeds(updateDoc(me, { notifRead: ['a:1', 'n:2'] }))
    await assertFails(updateDoc(me, { notifReadAt: Timestamp.fromMillis(Date.now() - 60000) }))
    await assertFails(updateDoc(me, { notifRead: Array.from({ length: 101 }, (_, i) => `n:${i}`) }))
    await assertFails(updateDoc(doc(st, 'users', users.officer.uid), { notifRead: ['n:1'] }))
  })
})

describe('不要頭像', () => {
  it('自己可以選不要頭像（none），其他奇怪的值不行', async () => {
    const me = doc(dbAs('student'), 'users', users.student.uid)
    await assertSucceeds(updateDoc(me, { photo: 'none' }))
    await assertSucceeds(updateDoc(me, { photo: '' }))
    await assertFails(updateDoc(me, { photo: 'https://evil.example/a.jpg' }))
  })
})

describe('共學筆記（notes）', () => {
  // csePupil 當成名單凍結前就登入過的另一位資訊科學生；再放一則 pupil 發的筆記給改／刪／檢舉用
  beforeEach(async () => {
    await testEnv.withSecurityRulesDisabled(async (ctx) => {
      const db = ctx.firestore()
      await setDoc(doc(db, 'users', users.csePupil.uid), {
        email: users.csePupil.token.email,
        displayName: 'csePupil',
        role: 'student',
        createdAt: joinedEarly()
      })
      await setDoc(doc(db, 'notes', 'n1'), {
        kind: 'markdown',
        title: '遞迴筆記',
        url: '',
        body: '# 遞迴\n**base case** 很重要',
        tag: '程式設計',
        authorUid: users.pupil.uid,
        authorName: 'pupil',
        createdAt: joinedEarly(),
        updatedAt: joinedEarly()
      })
    })
  })

  const note = (key, overrides = {}) => ({
    kind: 'markdown',
    title: '我的筆記',
    url: '',
    body: '內容',
    tag: '',
    authorUid: users[key].uid,
    authorName: key,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
    ...overrides
  })
  // 網站發表的方式：筆記和頻率限制同一批寫入
  function share(key, id = 'new1', overrides = {}, limitOverrides = {}) {
    const db = dbAs(key)
    const batch = writeBatch(db)
    batch.set(doc(db, 'notes', id), note(key, overrides))
    batch.set(doc(db, 'noteLimits', users[key].uid), { lastAt: serverTimestamp(), noteId: id, ...limitOverrides })
    return batch.commit()
  }

  it('資訊科成員讀得到、發得了', async () => {
    await assertSucceeds(getDoc(doc(dbAs('pupil'), 'notes', 'n1')))
    await assertSucceeds(getDocs(collection(dbAs('officer'), 'notes')))
    await assertSucceeds(share('pupil'))
    await assertSucceeds(share('csePupil', 'new2'))
    // 連結型（用科幹帳號，避免同一帳號觸發頻率限制）
    await assertSucceeds(share('officer', 'l1', { kind: 'link', url: 'https://example.com/a', body: '' }, { noteId: 'l1' }))
  })

  it('非資訊科、訪客、校外都不能讀、不能發', async () => {
    await assertFails(getDoc(doc(dbAs('student'), 'notes', 'n1'))) // 校內但不是資訊科
    await assertFails(getDoc(doc(guestDb(), 'notes', 'n1')))
    await assertFails(getDoc(doc(dbAs('outsider'), 'notes', 'n1')))
    await assertFails(getDocs(collection(dbAs('student'), 'notes')))
    await assertFails(share('student'))
    await assertFails(setDoc(doc(guestDb(), 'notes', 'g1'), note('pupil')))
  })

  it('只能發自己的；沒帶頻率限制、限制指到別則都被擋', async () => {
    await assertFails(share('pupil', 'x1', { authorUid: 'officer1' })) // 冒用別人
    await assertFails(setDoc(doc(dbAs('pupil'), 'notes', 'x2'), note('pupil'))) // 沒一起寫 noteLimits
    await assertFails(share('pupil', 'x3', {}, { noteId: 'other' })) // 限制指到別則
    await assertFails(share('pupil', 'x4', {}, { lastAt: Timestamp.fromDate(new Date('2026-01-01')) }))
  })

  it('格式檢查：連結要 https、markdown 內文不可空、兩者互斥、標題與 tag 長度', async () => {
    await assertFails(share('pupil', 'f1', { kind: 'link', url: 'http://a.b', body: '' }, { noteId: 'f1' })) // 不是 https
    await assertFails(share('pupil', 'f2', { kind: 'link', url: 'https://a.b', body: '內容' }, { noteId: 'f2' })) // 連結型帶 body
    await assertFails(share('pupil', 'f3', { kind: 'markdown', body: '', url: '' }, { noteId: 'f3' })) // 內文空
    await assertFails(share('pupil', 'f4', { kind: 'markdown', body: 'ok', url: 'https://a' }, { noteId: 'f4' })) // markdown 帶 url
    await assertFails(share('pupil', 'f5', { title: '' }, { noteId: 'f5' }))
    await assertFails(share('pupil', 'f6', { title: 'x'.repeat(101) }, { noteId: 'f6' }))
    await assertFails(share('pupil', 'f7', { tag: 'x'.repeat(21) }, { noteId: 'f7' }))
    await assertFails(share('pupil', 'f8', { kind: 'other' }, { noteId: 'f8' }))
  })

  it('作者本人能改自己的；別人（含科幹）不能改；authorUid／authorName／createdAt 不能動', async () => {
    await assertSucceeds(updateDoc(doc(dbAs('pupil'), 'notes', 'n1'), { title: '改標題', updatedAt: serverTimestamp() }))
    await assertFails(updateDoc(doc(dbAs('csePupil'), 'notes', 'n1'), { title: 'x', updatedAt: serverTimestamp() }))
    await assertFails(updateDoc(doc(dbAs('officer'), 'notes', 'n1'), { title: 'x', updatedAt: serverTimestamp() }))
    await assertFails(updateDoc(doc(dbAs('pupil'), 'notes', 'n1'), { authorUid: 'csepupil1', updatedAt: serverTimestamp() }))
    await assertFails(updateDoc(doc(dbAs('pupil'), 'notes', 'n1'), { authorName: '別人', updatedAt: serverTimestamp() }))
    await assertFails(updateDoc(doc(dbAs('pupil'), 'notes', 'n1'), { createdAt: serverTimestamp(), updatedAt: serverTimestamp() }))
  })

  it('作者刪自己的；科幹能下架任何一則；其他成員不能刪別人的', async () => {
    await assertFails(deleteDoc(doc(dbAs('csePupil'), 'notes', 'n1'))) // 不是作者也不是科幹
    await assertFails(deleteDoc(doc(dbAs('student'), 'notes', 'n1'))) // 非資訊科
    await assertSucceeds(deleteDoc(doc(dbAs('officer'), 'notes', 'n1'))) // 科幹下架
  })

  it('作者本人可以刪自己的', async () => {
    await assertSucceeds(deleteDoc(doc(dbAs('pupil'), 'notes', 'n1')))
  })

  it('同一個帳號 30 秒內不能再發；超過可以', async () => {
    await assertSucceeds(share('pupil', 'a1', {}, { noteId: 'a1' }))
    await assertFails(share('pupil', 'a2', {}, { noteId: 'a2' }))
    await testEnv.withSecurityRulesDisabled((ctx) =>
      setDoc(doc(ctx.firestore(), 'noteLimits', users.pupil.uid), { lastAt: Timestamp.fromMillis(Date.now() - 31000), noteId: 'a1' })
    )
    await assertSucceeds(share('pupil', 'a3', {}, { noteId: 'a3' }))
  })

  describe('檢舉筆記（noteReports）', () => {
    const report = (key, overrides = {}) => ({
      uid: users[key].uid,
      email: users[key].token.email,
      noteId: 'n1',
      reason: 'inappropriate',
      detail: '',
      status: 'open',
      createdAt: serverTimestamp(),
      ...overrides
    })

    const rid = (key, noteId = 'n1') => `${noteId}_${users[key].uid}`

    it('資訊科成員能檢舉；冒用別人、原因不對、非資訊科被擋', async () => {
      await assertSucceeds(setDoc(doc(dbAs('csePupil'), 'noteReports', rid('csePupil')), report('csePupil')))
      await assertFails(setDoc(doc(dbAs('pupil'), 'noteReports', rid('pupil')), report('pupil', { uid: 'officer1' })))
      await assertFails(setDoc(doc(dbAs('pupil'), 'noteReports', rid('pupil')), report('pupil', { reason: 'bad' })))
      await assertFails(setDoc(doc(dbAs('student'), 'noteReports', rid('student')), report('student'))) // 非資訊科
      await assertFails(setDoc(doc(guestDb(), 'noteReports', rid('csePupil')), report('csePupil')))
    })

    it('一個人對同一則只能檢舉一次；id 要是「筆記id_自己uid」；筆記要存在', async () => {
      await assertSucceeds(setDoc(doc(dbAs('csePupil'), 'noteReports', rid('csePupil')), report('csePupil')))
      await assertFails(setDoc(doc(dbAs('csePupil'), 'noteReports', rid('csePupil')), report('csePupil'))) // 再一次
      await assertFails(setDoc(doc(dbAs('csePupil'), 'noteReports', 'r9'), report('csePupil'))) // 任意 id
      await assertFails(setDoc(doc(dbAs('pupil'), 'noteReports', rid('csePupil')), report('pupil'))) // 用別人的 id
      await assertFails(setDoc(doc(dbAs('pupil'), 'noteReports', rid('pupil', 'nope')), report('pupil', { noteId: 'nope' }))) // 不存在
      await assertFails(setDoc(doc(dbAs('pupil'), 'noteReports', rid('pupil', 'a-b')), report('pupil', { noteId: 'a-b' })))
      await assertFails(setDoc(doc(dbAs('pupil'), 'noteReports', rid('pupil')), report('pupil', { extra: 1 })))
    })

    it('科幹讀、標已處理；admin 刪；其他人讀不到', async () => {
      await assertSucceeds(setDoc(doc(dbAs('pupil'), 'noteReports', rid('pupil')), report('pupil')))
      await assertFails(getDoc(doc(dbAs('csePupil'), 'noteReports', rid('pupil'))))
      await assertSucceeds(getDocs(collection(dbAs('officer'), 'noteReports')))
      await assertSucceeds(updateDoc(doc(dbAs('officer'), 'noteReports', rid('pupil')), { status: 'done' }))
      await assertFails(updateDoc(doc(dbAs('officer'), 'noteReports', rid('pupil')), { detail: '改掉' }))
      await assertFails(deleteDoc(doc(dbAs('officer'), 'noteReports', rid('pupil'))))
      await assertSucceeds(deleteDoc(doc(dbAs('admin'), 'noteReports', rid('pupil'))))
    })

    it('沒有「共學筆記」權限的科幹不能讀檢舉、不能下架', async () => {
      await assertSucceeds(setDoc(doc(dbAs('pupil'), 'noteReports', rid('pupil')), report('pupil')))
      await testEnv.withSecurityRulesDisabled((ctx) =>
        updateDoc(doc(ctx.firestore(), 'users', users.officer.uid), { perms: ['events'] })
      )
      await assertFails(getDocs(collection(dbAs('officer'), 'noteReports')))
      await assertFails(updateDoc(doc(dbAs('officer'), 'noteReports', rid('pupil')), { status: 'done' }))
      await assertFails(deleteDoc(doc(dbAs('officer'), 'notes', 'n1')))
      await testEnv.withSecurityRulesDisabled((ctx) =>
        updateDoc(doc(ctx.firestore(), 'users', users.officer.uid), { perms: ['notes'] })
      )
      await assertSucceeds(deleteDoc(doc(dbAs('officer'), 'notes', 'n1')))
    })
  })

  it('顯示的名字只能用自己的，不能冒用別人', async () => {
    await assertFails(share('pupil', 'm1', { authorName: '科學會管理員' }, { noteId: 'm1' }))
    await assertSucceeds(share('pupil', 'm2', { authorName: users.pupil.token.email }, { noteId: 'm2' }))
  })

  it('noteLimits 不能刪（不能重設頻率限制）', async () => {
    await assertSucceeds(share('pupil', 'd1', {}, { noteId: 'd1' }))
    await assertFails(deleteDoc(doc(dbAs('pupil'), 'noteLimits', users.pupil.uid)))
  })
})

describe('想對科學會說的話（councilMessages）', () => {
  const msg = (overrides = {}) => ({ name: 'pupil', anon: false, text: '想要多辦程式競賽', status: 'open', createdAt: serverTimestamp(), ...overrides })
  // 網站送出的方式：留言、頻率限制（不具名時再加 councilMessageOwners）同一批寫入
  function send(key, id, { anon = false, withUid, owner = users[key].uid, ownerDoc = anon, ...overrides } = {}) {
    const db = dbAs(key)
    const batch = writeBatch(db)
    const uid = withUid ?? !anon
    batch.set(doc(db, 'councilMessages', id), msg({ anon, name: anon ? '' : 'pupil', ...(uid ? { uid: users[key].uid } : {}), ...overrides }))
    if (ownerDoc) batch.set(doc(db, 'councilMessageOwners', id), { uid: owner })
    batch.set(doc(db, 'councilMessageLimits', users[key].uid), { lastAt: serverTimestamp(), msgId: id })
    return batch.commit()
  }

  it('具名留言：uid 一定是自己', async () => {
    await assertSucceeds(send('pupil', 'm1'))
    await assertFails(send('student', 'm2', { uid: 'pupil1' }))
  })

  it('不具名留言：訊息裡不能有 uid，擁有者只存在管理員才讀得到的 councilMessageOwners', async () => {
    await assertFails(send('pupil', 'm1', { anon: true, withUid: true }))
    await assertFails(send('pupil', 'm1', { anon: true, ownerDoc: false }))
    await assertFails(send('pupil', 'm1', { anon: true, owner: 'student1' }))
    await assertSucceeds(send('pupil', 'm1', { anon: true }))
    await assertSucceeds(getDoc(doc(dbAs('officer'), 'councilMessages', 'm1')))
    await assertFails(getDoc(doc(dbAs('officer'), 'councilMessageOwners', 'm1')))
    await assertFails(getDocs(collection(dbAs('officer'), 'councilMessageOwners')))
    await assertFails(getDoc(doc(dbAs('pupil'), 'councilMessageOwners', 'm1')))
    await assertSucceeds(getDoc(doc(dbAs('admin'), 'councilMessageOwners', 'm1')))
  })

  it('具名留言不能另外寫 councilMessageOwners；也不能替已經存在的留言補寫', async () => {
    await assertFails(send('pupil', 'm1', { ownerDoc: true }))
    await assertSucceeds(send('pupil', 'm2', { anon: true }))
    await assertFails(setDoc(doc(dbAs('student'), 'councilMessageOwners', 'm2'), { uid: 'student1' }))
  })
})

describe('細分科幹權限、操作紀錄、清除帳號、限時封鎖（2026-12-19）', () => {
  const ev = () => ({ title: '活動', type: 'activity', start: now() })
  const setPerms = (perms) =>
    testEnv.withSecurityRulesDisabled((ctx) => updateDoc(doc(ctx.firestore(), 'users', users.officer.uid), { perms }))

  it('沒有 perms 的科幹照舊全部都能改；有 perms 的只能改清單裡的分頁', async () => {
    await assertSucceeds(setDoc(doc(dbAs('officer'), 'events', 'e2'), ev()))
    await setPerms(['announcements'])
    await assertFails(setDoc(doc(dbAs('officer'), 'events', 'e3'), ev()))
    await assertFails(deleteDoc(doc(dbAs('officer'), 'events', 'e1')))
    await assertSucceeds(setDoc(doc(dbAs('officer'), 'announcements', 'a2'), announcement()))
    await setPerms([])
    await assertFails(setDoc(doc(dbAs('officer'), 'announcements', 'a3'), announcement()))
    // 管理員不受 perms 影響
    await assertSucceeds(setDoc(doc(dbAs('admin'), 'events', 'e4'), ev()))
  })

  it('只有管理員能改別人的 perms 和備註；科幹不能改自己的 perms；perms 只能是分頁代碼', async () => {
    const ref = (db) => doc(db, 'users', users.officer.uid)
    await assertSucceeds(updateDoc(ref(dbAs('admin')), { perms: ['events', 'fees'] }))
    await assertFails(updateDoc(ref(dbAs('admin')), { perms: ['control'] }))
    // 備註不能寫在 users（本人讀得到），要放 adminNotes
    await assertFails(updateDoc(ref(dbAs('admin')), { adminNote: '負責行事曆' }))
    // 還留著舊 adminNote 的人：照樣能改身分，也能把舊欄位刪掉
    await testEnv.withSecurityRulesDisabled((ctx) => updateDoc(ref(ctx.firestore()), { adminNote: '舊備註' }))
    await assertSucceeds(updateDoc(ref(dbAs('admin')), { role: 'student' }))
    await assertFails(updateDoc(ref(dbAs('admin')), { adminNote: '改舊備註' }))
    await assertSucceeds(updateDoc(ref(dbAs('admin')), { adminNote: deleteField(), role: 'officer' }))
    await assertFails(updateDoc(ref(dbAs('officer')), { perms: ['events', 'fees', 'announcements'] }))
    await assertFails(updateDoc(ref(dbAs('officer')), { adminNote: '我自己寫' }))
    await assertFails(updateDoc(doc(dbAs('admin'), 'users', users.admin.uid), { perms: [] }))
  })

  it('管理員備註放在 adminNotes：只有管理員讀寫，本人和科幹讀不到', async () => {
    const note = (o = {}) => ({ note: '負責行事曆', by: users.admin.uid, at: serverTimestamp(), ...o })
    await assertSucceeds(setDoc(doc(dbAs('admin'), 'adminNotes', users.officer.uid), note()))
    await assertFails(setDoc(doc(dbAs('admin'), 'adminNotes', users.student.uid), note({ note: 'x'.repeat(301) })))
    await assertFails(setDoc(doc(dbAs('admin'), 'adminNotes', users.student.uid), note({ by: users.officer.uid })))
    await assertFails(setDoc(doc(dbAs('officer'), 'adminNotes', users.student.uid), note({ by: users.officer.uid })))
    await assertFails(getDoc(doc(dbAs('officer'), 'adminNotes', users.officer.uid)))
    await assertFails(getDocs(collection(dbAs('officer'), 'adminNotes')))
    await assertSucceeds(getDocs(collection(dbAs('admin'), 'adminNotes')))
    await assertSucceeds(deleteDoc(doc(dbAs('admin'), 'adminNotes', users.officer.uid)))
  })

  it('自己只能把 lastSeen 寫成伺服器時間', async () => {
    const ref = doc(dbAs('student'), 'users', users.student.uid)
    await assertSucceeds(updateDoc(ref, { lastSeen: serverTimestamp() }))
    await assertFails(updateDoc(ref, { lastSeen: Timestamp.fromMillis(Date.now() - 60000) }))
  })

  it('只有管理員能清除別人的帳號資料（含彩蛋紀錄），不能刪自己', async () => {
    await testEnv.withSecurityRulesDisabled((ctx) => setDoc(doc(ctx.firestore(), 'users', users.student.uid, 'eggs', 'snake'), { at: now() }))
    await assertFails(deleteDoc(doc(dbAs('officer'), 'users', users.student.uid)))
    await assertFails(deleteDoc(doc(dbAs('student'), 'users', users.student.uid)))
    await assertFails(deleteDoc(doc(dbAs('admin'), 'users', users.admin.uid)))
    await assertSucceeds(deleteDoc(doc(dbAs('admin'), 'users', users.student.uid, 'eggs', 'snake')))
    await assertSucceeds(deleteDoc(doc(dbAs('admin'), 'users', users.student.uid)))
  })

  it('操作紀錄：科幹以上用自己的名字記，只有管理員讀得到，不能改不能刪', async () => {
    const log = (key, o = {}) => ({ by: users[key].uid, email: users[key].token.email, action: 'event.save', target: '段考', at: serverTimestamp(), ...o })
    await assertSucceeds(setDoc(doc(dbAs('officer'), 'adminLogs', 'l1'), log('officer')))
    await assertFails(setDoc(doc(dbAs('student'), 'adminLogs', 'l2'), log('student')))
    await assertFails(setDoc(doc(dbAs('officer'), 'adminLogs', 'l3'), log('officer', { by: users.admin.uid })))
    await assertFails(setDoc(doc(dbAs('officer'), 'adminLogs', 'l4'), log('officer', { at: Timestamp.fromMillis(Date.now() - 60000) })))
    await assertFails(getDocs(collection(dbAs('officer'), 'adminLogs')))
    await assertSucceeds(getDocs(collection(dbAs('admin'), 'adminLogs')))
    await assertFails(updateDoc(doc(dbAs('admin'), 'adminLogs', 'l1'), { target: '改掉' }))
    await assertFails(deleteDoc(doc(dbAs('admin'), 'adminLogs', 'l1')))
  })

  it('限時封鎖：until 要在未來、只能配 banned；到期後自動當成一般狀態', async () => {
    const acc = (o) => ({ state: 'banned', email: users.student.token.email, note: '', by: users.admin.uid, at: serverTimestamp(), ...o })
    const ref = doc(dbAs('admin'), 'access', users.student.uid)
    await assertSucceeds(setDoc(ref, acc({ until: Timestamp.fromMillis(Date.now() + 86400000) })))
    await assertFails(setDoc(ref, acc({ until: Timestamp.fromMillis(Date.now() - 1000) })))
    await assertFails(setDoc(ref, acc({ state: 'allowed', until: Timestamp.fromMillis(Date.now() + 86400000) })))
    // 封鎖中：讀不到校內公告
    await assertFails(getDoc(doc(dbAs('student'), 'announcements', 'school1')))
    // 到期了：照一般規則
    await testEnv.withSecurityRulesDisabled((ctx) =>
      setDoc(doc(ctx.firestore(), 'access', users.student.uid), { state: 'banned', email: users.student.token.email, by: users.admin.uid, at: now(), until: Timestamp.fromMillis(Date.now() - 1000) })
    )
    await assertSucceeds(getDoc(doc(dbAs('student'), 'announcements', 'school1')))
  })

  it('瀏覽次數：訪客只能替今天加 1，只有管理員讀得到', async () => {
    const t = new Date(Date.now() + 8 * 3600000)
    const today = `${t.getUTCFullYear()}${String(t.getUTCMonth() + 1).padStart(2, '0')}${String(t.getUTCDate()).padStart(2, '0')}`
    await assertSucceeds(setDoc(doc(guestDb(), 'views', today), { n: 1 }))
    await assertSucceeds(updateDoc(doc(guestDb(), 'views', today), { n: 2 }))
    await assertFails(updateDoc(doc(guestDb(), 'views', today), { n: 100 }))
    await assertFails(setDoc(doc(guestDb(), 'views', '20200101'), { n: 1 }))
    await assertFails(getDoc(doc(guestDb(), 'views', today)))
    await assertFails(getDocs(collection(dbAs('officer'), 'views')))
    await assertSucceeds(getDocs(collection(dbAs('admin'), 'views')))
  })

  it('即時人數：只能寫伺服器時間和正確的登入狀態，太頻繁被擋，只有管理員能列出', async () => {
    const sid = 'abcdefgh12345678'
    await assertSucceeds(setDoc(doc(guestDb(), 'presence', sid), { at: serverTimestamp(), u: false }))
    await assertFails(setDoc(doc(guestDb(), 'presence', 'x2bcdefgh1234567'), { at: serverTimestamp(), u: true }))
    await assertFails(setDoc(doc(dbAs('student'), 'presence', 'x3bcdefgh1234567'), { at: Timestamp.fromMillis(Date.now() - 60000), u: true }))
    await assertFails(setDoc(doc(guestDb(), 'presence', sid), { at: serverTimestamp(), u: false }))
    await assertFails(getDocs(collection(dbAs('officer'), 'presence')))
    await assertSucceeds(getDocs(collection(dbAs('admin'), 'presence')))
    await assertSucceeds(deleteDoc(doc(guestDb(), 'presence', sid)))
  })
})
