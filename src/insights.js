import { coverage } from './windows.js'
import { by, isStock, formula, human, model, select, validRow, pairOp } from './data.js'

export const isIdentifier = (name) =>
  /编号|号码|号$|编码|电话|联系人|姓名|邮箱|地址|证件|密码|手机|账号|用户|客户|身份证|token|password|email|address|phone|id$/i.test(
    name,
  )
export { isStock } from './data.js'
export const inverse = (name) =>
  /退款|退货|流失|客诉|投诉|故障|差评|失败|成本|超时|refund|churn|loss|error/i.test(name)
const percent = (n) => human(Math.abs(n) * 100, 1) + '%'
const plus = (n, fmt) => (n == null ? '—' : (n > 0 ? '+' : n < 0 ? '-' : '') + fmt(Math.abs(n)))
function movement(value, previous, fmt) {
  const change = previous == null || value == null ? null : value - previous
  const rate = change != null && previous > 0 ? change / previous : null
  return {
    change,
    rate,
    difference: plus(change, fmt).replace(/%$/, ' 个百分点'),
    rateText: plus(rate, percent),
  }
}
const signed = (n, fmt) => (n === 0 ? '持平' : (n > 0 ? '增加 ' : '减少 ') + fmt(Math.abs(n)))
export const focusWidget = (spec) =>
  spec.focus ||
  spec.widgets.find((w) =>
    [
      'number',
      'spark',
      'columns',
      'delta',
      'rank',
      'bar',
      'line',
      'table',
      'area',
      'stream',
      'multi',
      'dataBars',
      'trendTable',
    ].includes(w.id),
  ) ||
  spec.widgets[0] || { m: -1, dim: -2, op: 'count', other: -1, unit: 'day' }
