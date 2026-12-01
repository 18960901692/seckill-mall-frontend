<script setup lang="ts">
import { onMounted, ref } from 'vue'
import { useRouter } from 'vue-router'
import { ElMessage, ElMessageBox } from 'element-plus'
import { orderApi } from '@/api'
import type { Orders } from '@/api/types'

const router = useRouter()
const orders = ref<Orders[]>([])
const loading = ref(false)
const page = ref(1)
const size = 10

// 订单详情弹窗
const detailVisible = ref(false)
const detail = ref<Orders | null>(null)
const detailLoading = ref(false)

async function showDetail(orderNo: string) {
  detailLoading.value = true
  detailVisible.value = true
  try {
    detail.value = await orderApi.detail(orderNo)
  } catch (e) {
    ElMessage.error((e as Error).message || '加载订单详情失败')
    detailVisible.value = false
  } finally {
    detailLoading.value = false
  }
}

async function loadOrders() {
  loading.value = true
  try {
    orders.value = await orderApi.my(page.value, size)
  } catch (e) {
    console.warn('加载订单失败', e)
  } finally {
    loading.value = false
  }
}

function statusLabel(status: number): string {
  return ['未支付', '已支付', '已取消'][status] ?? '未知'
}

function statusType(status: number): 'warning' | 'success' | 'info' {
  return status === 0 ? 'warning' : status === 1 ? 'success' : 'info'
}

function handlePay(row: Orders) {
  // 跳转支付宝沙箱收银台，不再直接模拟支付
  router.push(`/pay/${row.orderNo}`)
}

async function handleCancel(row: Orders) {
  try {
    await ElMessageBox.confirm('取消后库存会释放，确认取消？', '提示', { type: 'warning' })
    await orderApi.cancel(row.orderNo)
    ElMessage.success('订单已取消')
    await loadOrders()
  } catch (e) {
    // ElMessageBox 点"取消"抛的是字符串 'cancel'，不是 Error，要区分
    if (e !== 'cancel') {
      ElMessage.error((e as Error).message || '取消失败')
    }
  }
}

onMounted(loadOrders)
</script>

<template>
  <div class="page">
    <div class="page-heading">
      <h2>我的<span class="title-accent">订单</span></h2>
      <p class="muted">未支付订单会在 30 分钟后由延时队列自动取消并释放库存</p>
    </div>

    <div class="table-card">
      <el-table
        :data="orders"
        v-loading="loading"
        style="width: 100%"
        :header-cell-style="{ background: '#fafbfc', color: '#60687a', fontWeight: 600 }"
        row-class-name="order-row"
      >
        <el-table-column prop="orderNo" label="订单号" min-width="210">
          <template #default="{ row }">
            <span class="order-no" @click="showDetail(row.orderNo)">{{ row.orderNo }}</span>
          </template>
        </el-table-column>
        <el-table-column label="商品" width="110" align="center">
          <template #default="{ row }">
            <span class="product-badge">#{{ row.productId }}</span>
          </template>
        </el-table-column>
        <el-table-column label="金额" width="120" align="right">
          <template #default="{ row }">
            <span class="amount">¥{{ row.amount }}</span>
          </template>
        </el-table-column>
        <el-table-column label="状态" width="110" align="center">
          <template #default="{ row }">
            <el-tag :type="statusType(row.status)" effect="light" round size="small">
              {{ statusLabel(row.status) }}
            </el-tag>
          </template>
        </el-table-column>
        <el-table-column prop="createTime" label="下单时间" min-width="175" />
        <el-table-column label="操作" width="150" align="center" fixed="right">
          <template #default="{ row }">
            <template v-if="row.status === 0">
              <el-button class="pay-btn" size="small" @click="handlePay(row)">支付</el-button>
              <el-button size="small" plain @click="handleCancel(row)">取消</el-button>
            </template>
            <span v-else class="muted">—</span>
          </template>
        </el-table-column>
      </el-table>

      <el-empty v-if="!loading && orders.length === 0" description="暂无订单，去秒杀一件吧" />
    </div>

    <div class="pager">
      <el-button :disabled="page <= 1" @click="page--; loadOrders()">‹ 上一页</el-button>
      <span class="page-indicator">第 {{ page }} 页</span>
      <el-button :disabled="orders.length < size" @click="page++; loadOrders()">下一页 ›</el-button>
    </div>

    <!-- 订单详情弹窗 -->
    <el-dialog v-model="detailVisible" title="订单详情" width="520px" class="detail-dialog">
      <div v-loading="detailLoading" class="detail-body">
        <template v-if="detail">
          <div class="detail-banner">
            <span class="banner-label">订单金额</span>
            <span class="banner-amount">¥{{ detail.amount }}</span>
            <el-tag :type="statusType(detail.status)" effect="dark" round>
              {{ statusLabel(detail.status) }}
            </el-tag>
          </div>
          <div class="detail-rows">
            <div class="detail-row"><span>订单号</span><strong class="mono">{{ detail.orderNo }}</strong></div>
            <div class="detail-row"><span>商品 ID</span><strong>#{{ detail.productId }}</strong></div>
            <div class="detail-row"><span>用户 ID</span><strong>{{ detail.userId }}</strong></div>
            <div class="detail-row"><span>下单时间</span><strong>{{ detail.createTime }}</strong></div>
            <div class="detail-row"><span>支付时间</span><strong>{{ detail.payTime || '—' }}</strong></div>
            <div class="detail-row"><span>流水号</span><strong class="mono">{{ detail.transactionId || '—' }}</strong></div>
          </div>
          <div class="detail-note">
            💡 后端 <code>getByOrderNo</code> 会做归属校验，只能查看自己的订单（否则 403）。
          </div>
        </template>
      </div>
    </el-dialog>
  </div>
