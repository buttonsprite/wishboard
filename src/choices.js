import { themes } from './catalog.js'
import { template, defaults, plan } from './templates.js'
import { restyle, validateSpec, sample, select } from './data.js'

// User choices are intentionally independent. A preview contains no chosen delivery format.
export const sampleTopics = [
  {
    id: 'sales',
    label: '销售额最近是涨是跌？',
    layout: 'trend',
    metric: '销售额',
    group: '渠道',
    title: '销售趋势',
  },
  {
    id: 'channels',
    label: '哪些渠道卖得最好？',
    layout: 'compare',
    metric: '销售额',
    group: '渠道',
    title: '渠道销售对比',
  },
  {
    id: 'mix',
    label: '销售额主要来自哪些品类？',
    layout: 'share',
    metric: '销售额',
    group: '品类',
    title: '品类销售构成',
  },
  {
    id: 'refunds',
    label: '哪些商品的退款金额最高？',
    layout: 'compare',
    metric: '退款金额',
    group: '商品',
    title: '商品退款对比',
  },
]
export const defaultLooks = ['sky', 'terminal', 'press', 'swiss']
export const deliveryOptions = [
  ['board', '交互看板'],
  ['message', '消息简报'],
  ['weekly', '团队复盘'],
  ['all', '全部生成'],
]
export function comparisons(state, ids = defaultLooks) {
  if (ids.length < 2 || ids.length > 6 || new Set(ids).size !== ids.length)
    throw Error('小样需要 2 到 6 种不同风格。')
  const choices = ids.map((id, n) => {
    const theme = themes.find((t) => t.id === id)
    if (!theme) throw Error('不支持的风格 ' + id)
    return { code: String.fromCharCode(65 + n), theme: id, name: theme.name }
  })
  const { data, spec, filter = '' } = state
  if (!select(data, spec, filter).current.length) throw Error('筛选后没有可用于预览的记录。')
  const draft = { ...spec }
  if (draft.template) draft.template = { ...draft.template, format: null }
  return { data, spec: draft, filter, preview: true, choices }
}
export function resolveChoice(state, code, format) {
  if (!Array.isArray(state?.choices)) throw Error('请使用 preview 生成的小样文件。')
  const match = state.choices.find(
    (c) => c.code === String(code).toUpperCase() || c.theme === code || c.name === code,
  )
  if (!match) throw Error('请指定用户选定的风格编号。')
  if (!deliveryOptions.some(([key]) => key === format)) throw Error('请指定用户选定的交付格式。')
  const { data, spec, filter = '' } = state
  const chosen = restyle(spec, match.theme)
  if (chosen.template) chosen.template = template({ ...chosen.template, theme: match.theme, format })
  validateSpec(data, chosen)
  return { data, spec: chosen, filter, preview: true }
}
export function demoPreview(id, choice, format, styles) {
  const topic = sampleTopics.find((v) => v.id === id)
  if (!topic) return null
  const data = sample()
  const spec = plan(
    data,
    { ...defaults, layout: topic.layout },
    { focus: topic.metric, group: topic.group, title: topic.title + ' · 模拟数据' },
  )
  // Visitors cannot be deduplicated across days. Display add-to-cart events instead.
  const addToCart = data.cols.find((c) => c.label === '加购量')
  for (const widget of spec.widgets)
    if (data.cols[widget.m]?.label === '目标销售额') widget.m = addToCart.i
  const board = comparisons({ data, spec }, styles)
  if (!choice) return board
  return resolveChoice(board, choice, format)
}
