<script setup lang="ts">
import { computed, ref } from 'vue'
import { ElMessage } from 'element-plus'
import { answerApi } from '@/api'

/**
 * 后端 /api/answer/submit 只接受 questionId + correct 两个参数，
 * 没有题目查询接口（题目内容不在后端），所以题库内置在前端，仅用于演示加分。
 * 每题只能提交一次：后端用 Redis Set 判重，重复提交返回 code=3001。
 */
interface Question {
  id: number
  title: string
  options: string[]
  answer: number
}

const questions: Question[] = [
  {
    id: 1,
    title: 'Redis 中 String 类型的最大存储容量是多少？',
    options: ['512MB', '1GB', '4GB', '16GB'],
    answer: 0,
  },
  {
    id: 2,
    title: '下列哪个命令可用于查看 Redis 分布式锁是否由当前线程持有？',
    options: ['GET', 'EXISTS', 'isHeldByCurrentThread', 'TTL'],
    answer: 2,
  },
  {
    id: 3,
    title: 'RabbitMQ 中 TTL + 死信队列常用于实现什么？',
    options: ['负载均衡', '延时消息', '消息加密', '流量镜像'],
    answer: 1,
  },
  {
    id: 4,
    title: 'MySQL 乐观锁通常通过什么实现？',
    options: ['SELECT ... FOR UPDATE', '版本号字段', '表级锁', '唯一索引'],
    answer: 1,
  },
]

const answers = ref<Record<number, number>>({})
const submitting = ref<number | null>(null)
const done = ref<Set<number>>(new Set())
const correctCount = ref(0)

const progress = computed(() => Math.round((done.value.size / questions.length) * 100))

async function submit(q: Question) {
  const selected = answers.value[q.id]
  if (selected === undefined) {
    ElMessage.warning('请先选择答案')
    return
  }
  if (done.value.has(q.id)) {
    ElMessage.warning('该题已作答')
    return
  }
  const isCorrect = selected === q.answer
  submitting.value = q.id
  try {
    await answerApi.submit(q.id, isCorrect)
    done.value.add(q.id)
    if (isCorrect) correctCount.value++
    ElMessage.success(isCorrect ? '🎉 回答正确，积分已增加' : '已提交，继续加油')
  } catch (e) {
    ElMessage.error((e as Error).message || '提交失败')
  } finally {
    submitting.value = null
  }
}
</script>

<template>
  <div class="page">
    <div class="page-heading">
      <h2>知识<span class="title-accent">答题</span></h2>
      <p class="muted">答对加分并进入排行榜 · 题目由前端内置，后端仅记录题号与正误</p>
    </div>

    <!-- 进度卡 -->
    <div class="progress-card">
      <div class="progress-left">
        <div class="progress-ring">
          <span>{{ done.size }}<small>/{{ questions.length }}</small></span>
        </div>
        <div class="progress-info">
          <div class="progress-title">答题进度</div>
          <div class="progress-sub">已答 {{ done.size }} 题 · 答对 {{ correctCount }} 题</div>
        </div>
      </div>
      <div class="progress-right">
        <div class="progress-track">
          <div class="progress-fill" :style="{ width: progress + '%' }"></div>
        </div>
        <div class="progress-percent">{{ progress }}%</div>
      </div>
    </div>

    <!-- 题目列表 -->
    <div class="question-list">
      <div v-for="(q, i) in questions" :key="q.id" class="question-card" :class="{ answered: done.has(q.id) }">
        <div class="question-head">
          <span class="q-number">{{ String(i + 1).padStart(2, '0') }}</span>
          <span class="q-title">{{ q.title }}</span>
          <el-tag v-if="done.has(q.id)" type="success" effect="light" round size="small">已作答</el-tag>
        </div>

        <div class="options">
          <div
            v-for="(opt, idx) in q.options"
            :key="idx"
            class="option"
            :class="{
              selected: answers[q.id] === idx,
              disabled: done.has(q.id),
            }"
            @click="!done.has(q.id) && (answers[q.id] = idx)"
          >
            <span class="option-key">{{ String.fromCharCode(65 + idx) }}</span>
            <span class="option-text">{{ opt }}</span>
            <span v-if="answers[q.id] === idx" class="option-check">✓</span>
          </div>
        </div>

        <div class="q-actions">
          <el-button
            class="submit-btn"
            type="primary"
            size="small"
            :loading="submitting === q.id"
            :disabled="done.has(q.id)"
            @click="submit(q)"
          >
            {{ done.has(q.id) ? '已提交' : '提交答案' }}
          </el-button>
        </div>
      </div>
    </div>
  </div>
</template>

