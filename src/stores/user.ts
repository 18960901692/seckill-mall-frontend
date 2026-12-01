import { defineStore } from 'pinia'
import { ref } from 'vue'
import { userApi } from '@/api'
import type { UserDTO } from '@/api/types'

/**
 * 登录态完全由后端 Spring Session Cookie 决定，前端只缓存用户信息用于展示，
 * 不存 token、不做本地鉴权判断——真正拦截在后端 AuthInterceptor。
 * 用户名 admin 即管理员（后端 UserServiceImpl 规则），这里只控制菜单显隐。
 */
export const useUserStore = defineStore('user', () => {
  const user = ref<UserDTO | null>(null)
  const loading = ref(false)

  async function fetchCurrent(): Promise<boolean> {
    try {
      user.value = await userApi.current()
      return true
    } catch {
      user.value = null
      return false
    }
  }

  async function login(username: string, password: string): Promise<void> {
    loading.value = true
    try {
      user.value = await userApi.login(username, password)
    } finally {
      loading.value = false
    }
  }

  async function register(username: string, password: string): Promise<void> {
    loading.value = true
    try {
      await userApi.register(username, password)
    } finally {
      loading.value = false
    }
  }

  async function logout(): Promise<void> {
    await userApi.logout()
    user.value = null
  }

  const isLoggedIn = () => user.value !== null
  const isAdmin = () => user.value?.username === 'admin'

  return { user, loading, fetchCurrent, login, register, logout, isLoggedIn, isAdmin }
})
