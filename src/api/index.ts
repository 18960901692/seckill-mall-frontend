import request, { SKIP_401_REDIRECT } from './request'
import type {
  AnswerMine,
  AnswerSubmitResult,
  BlacklistType,
  MyRank,
  Orders,
  PayQueryResult,
  PayResultDTO,
  PrepayResult,
  ProductDTO,
  ProductListItem,
  QuestionItem,
  RankItem,
  UpdateProductRequest,
  UserDTO,
} from './types'

// 后端 login/register/answer/submit 都用 @RequestParam，必须用 params 传，不能发 JSON body
export const userApi = {
  register: (username: string, password: string) =>
    request.post<void>('/user/register', null, { params: { username, password } }),
  login: (username: string, password: string) =>
    request.post<UserDTO>('/user/login', null, { params: { username, password } }),
  // 探测登录态：未登录返回 401 是预期结果，跳过自动跳登录
  current: () => request.get<UserDTO>('/user/current', SKIP_401_REDIRECT),
  logout: () => request.post<void>('/user/logout'),
}

export const productApi = {
  // 新增的列表接口：一次拿到商品 + Redis 实时库存
  list: () => request.get<ProductListItem[]>('/product/list'),
  detail: (id: number) => request.get<ProductDTO>(`/product/${id}`),
  stock: (id: number) => request.get<number>(`/product/${id}/stock`),
}

export const seckillApi = {
  // 路径参数，无请求体
  buy: (productId: number) => request.post<Orders>(`/seckill/${productId}`),
}

export const orderApi = {
  my: (page = 1, size = 10) =>
    request.get<Orders[]>('/order/my', { params: { page, size } }),
  detail: (orderNo: string) => request.get<Orders>(`/order/${orderNo}`),
  pay: (orderNo: string) => request.post<PayResultDTO>(`/order/${orderNo}/pay`),
  cancel: (orderNo: string) => request.post<void>(`/order/${orderNo}/cancel`),
}

export const rankApi = {
  top: (n = 10) => request.get<RankItem[]>('/rank/top', { params: { n } }),
  mine: () => request.get<MyRank>('/rank/my'),
}

export const answerApi = {
  // 题库下发（不含答案），判题在服务端，前端不再自判对错上报
  questions: () => request.get<QuestionItem[]>('/answer/questions'),
  // 提交所选选项（A-D），返回判题结果 + 正确选项 + 解析 + 最新积分
  submit: (questionId: number, selected: string) =>
    request.post<AnswerSubmitResult>('/answer/submit', null, { params: { questionId, selected } }),
  // 我的答题历史：刷新页面后回显已答状态 / 答对数 / 积分
  mine: () => request.get<AnswerMine>('/answer/mine'),
}

/** 支付宝沙箱支付（precreate 扫码 + query 轮询查单） */
export const payApi = {
  // 支付模块是否可用（后端密钥/证书是否已配置），收银台进入时预检
  configured: () => request.get<boolean>('/pay/configured'),
  // 预下单：后端调用 alipay.trade.precreate，返回 qr_code 码串
  precreate: (orderNo: string) =>
    request.post<PrepayResult>('/pay/precreate', null, { params: { orderNo } }),
  // 轮询查单：后端调用 alipay.trade.query，避免依赖公网异步回调
  query: (orderNo: string) =>
    request.get<PayQueryResult>('/pay/query', { params: { orderNo } }),
}

/** 管理后台：商品改价（@RequestBody JSON） */
export const adminApi = {
  updateProduct: (id: number, req: UpdateProductRequest) =>
    request.post<void>(`/admin/product/${id}/update`, req),
  warmUp: (id: number) => request.post<void>(`/product/${id}/warmup`),
}

/** 黑名单管理：增删查是 @RequestParam，check 也是 */
export const blacklistApi = {
  check: (type: BlacklistType, key: string) =>
    request.get<{ blackListed: boolean }>('/blacklist/check', { params: { type, key } }),
  list: (type: BlacklistType) =>
    request.get<string[]>('/blacklist/list', { params: { type } }),
  add: (type: BlacklistType, key: string) =>
    request.post<void>('/blacklist/add', null, { params: { type, key } }),
  remove: (type: BlacklistType, key: string) =>
    request.delete<void>('/blacklist/remove', { params: { type, key } }),
}
