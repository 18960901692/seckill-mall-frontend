// 与后端 Result / DTO 一一对应，字段以源码为准

export interface Result<T> {
  code: number
  message: string
  data: T
}

export interface UserDTO {
  id: number
  username: string
  createTime: string
}

// 商品列表接口返回 Map，字段由 ProductServiceImpl.listProducts() 决定
export interface ProductListItem {
  id: number
  name: string
  price: number
  hot: number
  stock: number
  createTime: string
}

// 商品详情 ProductDTO（不含 stock/version，库存走 /{id}/stock）
export interface ProductDTO {
  id: number
  name: string
  price: number
  hot: number
  createTime: string
}

export interface Orders {
  id: number
  orderNo: string
  userId: number
  productId: number
  status: number // 0 未支付 1 已支付 2 已取消
  amount: number
  payTime: string | null
  transactionId: string | null
  createTime: string
}

export interface PayResultDTO {
  orderNo: string
  status: number
  payTime: string
}

// 排行榜 top 接口的 Map：只含 userId（Redis ZSet member，字符串）与 score
export interface RankItem {
  userId: string
  score: number
  [key: string]: unknown
}

export interface MyRank {
  userId: number
  username: string
  score: number
  rank: number
}

// ============ 答题（题库在服务端，前端只拿题目与选项） ============
// GET /api/answer/questions 下发的题目，不含正确答案与解析
export interface QuestionItem {
  id: number
  title: string
  options: string[] // 下标 0-3 对应 A-D
}

// POST /api/answer/submit 服务端判题结果
export interface AnswerSubmitResult {
  correct: boolean
  correctOption: string // A-D
  analysis: string
  score: number // 当前总积分
}

// GET /api/answer/mine 答题历史（刷新后回显状态）
export interface AnswerMine {
  answeredIds: number[]
  correctCount: number
  score: number
}

// ============ 管理后台 ============
// 商品改价请求：三个字段均可选，只更新非 null 的字段（与后端 UpdateProductRequest 一致）
export interface UpdateProductRequest {
  name?: string
  price?: number
  hot?: 0 | 1
}

// 黑名单类型：后端 Redis key 为 blacklist:ip / blacklist:user
export type BlacklistType = 'ip' | 'user'

// ============ 支付宝沙箱支付 ============
// POST /api/pay/precreate 返回二维码码串，前端渲染成二维码图片
export interface PrepayResult {
  orderNo: string
  qrCode: string
  amount: number
}

// GET /api/pay/query?orderNo=xxx 返回支付状态
export interface PayQueryResult {
  orderNo: string
  paid: boolean
  tradeStatus: string
}
