<script setup lang="ts">
import { onMounted, reactive, ref } from 'vue'
import { ElMessage, ElMessageBox } from 'element-plus'
import { adminApi, blacklistApi, productApi } from '@/api'
import type { BlacklistType, ProductListItem } from '@/api/types'

// ---------- 商品改价 ----------
const products = ref<ProductListItem[]>([])
const editingId = ref<number | null>(null)
const editForm = reactive({ name: '', price: 0, hot: 0 as 0 | 1 })
const saving = ref(false)

async function loadProducts() {
  try {
    products.value = await productApi.list()
  } catch (e) {
    ElMessage.error((e as Error).message || '加载商品失败')
  }
}

function startEdit(p: ProductListItem) {
  editingId.value = p.id
  editForm.name = p.name
  editForm.price = p.price
  editForm.hot = p.hot as 0 | 1
}

async function saveEdit() {
  if (editingId.value === null) return
  // 与后端校验保持一致
  if (!editForm.name.trim() || editForm.name.length > 128) {
    ElMessage.warning('商品名不能为空且不超过 128 字')
    return
  }
  if (editForm.price <= 0 || editForm.price > 99999999.99) {
    ElMessage.warning('价格必须在 0.01 ~ 99999999.99 之间')
    return
  }
  saving.value = true
  try {
    await adminApi.updateProduct(editingId.value, {
      name: editForm.name.trim(),
      price: Number(editForm.price),
      hot: editForm.hot,
    })
    ElMessage.success('更新成功，缓存已失效，前台立即生效')
    editingId.value = null
    await loadProducts()
  } catch (e) {
    ElMessage.error((e as Error).message || '更新失败')
  } finally {
    saving.value = false
  }
}

async function warmUp(id: number) {
  try {
    await adminApi.warmUp(id)
    ElMessage.success('已预热到缓存')
  } catch (e) {
    ElMessage.error((e as Error).message || '预热失败')
  }
}

// ---------- 黑名单 ----------
const blacklistType = ref<BlacklistType>('ip')
const entries = ref<string[]>([])
const newKey = ref('')
const checkingKey = ref('')
const checkResult = ref<boolean | null>(null)
const listLoading = ref(false)

async function loadBlacklist() {
  listLoading.value = true
  try {
    entries.value = await blacklistApi.list(blacklistType.value)
  } catch (e) {
    ElMessage.error((e as Error).message || '加载黑名单失败')
  } finally {
    listLoading.value = false
  }
}

async function addBlacklist() {
  const key = newKey.value.trim()
  if (!key) {
    ElMessage.warning('请输入 IP 或用户 ID')
    return
  }
  try {
    await blacklistApi.add(blacklistType.value, key)
    ElMessage.success('已加入黑名单')
    newKey.value = ''
    await loadBlacklist()
  } catch (e) {
    ElMessage.error((e as Error).message || '添加失败')
  }
}

async function removeBlacklist(key: string) {
  try {
    await ElMessageBox.confirm(`确认将 ${key} 移出黑名单？`, '提示', { type: 'warning' })
    await blacklistApi.remove(blacklistType.value, key)
    ElMessage.success('已移出黑名单')
    await loadBlacklist()
  } catch (e) {
    if (e !== 'cancel') ElMessage.error((e as Error).message || '移除失败')
  }
}

async function checkBlacklist() {
  const key = checkingKey.value.trim()
  if (!key) {
    ElMessage.warning('请输入要检查的 IP 或用户 ID')
    return
  }
  try {
    const result = await blacklistApi.check(blacklistType.value, key)
    checkResult.value = result.blackListed
  } catch (e) {
    ElMessage.error((e as Error).message || '检查失败')
  }
}

function switchType(type: BlacklistType) {
  blacklistType.value = type
  checkResult.value = null
  loadBlacklist()
}

onMounted(() => {
  loadProducts()
  loadBlacklist()
})
</script>

