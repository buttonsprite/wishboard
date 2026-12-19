import { calculatedOp, pairOp, validateSpec, select, compatible, restyle } from './data.js'
import { isIdentifier, isStock, fixFocus, paths, attachFinding } from './insights.js'
import { plan, defaults } from './templates.js'
import { chart } from './catalog.js'
export const version = '0.7.0'

function field(data, name) {
  const col = data.cols.find((c) => c.label === name)
  if (!col) throw Error('表中没有「' + name + '」。')
  return col
}
export function scope(state, o) {
  const { data } = state
  const spec = { ...state.spec }
  if (o.date) {
    const col = field(data, o.date)
    if (col.type !== 'date') throw Error('请选择日期列。')
    spec.date = col.i
  }
  if (o.period !== undefined) {
    spec.week = o.period === 'last-week'
    spec.period = spec.week ? 7 : Number(o.period)
    delete spec.range
  }
  if (o.from || o.to) {
    if (o.period !== undefined) throw Error('请只指定日期区间或天数。')
    spec.range = { from: o.from, to: o.to }
    spec.period = 0
    spec.week = false
  }
  if (o.compare === 'month') {
    if (o.from || o.to || o.period !== undefined)
      throw Error('--compare month 已经定义了本月与上月同期，请勿同时指定日期或天数。')
    delete spec.range
    spec.week = false
    spec.period = 0
  } else if (spec.compare === 'month' && (o.period !== undefined || o.from || o.to))
    spec.compare = 'previous'
  if (o.compare) spec.compare = o.compare
  if (
    ((o.alert && o.alert !== 'off') || (o.compare && o.compare !== 'none')) &&
    spec.compare !== 'month' &&
    !spec.range &&
    !spec.period
  )
    throw Error('比较和提醒需要 --period 或明确的 --from 和 --to。')
  if (o.alert != null) {
    if (o.alert === 'off') delete spec.alert
    else {
      spec.alert = Number(o.alert)
      if (!Number.isFinite(spec.alert) || spec.alert <= 0) throw Error('提醒阈值需为正百分数。')
    }
  }
  if (o.drill) spec.drill = o.drill.split(',').map((s) => s.trim())
  for (const key of spec.drill || []) field(data, key)
  let where = paths(data, state.spec, state.filter)
  if (o.where != null) {
    const inherited = where
    where = JSON.parse(o.where)
    if (!where || Array.isArray(where) || typeof where !== 'object')
      throw Error('--where 需要字段与筛选值组成的 JSON 对象。')
    if (o.refine && Object.keys(where).length) where = { ...inherited, ...where }
  }
  if (o.by) {
    const col = field(data, o.by)
    if (col.type !== 'text' || isIdentifier(col.label)) throw Error('请按不含个人标识的分类字段拆分。')
    spec.filter = col.i
  }
  const primary = data.cols[spec.filter]?.label
  let filter = ''
  if (primary && Object.hasOwn(where, primary)) {
    filter = where[primary]
    if (typeof filter !== 'string' || !filter) throw Error('分组值应为非空文本。')
    delete where[primary]
  }
  if (o.filter != null) {
    if (!primary) throw Error('请先选择分组字段。')
    filter = o.filter
  }
  spec.where = where
  const result = { ...state, spec, filter }
  validateSpec(data, spec)
  const sel = select(data, spec, filter)
  if (filter && !sel.choices.includes(filter)) throw Error('没有找到筛选值「' + filter + '」。')
  if (!sel.current.length) throw Error('筛选范围内没有记录。')
  if (o.finding !== undefined) attachFinding(result, o.finding)
  return result
}
export function designFor(data, o, prev, legacy, recipe) {
  if (o.period === 'last-week') o = { ...o, period: '7', week: true }
  const op = o.op
  const derived = calculatedOp(op)
  let state
  if (derived || o.layout) {
    if (o.charts || o.audience) throw Error('指定计算指标或布局后，请使用 --layout 选择版式。')
    const col = derived ? field(data, o.metric) : null
    const base = pairOp(op) ? field(data, o.other) : null
    if (
      base &&
      (base.type !== 'number' ||
        col.type !== 'number' ||
        base.i === col.i ||
        data.rows.some((r) => r[base.i] != null && r[base.i] < 0))
    )
      throw Error('比率和加权平均需要两列不同的数值，分母或权重不能为负。')
    if (base && (base.suffix === '%' || (op === 'ratio' && col.suffix === '%')))
      throw Error('整体比率需要原始分子和分母，权重请使用普通数值。')
    // A distinct count may operate on a string ID. Do not convert the actual IDs to numbers.
    const shape =
      op === 'distinct'
        ? { ...data, cols: data.cols.map((c) => (c.i === col.i ? { ...c, type: 'number' } : c)) }
        : data
    const input = recipe || {
      ...defaults,
      layout: o.layout || (derived ? 'compare' : 'overview'),
      theme: o.theme || prev?.spec.theme || defaults.theme,
    }
    const spec = plan(shape, input, {
      focus: o.metric,
      group: o.group,
      date: o.date,
      period: o.period,
      op: derived ? 'mean' : op,
      other: o.other,
      title: o.title,
    })
    if (derived) {
      const allowed = [
        'spark',
        'number',
        'columns',
        'delta',
        'rank',
        'bar',
        'dot',
        'bullet',
        'lollipop',
        'table',
        'dataBars',
        'trendTable',
        'line',
        'multi',
        'bars',
        'heat',
        'details',
        'pivot',
      ]
      spec.widgets = spec.widgets.map((w) => {
        if (w.m !== col.i) return w
        if (!allowed.includes(w.id)) throw Error('该图表不能使用计算指标，请改用对比、趋势或明细。')
        return { ...w, op, caption: o.label, other: base?.i ?? -1 }
      })
    }
    state = { data, spec, filter: '', preview: true }
  } else if (prev && !o.metric && !op && !o.group && !o.charts && !o.other) {
    const spec = compatible(prev.data, data, prev.spec)
    if (o.title) spec.title = o.title
    state = {
      data,
      spec: o.theme ? restyle(spec, o.theme) : spec,
      filter: prev.filter || '',
      preview: true,
    }
  } else {
    state = legacy(data, o, prev)
    if (o.metric || op || o.charts) delete state.spec.focus
  }
  if (derived) {
    const spec = state.spec
    const card = spec.widgets[0]
    if (pairOp(op)) {
      // Show the actual numerator and weighting base alongside the result, never the unweighted percentage.
      const operands = [card.m, card.other].filter((i) => op === 'ratio' || i !== card.m)
      const cards = [
        card,
        ...operands.map((i) => ({
          ...card,
          m: i,
          op: 'sum',
          caption: undefined,
          other: i === card.m ? card.other : card.m,
          paired: true,
        })),
      ]
      spec.widgets = [
        ...cards.map((w) => ({ ...w, span: 12 / cards.length })),
        ...spec.widgets.filter((w) => !chart[w.id].metric),
      ]
    }
  }
  if (o.label && !derived) throw Error('--label 仅用于比率、加权平均或去重计数。')
  if (!data.github) {
    const spec = state.spec
    if (!prev && !derived && !o.charts && spec.widgets.some((w) => chart[w.id].metric)) {
      const ids = new Set(spec.widgets.filter((w) => chart[w.id].metric).map((w) => w.m))
      const alt = data.cols.find(
        (c) =>
          c.type === 'number' &&
          !ids.has(c.i) &&
          !isStock(c.label) &&
          /加购量|件数|销量|订单量/.test(c.label),
      )
      if (alt)
        spec.widgets = spec.widgets.map((w, i) =>
          i && chart[w.id].metric && data.cols[w.m]?.label === '目标销售额'
            ? { ...w, m: alt.i, op: alt.op }
            : w,
        )
    }
    if (!prev && !o.charts && !o.template) {
      const graphs = spec.widgets.filter((w) => !chart[w.id].metric)
      const bars = graphs.filter(
        (w) =>
          w.id === 'bar' &&
          (isIdentifier(data.cols[w.dim]?.label || '') ||
            graphs.some(
              (v) => v !== w && ['rank', 'dot', 'lollipop', 'bullet'].includes(v.id) && v.dim === w.dim,
            )),
      )
      spec.widgets = spec.widgets.filter((w) => !bars.includes(w))
      if (bars.length)
        for (const w of spec.widgets)
          if (['rank', 'dot', 'lollipop', 'bullet'].includes(w.id)) w.span = 12
    }
    for (const w of spec.widgets)
      if (pairOp(w.op) && data.rows.some((r) => r[w.other] < 0)) throw Error('分母或权重不能为负。')
    fixFocus(spec)
  }
  delete state.spec.finding
  return scope(state, o.week ? { ...o, period: 'last-week' } : o)
}
