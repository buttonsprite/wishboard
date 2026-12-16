import { select, model, stats, human, iso } from './data.js'
const md = (s) =>
  String(s ?? '—')
    .replace(/\s+/g, ' ')
    .replace(/([\\\x60*_[\]|<>~#])/g, '\\$1')
const table = (rows) =>
  rows
    .map(
      (r, i) =>
        '| ' +
        r.map(md).join(' | ') +
        ' |' +
        (i === 0 ? '\n| ' + r.map(() => '---').join(' | ') + ' |' : ''),
    )
    .join('\n')
export function githubReports({ data, spec }) {
  const { advice, range, captured, base, versions, week, count } = data.github
  const total = (k) =>
    stats(
      data.rows.map((r) => r[k]).filter((x) => x != null),
      'sum',
    )
  const zip = total(2)
  const when = range + ' UTC'
  const note = '克隆和下载可用于挑选试推项目，实际使用情况需要另外验证。'
  const changes = base
    ? 'ZIP 新增与 ' + base + ' 的同一附件比较，新附件和计数回落留空。'
    : '这是首次记录，ZIP 新增留空。'
  const columns = [0, 1, ...(week ? [7, 8] : []), 2, 9, 3, 5, 4]
  const totals =
    '共 ' +
    data.rows.length +
    ' 个原创项目，' +
    count +
    ' 天内克隆 ' +
    total(1) +
    ' 次，浏览 ' +
    total(3) +
    ' 次。' +
    (zip == null ? '无可下载的 ZIP 附件。' : 'ZIP 累计下载 ' + zip + ' 次。') +
    '当前共 ' +
    total(4) +
    ' 颗 Star。'
  const versionBlock = versions.length
    ? ['## 版本下载', table([['项目', '版本', '附件数', '累计下载', '新增下载'], ...versions])]
    : []
  return {
    message: [
      spec.title + '（' + when + '）',
      advice.title + '。' + advice.copy,
      advice.challenger || advice.next,
    ].join('\n'),
    weekly: [
      '# ' + md(spec.title) + ' · 运营复盘',
      when + '　|　Star 和 ZIP 采集于 ' + captured,
      '**' + md(advice.title) + '**',
      md(advice.copy),
      ...(advice.challenger ? ['**近期变化**　' + md(advice.challenger)] : []),
      '## 项目对比',
      totals,
      table([
        columns.map((i) => data.cols[i].label),
        ...data.rows.map((r) => columns.map((i) => (i === 2 && r[i] == null ? '无附件' : r[i]))),
      ]),
      ...versionBlock,
      '## 下一步',
      md(advice.next),
      changes + '独立访客只在单个仓库内去重。' + note,
    ].join('\n\n'),
  }
}
export function sheetReports({ data, spec, filter }) {
  const selection = select(data, spec, filter)
  if (!selection.current.length) throw Error('筛选范围内没有记录。')
  const first = spec.widgets.find(
    (w) =>
      w.m >= 0 &&
      ['number', 'spark', 'columns', 'delta', 'rank', 'bar', 'line', 'table', 'area', 'stream'].includes(
        w.id,
      ),
  ) || { m: -1, dim: spec.filter, other: -1, op: 'count', unit: 'day' }
  const field = data.cols[first.m]
  const dim = spec.filter >= 0 ? spec.filter : first.dim
  const m = model(data, selection, { ...first, dim })
  const top = m.groups[0]
  const name = field
    ? field.label +
      '（' +
      {
        sum: '求和',
        mean: '简单平均',
        max: '最大值',
        min: '最小值',
        median: '中位数',
        count: '计数',
        last: '末行值',
      }[first.op] +
      '）'
    : '记录数'
  const scope = [
    spec.title,
    filter,
    spec.period && Number.isFinite(selection.end)
      ? iso(selection.start) + ' 至 ' + iso(selection.end)
      : '全部时间',
    human(m.rows.length) + ' 行',
  ]
    .filter(Boolean)
    .join(' · ')
  const main = (first.op === 'sum' ? m.m.label : name) + '为 ' + m.fmt(m.v) + '。'
  const fraction = m.v > 0 && ['sum', 'count'].includes(first.op) && m.values.every((n) => n >= 0)
  const percent = (n) => human(100 * n, 1) + '%'
  const share = (n) => (fraction ? '，占 ' + percent(n / m.v) : '')
  const layout = spec.template?.layout
  const lead =
    top && dim >= 0 && m.groups.length > 1 && m.groups[1].v !== top.v
      ? '按' + m.dim.label + '分组，' + top.name + '最高，为 ' + m.fmt(top.v) + share(top.v) + '。'
      : ''
  const diff =
    m.previous == null || m.v == null
      ? ''
      : m.previous > 0 && m.previous !== m.v
        ? '较上一时段的 ' +
          m.fmt(m.previous) +
          (m.v > m.previous ? ' 增长 ' : ' 下降 ') +
          percent(Math.abs(m.v - m.previous) / m.previous) +
          '。'
        : '上一时段为 ' + m.fmt(m.previous) + '。'
  const high = m.series.length ? m.series.reduce((x, y) => (x.v > y.v ? x : y)) : null
  const peak =
    layout === 'trend' && high ? '最高点出现在 ' + high.name + '，为 ' + m.fmt(high.v) + '。' : ''
  const headline = main + diff + (peak || lead)
  const demoNote =
    data.sample && m.m.label === '退款金额'
      ? '退款金额受销售规模影响。判断退款率需要核对每件商品的实际成交额。'
      : ''
  const hint = data.sample
    ? layout === 'trend'
      ? '对照峰值当天的订单量与商品结构，区分订单数和客单价的影响。'
      : layout === 'share'
        ? '结合库存和毛利核对主力品类的贡献。'
        : demoNote || '将领先渠道的订单量和退款金额放在一起比较，再决定资源投入。'
    : ''

  const rows = [
    [m.dim.label, name, ...(fraction ? ['占比'] : [])],
    ...m.groups.slice(0, 10).map((g) => [g.name, m.fmt(g.v), ...(fraction ? [percent(g.v / m.v)] : [])]),
  ]
  return {
    message: scope + '\n' + headline,
    weekly: [
      '# ' + md(spec.title) + ' · 数据复盘',
      md(scope),
      md(headline),
      ...(rows.length > 1 ? ['## 按' + md(m.dim.label) + '分组（最多十项）', table(rows)] : []),
      ...(hint ? ['## 下一步', hint] : []),
      '## 数据说明',
      '按看板首个可汇总指标计算。空值不计入数值统计。' +
        (first.op === 'mean' ? '平均值未按分母加权。' : ''),
    ].join('\n\n'),
  }
}
