<script setup lang="ts">
import { computed, onMounted, ref } from 'vue'
import { ElMessage } from 'element-plus'
import { answerApi } from '@/api'
import type { AnswerSubmitResult, QuestionItem } from '@/api/types'

/**
 * 答题模块（题库下沉服务端版）：
 * - 题目从 GET /answer/questions 下发，不含正确答案；提交所选选项（A-D），服务端判题
 * - 判题结果回显：正确选项高亮 + 解析，答错也能学到
 * - GET /answer/mine 回显答题历史，刷新页面后进度不丢
 * - 每题只能提交一次：后端 Redis Set 判重，重复提交返回 code=3001
 */

const questions = ref<QuestionItem[]>([])
const loading = ref(true)

/** 已作答题目 ID 集合（来自后端，刷新后恢复） */
const done = ref<Set<number>>(new Set())
/** 已答对的题数（来自后端统计） */
const correctCount = ref(0)
/** 当前总积分 */
const score = ref(0)

const answers = ref<Record<number, number>>({})
/** 本轮提交的判题结果：questionId -> { correct, correctOption, analysis } */
const results = ref<Record<number, AnswerSubmitResult>>({})
const submitting = ref<number | null>(null)

const progress = computed(() =>
  questions.value.length === 0 ? 0 : Math.round((done.value.size / questions.value.length) * 100),
)
const allDone = computed(() => questions.value.length > 0 && done.value.size === questions.value.length)

const optionLetter = (idx: number) => String.fromCharCode(65 + idx)

/** 某选项的样式类：已判题的题显示对错高亮；未答的题显示选中态 */
function optionClass(q: QuestionItem, idx: number) {
  const result = results.value[q.id]
  if (done.value.has(q.id)) {
    // 已判题：正确选项绿框；答错时的错误选择红框
    if (optionLetter(idx) === result?.correctOption) return 'right'
    if (result && !result.correct && answers.value[q.id] === idx) return 'wrong'
    return 'disabled'
  }
  return answers.value[q.id] === idx ? 'selected' : ''
}

async function submit(q: QuestionItem) {
  const selected = answers.value[q.id]
  if (selected === undefined) {
    ElMessage.warning('请先选择答案')
    return
  }
  if (done.value.has(q.id)) return
  submitting.value = q.id
  try {
    const result = await answerApi.submit(q.id, optionLetter(selected))
    results.value[q.id] = result
    done.value.add(q.id)
    if (result.correct) correctCount.value++
    score.value = result.score
    ElMessage.success(result.correct ? '🎉 回答正确，积分 +10' : '答错了，看看解析加深印象')
  } catch (e) {
    ElMessage.error((e as Error).message || '提交失败')
  } finally {
    submitting.value = null
  }
}

onMounted(async () => {
  try {
    // 题目与答题历史并行加载；历史用于恢复进度，避免刷新后看起来"未作答"但提交全报 3001
    const [qs, mine] = await Promise.all([answerApi.questions(), answerApi.mine()])
    questions.value = qs
    done.value = new Set(mine.answeredIds)
    correctCount.value = mine.correctCount
    score.value = mine.score
  } catch (e) {
    ElMessage.error((e as Error).message || '题目加载失败')
  } finally {
    loading.value = false
  }
})
</script>

