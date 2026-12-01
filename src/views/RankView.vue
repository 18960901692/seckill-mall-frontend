<script setup lang="ts">
import { computed, onMounted, ref } from 'vue'
import { rankApi } from '@/api'
import type { MyRank, RankItem } from '@/api/types'

const top = ref<RankItem[]>([])
const mine = ref<MyRank | null>(null)
const loading = ref(false)

async function load() {
  loading.value = true
  try {
    const [topResult, mineResult] = await Promise.all([
      rankApi.top(10),
      rankApi.mine().catch(() => null),
    ])
    top.value = topResult
    mine.value = mineResult
  } catch (e) {
    console.warn('加载排行榜失败', e)
  } finally {
    loading.value = false
  }
}

// 前三名单独提取，做金银铜领奖台
const podium = computed(() => top.value.slice(0, 3))
const rest = computed(() => top.value.slice(3))

const medal = ['🥇', '🥈', '🥉']
const gradient = [
  'linear-gradient(135deg, #f7b733, #fc4a1a)',
  'linear-gradient(135deg, #bdc3c7, #7f8c8d)',
  'linear-gradient(135deg, #e6a060, #cd7f32)',
]

onMounted(load)
</script>

<template>
  <div class="page">
    <div class="page-heading">
      <h2>积分<span class="title-accent">排行榜</span></h2>
      <p class="muted">答题正确即可加分 · 数据来自 Redis ZSet，排名实时更新</p>
    </div>

    <!-- 我的排名 -->
    <div v-if="mine" class="mine-card">
      <div class="mine-icon">👤</div>
      <div class="mine-info">
        <span class="mine-label">我的战绩</span>
        <div class="mine-stats">
          <div class="mine-stat">
            <span class="stat-label">当前排名</span>
            <span class="stat-value">{{ mine.rank > 0 ? '#' + mine.rank : '暂未上榜' }}</span>
          </div>
          <div class="divider"></div>
          <div class="mine-stat">
            <span class="stat-label">累计积分</span>
            <span class="stat-value highlight">{{ mine.score }}</span>
          </div>
        </div>
      </div>
      <router-link to="/answer" class="mine-action">去答题 →</router-link>
    </div>

    <!-- 领奖台 -->
    <div v-if="podium.length" class="podium">
      <div
        v-for="(item, i) in podium"
        :key="item.userId"
        class="podium-item"
        :class="'place-' + (i + 1)"
      >
        <div class="medal">{{ medal[i] }}</div>
        <div class="podium-avatar" :style="{ background: gradient[i] }">
          {{ String(item.userId).charAt(0).toUpperCase() }}
        </div>
        <div class="podium-name">用户 {{ item.userId }}</div>
        <div class="podium-score">{{ item.score }} <small>分</small></div>
        <div class="podium-base" :style="{ background: gradient[i] }">第 {{ i + 1 }} 名</div>
      </div>
    </div>

    <!-- 其余排名 -->
    <div class="table-card" v-if="rest.length">
      <table class="rank-table">
        <thead>
          <tr>
            <th class="col-rank">名次</th>
            <th>用户</th>
            <th class="col-score">积分</th>
          </tr>
        </thead>
        <tbody>
          <tr v-for="(item, i) in rest" :key="item.userId">
            <td class="col-rank"><span class="rank-num">{{ i + 4 }}</span></td>
            <td>
              <div class="user-cell">
                <span class="mini-avatar">{{ String(item.userId).charAt(0).toUpperCase() }}</span>
                用户 {{ item.userId }}
              </div>
            </td>
            <td class="col-score"><span class="score-text">{{ item.score }}</span></td>
          </tr>
        </tbody>
      </table>
    </div>

    <el-empty v-if="!loading && top.length === 0" description="暂无排行数据，去答几题吧" />
  </div>
</template>