<style scoped>
/* 进度卡 */
.progress-card {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 30px;
  padding: 24px 30px;
  margin-bottom: 28px;
  border-radius: 16px;
  background: linear-gradient(120deg, #2b2135 0%, #1c1f2b 65%, #2a1a24 100%);
  color: #fff;
  box-shadow: 0 10px 30px rgba(28, 31, 43, 0.18);
}

.progress-left {
  display: flex;
  align-items: center;
  gap: 16px;
}

.progress-ring {
  width: 58px;
  height: 58px;
  flex-shrink: 0;
  border-radius: 50%;
  display: flex;
  align-items: center;
  justify-content: center;
  background: var(--brand-gradient);
  font-size: 20px;
  font-weight: 800;
  box-shadow: 0 6px 18px rgba(245, 65, 45, 0.35);
}

.progress-ring small {
  font-size: 11px;
  font-weight: 500;
  opacity: 0.85;
}

.progress-title {
  font-size: 16px;
  font-weight: 700;
  margin-bottom: 4px;
}

.progress-sub {
  font-size: 12px;
  color: rgba(255, 255, 255, 0.55);
}

.progress-right {
  display: flex;
  align-items: center;
  gap: 14px;
  flex: 1;
  max-width: 320px;
}

.progress-track {
  flex: 1;
  height: 8px;
  border-radius: 5px;
  background: rgba(255, 255, 255, 0.12);
  overflow: hidden;
}

.progress-fill {
  height: 100%;
  border-radius: 5px;
  background: var(--brand-gradient);
  transition: width 0.4s ease;
}

.progress-percent {
  font-size: 13px;
  font-weight: 600;
  color: #ffab7a;
  min-width: 38px;
  text-align: right;
}

/* 题目卡片 */
.question-list {
  display: flex;
  flex-direction: column;
  gap: 18px;
}

.question-card {
  padding: 24px 28px;
  background: #fff;
  border-radius: 14px;
  border: 1px solid rgba(0, 0, 0, 0.04);
  box-shadow: var(--el-box-shadow-light);
  transition: border-color 0.2s, opacity 0.2s;
}

.question-card.answered {
  border-color: #d9f0e2;
  background: linear-gradient(180deg, #fafffb 0%, #fff 40%);
}

.question-head {
  display: flex;
  align-items: center;
  gap: 12px;
  margin-bottom: 18px;
}

.q-number {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 32px;
  height: 32px;
  flex-shrink: 0;
  border-radius: 9px;
  background: var(--brand-gradient);
  color: #fff;
  font-size: 13px;
  font-weight: 700;
}

.q-title {
  flex: 1;
  font-size: 15px;
  font-weight: 600;
  color: var(--text-strong);
}

.options {
  display: grid;
  grid-template-columns: repeat(2, 1fr);
  gap: 10px;
}

.option {
  display: flex;
  align-items: center;
  gap: 12px;
  padding: 12px 14px;
  border-radius: 10px;
  border: 1.5px solid #e8eaef;
  background: #fafbfc;
  cursor: pointer;
  transition: all 0.18s;
  user-select: none;
}

.option:hover:not(.disabled) {
  border-color: #ffab8c;
  background: var(--el-color-primary-light-9);
}

.option.selected {
  border-color: var(--el-color-primary);
  background: var(--el-color-primary-light-9);
  box-shadow: 0 0 0 3px rgba(255, 92, 56, 0.08);
}

.option.disabled {
  cursor: default;
}

.option-key {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 26px;
  height: 26px;
  flex-shrink: 0;
  border-radius: 7px;
  background: #fff;
  border: 1px solid #dfe2e8;
  color: #8a91a0;
  font-size: 12px;
  font-weight: 700;
}

.option.selected .option-key {
  background: var(--brand-gradient);
  border-color: transparent;
  color: #fff;
}

.option-text {
  flex: 1;
  font-size: 13.5px;
  color: #4a5160;
}

.option.selected .option-text {
  color: var(--brand-red);
  font-weight: 600;
}

.option-check {
  color: var(--el-color-success);
  font-weight: 700;
}

.q-actions {
  display: flex;
  justify-content: flex-end;
  margin-top: 18px;
}

.submit-btn {
  padding: 8px 22px;
  border: none;
  border-radius: 8px;
  background: var(--brand-gradient);
  font-weight: 600;
}

.submit-btn:hover:not(.is-disabled) {
  background: var(--brand-gradient);
  opacity: 0.9;
}

@media (max-width: 760px) {
  .progress-card {
    flex-direction: column;
    align-items: stretch;
    gap: 16px;
  }
  .options {
    grid-template-columns: 1fr;
  }
}
</style>
