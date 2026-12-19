// Day buckets use the dates printed on the source, independent of the host timezone.
import { dateOf } from './import.js'
const day = 86400000
const iso = (n) => new Date(n).toISOString().slice(0, 10)
const key = (row, i) => String(row[i] ?? '未填写')
export function windowFor(data, spec, filter = '') {
  const { date, period, where = {}, range, compare = 'previous' } = spec
  const requested = Object.entries(where).map(([name, value]) => {
    const col = data.cols.find((c) => c.label === name)
    if (!col || typeof value !== 'string') throw Error('请核对筛选条件「' + name + '」。')
    return [col.i, value]
  })
  if (!['year', 'previous', 'month', 'none'].includes(compare))
    throw Error('比较方式需为 previous、month、year 或 none。')
  if (
    range &&
    (!dateOf(range.from) ||
      !dateOf(range.to) ||
      dateOf(range.from) !== range.from ||
      dateOf(range.to) !== range.to ||
      range.to < range.from)
  )
    throw Error('请提供有效的起止日期。')
  const monthly = compare === 'month'
  if (monthly && (range || spec.week)) throw Error('上月同期与固定区间不能同时使用。')
  if (date < 0 && (period || range || monthly)) throw Error('指定时间范围需要日期列。')
  let end = -Infinity
  const choices = new Set()
  const rows = data.rows.filter((r, i) => {
    if (spec.filter === -2) r.rowIndex = i
    if (date >= 0 && r[date]) end = Math.max(end, Date.parse(r[date]))
    const value = key(r, spec.filter)
    choices.add(value)
    return (!filter || filter === value) && requested.every(([i, v]) => key(r, i) === v)
  })
  if (spec.week && Number.isFinite(end)) end -= new Date(end).getUTCDay() * day
  if (range) end = Date.parse(range.to)
  if ((period || range || monthly) && !Number.isFinite(end)) throw Error('所选日期字段没有有效日期。')
  const active = date >= 0 && !!(period || range || monthly)
  let start = range ? Date.parse(range.from) : end - (period - 1) * day
  let lastMonth,
    alignment = ''
  if (monthly) {
    const date = new Date(end),
      year = date.getUTCFullYear(),
      month = date.getUTCMonth()
    start = Date.UTC(year, month, 1)
    lastMonth = Date.UTC(year, month - 1, 1)
    // The shorter calendar month bounds both windows, including in leap years.
    const cutoff = Math.min(date.getUTCDate(), (start - lastMonth) / day)
    if (cutoff < date.getUTCDate())
      alignment = '上月仅有 ' + cutoff + ' 天，两期均比较前 ' + cutoff + ' 天。'
    end = start + (cutoff - 1) * day
  }
  const days = active ? (end - start) / day + 1 : 0
  const yearAgo = (n) => {
    const d = new Date(n)
    const m = d.getUTCMonth()
    d.setUTCFullYear(d.getUTCFullYear() - 1)
    if (d.getUTCMonth() !== m) d.setUTCDate(0)
    return +d
  }
  const priorStart = monthly
    ? lastMonth
    : active && compare === 'year'
      ? yearAgo(start)
      : start - days * day
  const priorEnd = monthly
    ? lastMonth + (days - 1) * day
    : active && compare === 'year'
      ? yearAgo(end)
      : start - day
  if (active && compare === 'year' && priorEnd >= start)
    throw Error('同比时两期不能重叠，请缩短日期范围。')
  const current = [],
    prior = []
  for (const r of rows) {
    if (!active) {
      current.push(r)
      continue
    }
    if (!r[date]) continue
    const n = Date.parse(r[date])
    if (n >= start && n <= end) current.push(r)
    else if (compare !== 'none' && n >= priorStart && n <= priorEnd) prior.push(r)
  }
  const span = (a, b) => [iso(a), iso(b)]
  const bounds = active
    ? { current: span(start, end), prior: compare === 'none' ? null : span(priorStart, priorEnd) }
    : null
  return {
    current,
    prior,
    choices: [...choices],
    start,
    end,
    date,
    period: days,
    compare,
    alignment,
    bounds,
    where,
    filter,
    primary: spec.filter,
  }
}
export function coverage(sel, valid) {
  if (!sel.bounds?.prior) return { comparable: false, reason: '' }
  const check = (rows, name) => {
    const [a, b] = sel.bounds[name]
    const days = (Date.parse(b) - Date.parse(a)) / day + 1
    const seen = new Set(rows.filter(valid).map((r) => r[sel.date])).size
    return { days, seen }
  }
  const current = check(sel.current, 'current'),
    prior = check(sel.prior, 'prior')
  const reason =
    [
      ['本期', current],
      ['上期', prior],
    ]
      .filter(([, p]) => p.seen < p.days)
      .map(([name, p]) => name + '仅覆盖 ' + p.seen + ' / ' + p.days + ' 天')
      .join('，') || (current.days !== prior.days ? '两期天数不同' : '')
  return { current, prior, comparable: !reason, reason: reason ? reason + '，暂不比较。' : '' }
}