<style scoped>
/* 我的排名卡 */
.mine-card {
  display: flex;
  align-items: center;
  gap: 18px;
  padding: 22px 26px;
  margin-bottom: 30px;
  border-radius: 16px;
  background: linear-gradient(120deg, #fff6f1 0%, #fff 60%);
  border: 1px solid #ffe0d0;
  box-shadow: var(--el-box-shadow-light);
}

.mine-icon {
  width: 52px;
  height: 52px;
  flex-shrink: 0;
  display: flex;
  align-items: center;
  justify-content: center;
  border-radius: 14px;
  background: var(--brand-gradient);
  font-size: 24px;
  box-shadow: 0 6px 16px rgba(245, 65, 45, 0.25);
}

.mine-info {
  flex: 1;
}

.mine-label {
  font-size: 12px;
  color: var(--text-muted);
  font-weight: 600;
  letter-spacing: 1px;
}

.mine-stats {
  display: flex;
  align-items: center;
  gap: 24px;
  margin-top: 6px;
}

.mine-stat {
  display: flex;
  flex-direction: column;
  gap: 2px;
}

.stat-label {
  font-size: 12px;
  color: var(--text-muted);
}

.stat-value {
  font-size: 20px;
  font-weight: 700;
  color: var(--text-strong);
}

.stat-value.highlight {
  color: var(--brand-red);
}

.divider {
  width: 1px;
  height: 32px;
  background: #e8e9ed;
}

.mine-action {
  flex-shrink: 0;
  padding: 9px 18px;
  border-radius: 9px;
  background: var(--brand-gradient);
  color: #fff;
  font-size: 13px;
  font-weight: 600;
  text-decoration: none;
  box-shadow: 0 4px 12px rgba(245, 65, 45, 0.22);
  transition: transform 0.2s;
}

.mine-action:hover {
  transform: translateY(-2px);
  color: #fff;
}

/* 领奖台 */
.podium {
  display: flex;
  justify-content: center;
  align-items: flex-end;
  gap: 20px;
  margin-bottom: 32px;
  padding: 20px 0 0;
}

.podium-item {
  position: relative;
  width: 170px;
  text-align: center;
  padding: 20px 12px 0;
  background: #fff;
  border-radius: 16px 16px 0 0;
  box-shadow: var(--el-box-shadow-light);
  border: 1px solid rgba(0, 0, 0, 0.04);
  border-bottom: none;
}

.podium-item.place-1 {
  order: 2;
  padding-top: 12px;
  transform: translateY(-16px);
}

.podium-item.place-2 {
  order: 1;
}

.podium-item.place-3 {
  order: 3;
}

.medal {
  font-size: 30px;
  line-height: 1;
  margin-bottom: 8px;
}

.podium-avatar {
  width: 52px;
  height: 52px;
  margin: 0 auto 10px;
  border-radius: 50%;
  display: flex;
  align-items: center;
  justify-content: center;
  color: #fff;
  font-size: 20px;
  font-weight: 700;
  box-shadow: 0 4px 12px rgba(0, 0, 0, 0.12);
}

.podium-name {
  font-size: 13px;
  font-weight: 600;
  color: var(--text-strong);
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

.podium-score {
  margin: 6px 0 18px;
  font-size: 24px;
  font-weight: 800;
  color: var(--brand-red);
}

.podium-score small {
  font-size: 12px;
  font-weight: 500;
  color: var(--text-muted);
}

.podium-base {
  margin: 0 -13px;
  padding: 8px 0;
  border-radius: 0 0 14px 14px;
  color: #fff;
  font-size: 13px;
  font-weight: 700;
  letter-spacing: 1px;
}

/* 其余排名表 */
.table-card {
  background: #fff;
  border-radius: 14px;
  padding: 12px 20px;
  border: 1px solid rgba(0, 0, 0, 0.04);
  box-shadow: var(--el-box-shadow-light);
}

.rank-table {
  width: 100%;
  border-collapse: collapse;
}

.rank-table th {
  padding: 12px 8px;
  text-align: left;
  font-size: 12px;
  font-weight: 600;
  color: var(--text-muted);
  border-bottom: 1px solid #eef0f3;
}

.rank-table td {
  padding: 14px 8px;
  font-size: 14px;
  border-bottom: 1px solid #f4f5f7;
}

.rank-table tr:last-child td {
  border-bottom: none;
}

.rank-table .col-rank {
  width: 70px;
  text-align: center;
}

.rank-table .col-score {
  width: 100px;
  text-align: right;
}

.rank-num {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 28px;
  height: 28px;
  border-radius: 8px;
  background: #f2f3f6;
  color: #7a8290;
  font-size: 13px;
  font-weight: 700;
}

.user-cell {
  display: flex;
  align-items: center;
  gap: 10px;
  color: var(--text-strong);
  font-weight: 500;
}

.mini-avatar {
  width: 30px;
  height: 30px;
  border-radius: 50%;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  background: linear-gradient(135deg, #ffd9c7, #ffab8c);
  color: #c94a1f;
  font-size: 12px;
  font-weight: 700;
}

.score-text {
  font-size: 16px;
  font-weight: 700;
  color: var(--brand-red);
}

@media (max-width: 760px) {
  .podium {
    gap: 8px;
  }
  .podium-item {
    width: 32%;
    padding: 14px 6px 0;
  }
  .podium-avatar {
    width: 40px;
    height: 40px;
    font-size: 16px;
  }
  .mine-card {
    flex-wrap: wrap;
  }
}
</style>