<template>
  <div class="page" v-loading="loading">
    <div class="page-heading">
      <h2>知识<span class="title-accent">答题</span></h2>
      <p class="muted">题库由服务端下发 · 服务端判题 · 答对加分并进入排行榜</p>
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
        <div class="score-chip">积分 <strong>{{ score }}</strong></div>
      </div>
    </div>

    <!-- 全部答完提示 -->
    <div v-if="allDone" class="finish-banner">
      ✅ 全部 {{ questions.length }} 题已作答，答对 {{ correctCount }} 题，当前积分 {{ score }}。
      题库会持续扩充，敬请期待新题！
    </div>

    <!-- 题目列表 -->
    <div class="question-list">
      <div v-for="(q, i) in questions" :key="q.id" class="question-card" :class="{ answered: done.has(q.id) }">
        <div class="question-head">
          <span class="q-number">{{ String(i + 1).padStart(2, '0') }}</span>
          <span class="q-title">{{ q.title }}</span>
          <el-tag
            v-if="results[q.id]"
            :type="results[q.id].correct ? 'success' : 'danger'"
            effect="light"
            round
            size="small"
          >
            {{ results[q.id].correct ? '答对 +10' : '答错' }}
          </el-tag>
          <el-tag v-else-if="done.has(q.id)" type="info" effect="light" round size="small">已作答</el-tag>
        </div>

        <div class="options">
          <div
            v-for="(opt, idx) in q.options"
            :key="idx"
            class="option"
            :class="optionClass(q, idx)"
            @click="!done.has(q.id) && (answers[q.id] = idx)"
          >
            <span class="option-key">{{ optionLetter(idx) }}</span>
            <span class="option-text">{{ opt }}</span>
            <span v-if="optionClass(q, idx) === 'right'" class="option-mark">✓ 正确答案</span>
            <span v-else-if="optionClass(q, idx) === 'wrong'" class="option-mark">✗ 你的选择</span>
            <span v-else-if="optionClass(q, idx) === 'selected'" class="option-check">✓</span>
          </div>
        </div>

        <!-- 解析：提交后展示 -->
        <div v-if="results[q.id]" class="analysis">
          <span class="analysis-label">解析</span>
          <span class="analysis-text">{{ results[q.id].analysis || '暂无解析' }}</span>
        </div>

        <div class="q-actions" v-if="!done.has(q.id)">
          <el-button
            class="submit-btn"
            type="primary"
            size="small"
            :loading="submitting === q.id"
            @click="submit(q)"
          >
            提交答案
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
  max-width: 420px;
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

.score-chip {
  padding: 6px 14px;
  border-radius: 20px;
  background: rgba(255, 255, 255, 0.1);
  font-size: 12px;
  white-space: nowrap;
}

.score-chip strong {
  font-size: 15px;
  color: #ffab7a;
  margin-left: 2px;
}

/* 全部答完横幅 */
.finish-banner {
  padding: 14px 20px;
  margin-bottom: 20px;
  border-radius: 12px;
  background: #f0faf3;
  border: 1px solid #cdebd8;
  color: #2e7d4f;
  font-size: 13.5px;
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
  transition: border-color 0.2s;
}

.question-card.answered {
  border-color: #e4e7ee;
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

.option:hover:not(.disabled):not(.right):not(.wrong) {
  border-color: #ffab8c;
  background: var(--el-color-primary-light-9);
}

.option.selected {
  border-color: var(--el-color-primary);
  background: var(--el-color-primary-light-9);
  box-shadow: 0 0 0 3px rgba(255, 92, 56, 0.08);
}

.option.right {
  border-color: #7bc99a;
  background: #f2fbf5;
  cursor: default;
}

.option.wrong {
  border-color: #e79b9b;
  background: #fdf4f4;
  cursor: default;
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

.option.right .option-key {
  background: #47a56f;
  border-color: transparent;
  color: #fff;
}

.option.wrong .option-key {
  background: #d66a6a;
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

.option.right .option-text {
  color: #2e7d4f;
  font-weight: 600;
}

.option.wrong .option-text {
  color: #b05252;
}

.option-check {
  color: var(--el-color-success);
  font-weight: 700;
}

.option-mark {
  font-size: 11.5px;
  font-weight: 700;
  white-space: nowrap;
}

.option.right .option-mark {
  color: #47a56f;
}

.option.wrong .option-mark {
  color: #d66a6a;
}

/* 解析块 */
.analysis {
  display: flex;
  gap: 10px;
  margin-top: 16px;
  padding: 12px 16px;
  border-radius: 10px;
  background: #f6f7fb;
  border: 1px dashed #d8dce6;
  font-size: 13px;
  line-height: 1.7;
}

.analysis-label {
  flex-shrink: 0;
  font-weight: 700;
  color: #6a7286;
}

.analysis-text {
  color: #555e73;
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
