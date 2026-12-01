<script setup lang="ts">
import { ref } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { ElMessage } from 'element-plus'
import { useUserStore } from '@/stores/user'

const route = useRoute()
const router = useRouter()
const store = useUserStore()

const username = ref('')
const password = ref('')
const isRegister = ref(false)

async function handleSubmit() {
  if (!username.value || !password.value) {
    ElMessage.warning('请输入用户名和密码')
    return
  }
  try {
    if (isRegister.value) {
      await store.register(username.value, password.value)
      ElMessage.success('注册成功，请登录')
      isRegister.value = false
      return
    }
    await store.login(username.value, password.value)
    ElMessage.success('登录成功')
    const redirect = route.query.redirect as string | undefined
    router.push(redirect || '/products')
  } catch (e) {
    // request 拦截器已弹出后端 message，这里只阻止未捕获异常
    console.warn('登录失败', e)
  }
}
</script>

<template>
  <div class="auth-page">
    <div class="auth-shell">
      <!-- 左侧品牌展示 -->
      <div class="brand-panel">
        <div class="brand-glow glow-1"></div>
        <div class="brand-glow glow-2"></div>
        <div class="brand-content">
          <div class="logo">
            <span class="logo-mark">⚡</span>
            <span class="logo-text">秒杀商城</span>
          </div>
          <h1 class="brand-title">抢购<br /><span>就在此刻</span></h1>
          <p class="brand-desc">
            高并发秒杀系统实战 · Redis 实时库存 · 分布式会话<br />
            下单、支付、答题积分，完整链路一站式体验
          </p>
          <div class="feature-list">
            <div class="feature-item"><span class="dot"></span>Redis 三级缓存 · 布隆防穿透</div>
            <div class="feature-item"><span class="dot"></span>Redisson 分布式锁 · 库存不超卖</div>
            <div class="feature-item"><span class="dot"></span>RabbitMQ 延时队列 · 订单自动释放</div>
          </div>
        </div>
        <div class="brand-footer">SECKILL MALL · 高并发场景解决方案</div>
      </div>

      <!-- 右侧表单 -->
      <div class="form-panel">
        <div class="form-wrapper">
          <div class="form-head">
            <h2>{{ isRegister ? '创建账号' : '欢迎回来' }}</h2>
            <p>{{ isRegister ? '注册一个账号，开启秒杀之旅' : '登录后即可参与秒杀抢购' }}</p>
          </div>

          <el-form class="auth-form" label-width="64px" @submit.prevent="handleSubmit">
            <el-form-item label="用户名">
              <el-input
                v-model="username"
                size="large"
                autocomplete="username"
                placeholder="请输入用户名"
                prefix-icon="User"
              />
            </el-form-item>
            <el-form-item label="密码">
              <el-input
                v-model="password"
                type="password"
                size="large"
                autocomplete="current-password"
                show-password
                placeholder="请输入密码"
                prefix-icon="Lock"
                @keyup.enter="handleSubmit"
              />
            </el-form-item>
            <el-button
              class="submit-btn"
              size="large"
              :loading="store.loading"
              @click="handleSubmit"
            >
              {{ isRegister ? '注 册' : '登 录' }}
            </el-button>
          </el-form>

          <div class="switch-line">
            <span>{{ isRegister ? '已有账号？' : '还没有账号？' }}</span>
            <el-link type="primary" :underline="false" @click="isRegister = !isRegister">
              {{ isRegister ? '立即登录' : '免费注册' }}
            </el-link>
          </div>
        </div>
      </div>
    </div>
  </div>
</template>

<style scoped>
.auth-page {
  min-height: 100vh;
  display: flex;
  align-items: center;
  justify-content: center;
  padding: 32px;
  background: #eef0f4;
}

.auth-shell {
  display: flex;
  width: min(940px, 100%);
  min-height: 560px;
  background: #fff;
  border-radius: 22px;
  overflow: hidden;
  box-shadow: 0 24px 64px rgba(28, 31, 43, 0.14), 0 4px 16px rgba(0, 0, 0, 0.05);
}

