<script setup lang="ts">
import { onBeforeUnmount, onMounted, ref } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { ElMessage } from 'element-plus'
import QRCode from 'qrcode'
import { payApi } from '@/api'
import type { PrepayResult } from '@/api/types'

const route = useRoute()
const router = useRouter()
const orderNo = String(route.params.orderNo)

const prepay = ref<PrepayResult | null>(null)
const qrDataUrl = ref('')
const loading = ref(true)
const paying = ref(false)
const paid = ref(false)
const closed = ref(false)
const errorMsg = ref('')
const countdown = ref(300) // 演示倒计时 5 分钟（二维码本身有效期 2 小时）

let timer: ReturnType<typeof setInterval> | null = null
let poll: ReturnType<typeof setInterval> | null = null

const mmss = () => {
  const m = Math.floor(countdown.value / 60)
  const s = countdown.value % 60
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`
}

// 进入收银台先预检：后端密钥/证书未配置时直接给出明确指引，而不是等 precreate 报 SDK 错
async function checkConfigured() {
  try {
    return await payApi.configured()
  } catch {
    // 预检本身失败不阻塞流程，让 precreate 的错误信息兜底
    return true
  }
}

async function createQr() {
  loading.value = true
  errorMsg.value = ''
  try {
    prepay.value = await payApi.precreate(orderNo)
    // qr_code 是链接串，用二维码库转成图片
    qrDataUrl.value = await QRCode.toDataURL(prepay.value.qrCode, {
      width: 220,
      margin: 1,
      color: { dark: '#1a1a1a', light: '#ffffff' },
    })
  } catch (e) {
    errorMsg.value = (e as Error).message || '创建支付订单失败'
  } finally {
    loading.value = false
  }
}

async function checkPaid(manual = false) {
  if (paid.value || closed.value) return
  paying.value = manual
  try {
    const result = await payApi.query(orderNo)
    if (result.paid) {
      paid.value = true
      stopPolling()
      ElMessage.success('支付成功！')
      setTimeout(() => router.push('/orders'), 1200)
    } else if (result.tradeStatus === 'TRADE_CLOSED') {
      // 交易关闭（超时/撤销）：停止轮询，提示重新下单
      closed.value = true
      stopPolling()
    } else if (manual) {
      ElMessage.warning('尚未收到支付结果，请确认已用沙箱版支付宝扫码')
    }
  } catch (e) {
    if (manual) ElMessage.error((e as Error).message || '查询失败')
  } finally {
    paying.value = false
  }
}

function stopPolling() {
  if (poll) {
    clearInterval(poll)
    poll = null
  }
  if (timer) {
    clearInterval(timer)
    timer = null
  }
}

onMounted(async () => {
  const ok = await checkConfigured()
  if (!ok) {
    errorMsg.value =
      '支付宝沙箱未配置：请在后端 .env 配置 ALIPAY_APP_ID / ALIPAY_PRIVATE_KEY 并放入 certs/ 三份证书后重启服务'
    loading.value = false
    return
  }
  await createQr()
  // 官方建议：等待 5 秒后轮询 alipay.trade.query，直到确切结果
  poll = setInterval(() => checkPaid(false), 5000)
  timer = setInterval(() => {
    if (countdown.value > 0) countdown.value--
    // 倒计时结束：停止轮询与计时
    if (countdown.value <= 0) {
      stopPolling()
      if (!paid.value && !closed.value) closed.value = true
    }
  }, 1000)
})

onBeforeUnmount(stopPolling)
</script>

<template>
  <div class="pay-page">
    <div class="pay-shell">
      <!-- 顶部支付宝风格 bar -->
      <div class="pay-header">
        <div class="alipay-logo">
          <span class="logo-mark">支</span>
          <span class="logo-name">支付宝</span>
          <span class="logo-sub">沙箱环境</span>
        </div>
        <div class="secure-tip">🔒 安全支付 · 沙箱虚拟交易</div>
      </div>

      <div class="pay-body">
        <!-- 左侧：扫码区 -->
        <div class="scan-panel">
          <div v-if="loading" class="qr-placeholder">正在生成二维码...</div>

          <template v-else-if="prepay && !paid && !closed">
            <div class="qr-frame">
              <img :src="qrDataUrl" alt="支付二维码" />
              <div class="qr-corner tl"></div>
              <div class="qr-corner tr"></div>
              <div class="qr-corner bl"></div>
              <div class="qr-corner br"></div>
            </div>
            <div class="scan-hint">请使用<span>沙箱版支付宝</span>扫码</div>
            <div class="countdown">二维码剩余有效时间 <strong>{{ mmss() }}</strong></div>
          </template>

          <div v-else-if="paid" class="success-box">
            <div class="success-icon">✓</div>
            <h3>支付成功</h3>
            <p>正在跳转订单列表...</p>
          </div>

          <div v-else-if="closed" class="closed-box">
            <div class="closed-icon">✕</div>
            <h3>交易已关闭</h3>
            <p>二维码超时或交易已撤销，请返回订单列表重新发起支付</p>
            <el-button class="back-btn" @click="router.push('/orders')">返回订单列表</el-button>
          </div>

          <div v-else class="error-box">
            <div class="error-icon">!</div>
            <h3>无法创建支付订单</h3>
            <p class="error-text">{{ errorMsg }}</p>
            <el-button class="retry-btn" @click="createQr">重新尝试</el-button>
          </div>
        </div>

        <!-- 右侧：订单信息 -->
        <div class="order-panel">
          <div class="order-title">订单信息</div>
          <div class="order-rows">
            <div class="order-row">
              <span class="row-label">订单号</span>
              <span class="row-value mono">{{ orderNo }}</span>
            </div>
            <div class="order-row amount-row">
              <span class="row-label">付款金额</span>
              <span class="pay-amount"><small>¥</small>{{ prepay?.amount ?? '--' }}</span>
            </div>
            <div class="order-row">
              <span class="row-label">支付方式</span>
              <span class="row-value">支付宝沙箱 · 余额支付</span>
            </div>
            <div class="order-row">
              <span class="row-label">商品</span>
              <span class="row-value">秒杀商城商品</span>
            </div>
          </div>

          <el-button
            class="confirm-btn"
            size="large"
            :loading="paying"
            :disabled="!prepay || paid"
            @click="checkPaid(true)"
          >
            {{ paid ? '支付已完成' : '我已完成支付，查询订单' }}
          </el-button>

          <div class="guide-box">
            <div class="guide-title">📱 沙箱付款指引</div>
            <ol>
              <li>用 <strong>Android</strong> 手机安装沙箱版支付宝 App</li>
              <li>用沙箱买家账号登录（余额不足可在沙箱页面充值）</li>
              <li>扫左侧二维码，支付密码固定 <strong>111111</strong></li>
              <li>支付成功后页面自动跳转，或点上方按钮手动查询</li>
            </ol>
            <p class="disclaimer">
              本项目为学习演示，走支付宝官方沙箱环境，资金均为虚拟余额，不会产生真实扣款。
            </p>
          </div>
        </div>
      </div>
    </div>
  </div>
</template>

<style scoped>
.pay-page {
  min-height: calc(100vh - 68px);
  display: flex;
  align-items: center;
  justify-content: center;
  padding: 32px 20px;
  background: linear-gradient(180deg, #eaf3ff 0%, var(--page-bg) 45%);
}

.pay-shell {
  width: min(880px, 100%);
  background: #fff;
  border-radius: 18px;
  overflow: hidden;
  box-shadow: 0 20px 60px rgba(22, 119, 255, 0.12);
}

/* 支付宝风格顶栏 */
.pay-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 18px 30px;
  background: #1677ff;
  color: #fff;
}

.alipay-logo {
  display: flex;
  align-items: center;
  gap: 10px;
}

.logo-mark {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 34px;
  height: 34px;
  border-radius: 9px;
  background: #fff;
  color: #1677ff;
  font-size: 20px;
  font-weight: 800;
}

.logo-name {
  font-size: 19px;
  font-weight: 700;
  letter-spacing: 1px;
}

.logo-sub {
  padding: 3px 9px;
  margin-left: 4px;
  border-radius: 12px;
  background: rgba(255, 255, 255, 0.2);
  font-size: 11px;
  font-weight: 600;
}

.secure-tip {
  font-size: 12px;
  color: rgba(255, 255, 255, 0.85);
}

/* 主体 */
.pay-body {
  display: flex;
}

.scan-panel {
  flex: 0 0 46%;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 16px;
  padding: 40px 30px;
  border-right: 1px solid #eef0f3;
  min-height: 400px;
}

.qr-frame {
  position: relative;
  padding: 14px;
  border-radius: 14px;
  background: #fff;
  border: 1px solid #e8eaef;
  box-shadow: 0 4px 20px rgba(0, 0, 0, 0.05);
}

.qr-frame img {
  display: block;
  width: 220px;
  height: 220px;
}

.qr-corner {
  position: absolute;
  width: 20px;
  height: 20px;
  border: 3px solid #1677ff;
}

.qr-corner.tl { top: 6px; left: 6px; border-right: none; border-bottom: none; border-radius: 6px 0 0 0; }
.qr-corner.tr { top: 6px; right: 6px; border-left: none; border-bottom: none; border-radius: 0 6px 0 0; }
.qr-corner.bl { bottom: 6px; left: 6px; border-right: none; border-top: none; border-radius: 0 0 0 6px; }
.qr-corner.br { bottom: 6px; right: 6px; border-left: none; border-top: none; border-radius: 0 0 6px 0; }

.qr-placeholder {
  padding: 60px 20px;
  color: var(--text-muted);
  font-size: 14px;
}

.scan-hint {
  font-size: 15px;
  font-weight: 600;
  color: #303133;
}

.scan-hint span {
  color: #1677ff;
}

.countdown {
  font-size: 12px;
  color: var(--text-muted);
}

.countdown strong {
  color: #f5412d;
  font-variant-numeric: tabular-nums;
}

.success-box,
.error-box,
.closed-box {
  text-align: center;
}

.closed-icon {
  width: 72px;
  height: 72px;
  margin: 0 auto 16px;
  border-radius: 50%;
  display: flex;
  align-items: center;
  justify-content: center;
  background: #909399;
  color: #fff;
  font-size: 34px;
  font-weight: 700;
}

.closed-box h3 {
  margin: 0 0 8px;
  font-size: 18px;
}

.closed-box p {
  margin: 0;
  font-size: 13px;
  color: var(--text-muted);
  max-width: 300px;
  line-height: 1.6;
}

.back-btn {
  margin-top: 18px;
}

.success-icon {
  width: 72px;
  height: 72px;
  margin: 0 auto 16px;
  border-radius: 50%;
  display: flex;
  align-items: center;
  justify-content: center;
  background: #18a058;
  color: #fff;
  font-size: 38px;
  font-weight: 700;
}

.error-icon {
  width: 72px;
  height: 72px;
  margin: 0 auto 16px;
  border-radius: 50%;
  display: flex;
  align-items: center;
  justify-content: center;
  background: #f5412d;
  color: #fff;
  font-size: 38px;
  font-weight: 700;
}

.success-box h3,
.error-box h3 {
  margin: 0 0 8px;
  font-size: 18px;
}

.success-box p,
.error-box p {
  margin: 0;
  font-size: 13px;
  color: var(--text-muted);
}

.error-text {
  max-width: 300px;
  line-height: 1.6;
  word-break: break-all;
}

.retry-btn {
  margin-top: 18px;
  border-color: #1677ff;
  color: #1677ff;
}

/* 右侧订单信息 */
.order-panel {
  flex: 1;
  padding: 36px 34px;
}

.order-title {
  font-size: 16px;
  font-weight: 700;
  margin-bottom: 20px;
  padding-bottom: 14px;
  border-bottom: 1px solid #eef0f3;
}

.order-rows {
  display: flex;
  flex-direction: column;
  gap: 16px;
}

.order-row {
  display: flex;
  align-items: baseline;
  justify-content: space-between;
  gap: 16px;
}

.row-label {
  font-size: 13px;
  color: var(--text-muted);
  flex-shrink: 0;
}

.row-value {
  font-size: 13px;
  color: #303133;
  text-align: right;
}

.row-value.mono {
  font-family: Consolas, monospace;
  font-size: 12px;
  color: #5a6272;
}

.amount-row {
  align-items: center;
  padding: 16px 0;
  margin: 4px 0;
  border-top: 1px dashed #e8eaef;
  border-bottom: 1px dashed #e8eaef;
}

.pay-amount {
  font-size: 30px;
  font-weight: 800;
  color: #f5412d;
}

.pay-amount small {
  font-size: 16px;
  margin-right: 2px;
}

.confirm-btn {
  width: 100%;
  height: 44px;
  margin: 26px 0 20px;
  border: none;
  border-radius: 9px;
  background: #1677ff;
  color: #fff;
  font-size: 14px;
  font-weight: 600;
}

.confirm-btn:hover:not(.is-disabled) {
  background: #0f6ae8;
  color: #fff;
}

.confirm-btn.is-disabled {
  background: #c8d6ee;
  color: #fff;
}

/* 付款指引 */
.guide-box {
  padding: 16px 18px;
  border-radius: 10px;
  background: #f5f9ff;
  border: 1px solid #dae9ff;
}

.guide-title {
  font-size: 13px;
  font-weight: 700;
  color: #1677ff;
  margin-bottom: 10px;
}

.guide-box ol {
  margin: 0;
  padding-left: 18px;
  font-size: 12px;
  line-height: 1.9;
  color: #5a6272;
}

.guide-box strong {
  color: #f5412d;
}

.disclaimer {
  margin: 12px 0 0;
  padding-top: 10px;
  border-top: 1px solid #dae9ff;
  font-size: 11px;
  line-height: 1.6;
  color: #909399;
}

@media (max-width: 760px) {
  .pay-body {
    flex-direction: column;
  }
  .scan-panel {
    flex: none;
    border-right: none;
    border-bottom: 1px solid #eef0f3;
    min-height: auto;
  }
  .order-panel {
    padding: 26px 22px;
  }
}
</style>
