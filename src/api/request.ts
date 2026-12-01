import axios, { type AxiosError, type AxiosRequestConfig, type AxiosResponse } from 'axios'
import { ElMessage } from 'element-plus'

// 响应拦截器会把 AxiosResponse 拆成 body 返回，故覆盖实例签名，
// 让调用方直接拿到 T（业务体），避免 res.data.data 这种错误写法。
type RequestConfig = AxiosRequestConfig & { skipAuthRedirect?: boolean }

interface RequestInstance {
  get<T>(url: string, config?: RequestConfig): Promise<T>
  post<T>(url: string, data?: unknown, config?: RequestConfig): Promise<T>
  delete<T>(url: string, config?: RequestConfig): Promise<T>
}

// 探测登录态时未登录是预期结果，不该弹窗跳登录
export const SKIP_401_REDIRECT = { skipAuthRedirect: true } as const

/**
 * 统一请求封装。三件事必须讲清楚：
 * 1. withCredentials: true —— 后端用 Spring Session Cookie 认证，
 *    不是 JWT，浏览器必须带上 Cookie；开发期靠 Vite proxy 同源转发，生产靠 Nginx 同域。
 * 2. HTTP 状态码与业务码是两套：未登录=HTTP 401（拦截器直接写），限流=HTTP 429，
 *    业务失败（售罄/重复下单等）=HTTP 200 + body.code=1001/1002/1003。
 *    所以两边都要判断，只看 status 会把"售罄"当成功。
 * 3. code !== 200 统一抛出 Error，由调用方 catch 或走 message 提示。
 */
const request = axios.create({
  baseURL: '/api',
  timeout: 15000,
  withCredentials: true,
})

// 401 跳登录时避免重复弹窗/重复跳转
let redirecting = false

function redirectToLogin(): void {
  if (redirecting) return
  redirecting = true
  ElMessage.warning('登录已失效，请重新登录')
  // 用 location.href 而非 router.push：401 可能在任意组件/任意时刻发生
  const current = window.location.pathname
  if (current !== '/login') {
    window.location.href = `/login?redirect=${encodeURIComponent(current)}`
  }
  window.setTimeout(() => { redirecting = false }, 1000)
}

request.interceptors.response.use(
  (response) => {
    const body = response.data as { code?: number; message?: string }
    // 后端业务失败是 HTTP 200 + code != 200，这里才是真正的错误分支
    if (body && typeof body === 'object' && body.code !== undefined && body.code !== 200) {
      return Promise.reject(new Error(body.message || '请求失败'))
    }
    // 成功时拆出 data，让调用方直接拿到业务对象，不用写 res.data.data
    return response.data.data
  },
  (error: AxiosError<{ code?: number; message?: string }>) => {
    const status = error.response?.status
    const msg = error.response?.data?.message
    if (status === 401) {
      if (!(error.config as RequestConfig | undefined)?.skipAuthRedirect) {
        redirectToLogin()
      }
    } else if (status === 429) {
      ElMessage.warning('请求过于频繁，请稍后再试')
    } else if (status === 403) {
      ElMessage.error('无权限操作')
    } else if (msg) {
      ElMessage.error(msg)
    } else {
      ElMessage.error('网络异常，请检查后端服务是否已启动')
    }
    return Promise.reject(error)
  },
)

export default request as RequestInstance

// 拦截器成功后返回的是 body，AxiosResponse 仅用于类型标注内部
export type RawResponse<T> = AxiosResponse<T>
