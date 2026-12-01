<script setup lang="ts">
import { onMounted, ref } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { ElMessage, ElMessageBox } from 'element-plus'
import { productApi, seckillApi } from '@/api'
import type { Orders, ProductDTO } from '@/api/types'

const route = useRoute()
const router = useRouter()
const productId = Number(route.params.id)

const product = ref<ProductDTO | null>(null)
const stock = ref<number>(0)
const loading = ref(true)
const buying = ref(false)

async function load() {
  loading.value = true
  try {
    // 详情（Caffeine + Redis + DB 三级缓存）与库存（Redis 实时值）是两个接口
    const [detail, currentStock] = await Promise.all([
      productApi.detail(productId),
      productApi.stock(productId),
    ])
    product.value = detail
    stock.value = currentStock
  } catch (e) {
    ElMessage.error((e as Error).message || '商品不存在')
  } finally {
    loading.value = false
  }
}

async function handleBuy() {
  buying.value = true
  try {
    const order: Orders = await seckillApi.buy(productId)
    await ElMessageBox.alert(
      `订单号：${order.orderNo}\n金额：¥${order.amount}\n状态：未支付`,
      '秒杀成功',
      { confirmButtonText: '去支付', type: 'success' },
    )
    // 直接跳收银台，走支付宝沙箱扫码支付
    router.push(`/pay/${order.orderNo}`)
  } catch (e) {
    ElMessage.error((e as Error).message || '秒杀失败')
    await load()
  } finally {
    buying.value = false
  }
}

onMounted(load)
</script>

<template>
  <div class="page" v-loading="loading">
    <el-button class="back-btn" text @click="router.back()">← 返回商品列表</el-button>

    <template v-if="product">
      <div class="detail-card">
        <!-- 左侧视觉 -->
        <div class="visual-panel">
          <div class="visual-glow"></div>
          <span class="big-icon">🎁</span>
          <el-tag v-if="product.hot === 1" class="hot-tag" effect="dark" type="danger">
            🔥 热点商品
          </el-tag>
        </div>

        <!-- 右侧信息 -->
        <div class="info-panel">
          <div class="info-head">
            <span class="sku">商品编号 #{{ product.id }}</span>
            <h1>{{ product.name }}</h1>
            <div class="price-row">
              <span class="price"><span class="currency">¥</span>{{ product.price }}</span>
              <span class="price-note">秒杀价</span>
            </div>
          </div>

          <div class="info-rows">
            <div class="info-row">
              <span class="label">实时库存</span>
              <span class="value" :class="{ zero: stock <= 0 }">
                {{ stock }} 件
              </span>
            </div>
            <div class="info-row">
              <span class="label">创建时间</span>
              <span class="value small">{{ product.createTime }}</span>
            </div>
            <div class="info-row">
              <span class="label">商品状态</span>
              <el-tag :type="stock > 0 ? 'success' : 'info'" size="small" effect="light">
                {{ stock > 0 ? '可秒杀' : '已售罄' }}
              </el-tag>
            </div>
          </div>

          <el-button
            class="buy-btn"
            size="large"
            :disabled="stock <= 0"
            :loading="buying"
            @click="handleBuy"
          >
            {{ stock > 0 ? '⚡ 立即秒杀' : '已售罄' }}
          </el-button>
          <p class="hint">下单后需在 30 分钟内完成支付，超时队列自动释放库存</p>
        </div>
      </div>

      <!-- 技术说明卡 -->
      <div class="tech-card">
        <h3>🔍 这个页面背后的查询链路</h3>
        <div class="tech-steps">
          <div class="tech-step">
            <span class="step-no">1</span>
            <div>
              <strong>布隆过滤器</strong>
              <p>秒杀链路第一道关卡，判断商品 ID 是否可能存在，拦截无效请求</p>
            </div>
          </div>
          <div class="tech-step">
            <span class="step-no">2</span>
            <div>
              <strong>Caffeine 本地缓存</strong>
              <p>热点商品 DTO 常驻 JVM，命中直接返回，避免 Redis 网络开销</p>
            </div>
          </div>
          <div class="tech-step">
            <span class="step-no">3</span>
            <div>
              <strong>Redis 缓存</strong>
              <p>本地未命中时查 Redis，命中后回填 Caffeine</p>
            </div>
          </div>
          <div class="tech-step">
            <span class="step-no">4</span>
            <div>
              <strong>MySQL 兜底</strong>
              <p>三级缓存全未命中才查库，并重建缓存</p>
            </div>
          </div>
        </div>
        <p class="tech-note">
          商品信息与库存是两个接口：<code>ProductDTO</code> 不含 stock，库存走 Redis 单独读取，
          保证展示的是实时值。
        </p>
      </div>
    </template>
  </div>
</template>

<style scoped>
.back-btn {
  margin: -8px 0 16px -8px;
  color: #6b7280;
  font-weight: 600;
}

