import { reactive, computed } from 'vue'

// 第一階段的假登入狀態，第二階段改成 Firebase Authentication。
// 這裡的檢查只影響畫面，真正的權限一律由 firestore.rules 決定。
const state = reactive({
  user: null, // { uid, email, displayName }
  role: null // 'student' | 'officer' | 'admin'；未登入為 null
})

const RANK = { student: 1, officer: 2, admin: 3 }

export function hasRole(min) {
  return (RANK[state.role] ?? 0) >= (RANK[min] ?? 99)
}

export function useAuth() {
  return {
    state,
    isSignedIn: computed(() => !!state.user),
    isSchoolMember: computed(() => hasRole('student')),
    isOfficer: computed(() => hasRole('officer')),
    isAdmin: computed(() => hasRole('admin'))
  }
}