/* ---------- 左侧品牌区 ---------- */
.brand-panel {
  position: relative;
  flex: 1 1 52%;
  padding: 48px 44px;
  background: linear-gradient(150deg, #2b2135 0%, #1c1f2b 55%, #2a1a24 100%);
  color: #fff;
  overflow: hidden;
  display: flex;
  flex-direction: column;
}

.brand-glow {
  position: absolute;
  border-radius: 50%;
  filter: blur(60px);
  opacity: 0.55;
  pointer-events: none;
}

.glow-1 {
  width: 320px;
  height: 320px;
  top: -90px;
  right: -100px;
  background: radial-gradient(circle, #ff6b35, transparent 70%);
}

.glow-2 {
  width: 260px;
  height: 260px;
  bottom: -80px;
  left: -60px;
  background: radial-gradient(circle, #f5412d, transparent 70%);
  opacity: 0.4;
}

.brand-content {
  position: relative;
  z-index: 1;
  flex: 1;
}

.logo {
  display: flex;
  align-items: center;
  gap: 10px;
  margin-bottom: 56px;
}

.logo-mark {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 36px;
  height: 36px;
  border-radius: 10px;
  background: var(--brand-gradient);
  font-size: 18px;
  box-shadow: 0 4px 14px rgba(255, 92, 56, 0.5);
}

.logo-text {
  font-size: 19px;
  font-weight: 700;
  letter-spacing: 1px;
}

.brand-title {
  margin: 0 0 20px;
  font-size: 44px;
  line-height: 1.18;
  font-weight: 800;
  letter-spacing: 1px;
}

.brand-title span {
  background: linear-gradient(90deg, #ff9a5a, #ff5c38);
  -webkit-background-clip: text;
  background-clip: text;
  -webkit-text-fill-color: transparent;
}

.brand-desc {
  margin: 0 0 32px;
  font-size: 13.5px;
  line-height: 1.9;
  color: rgba(255, 255, 255, 0.62);
}

.feature-list {
  display: flex;
  flex-direction: column;
  gap: 13px;
}

.feature-item {
  display: flex;
  align-items: center;
  gap: 10px;
  font-size: 13px;
  color: rgba(255, 255, 255, 0.82);
}

.dot {
  width: 6px;
  height: 6px;
  border-radius: 50%;
  background: var(--brand-orange);
  box-shadow: 0 0 0 4px rgba(255, 107, 53, 0.16);
  flex-shrink: 0;
}

.brand-footer {
  position: relative;
  z-index: 1;
  margin-top: 32px;
  font-size: 11px;
  letter-spacing: 1.5px;
  color: rgba(255, 255, 255, 0.3);
}

/* ---------- 右侧表单区 ---------- */
.form-panel {
  flex: 1 1 48%;
  display: flex;
  align-items: center;
  justify-content: center;
  padding: 48px 40px;
}

.form-wrapper {
  width: 100%;
  max-width: 320px;
}

.form-head {
  margin-bottom: 32px;
}

.form-head h2 {
  margin: 0 0 8px;
  font-size: 28px;
  font-weight: 700;
  color: var(--text-strong);
}

.form-head p {
  margin: 0;
  font-size: 13px;
  color: var(--text-muted);
}

.auth-form :deep(.el-form-item__label) {
  font-weight: 600;
  color: #4a5160;
}

.auth-form :deep(.el-input__wrapper) {
  border-radius: 10px;
  box-shadow: 0 0 0 1px #e2e5eb inset;
  padding: 4px 12px;
}

.auth-form :deep(.el-input__wrapper:hover) {
  box-shadow: 0 0 0 1px #ffab8c inset;
}

.auth-form :deep(.el-input__wrapper.is-focus) {
  box-shadow: 0 0 0 1px var(--el-color-primary) inset !important;
}

.submit-btn {
  width: 100%;
  height: 46px;
  margin-top: 8px;
  border: none;
  background: var(--brand-gradient);
  color: #fff;
  font-size: 15px;
  font-weight: 600;
  letter-spacing: 4px;
  border-radius: 10px;
  box-shadow: 0 8px 20px rgba(245, 65, 45, 0.28);
  transition: transform 0.2s, box-shadow 0.2s;
}

.submit-btn:hover {
  transform: translateY(-2px);
  box-shadow: 0 12px 26px rgba(245, 65, 45, 0.38);
  background: var(--brand-gradient);
  color: #fff;
}

.switch-line {
  margin-top: 24px;
  text-align: center;
  font-size: 13px;
  color: var(--text-muted);
}

.switch-line .el-link {
  margin-left: 4px;
  font-weight: 600;
}

@media (max-width: 760px) {
  .auth-shell {
    flex-direction: column;
    min-height: auto;
  }
  .brand-panel {
    padding: 32px;
  }
  .logo {
    margin-bottom: 28px;
  }
  .brand-title {
    font-size: 34px;
  }
  .feature-list,
  .brand-footer {
    display: none;
  }
  .form-panel {
    padding: 32px 28px;
  }
}
</style>
