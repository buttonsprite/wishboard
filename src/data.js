import { fsum, quantile, group } from 'd3-array'
import { chart, ops, themes, audiences } from './catalog.js'
import { prepare } from './import.js'
import { windowFor, coverage } from './windows.js'
export const isStock = (name) =>
  /访客数|去重|人数|用户数|库存|余额|存量|独立访客|^uv$|unique users|inventory/i.test(name)
export const calculated = { ratio: '整体比率', weighted: '加权平均', distinct: '去重计数' }
export const calculatedOp = (op) => Object.hasOwn(calculated, op)
export const pairOp = (op) => op === 'ratio' || op === 'weighted'
export function formula(data, w) {
  const name = data.cols[w.m]?.label ?? '记录数',
    base = data.cols[w.other]?.label
  if (w.paired) return name + '合计，仅计入与' + base + '同时有效的记录'
  if (w.op === 'ratio') return name + '合计 ÷ ' + base + '合计 × 100%'
  if (w.op === 'weighted') return 'Σ（' + name + ' × ' + base + '）÷ ' + base + '合计'
  if (w.op === 'distinct') return '统计不重复的' + name + '，不计空值'
  if (w.m === -1) return '筛选后的记录行数'
  return name + ' · ' + (w.op === 'mean' ? '简单平均，未加权' : ops[w.op]) + '，不计空值'
}
export function validRow(w, r) {
  if (w.m === -1) return true
  if (r[w.m] == null || (w.paired && r[w.other] == null)) return false
  return !pairOp(w.op) || (r[w.other] != null && r[w.other] >= 0)
}
export function measure(rows, w) {
  if (w.op === 'distinct')
    return new Set(rows.filter((r) => validRow(w, r)).map((r) => r[w.m])).size || null
  const good = rows.filter((r) => validRow(w, r))
  const base = sum(good.map((r) => r[w.other]))
  if (!(base > 0)) return null
  return w.op === 'ratio'
    ? (100 * sum(good.map((r) => r[w.m]))) / base
    : sum(good.map((r) => r[w.m] * r[w.other])) / base
}

export const day = 86400000
export const iso = (n) => new Date(n).toISOString().slice(0, 10)
export const sum = (values) => fsum(values)
export const human = (n, d = 2) =>
  n == null || !Number.isFinite(n) ? '—' : n.toLocaleString('zh-CN', { maximumFractionDigits: d })
export const short = (n) =>
  Math.abs(n) >= 1e8
    ? human(n / 1e8, 1) + '亿'
    : Math.abs(n) >= 1e4
      ? human(n / 1e4, 1) + '万'
      : human(n, 1)
