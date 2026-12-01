import { createRouter, createWebHistory, type RouteRecordRaw } from 'vue-router'
import { useUserStore } from '@/stores/user'

const routes: RouteRecordRaw[] = [
  {
    path: '/login',
    name: 'Login',
    component: () => import('@/views/LoginView.vue'),
    meta: { public: true },
  },
  {
    path: '/',
    component: () => import('@/layouts/MainLayout.vue'),
    children: [
      { path: '', redirect: '/products' },
      {
        path: 'products',
        name: 'Products',
        component: () => import('@/views/ProductsView.vue'),
        meta: { title: '秒杀商品' },
      },
      {
        path: 'product/:id',
        name: 'ProductDetail',
        component: () => import('@/views/ProductDetailView.vue'),
        meta: { title: '商品详情' },
      },
      {
        path: 'pay/:orderNo',
        name: 'Pay',
        component: () => import('@/views/PayView.vue'),
        meta: { title: '收银台' },
      },
      {
        path: 'orders',
        name: 'Orders',
        component: () => import('@/views/OrdersView.vue'),
        meta: { title: '我的订单' },
      },
      {
        path: 'rank',
        name: 'Rank',
        component: () => import('@/views/RankView.vue'),
        meta: { title: '排行榜' },
      },
      {
        path: 'answer',
        name: 'Answer',
        component: () => import('@/views/AnswerView.vue'),
        meta: { title: '答题' },
      },
      {
        path: 'admin',
        name: 'Admin',
        component: () => import('@/views/AdminView.vue'),
        meta: { title: '管理后台', requiresAdmin: true },
      },
    ],
  },
]

const router = createRouter({
  history: createWebHistory(),
  routes,
})

/**
 * 路由守卫只做"体验优化"：没拿到用户信息就先去 /api/user/current 探一次。
 * 真正的鉴权在后端 AuthInterceptor（HTTP 401）与 @RequireAdmin（HTTP 403），
 * 前端不做最终判断。
 * 这样刷新页面时登录态不会丢失，也不用每个页面自己处理 401。
 */
router.beforeEach(async (to) => {
  const store = useUserStore()
  if (to.meta.public) return true

  if (!store.isLoggedIn()) {
    const ok = await store.fetchCurrent()
    if (!ok) {
      return { path: '/login', query: { redirect: to.fullPath } }
    }
  }

  // 管理页：前端软判断，仅控制体验（后端 @RequireAdmin 才是真拦截）
  if (to.meta.requiresAdmin && !store.isAdmin()) {
    return { path: '/products' }
  }
  return true
})

export default router
