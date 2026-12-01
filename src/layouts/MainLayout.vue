<script setup lang="ts">
import { computed } from 'vue'
import { useRouter } from 'vue-router'
import { ElMessage, ElMessageBox } from 'element-plus'
import { useUserStore } from '@/stores/user'

const router = useRouter()
const store = useUserStore()

const navItems = computed(() => {
  const items = [
    { path: '/products', label: '秒杀商品', icon: '⚡' },
    { path: '/orders', label: '我的订单', icon: '📋' },
    { path: '/rank', label: '排行榜', icon: '🏆' },
    { path: '/answer', label: '答题', icon: '✏️' },
  ]
  // UserDTO 无 isAdmin 字段，只能 username === 'admin' 软判断；真权限由后端 @RequireAdmin 兜底
  if (store.isAdmin()) {
    items.push({ path: '/admin', label: '管理后台', icon: '⚙️' })
  }
  return items
})

const activePath = computed(() => router.currentRoute.value.path)

async function handleLogout() {
  try {
    await ElMessageBox.confirm('确认退出登录？', '提示', { type: 'warning' })
    await store.logout()
    ElMessage.success('已退出')
    router.push('/login')
  } catch {
    // 用户取消，不做处理
  }
}
</script>

<template>
  <el-container class="layout">
    <el-header class="header">
      <div class="header-inner">
        <!-- 品牌 -->
        <div class="brand" @click="router.push('/products')">
          <span class="logo-mark">⚡</span>
          <span class="brand-name">秒杀商城</span>
        </div>

        <!-- 导航 -->
        <nav class="nav">
          <a
            v-for="item in navItems"
            :key="item.path"
            class="nav-item"
            :class="{ active: activePath === item.path }"
            @click="router.push(item.path)"
          >
            <span class="nav-icon">{{ item.icon }}</span>
            {{ item.label }}
          </a>
        </nav>

        <!-- 用户区 -->
        <div class="user-area">
          <div class="avatar">{{ (store.user?.username || '?').charAt(0).toUpperCase() }}</div>
          <span class="username">{{ store.user?.username }}</span>
          <el-button class="logout-btn" size="small" plain @click="handleLogout">退出</el-button>
        </div>
      </div>
    </el-header>

    <el-main class="main">
      <router-view />
    </el-main>
  </el-container>
</template>

<style scoped>
.layout {
  min-height: 100vh;
  background: var(--page-bg);
}

.header {
  height: 68px;
  padding: 0;
  background: var(--brand-dark);
  box-shadow: 0 2px 20px rgba(28, 31, 43, 0.18);
  position: sticky;
  top: 0;
  z-index: 100;
}

.header-inner {
  max-width: 1180px;
  height: 100%;
  margin: 0 auto;
  padding: 0 24px;
  display: flex;
  align-items: center;
  gap: 32px;
}

/* 品牌 */
.brand {
  display: flex;
  align-items: center;
  gap: 10px;
  cursor: pointer;
  flex-shrink: 0;
  user-select: none;
}

.logo-mark {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 34px;
  height: 34px;
  border-radius: 9px;
  background: var(--brand-gradient);
  font-size: 17px;
  box-shadow: 0 3px 12px rgba(255, 92, 56, 0.45);
}

.brand-name {
  font-size: 18px;
  font-weight: 700;
  color: #fff;
  letter-spacing: 1px;
}

/* 导航 */
.nav {
  display: flex;
  align-items: center;
  gap: 4px;
  flex: 1;
  height: 100%;
}

.nav-item {
  display: flex;
  align-items: center;
  gap: 6px;
  height: 100%;
  padding: 0 16px;
  color: rgba(255, 255, 255, 0.66);
  font-size: 14px;
  font-weight: 500;
  cursor: pointer;
  position: relative;
  transition: color 0.2s;
  white-space: nowrap;
}

.nav-item:hover {
  color: #fff;
}

.nav-item.active {
  color: #fff;
  font-weight: 600;
}

.nav-item.active::after {
  content: '';
  position: absolute;
  bottom: 0;
  left: 16px;
  right: 16px;
  height: 3px;
  border-radius: 3px 3px 0 0;
  background: var(--brand-gradient);
}

.nav-icon {
  font-size: 15px;
}

/* 用户区 */
.user-area {
  display: flex;
  align-items: center;
  gap: 10px;
  flex-shrink: 0;
}

.avatar {
  width: 32px;
  height: 32px;
  border-radius: 50%;
  display: flex;
  align-items: center;
  justify-content: center;
  background: linear-gradient(135deg, #ff8a3d, #f5412d);
  color: #fff;
  font-size: 14px;
  font-weight: 700;
}

.username {
  color: #fff;
  font-size: 13px;
  font-weight: 500;
}

.logout-btn {
  --el-button-bg-color: transparent;
  --el-button-text-color: rgba(255, 255, 255, 0.8);
  --el-button-border-color: rgba(255, 255, 255, 0.25);
  --el-button-hover-bg-color: rgba(255, 255, 255, 0.1);
  --el-button-hover-text-color: #fff;
  --el-button-hover-border-color: rgba(255, 255, 255, 0.5);
  margin-left: 4px;
}

.main {
  padding: 0;
}

@media (max-width: 760px) {
  .header-inner {
    gap: 12px;
    padding: 0 16px;
  }
  .brand-name,
  .username,
  .nav-icon {
    display: none;
  }
  .nav-item {
    padding: 0 10px;
    font-size: 13px;
  }
  .nav-item.active::after {
    left: 10px;
    right: 10px;
  }
}
</style>