export const COUNT = { label: '记录数', i: -1, type: 'number', op: 'count', prefix: '', suffix: '' }
export function stats(values, op) {
  if (!values.length) return null
  switch (op) {
    case 'min':
      return values.reduce((a, b) => Math.min(a, b))
    case 'max':
      return values.reduce((a, b) => Math.max(a, b))
    case 'mean':
      return sum(values) / values.length
    case 'median':
      return quantile(values, 0.5)
    case 'count':
      return values.length
    case 'last':
      return values.at(-1)
    default:
      return sum(values)
  }
}
export function profile(data) {
  const numeric = data.cols.filter((c) => c.type === 'number')
  const dates = data.cols.filter((c) => c.type === 'date')
  const text = data.cols.filter((c) => c.type === 'text')
  const dims = text.filter((c) => c.unique > 1 && c.unique <= 100).sort((a, b) => a.unique - b.unique)
  for (const c of [...text, ...dates]) if (!dims.includes(c)) dims.push(c)
  return {
    metrics: [...numeric, COUNT],
    numeric,
    dims: dims.length ? dims : [{ label: '行号', i: -2 }],
    dates,
  }
}
export function makeWidget(id, data, patch = {}) {
  const def = chart[id]
  if (!def) throw Error('找不到组件 ' + id)
  const { metrics, dims } = profile(data)
  let m = metrics[0],
    second = metrics[1]
  const dim = dims[0]
  if (id === 'goal' || id === 'gauge') {
    const target = metrics.find((c) => /目标|预算|计划|target|budget|goal/i.test(c.label))
    const orders = metrics.find((c) => /订单量|成交数|订单数|orders/i.test(c.label))
    const visits = metrics.find((c) => /访客|访问量|visits/i.test(c.label))
    if (id === 'gauge' && orders && visits) {
      m = orders
      second = visits
    } else if (target) {
      m = metrics.find((c) => c.i !== target.i && c.i !== -1) || m
      second = target
    }
  }
  const stages =
    id === 'funnel'
      ? ['曝光量', '访客数', '加购量', '订单量']
          .map((label) => metrics.find((c) => c.label === label)?.i)
          .filter((i) => i != null)
      : []
  return {
    id,
    ...(stages.length >= 2 ? { stages } : {}),
    m: m.i,
    dim: dim.i,
    split: dims[1]?.i ?? dim.i,
    other: second?.i ?? -1,
    op: m.op,
    span: def.metric ? 3 : 6,
    unit: 'day',
    ...patch,
  }
}
export function defaultSpec(data, audience = 'overview', theme = 'sky', focus) {
  const { numeric, dims, metrics, dates } = profile(data),
    date = dates[0]?.i ?? -1,
    d = dims[0].i
  if (focus != null)
    for (const arr of [metrics, numeric]) {
      const idx = arr.findIndex((c) => c.i === focus)
      if (idx > 0) arr.unshift(...arr.splice(idx, 1))
    }
  const find = (re, fallback) => dims.find((c) => re.test(c.label))?.i ?? fallback
  const channel = find(/渠道|来源|channel/i, d),
    category = find(/品类|类别|分类|地区|category/i, dims[1]?.i ?? d)
  const item = find(/商品|产品名|内容|产品|product/i, dims[2]?.i ?? category)
  const safe = numeric.filter((c) => c.i === metrics[0].i || !isStock(c.label))
  const k = safe.length >= 4 ? safe.slice(0, 4) : [...safe, COUNT]
  let cards = k.map((m, i) =>
    makeWidget(date >= 0 ? 'spark' : 'number', data, { m: m.i, op: m.op, span: 12 / k.length }),
  )
  const negative = data.rows.some((r) => r[metrics[0].i] < 0)
  const share = negative || metrics[0].op === 'mean' ? 'rank' : 'donut'
  const groups =
    audience === 'analysis'
      ? [
          ['hist', d, 6],
          [numeric.length >= 2 ? 'scatter' : 'box', d, 6],
          ['summary', d, 12],
          ['details', d, 12],
        ]
      : audience === 'team'
        ? [
            ['rank', channel, 5],
            [date >= 0 ? 'multi' : 'bar', category, 7],
            [dims.length > 1 ? 'heat' : 'hist', channel, 6],
            ['table', item, 6],
            ['details', d, 12],
          ]
        : audience === 'brief'
          ? [
              [date >= 0 ? 'area' : 'rank', channel, 8],
              [share, category, 4],
            ]
          : [
              [
                date >= 0 ? (metrics[0].op === 'mean' || negative ? 'line' : 'stream') : 'bar',
                channel,
                7,
              ],
              [share, category, 5],
              ['table', item, 7],
              ['rank', channel, 5],
            ]
  const widgets = groups.map(([id, dim, span]) =>
    makeWidget(id, data, {
      span,
      dim,
      m: metrics[0].i,
      op: metrics[0].op,
      other: metrics[1]?.i ?? -1,
      split: dims.find((c) => c.i !== dim)?.i ?? dim,
    }),
  )
  if (audience === 'brief')
    cards = cards
      .slice(0, 3)
      .map((c) => ({ ...c, span: 12 / Math.min(3, cards.length), id: date >= 0 ? 'delta' : 'number' }))
  const title = data.sample ? data.sample : data.file.replace(/\.[^.]+$/, '') + '概览'
  return restyle(
    {
      title,
      audience,
      theme,
      date,
      filter: channel,
      period: date >= 0 && data.sample ? 30 : 0,
      widgets: [...cards, ...widgets].map((w) => ({ ...w, slot: w.id })),
    },
    theme,
  )
}
export function compatible(old, data, spec) {
  // A human observation belongs to exactly one source snapshot.
  const { finding: _oldFinding, ...layout } = spec
  function match(i) {
    if (i < 0) return i
    const orig = old.cols[i],
      n = data.cols.find(
        (c) =>
          c.label === orig?.label &&
          c.type === orig.type &&
          c.suffix === orig.suffix &&
          c.prefix === orig.prefix,
      )
    if (!n) throw Error('「' + (orig?.label || i) + '」缺失、格式或单位已变，请重新选择字段。')
    return n.i
  }
  return {
    ...layout,
    ...(spec.focus
      ? {
          focus: {
            ...spec.focus,
            m: match(spec.focus.m),
            other: match(spec.focus.other),
            dim: match(spec.focus.dim),
          },
        }
      : {}),
    date: match(spec.date),
    filter: match(spec.filter),
    widgets: spec.widgets.map((w) => ({
      ...w,
      ...(w.stages ? { stages: w.stages.map(match) } : {}),
      m: match(w.m),
      dim: match(w.dim),
      split: match(w.split),
      other: match(w.other),
    })),
  }
}
export function validateSpec(data, spec) {
  if (!themes.some((t) => t.id === spec.theme) || !audiences.some((a) => a[0] === spec.audience))
    throw Error('未知风格或用途。')
  if (!spec.widgets?.length || spec.widgets.length > 100 || typeof spec.title !== 'string')
    throw Error('看板需要 1 到 100 个组件和标题。')
  if (
    !(spec.date === -1 || data.cols[spec.date]?.type === 'date') ||
    !(spec.filter === -2 || data.cols[spec.filter]) ||
    !Number.isInteger(spec.period) ||
    spec.period < 0 ||
    spec.period > 3660
  )
    throw Error('时间范围或筛选字段无效。')
  for (const w of spec.widgets) {
    const c = chart[w.id]
    if (w.stages && (!Array.isArray(w.stages) || w.stages.some((i) => data.cols[i]?.type !== 'number')))
      throw Error('漏斗阶段需要数值列。')
    if (
      !Object.hasOwn(chart, w.id) ||
      (!Object.hasOwn(ops, w.op) && !calculatedOp(w.op)) ||
      !(w.m === -1 || data.cols[w.m]?.type === 'number' || (w.op === 'distinct' && data.cols[w.m])) ||
      !(w.other === -1 || data.cols[w.other]?.type === 'number') ||
      (calculatedOp(w.op) && (w.m < 0 || (pairOp(w.op) && (w.other < 0 || w.other === w.m)))) ||
      ![w.dim, w.split].every((i) => i === -2 || data.cols[i]) ||
      !Number.isInteger(w.span) ||
      w.span < 1 ||
      w.span > 12 ||
      !['day', 'week', 'month'].includes(w.unit)
    )
      throw Error('请检查组件或字段配置 ' + w.id)
    if (c.two && (w.m < 0 || w.other < 0 || w.m === w.other))
      throw Error('「' + c.name + '」需要两个不同的指标。')
    if (c.cross && w.dim === w.split) throw Error('「' + c.name + '」需要两个不同的分组。')
    if (c.date && spec.date === -1 && !w.daily) throw Error('「' + c.name + '」需要日期列。')
  }
  return spec
}
export const keyOf = (r, i) => (i === -2 ? '第 ' + (r.rowIndex + 1) + ' 行' : String(r[i] ?? '未填写'))
export const select = windowFor
export function by(rows, dim) {
  return [...group(rows, (r) => keyOf(r, dim))].map(([name, rows]) => ({ name, rows }))
}
export function model(data, sel, w) {
  const { current: rows, prior, date } = sel
  const m = data.cols[w.m] || COUNT,
    dim = data.cols[w.dim] || { label: '行号' },
    split = data.cols[w.split] || { label: '行号' },
    other = data.cols[w.other] || COUNT
  const vals = (rs, col = m) =>
    col.i === -1
      ? rs.map(() => 1)
      : (w.paired && col === m ? rs.filter((r) => validRow(w, r)) : rs)
          .map((r) => r[col.i])
          .filter((n) => n != null)
  const agg = (rs, col = m, op = col === m ? w.op : col.op) =>
    col === m && calculatedOp(op) ? measure(rs, w) : stats(vals(rs, col), col.i === -1 ? 'count' : op)
  const fmt = (n) =>
    n == null
      ? '—'
      : w.op === 'ratio'
        ? human(n) + '%'
        : ['count', 'distinct'].includes(w.op)
          ? human(n)
          : m.prefix + human(n) + m.suffix
  const values = vals(rows)
  const groups = (w.skipGroups ? [] : by(rows, w.dim))
    .map((g) => ({ ...g, v: agg(g.rows) }))
    .filter((g) => g.v != null)
    .sort((a, b) => b.v - a.v)
  const series =
    date < 0
      ? []
      : [
          ...group(
            rows.filter((r) => r[date]),
            (r) => {
              const s = r[date]
              if (w.unit === 'week') {
                const dt = new Date(s)
                return iso(+dt - ((dt.getUTCDay() + 6) % 7) * day)
              }
              return w.unit === 'month' ? s.slice(0, 7) : s
            },
          ),
        ]
          .map(([name, rows]) => ({ name, rows, v: agg(rows) }))
          .filter((x) => x.v != null)
          .sort((a, b) => a.name.localeCompare(b.name))
  const check = coverage(sel, (r) => validRow(w, r))
  const v = agg(rows)
  const previous = check.comparable ? agg(prior) : null
  const label =
    w.caption ||
    (w.op === 'ratio'
      ? m.label + ' / ' + other.label
      : m.i < 0 || w.op === 'sum'
        ? m.label
        : m.label + ' · ' + (calculated[w.op] || ops[w.op]))
  return {
    data,
    sel,
    rows,
    prior,
    series,
    groups,
    dim,
    split,
    m,
    other,
    w,
    v,
    previous,
    check,
    label,
    fmt,
    values,
    vals,
    agg,
  }
}
export function titleFor({ w, dim, label, m, split }) {
  const def = chart[w.id]
  if (w.title) return w.title
  const simple = m.label === '销售额' && w.op === 'sum'
  if (def.metric)
    return (
      {
        spark: label,
        number: label,
        columns: label,
        delta: label,
        count: '记录数',
        unique: dim.label + '种类数',
      }[w.id] || m.label + ' · ' + def.name
    )
  const name = dim.label
  if (['multi', 'bars', 'stack', 'area', 'line', 'stream'].includes(w.id))
    return (simple ? '销售' : label) + '趋势'
  if (w.id === 'matrix') return '指标相关性'
  if (w.id === 'funnel' && w.stages?.length) return '各阶段表现'
  if (w.id === 'gauge' || w.id === 'goal') return label + (w.id === 'goal' ? '达成率' : '比值')
  if (w.id === 'ratio' || w.id === 'ratioLine') return w.id === 'ratioLine' ? '比值趋势' : name + '比值'
  if (w.id === 'flow') return dim.label + '与' + split.label + ' · ' + label
  if (def.group === '构成' && w.id !== 'sunburst' && w.id !== 'mosaic')
    return name + '占比' + (simple ? '' : ' · ' + label)
  if (['lollipop', 'dot', 'bullet', 'rank', 'bar'].includes(w.id)) return name + label
  if (['table', 'dataBars', 'trendTable'].includes(w.id)) return name + '排行'
  return (
    {
      stream: (simple ? '销售' : label) + '趋势',
      donut: name + '占比' + (simple ? '' : ' · ' + label),
      rank: name + label,
      table: name + '排行',
      details: '数据明细',
      quality: '字段完整度',
      summary: '描述统计',
      pivot: name + '交叉表',
    }[w.id] || label + ' · ' + def.name
  )
}
export function sample() {
  const channels = ['天猫', '京东', '抖音', '小红书']
  const products = [
    ['轻量防风外套', '服饰'],
    ['云感精华水', '美妆'],
    ['磨砂玻璃杯', '家居'],
    ['无线蓝牙耳机', '数码'],
    ['亚麻休闲衬衫', '服饰'],
    ['旅行收纳包', '其他'],
    ['柔光台灯', '家居'],
    ['水润防晒乳', '美妆'],
    ['帆布托特包', '服饰'],
    ['迷你充电宝', '数码'],
  ]
  const grid = [
    [
      '日期',
      '渠道',
      '品类',
      '商品',
      '销售额',
      '订单量',
      '访客数',
      '退款金额',
      '目标销售额',
      '曝光量',
      '加购量',
    ],
  ]
  const pattern = [
    0.52, 0.62, 0.61, 0.51, 0.63, 0.8, 0.81, 0.68, 0.57, 0.55, 0.65, 0.85, 0.94, 0.85, 0.72, 0.73, 0.81,
    1.04, 1.11, 0.99, 0.88, 0.85, 0.9, 1.12, 1.27, 1.17, 1.02, 1.07, 1.27, 1.44,
  ]
  let seed = 136
  const random = () => (seed = (seed * 16807) % 2147483647) / 2147483647
  for (let i = 0; i < 60; i++) {
    const date = iso(Date.UTC(2026, 9, 16) + i * day)
    for (const [j, channel] of channels.entries()) {
      const factor =
        pattern[i % 30] *
        (i < 30 ? 0.85 : 1) *
        [0.42, 0.26, 0.19, 0.13][j] *
        (1 + Math.sin(i * 1.4 + j * 2) * 0.16)
      products.forEach(([product, cat], p) => {
        const sales = Math.round(
          11000 *
            factor *
            [0.225, 0.163, 0.101, 0.091, 0.097, 0.063, 0.069, 0.081, 0.066, 0.044][p] *
            (0.68 + random() * 0.64),
        )
        const orders = Math.round(sales / (52 + random() * 45)),
          visits = Math.round(sales / (1.6 + random() * 2.8))
        grid.push([
          date,
          channel,
          cat,
          product,
          sales,
          orders,
          visits,
          random() > 0.21 ? 0 : Math.ceil(sales * (i < 30 ? 0.33 : 0.23) * random()),
          260,
          visits * 4,
          Math.max(orders, Math.round(visits * 0.22)),
        ])
      })
    }
  }
  return { ...prepare({ grid, file: '店铺经营.csv' }), sample: '店铺经营概览' }
}

