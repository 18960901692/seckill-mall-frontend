<script setup lang="ts">
import { onMounted, ref } from 'vue'
import { useRouter } from 'vue-router'
import { ElMessage, ElMessageBox } from 'element-plus'
import { productApi, seckillApi } from '@/api'
import type { Orders, ProductListItem } from '@/api/types'

const router = useRouter()
const products = ref<ProductListItem[]>([])
const loading = ref(false)
const buyingId = ref<number | null>(null)

async function loadProducts() {
  loading.value = true
  try {
    products.value = await productApi.list()
  } catch (e) {
    console.warn('加载商品失败', e)
  } finally {
    loading.value = false
  }
}

async function handleBuy(item: ProductListItem) {
  buyingId.value = item.id
  try {
    const order: Orders = await seckillApi.buy(item.id)
    await ElMessageBox.alert(
      `订单号：${order.orderNo}\n金额：¥${order.amount}\n状态：未支付，请在我的订单中支付`,
      '秒杀成功',
      { confirmButtonText: '去支付', type: 'success' },
    )
    router.push('/orders')
  } catch (e) {
    // 业务失败（HTTP 200 + code=1001/1002/1003）在 request 拦截器已转成 Error(message)
    ElMessage.error((e as Error).message || '秒杀失败')
    await loadProducts()
  } finally {
    buyingId.value = null
  }
}

// 库存进度：以初始 100 为满格基准做可视化
function stockPercent(stock: number): number {
  return Math.max(0, Math.min(100, stock))
}

onMounted(loadProducts)
</script>

<template>
  <div class="page">
    <!-- 秒杀活动横幅 -->
    <div class="sale-banner">
      <div class="banner-glow"></div>
      <div class="banner-content">
        <div class="banner-tag">⚡ FLASH SALE · 限时秒杀</div>
        <h2 class="banner-title">今日秒杀专场</h2>
        <p class="banner-desc">库存为 Redis 实时值 · 下单后 30 分钟未支付由延时队列自动释放</p>
      </div>
      <el-button class="refresh-btn" :loading="loading" @click="loadProducts">🔄 刷新库存</el-button>
    </div>

    <div class="card-grid" v-loading="loading">
      <div
        v-for="(item, index) in products"
        :key="item.id"
        class="product-card"
        :class="{ soldout: item.stock <= 0 }"
        @click="router.push(`/product/${item.id}`)"
      >
        <!-- 卡片顶部装饰 -->
        <div class="card-top">
          <div class="product-visual">
            <span class="visual-icon">🎁</span>
            <span class="visual-no">NO.{{ String(index + 1).padStart(2, '0') }}</span>
          </div>
          <el-tag v-if="item.hot === 1" class="hot-tag" effect="dark" type="danger" size="small">
            🔥 热点
          </el-tag>
        </div>

        <div class="card-body">
          <h3 class="product-name">{{ item.name }}</h3>
          <div class="price">
            <span class="currency">¥</span>{{ item.price }}
          </div>

          <!-- 库存进度 -->
          <div class="stock-block">
            <div class="stock-line">
              <span class="muted">剩余库存</span>
              <span class="stock-count" :class="{ zero: item.stock <= 0 }">{{ item.stock }}</span>
            </div>
            <div class="stock-track">
              <div
                class="stock-fill"
                :class="{ low: stockPercent(item.stock) < 20 }"
                :style="{ width: stockPercent(item.stock) + '%' }"
              ></div>
            </div>
          </div>

          <el-button
            class="buy-btn"
            :disabled="item.stock <= 0"
            :loading="buyingId === item.id"
            @click.stop="handleBuy(item)"
          >
            {{ item.stock > 0 ? '⚡ 立即秒杀' : '已售罄' }}
          </el-button>
        </div>
      </div>
    </div>

    <el-empty v-if="!loading && products.length === 0" description="暂无商品" />
  </div>
</template>