export function fixFocus(spec) {
  if (!spec.focus) {
    const { m, op, other, dim, caption } = focusWidget(spec)
    spec.focus = { id: 'number', m, op, other, dim, caption, unit: 'day' }
  }
  return spec
}
export function fields(data, spec, sel) {
  const names = spec.drill || []
  const ordered = [
    spec.filter,
    ...names.map((n) => data.cols.find((c) => c.label === n)?.i),
    ...data.cols.map((c) => c.i),
  ]
  return [...new Set(ordered)]
    .map((i) => data.cols[i])
    .filter(
      (c) =>
        c &&
        c.type === 'text' &&
        c.unique <= 500 &&
        !isIdentifier(c.label) &&
        (!sel.filter || c.i !== spec.filter) &&
        !Object.hasOwn(sel.where || {}, c.label) &&
        new Set(sel.current.map((r) => r[c.i])).size > 1,
    )
}
export function paths(data, spec, filter) {
  return {
    ...(filter && spec.filter >= 0 ? { [data.cols[spec.filter].label]: filter } : {}),
    ...spec.where,
  }
}
export function displayWidget(w, dims, locked) {
  if (
    !locked.length ||
    ![
      'rank',
      'dot',
      'bar',
      'lollipop',
      'bullet',
      'dataBars',
      'table',
      'trendTable',
      'donut',
      'waffle',
      'tree',
      'pie',
      'strip',
      'half',
      'multi',
    ].includes(w.id)
  )
    return w
  if (!locked.includes(w.dim)) return w
  if (!dims.length)
    return ['table', 'dataBars', 'trendTable'].includes(w.id) ? { ...w, id: 'details' } : null
  return { ...w, dim: dims[0].i, title: undefined }
}
function scopeKey(spec, filter) {
  const { m, op, other } = focusWidget(spec)
  return JSON.stringify([
    m,
    op,
    other,
    spec.filter,
    filter || '',
    spec.where || {},
    spec.date,
    spec.period,
    !!spec.week,
    spec.range,
    spec.compare || 'previous',
  ])
}
// Keep optional, verified observations with their original scope only.
export function attachFinding(state, text) {
  const clean = text.trim()
  if (!clean || clean.length > 160 || /[\r\n]/.test(clean))
    throw Error('请提供不超过 160 字、已经核实的单行发现。')
  state.spec.finding = { text: clean, key: scopeKey(state.spec, state.filter) }
}
function breakdown(m, dim) {
  if (!dim) return []
  const before = new Map(by(m.prior, dim.i).map((g) => [g.name, g.rows]))
  return by(m.rows, dim.i)
    .map((g) => {
      const value = m.agg(g.rows)
      const prior = before.get(g.name)
      const comparable =
        m.previous != null &&
        prior &&
        coverage({ ...m.sel, current: g.rows, prior }, (r) => validRow(m.w, r)).comparable
      const previous = comparable ? m.agg(prior) : null
      return {
        name: g.name,
        value,
        previous,
        ...movement(value, previous, m.fmt),
        formatted: m.fmt(value),
        previousText: m.fmt(previous),
      }
    })
    .filter((g) => g.value != null)
    .sort((a, b) => b.value - a.value)
}
// Use all eligible groups before limiting the displayed table. Preserve ties.
function extrema(groups) {
  function pick(field, sign) {
    const values = groups.filter((g) => g[field] != null && sign * g[field] > 0)
    const max = Math.max(0, ...values.map((g) => sign * g[field]))
    return values.filter((g) => g[field] * sign === max)
  }
  return {
    largestDecrease: pick('change', -1),
    largestIncrease: pick('change', 1),
    largestRateDrop: pick('rate', -1),
    largestRateRise: pick('rate', 1),
  }
}
function describeDrops(extremes, m) {
  const { largestDecrease: d, largestRateDrop: p } = extremes
  const names = (xs) =>
    xs.length <= 3
      ? xs.map((g) => g.name).join('、')
      : xs
          .slice(0, 2)
          .map((g) => g.name)
          .join('、') +
        '等 ' +
        xs.length +
        ' 组'
  if (!d.length) return ''
  const amount =
    names(d) +
    (d.length > 1 ? '各' : '') +
    '减少 ' +
    m.fmt(-d[0].change).replace(/%$/, ' 个百分点') +
    '，减少额' +
    (d.length > 1 ? '并列' : '') +
    '最大'
  if (!p.length) return amount + '。'
  if (d.length === 1 && p.length === 1 && p[0] === d[0])
    return (
      names(d) +
      '减少 ' +
      m.fmt(-d[0].change).replace(/%$/, ' 个百分点') +
      '，下降 ' +
      percent(p[0].rate) +
      '，减少额和降幅均最大。'
    )
  return (
    amount +
    '。' +
    names(p) +
    (p.length > 1 ? '并列' : '') +
    '下降 ' +
    percent(p[0].rate) +
    '，降幅最大。'
  )
}
function inGroup(m, dim, name) {
  const match = (row) => String(row[dim.i] ?? '未填写') === name
  return { ...m, rows: m.rows.filter(match), prior: m.prior.filter(match) }
}
function exceptionFor(m, dims, groups, change) {
  if (!change || groups.length < 2 || groups.some((g) => g.change == null)) return null
  const dim = dims[0]
  if (!dim || by(m.prior, dim.i).length !== groups.length || by(m.rows, dim.i).length !== groups.length)
    return null
  const outliers = groups.filter((g) => g.change * change < 0)
  if (outliers.length !== 1) return null
  const out = outliers[0]
  const sub = dims[1]
  const child = sub ? biggest(breakdown(inGroup(m, dim, out.name), sub), out.change) : null
  const line =
    out.name +
    '是唯一' +
    m.label +
    (out.change > 0 ? '上升' : '下降') +
    '的' +
    dim.label +
    '，' +
    signed(out.change, m.fmt) +
    (child ? '，其中' + child.name + signed(child.change, m.fmt) : '') +
    '。'
  return { ...out, child, childDimension: sub?.label, line }
}
function biggest(rows, total) {
  if (!total) return null
  return (
    rows
      .filter((g) => g.change * total > 0)
      .sort((a, b) => Math.abs(b.change) - Math.abs(a.change))[0] ?? null
  )
}
export function metricInfo(m) {
  const { v, previous, check, w, rows, data } = m
  const valid = rows.filter((r) => validRow(w, r)).length
  const notes = []
  if (pairOp(w.op) && check.comparable && previous == null) notes.push('上期分母合计不为正，暂不比较。')
  if (check.reason) notes.push(check.reason)
  if (m.sel.alignment) notes.push(m.sel.alignment)
  if (v == null) notes.push(pairOp(w.op) ? '缺少有效的配对记录或分母合计不为正。' : '本期没有有效数值。')
  if (valid < rows.length) notes.push('有 ' + human(rows.length - valid) + ' 行未参与计算。')
  if (w.op === 'mean') notes.push('采用简单平均，未按分母加权。')
  if (isStock(m.m.label) && w.op === 'sum' && rows.length > 1)
    notes.push('这是各行合计，请确认人数或存量是否可以相加。')
  if (check.comparable && previous == null && !pairOp(w.op)) notes.push('上期缺少有效数值。')
  return {
    label: m.label,
    formula: formula(data, w),
    operation: w.op,
    value: v,
    previous,
    ...movement(v, previous, m.fmt),
    formatted: m.fmt(v),
    previousText: m.fmt(previous),
    coverage: check,
    valid,
    notes,
  }
}
export function analyze({ data, spec, filter = '' }, sel = select(data, spec, filter)) {
  if (!sel.current.length) throw Error('筛选范围内没有记录。')
  const dims = fields(data, spec, sel),
    dim = dims[0]
  const focus = focusWidget(spec)
  const m = model(data, sel, { ...focus, dim: dim?.i ?? -2, skipGroups: !dim, unit: 'day' })
  const metric = metricInfo(m)
  const { value, previous, change, rate } = metric
  const additive = ['sum', 'count'].includes(focus.op) && !isStock(m.m.label)
  const groups = breakdown(m, dim)
  const driver = additive && groups.length > 1 ? biggest(groups, change) : null
  const base = sel.compare === 'month' ? '上月同期' : sel.compare === 'year' ? '去年同期' : '上期'
  const extremes = extrema(groups)
  const comparisonText = describeDrops(extremes, m)
  const exception = additive ? exceptionFor(m, dims, groups, change) : null
  const dates = sel.bounds?.current.join(' 至 ') || '全部时间'
  const scope = Object.values(paths(data, spec, filter))
    .concat([dates, human(m.rows.length) + ' 行'])
    .join(' · ')
  let headline = m.label + (additive ? '合计 ' : '为 ') + metric.formatted + '。'
  if (change != null) {
    headline =
      headline.slice(0, -1) +
      '，' +
      (change === 0
        ? '与' + base + '持平。'
        : '较' +
          base +
          '的 ' +
          metric.previousText +
          ' ' +
          (rate == null ? signed(change, m.fmt) : (change > 0 ? '增长 ' : '下降 ') + percent(rate)) +
          '。')
  }
  if (metric.coverage.reason) headline += metric.coverage.reason
  if (value == null) headline = metric.notes.join('')
  const top = value != null && groups.length > 1 && groups[0].value > groups[1].value ? groups[0] : null
  const fraction = additive && value > 0 && m.values.every((n) => n >= 0)
  const facts = []
  if (spec.template?.layout === 'trend' && m.series.length > 1) {
    const high = m.series.reduce((x, y) => (x.v > y.v ? x : y))
    if (m.series.every((g) => g.v === high.v)) facts.push('各日均为 ' + m.fmt(high.v) + '。')
    else if (m.series.filter((g) => g.v === high.v).length === 1)
      facts.push(high.name + ' 最高，为 ' + m.fmt(high.v) + '。')
  }
  const ranking = top && spec.template?.layout !== 'trend'
  if (ranking)
    facts.push(
      top.name +
        '的' +
        metric.label +
        '最高，为 ' +
        top.formatted +
        (fraction ? '，占 ' + percent(top.value / value) : '') +
        '。',
    )
  if (driver) {
    const part = driver.change / change
    facts.push(
      driver.name +
        signed(driver.change, m.fmt) +
        (part > 0 && part <= 1
          ? '，占' + (change > 0 ? '增量' : '减少额') + '的 ' + percent(part)
          : '') +
        '。',
    )
  }
  // Parallel movement is evidence for follow-up, not causal attribution.
  let attention = null
  const risk = data.cols.find(
    (c) =>
      c.type === 'number' &&
      c.i !== focus.m &&
      c.op === 'sum' &&
      /退款金额|退款额|退货金额|refund amount/i.test(c.label),
  )
  if (risk && metric.coverage.comparable && dim && metric.value != null) {
    const other = model(data, sel, { ...focus, m: risk.i, op: 'sum', dim: dim.i, caption: undefined })
    if (other.previous != null && other.v > other.previous) {
      const delta = other.v - other.previous
      const leader = biggest(breakdown(other, dim), delta)
      let line = risk.label + signed(delta, other.fmt) + '。'
      if (leader)
        line +=
          leader.name +
          signed(leader.change, other.fmt) +
          (leader.change > delta ? '，其他分组合计抵消 ' + other.fmt(leader.change - delta) : '') +
          '。'
      const sub = dims.find((c) => c.i !== dim.i && /商品|产品|product|sku/i.test(c.label))
      let item = null
      if (sub && leader) {
        item = biggest(breakdown(inGroup(other, dim, leader.name), sub), leader.change)
        if (item)
          line +=
            '其中' + item.name + '从 ' + other.fmt(item.previous) + ' 增至 ' + item.formatted + '。'
      }
      attention = { line, dimension: dim.label, leader, item, change: delta }
    }
  }
  // Keep the main screen short. Include the requested next level in the review itself.
  const nextDim = dims.find((c) => spec.drill?.includes(c.label) && c.i !== dim?.i)
  const segments = []
  if (nextDim && dim) {
    const topLevel = groups.slice(0, 10)
    for (const g of topLevel) {
      const nested = breakdown(inGroup(m, dim, g.name), nextDim)
      if (nested.length) segments.push({ name: g.name, groups: nested.slice(0, 10) })
    }
  }
  const alerts = []
  if (spec.alert != null && rate != null && Math.abs(rate) * 100 >= spec.alert && change !== 0) {
    alerts.push({
      metric: m.label,
      threshold: spec.alert,
      rate,
      text:
        m.label +
        (rate > 0 ? '上升 ' : '下降 ') +
        percent(rate) +
        '，达到 ' +
        human(spec.alert) +
        '% 提醒阈值。',
    })
  }
  const finding = spec.finding?.key === scopeKey(spec, filter) ? spec.finding.text : ''
  const distinctDrops =
    extremes.largestDecrease.length === 1 &&
    extremes.largestRateDrop.length === 1 &&
    extremes.largestDecrease[0] !== extremes.largestRateDrop[0]
  const first = ranking ? facts[0] : ''
  const explainDrop = change < 0 && (distinctDrops || (sel.compare === 'month' && inverse(metric.label)))
  const detail = exception?.line || (explainDrop ? comparisonText : driver ? facts.at(-1) : '')
  const trend = spec.template?.layout === 'trend' && facts[0] !== detail ? facts[0] : ''
  const lead = [...new Set([first, headline, trend, detail, finding].filter(Boolean))].join('')
  const next =
    exception && inverse(metric.label)
      ? '先核对' +
        exception.name +
        (exception.child ? '在' + exception.child.name : '') +
        '的' +
        metric.label +
        '变化和相关记录。'
      : attention?.item
        ? '先核对' + attention.item.name + '的退款订单和原因。'
        : attention?.leader
          ? '先核对' + attention.leader.name + '的退款记录。'
          : driver
            ? '先查看' + driver.name + '的分项变化，核对异常记录。'
            : ''
  return {
    scope,
    dates,
    range: sel.bounds,
    filters: paths(data, spec, filter),
    records: m.rows.length,
    metric,
    dimension: dim?.label,
    subdimension: nextDim?.label,
    segments,
    groups: groups.slice(0, 10),
    driver,
    extremes,
    comparisonText,
    exception,
    lead,
    finding,
    comparison: sel.bounds?.prior
      ? {
          mode: sel.compare,
          baseline: base,
          current: sel.bounds.current,
          previous: sel.bounds.prior,
          comparable: metric.coverage.comparable && change != null,
          alignment: sel.alignment,
        }
      : null,
    attention,
    headline,
    facts,
    alerts,
    next,
    fraction,
  }
}