<template>
  <div class="page">
    <div class="page-heading">
      <h2>管理<span class="title-accent">后台</span></h2>
      <p class="muted">
        仅管理员可见 · 商品改价会主动失效缓存 · 黑名单由 Redis Set 存储，5 次违规自动拉黑
      </p>
    </div>

    <el-tabs class="admin-tabs" type="card">
      <!-- ============ 商品管理 ============ -->
      <el-tab-pane label="📦 商品管理">
        <div class="panel-head">
          <div>
            <h3>商品属性维护</h3>
            <p class="muted">修改 name / price / hot，后端只更新非 null 字段并失效缓存</p>
          </div>
          <el-button size="small" @click="loadProducts">刷新</el-button>
        </div>

        <div class="product-list">
          <div v-for="p in products" :key="p.id" class="product-row">
            <template v-if="editingId === p.id">
              <div class="edit-grid">
                <el-input v-model="editForm.name" size="small" placeholder="商品名" />
                <el-input-number v-model="editForm.price" size="small" :min="0.01" :max="99999999.99" :precision="2" controls-position="right" />
                <el-select v-model="editForm.hot" size="small">
                  <el-option label="普通" :value="0" />
                  <el-option label="🔥 热点" :value="1" />
                </el-select>
                <div class="edit-actions">
                  <el-button type="primary" size="small" :loading="saving" @click="saveEdit">保存</el-button>
                  <el-button size="small" @click="editingId = null">取消</el-button>
                </div>
              </div>
            </template>
            <template v-else>
              <div class="row-main">
                <span class="row-id">#{{ p.id }}</span>
                <span class="row-name">{{ p.name }}</span>
                <el-tag v-if="p.hot === 1" type="danger" size="small" effect="light">热点</el-tag>
              </div>
              <div class="row-side">
                <span class="row-price">¥{{ p.price }}</span>
                <span class="row-stock">库存 {{ p.stock }}</span>
                <el-button size="small" plain @click="warmUp(p.id)">预热缓存</el-button>
                <el-button size="small" type="primary" plain @click="startEdit(p)">编辑</el-button>
              </div>
            </template>
          </div>
        </div>

        <div class="tech-note">
          💡 后端 <code>AdminProductController</code> 用 <code>@RequireAdmin</code> 类级注解保护，
          改价后调用 <code>invalidateCache()</code> 清 Caffeine + Redis，前台刷新即可看到新值。
        </div>
      </el-tab-pane>

      <!-- ============ 黑名单管理 ============ -->
      <el-tab-pane label="🚫 黑名单管理">
        <div class="panel-head">
          <div>
            <h3>防刷黑名单</h3>
            <p class="muted">Redis Set：blacklist:ip / blacklist:user · 违规计数器 10 分钟窗口，5 次自动拉黑</p>
          </div>
          <el-radio-group v-model="blacklistType" @change="switchType">
            <el-radio-button value="ip">IP 黑名单</el-radio-button>
            <el-radio-button value="user">用户黑名单</el-radio-button>
          </el-radio-group>
        </div>

        <!-- 添加 -->
        <div class="add-row">
          <el-input
            v-model="newKey"
            size="large"
            :placeholder="blacklistType === 'ip' ? '输入要拉黑的 IP' : '输入要拉黑的用户 ID'"
            clearable
            @keyup.enter="addBlacklist"
          />
          <el-button class="add-btn" size="large" @click="addBlacklist">加入黑名单</el-button>
        </div>

        <!-- 检查 -->
        <div class="check-row">
          <el-input
            v-model="checkingKey"
            size="small"
            placeholder="输入 IP 或用户 ID 检查是否在黑名单"
            style="max-width: 320px"
            @keyup.enter="checkBlacklist"
          />
          <el-button size="small" @click="checkBlacklist">检查</el-button>
          <el-tag v-if="checkResult !== null" :type="checkResult ? 'danger' : 'success'" effect="light">
            {{ checkResult ? '已在黑名单中' : '正常，不在黑名单' }}
          </el-tag>
        </div>

        <!-- 列表 -->
        <div class="list-head">
          <span>当前黑名单（{{ entries.length }} 条）</span>
          <el-button size="small" text @click="loadBlacklist">刷新</el-button>
        </div>
        <div class="blacklist" v-loading="listLoading">
          <div v-for="key in entries" :key="key" class="blacklist-item">
            <span class="entry-icon">🚫</span>
            <span class="entry-key">{{ key }}</span>
            <el-button size="small" type="danger" plain @click="removeBlacklist(key)">移出</el-button>
          </div>
          <el-empty v-if="!listLoading && entries.length === 0" description="黑名单为空" :image-size="60" />
        </div>

        <div class="tech-note">
          💡 黑名单增删接口带 <code>@RequireAdmin</code>；check/list 任意登录用户可查。
          自动拉黑由 <code>recordViolation()</code> 在限流切面中累计，达阈值 5 次写入 Set。
        </div>
      </el-tab-pane>
    </el-tabs>
  </div>