const treatments = {
  wall: ['stream', 'concentric', 'bullet', 'columns', 'dataBars'],
  bauhaus: ['stack', 'pie', 'rank', 'number', 'table'],
  memo: ['multi', 'waffle', 'lollipop', 'spark', 'table'],
  brass: ['area', 'half', 'bullet', 'spark', 'table'],
  chalk: ['multi', 'pie', 'dot', 'spark', 'table'],
  clean: ['line', 'donut', 'rank', 'number', 'table'],
  terminal: ['multi', 'strip', 'bullet', 'columns', 'dataBars'],
  press: ['multi', 'pie', 'lollipop', 'spark', 'table'],
  book: ['line', 'half', 'dot', 'number', 'table'],
  sketch: ['multi', 'pictogram', 'lollipop', 'spark', 'table'],
  swiss: ['stack', 'waffle', 'rank', 'columns', 'table'],
  pop: ['bars', 'pie', 'lollipop', 'columns', 'dataBars'],
  pixel: ['stack', 'waffle', 'rank', 'columns', 'dataBars'],
  candy: ['stack', 'bubble', 'rank', 'columns', 'table'],
  glow: ['multi', 'concentric', 'bullet', 'spark', 'table'],
  noir: ['area', 'half', 'dot', 'spark', 'table'],
  blueprint: ['multi', 'concentric', 'bullet', 'columns', 'dataBars'],
  ledger: ['stack', 'donut', 'bullet', 'columns', 'table'],
  draft: ['multi', 'strip', 'bullet', 'spark', 'table'],
  ink: ['area', 'pie', 'dot', 'spark', 'table'],
  round: ['stream', 'donut', 'lollipop', 'spark', 'table'],
  glass: ['area', 'bubble', 'rank', 'spark', 'table'],
  aqua: ['stream', 'half', 'rank', 'spark', 'table'],
  sun: ['stream', 'pie', 'rank', 'spark', 'table'],
}
export function restyle(spec, theme) {
  const ids = treatments[themes.find((t) => t.id === theme)?.style]
  const widgets = spec.widgets.map((w) => {
    if (!w.slot) return w
    const id = ids?.[['stream', 'donut', 'rank', 'spark', 'table'].indexOf(w.slot)] ?? w.slot
    return w.id === id ? w : { ...w, id }
  })
  return { ...spec, theme, widgets }
}