.detail-card {
  display: flex;
  gap: 0;
  background: #fff;
  border-radius: 18px;
  overflow: hidden;
  border: 1px solid rgba(0, 0, 0, 0.04);
  box-shadow: var(--el-box-shadow);
}

.visual-panel {
  position: relative;
  flex: 0 0 42%;
  min-height: 380px;
  display: flex;
  align-items: center;
  justify-content: center;
  background: linear-gradient(140deg, #fff2e9 0%, #ffd9c4 100%);
  overflow: hidden;
}

.visual-glow {
  position: absolute;
  width: 280px;
  height: 280px;
  border-radius: 50%;
  background: rgba(255, 255, 255, 0.4);
  top: -100px;
  left: -80px;
}

.big-icon {
  font-size: 130px;
  filter: drop-shadow(0 16px 24px rgba(245, 65, 45, 0.2));
}

.hot-tag {
  position: absolute;
  top: 18px;
  left: 18px;
  border: none;
  background: var(--brand-gradient);
}

.info-panel {
  flex: 1;
  padding: 38px 40px;
}

.info-head {
  margin-bottom: 28px;
}

.sku {
  font-size: 12px;
  font-weight: 700;
  letter-spacing: 1px;
  color: var(--brand-orange);
}

.info-head h1 {
  margin: 8px 0 14px;
  font-size: 28px;
  font-weight: 800;
  color: var(--text-strong);
}

.price-row {
  display: flex;
  align-items: baseline;
  gap: 12px;
}

.price {
  font-size: 36px;
  font-weight: 800;
  color: var(--brand-red);
  letter-spacing: -1px;
}

.price .currency {
  font-size: 18px;
  margin-right: 2px;
}

.price-note {
  padding: 3px 10px;
  border-radius: 6px;
  background: var(--el-color-primary-light-9);
  color: var(--el-color-primary);
  font-size: 12px;
  font-weight: 600;
}

.info-rows {
  border-top: 1px solid #f0f1f4;
  margin-bottom: 28px;
}

.info-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 14px 0;
  border-bottom: 1px solid #f0f1f4;
}

.label {
  font-size: 13px;
  color: var(--text-muted);
}

.value {
  font-size: 16px;
  font-weight: 700;
  color: var(--el-color-success);
}

.value.zero {
  color: var(--text-muted);
}

.value.small {
  font-size: 13px;
  font-weight: 500;
  color: #5a6272;
}

.buy-btn {
  width: 100%;
  height: 48px;
  border: none;
  border-radius: 11px;
  background: var(--brand-gradient);
  color: #fff;
  font-size: 16px;
  font-weight: 700;
  letter-spacing: 2px;
  box-shadow: 0 8px 22px rgba(245, 65, 45, 0.3);
}

.buy-btn:hover:not(.is-disabled) {
  background: var(--brand-gradient);
  color: #fff;
  transform: translateY(-2px);
}

.buy-btn.is-disabled {
  background: #e4e6eb;
  color: #a8adb8;
  box-shadow: none;
}

.hint {
  margin: 14px 0 0;
  text-align: center;
  font-size: 12px;
  color: var(--text-muted);
}

/* 技术说明 */
.tech-card {
  margin-top: 24px;
  padding: 26px 30px;
  border-radius: 16px;
  background: #fff;
  border: 1px solid rgba(0, 0, 0, 0.04);
  box-shadow: var(--el-box-shadow-light);
}

.tech-card h3 {
  margin: 0 0 20px;
  font-size: 16px;
  font-weight: 700;
}

.tech-steps {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(220px, 1fr));
  gap: 16px;
}

.tech-step {
  display: flex;
  gap: 12px;
  padding: 14px;
  border-radius: 10px;
  background: #fafbfc;
}

.step-no {
  flex-shrink: 0;
  width: 26px;
  height: 26px;
  display: flex;
  align-items: center;
  justify-content: center;
  border-radius: 8px;
  background: var(--brand-gradient);
  color: #fff;
  font-size: 12px;
  font-weight: 700;
}

.tech-step strong {
  display: block;
  font-size: 13px;
  margin-bottom: 4px;
  color: var(--text-strong);
}

.tech-step p {
  margin: 0;
  font-size: 12px;
  line-height: 1.6;
  color: var(--text-muted);
}

.tech-note {
  margin: 18px 0 0;
  padding-top: 16px;
  border-top: 1px solid #f0f1f4;
  font-size: 12px;
  color: var(--text-muted);
}

.tech-note code {
  padding: 2px 6px;
  border-radius: 4px;
  background: #f2f3f6;
  font-family: Consolas, monospace;
  color: #c94a1f;
}

@media (max-width: 860px) {
  .detail-card {
    flex-direction: column;
  }
  .visual-panel {
    flex: none;
    min-height: 240px;
  }
  .info-panel {
    padding: 26px 24px;
  }
}
</style>
