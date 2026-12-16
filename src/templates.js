import { themes, library, chart } from './catalog.js'
import { defaultSpec, makeWidget, profile, restyle, validateSpec } from './data.js'

export const layouts = [
  ['overview', '综合概览', '关键数字、走势和构成', ['stream', 'donut', 'table', 'rank']],
  ['trend', '趋势变化', '比较不同组的走势和各期总量', ['multi', 'bars', 'trendTable']],
  ['compare', '对比排名', '按指标排序，比较组间差异', ['rank', 'bar', 'table']],
  ['share', '构成占比', '按分类查看份额和明细', ['donut', 'tree', 'table']],
  ['detail', '明细分析', '分组明细、交叉分析和原始记录', ['table', 'heat', 'details']],
]
export const formats = [
  ['board', '交互看板'],
  ['message', '消息简报'],
  ['weekly', '团队复盘'],
  ['all', '全部格式'],
]
export const defaults = {
  wishboard: 1,
  layout: 'overview',
  theme: 'sky',
  format: 'board',
  components: [],
}
export const home = 'https://github.com/buttonsprite/wishboard'
export const templateIndex = {
  version: 1,
  example: { ...defaults, theme: 'swiss', layout: 'compare' },
  fields: {
    wishboard: '固定为 1',
    layout: '信息布局',
    theme: '视觉风格',
    format: '交付格式',
    components: '可选的额外组件 ID，保留顺序',
  },
  instructions:
    '按真实字段选择指标与分组。用 scripts/wishboard.mjs build 输入 --template JSON --out 看板.html。文字汇报用 scripts/report.mjs --board 看板.html --out 汇报目录。遇到缺字段先核实，不填充模拟值。',
  layouts: layouts.map(([id, name, use, charts]) => ({ id, name, use, charts })),
  formats: formats.map(([id, name]) => ({ id, name })),
  themes: themes.map(({ id, name, group }) => ({ id, name, group })),
  components: library,
}
export function template(input) {
  if (typeof input === 'string') {
    const text = input.trim()
    const last = text.split(/\r?\n/).at(-1)
    if (/^https?:/.test(last)) {
      const url = new URL(last)
      if (
        url.origin !== 'https://buttonsprite.github.io' ||
        url.pathname !== '/wishboard/' ||
        !url.searchParams.has('theme')
      )
        throw Error('请提供带模板参数的 Wishboard 链接。')
      input = fromQuery(url.search)
    } else input = JSON.parse(text.startsWith('{') ? text : last)
  }
  if (
    !input ||
    input.wishboard !== 1 ||
    !layouts.some(([k]) => k === input.layout) ||
    !themes.some((t) => t.id === input.theme) ||
    !formats.some(([k]) => k === input.format)
  )
    throw Error('请重新复制 Wishboard 模板，检查版本、布局、风格和交付格式。')
  const extra = input.components ?? []
  if (
    !Array.isArray(extra) ||
    extra.length > library.length ||
    extra.some((id) => typeof id !== 'string' || !Object.hasOwn(chart, id))
  )
    throw Error('模板含未知组件。')
  return {
    wishboard: 1,
    layout: input.layout,
    theme: input.theme,
    format: input.format,
    components: [...new Set(extra)],
  }
}
export function fromQuery(search) {
  const params = new URLSearchParams(search)
  return template({
    ...defaults,
    ...Object.fromEntries(
      ['layout', 'theme', 'format'].filter((k) => params.has(k)).map((k) => [k, params.get(k)]),
    ),
    components: (params.get('components') || '').split(',').filter(Boolean),
  })
}
export function queryOf(input) {
  const { layout, theme, format, components } = template(input)
  return new URLSearchParams({
    layout,
    theme,
    format,
    ...(components.length ? { components: components.join(',') } : {}),
  }).toString()
}
export function toAgent(input) {
  const safe = template(input)
  const look = themes.find((t) => t.id === safe.theme).name,
    layout = layouts.find(([k]) => k === safe.layout)[1],
    format = formats.find(([k]) => k === safe.format)[1]
  const extras = safe.components.map((k) => chart[k].name).join('、')
  return (
    '请用 Wishboard 的「' +
    look +
    '」风格做' +
    layout +
    (extras ? '，加上' + extras : '') +
    '，交付' +
    format +
    '。按我的真实数据匹配字段，只问还缺的关键信息。\n' +
    home +
    '\n' +
    JSON.stringify(safe)
  )
}
export function plan(data, input, { focus, group, date, period, op, title, other } = {}) {
  const recipe = template(input)
  const { metrics, dims, numeric, dates } = profile(data)
  const resolve = (list, name, fallback) => {
    if (name == null) return fallback
    const found = list.find((c) => c.label === name)
    if (!found) throw Error('缺少模板所需的字段「' + name + '」。')
    return found.i
  }
  const mi = resolve(metrics, focus, metrics[0].i)
  const spec = defaultSpec(data, 'overview', 'sky', mi)
  const mode = recipe.layout
  const dim = resolve(dims, group, spec.filter)
  const secondDim =
    dims.find(
      (c) =>
        c.i !== dim &&
        c.type === 'text' &&
        c.unique <= 100 &&
        !/编号|单号|订单号|编码|ID$|手机号/i.test(c.label),
    )?.i ??
    dims.find((c) => c.i !== dim && c.type === 'date')?.i ??
    dims.find((c) => c.i !== dim)?.i
  const alt = resolve(numeric, other, numeric.find((c) => c.i !== mi)?.i ?? -1)
  const metric = data.cols[mi]
  const method = op ?? metric?.op ?? 'count'
  spec.date = resolve(dates, date, spec.date)
  spec.filter = dim
  if (period != null) spec.period = Number(period)
  if (title) spec.title = title
  const additive =
    ['sum', 'count'].includes(method) && (method === 'count' || !data.rows.some((r) => r[mi] < 0))
  const shareOK = additive && (method === 'count' || data.rows.some((r) => r[mi] > 0))
  const requireChart = (id) => {
    const c = chart[id]
    if (c.date && (spec.date < 0 || data.cols[spec.date]?.unique < 2))
      throw Error(c.name + '需要日期列，请补充日期或选择对比排名。')
    if (c.two && (mi < 0 || alt === -1 || alt === mi)) throw Error(c.name + '需要两个不同的数值指标。')
    if (c.cross && secondDim == null) throw Error(c.name + '需要两个分组字段。')
    if (
      (c.group === '构成' ||
        ['stack', 'stream', 'stacked', 'normalized', 'percent', 'flow'].includes(id)) &&
      !shareOK
    )
      throw Error('占比需要可加且非负的指标，请选其他指标或改为排名。')
  }
  const item = (id, span, dimension = dim) => {
    requireChart(id)
    return makeWidget(id, data, {
      id,
      span,
      slot: id,
      m: mi,
      op: method,
      dim: dimension,
      split: dimension === dim ? (secondDim ?? dim) : dim,
      other: alt,
    })
  }
  const cards = spec.widgets
    .filter((w) => chart[w.id].metric)
    .map((w) => (w.m === mi ? { ...w, op: method } : w))
  const d2 = secondDim ?? dim
  let blocks
  switch (mode) {
    case 'trend':
      blocks = [item('multi', 8), item('bars', 4), item('trendTable', 12)]
      break
    case 'compare':
      blocks = [item('rank', 6), item('bar', 6, d2), item('table', 12)]
      break
    case 'share':
      blocks = [item('donut', 5), item('tree', 7, d2), item('table', 12)]
      break
    case 'detail':
      blocks = [item('table', 7), item(secondDim == null ? 'rank' : 'heat', 5), item('details', 12)]
      break
    default: {
      const existing = spec.widgets.filter((w) => !chart[w.id].metric)
      const category = group ? dim : existing[1].dim
      blocks = [
        item(spec.date < 0 || data.cols[spec.date]?.unique < 2 ? 'bar' : shareOK ? 'stream' : 'line', 7),
        item(shareOK ? 'donut' : 'rank', 5, category),
        item('table', 7, group ? dim : existing[2].dim),
        item('rank', 5),
      ]
    }
  }
  const built = restyle({ ...spec, widgets: [...cards, ...blocks] }, recipe.theme)
  if (mode === 'share' && built.widgets.filter((w) => w.id === 'tree').length > 1)
    built.widgets[cards.length].id = 'donut'
  const added = recipe.components.filter((id) => !built.widgets.some((w) => w.id === id))
  added.forEach((id, i) => {
    const span = chart[id].metric ? 3 : i === added.length - 1 && i % 2 === 0 ? 12 : 6
    const next = item(id, span)
    delete next.slot
    if (['gauge', 'goal'].includes(id) && focus == null && other == null)
      Object.assign(next, makeWidget(id, data, { span }))
    built.widgets.push(next)
  })
  built.template = recipe
  return validateSpec(data, built)
}