<style scoped>
/* ---------- 秒杀横幅 ---------- */
.sale-banner {
  position: relative;
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 20px;
  padding: 32px 36px;
  margin-bottom: 28px;
  border-radius: 18px;
  background: linear-gradient(120deg, #2b2135 0%, #1c1f2b 60%, #2a1a24 100%);
  overflow: hidden;
  color: #fff;
}

.banner-glow {
  position: absolute;
  width: 360px;
  height: 360px;
  top: -160px;
  right: 60px;
  border-radius: 50%;
  background: radial-gradient(circle, rgba(255, 107, 53, 0.55), transparent 70%);
  filter: blur(30px);
  pointer-events: none;
}

.banner-content {
  position: relative;
  z-index: 1;
}

.banner-tag {
  display: inline-block;
  padding: 5px 12px;
  margin-bottom: 12px;
  border-radius: 20px;
  background: rgba(255, 107, 53, 0.18);
  border: 1px solid rgba(255, 138, 61, 0.35);
  color: #ffab7a;
  font-size: 11px;
  font-weight: 700;
  letter-spacing: 1.5px;
}

.banner-title {
  margin: 0 0 8px;
  font-size: 30px;
  font-weight: 800;
  letter-spacing: 0.5px;
}

.banner-desc {
  margin: 0;
  font-size: 13px;
  color: rgba(255, 255, 255, 0.55);
}

.refresh-btn {
  position: relative;
  z-index: 1;
  flex-shrink: 0;
  border-radius: 10px;
  border-color: rgba(255, 255, 255, 0.25);
  background: rgba(255, 255, 255, 0.08);
  color: #fff;
}

.refresh-btn:hover {
  background: rgba(255, 255, 255, 0.16);
  border-color: rgba(255, 255, 255, 0.5);
  color: #fff;
}

/* ---------- 商品卡片 ---------- */
.product-card {
  background: #fff;
  border-radius: 16px;
  overflow: hidden;
  border: 1px solid rgba(0, 0, 0, 0.04);
  box-shadow: var(--el-box-shadow-light);
  transition: transform 0.25s ease, box-shadow 0.25s ease;
}

.product-card:hover {
  transform: translateY(-6px);
  box-shadow: 0 16px 40px rgba(28, 31, 43, 0.14);
}

.product-card.soldout {
  opacity: 0.78;
}

.card-top {
  position: relative;
  height: 108px;
  background: linear-gradient(135deg, #fff3ec 0%, #ffe0d0 100%);
  display: flex;
  align-items: center;
  justify-content: center;
  overflow: hidden;
}

.card-top::after {
  content: '';
  position: absolute;
  width: 160px;
  height: 160px;
  border-radius: 50%;
  background: rgba(255, 255, 255, 0.35);
  top: -80px;
  right: -40px;
}

.product-visual {
  position: relative;
  z-index: 1;
  text-align: center;
}

.visual-icon {
  font-size: 50px;
  line-height: 1;
  filter: drop-shadow(0 6px 8px rgba(245, 65, 45, 0.2));
}

.visual-no {
  display: block;
  margin-top: 6px;
  font-size: 10px;
  font-weight: 700;
  letter-spacing: 2px;
  color: #e07a4a;
}

.hot-tag {
  position: absolute;
  top: 12px;
  right: 12px;
  z-index: 2;
  border: none;
  background: var(--brand-gradient);
}

.card-body {
  padding: 18px 20px 22px;
}

.product-name {
  margin: 0 0 10px;
  font-size: 16px;
  font-weight: 600;
  color: var(--text-strong);
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

.stock-block {
  margin: 18px 0 20px;
}

.stock-line {
  display: flex;
  justify-content: space-between;
  align-items: center;
  margin-bottom: 8px;
}

.stock-count {
  font-size: 16px;
  font-weight: 700;
  color: var(--el-color-success);
}

.stock-count.zero {
  color: var(--text-muted);
}

.stock-track {
  height: 6px;
  border-radius: 4px;
  background: #f0f1f4;
  overflow: hidden;
}

.stock-fill {
  height: 100%;
  border-radius: 4px;
  background: linear-gradient(90deg, #52c41a, #18a058);
  transition: width 0.5s ease;
}

.stock-fill.low {
  background: linear-gradient(90deg, #ff8a3d, #f5412d);
}

.buy-btn {
  width: 100%;
  height: 42px;
  border: none;
  border-radius: 10px;
  background: var(--brand-gradient);
  color: #fff;
  font-size: 14px;
  font-weight: 600;
  letter-spacing: 1px;
  box-shadow: 0 6px 16px rgba(245, 65, 45, 0.25);
  transition: transform 0.2s, box-shadow 0.2s;
}

.buy-btn:hover:not(.is-disabled) {
  transform: translateY(-2px);
  box-shadow: 0 10px 22px rgba(245, 65, 45, 0.35);
  background: var(--brand-gradient);
  color: #fff;
}

.buy-btn.is-disabled {
  background: #e4e6eb;
  color: #a8adb8;
  box-shadow: none;
}

@media (max-width: 760px) {
  .sale-banner {
    flex-direction: column;
    align-items: flex-start;
    padding: 26px 24px;
  }
  .banner-title {
    font-size: 24px;
  }
}
</style>