</template>

<style scoped>
.admin-tabs :deep(.el-tabs__header) {
  margin-bottom: 20px;
}

.panel-head {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 16px;
  margin-bottom: 18px;
}

.panel-head h3 {
  margin: 0 0 4px;
  font-size: 16px;
  font-weight: 700;
}

.product-list {
  background: #fff;
  border-radius: 14px;
  border: 1px solid rgba(0, 0, 0, 0.04);
  box-shadow: var(--el-box-shadow-light);
  overflow: hidden;
}

.product-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 16px;
  padding: 16px 20px;
  border-bottom: 1px solid #f0f1f4;
}

.product-row:last-child {
  border-bottom: none;
}

.row-main,
.row-side {
  display: flex;
  align-items: center;
  gap: 12px;
}

.row-id {
  font-family: Consolas, monospace;
  font-size: 12px;
  color: var(--text-muted);
}

.row-name {
  font-size: 14px;
  font-weight: 600;
}

.row-price {
  font-size: 15px;
  font-weight: 700;
  color: var(--brand-red);
}

.row-stock {
  font-size: 12px;
  color: var(--text-muted);
}

.edit-grid {
  display: flex;
  align-items: center;
  gap: 10px;
  width: 100%;
}

.edit-grid :deep(.el-input) {
  width: 180px;
}

.edit-actions {
  display: flex;
  gap: 8px;
  margin-left: auto;
}

.add-row {
  display: flex;
  gap: 12px;
  margin-bottom: 14px;
}

.add-btn {
  background: var(--brand-gradient);
  border: none;
  color: #fff;
  font-weight: 600;
}

.add-btn:hover {
  background: var(--brand-gradient);
  color: #fff;
  opacity: 0.9;
}

.check-row {
  display: flex;
  align-items: center;
  gap: 10px;
  padding: 14px 18px;
  margin-bottom: 18px;
  border-radius: 12px;
  background: #f8f9fb;
}

.list-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  font-size: 13px;
  font-weight: 600;
  color: #5a6272;
  margin-bottom: 10px;
}

.blacklist {
  min-height: 120px;
  padding: 8px 18px;
  border-radius: 14px;
  background: #fff;
  border: 1px solid rgba(0, 0, 0, 0.04);
  box-shadow: var(--el-box-shadow-light);
}

.blacklist-item {
  display: flex;
  align-items: center;
  gap: 12px;
  padding: 12px 0;
  border-bottom: 1px solid #f0f1f4;
}

.blacklist-item:last-child {
  border-bottom: none;
}

.entry-icon {
  font-size: 15px;
}

.entry-key {
  flex: 1;
  font-family: Consolas, monospace;
  font-size: 13px;
  color: #4a5160;
}

.tech-note {
  margin-top: 18px;
  padding: 14px 18px;
  border-radius: 10px;
  background: #f5f9ff;
  border: 1px solid #dae9ff;
  font-size: 12px;
  line-height: 1.7;
  color: #5a6272;
}

.tech-note code {
  padding: 2px 5px;
  border-radius: 4px;
  background: #e8f1ff;
  font-family: Consolas, monospace;
  color: #1677ff;
}
</style>