</template>

<style scoped>
.table-card {
  background: #fff;
  border-radius: 14px;
  padding: 8px 8px 4px;
  border: 1px solid rgba(0, 0, 0, 0.04);
  box-shadow: var(--el-box-shadow-light);
  overflow: hidden;
}

.order-no {
  font-family: 'SFMono-Regular', Consolas, monospace;
  font-size: 12.5px;
  color: #5a6272;
  cursor: pointer;
  border-bottom: 1px dashed transparent;
  transition: color 0.2s, border-color 0.2s;
}

.order-no:hover {
  color: var(--el-color-primary);
  border-bottom-color: var(--el-color-primary);
}

.detail-banner {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 20px 22px;
  margin-bottom: 8px;
  border-radius: 12px;
  background: linear-gradient(120deg, #fff3ec, #fff);
  border: 1px solid #ffe0d0;
}

.banner-label {
  font-size: 13px;
  color: var(--text-muted);
}

.banner-amount {
  margin-left: auto;
  margin-right: 16px;
  font-size: 26px;
  font-weight: 800;
  color: var(--brand-red);
}

.detail-rows {
  border-top: 1px solid #f0f1f4;
}

.detail-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 13px 4px;
  border-bottom: 1px solid #f0f1f4;
  font-size: 13px;
}

.detail-row span {
  color: var(--text-muted);
}

.detail-row strong {
  font-weight: 600;
  color: #4a5160;
}

.detail-row strong.mono {
  font-family: Consolas, monospace;
  font-size: 12px;
}

.detail-note {
  margin-top: 16px;
  padding: 12px 14px;
  border-radius: 8px;
  background: #f5f9ff;
  border: 1px solid #dae9ff;
  font-size: 12px;
  line-height: 1.6;
  color: #5a6272;
}

.detail-note code {
  font-family: Consolas, monospace;
  color: #1677ff;
}

.product-badge {
  display: inline-block;
  padding: 3px 9px;
  border-radius: 6px;
  background: var(--el-color-primary-light-9);
  color: var(--el-color-primary);
  font-size: 12px;
  font-weight: 600;
}

.amount {
  font-size: 15px;
  font-weight: 700;
  color: var(--brand-red);
}

.pay-btn {
  background: var(--brand-gradient);
  border: none;
  color: #fff;
}

.pay-btn:hover {
  background: var(--brand-gradient);
  color: #fff;
  opacity: 0.9;
}

.pager {
  display: flex;
  justify-content: center;
  align-items: center;
  gap: 16px;
  margin-top: 24px;
}

.page-indicator {
  font-size: 13px;
  color: var(--text-muted);
  min-width: 56px;
  text-align: center;
}
</style>
