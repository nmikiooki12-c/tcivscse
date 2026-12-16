// 登入、登出的過場：登出先確認，確認後蓋一層「已登出」再真的登出；登入成功後蓋一層「歡迎回來」。
// 畫面在 src/components/AuthTransition.vue（App.vue 放一個）。
import { reactive } from 'vue'
import { signOut } from '@/stores/auth'

export const authFx = reactive({ confirm: false, show: '' }) // show: '' | 'in' | 'out'
const wait = (ms) => new Promise((r) => setTimeout(r, ms))
let timer = 0

/** 使用者按「登出」：先問一次 */
export function askLogout() {
  authFx.confirm = true
}

export async function confirmLogout() {
  authFx.confirm = false
  clearTimeout(timer)
  authFx.show = 'out'
  await wait(360) // 蓋住畫面之後才登出，換掉內容的那一下不會被看到
  try {
    await signOut()
  } finally {
    await wait(900)
    if (authFx.show === 'out') authFx.show = ''
  }
}

export function playWelcome() {
  clearTimeout(timer)
  authFx.show = 'in'
  timer = setTimeout(() => authFx.show === 'in' && (authFx.show = ''), 1300)
}

export function hideFx() {
  clearTimeout(timer)
  authFx.show = ''
}
