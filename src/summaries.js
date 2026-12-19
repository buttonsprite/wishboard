import { stats, human } from './data.js'
import { analyze } from './insights.js'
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
export function sheetReports(state, result = analyze(state)) {
  const { scope, metric, lead, groups, dimension, attention, next, fraction, alerts, range } = result
  const title = state.spec.title
  const comparison = metric.previous != null
  const previousLabel = result.comparison?.baseline || '上期'
  const deltaLabel =
    metric.operation === 'ratio' || metric.formatted.endsWith('%') ? '变化（百分点）' : '变化额'
  const columns = comparison ? [previousLabel, deltaLabel, '变化率'] : []
  const changes = (g) =>
    comparison
      ? [
          g.previousText,
          deltaLabel === '变化（百分点）' ? g.difference.replace(' 个百分点', '') : g.difference,
          g.rateText,
        ]
      : []
  const rows = [
    [dimension, metric.label, ...columns, ...(fraction ? ['占比'] : [])],
    ...groups.map((g) => [
      g.name,
      g.formatted,
      ...changes(g),
      ...(fraction ? [human((g.value / metric.value) * 100, 1) + '%'] : []),
    ]),
  ]
  const subgroups = result.segments.flatMap((s) =>
    s.groups.map((g) => [s.name, g.name, g.formatted, ...changes(g)]),
  )
  const summary = lead
  const notes = [
    metric.formula,
    range?.prior ? '比较期为 ' + range.prior.join(' 至 ') : '',
    ...metric.notes.filter((n) => !summary.includes(n)),
  ].filter(Boolean)
  return {
    message: [
      title + ' · ' + scope + (comparison ? ' · 对比 ' + range.prior.join(' 至 ') : ''),
      summary,
      attention?.line,
      ...alerts.map((a) => a.text),
      ...metric.notes.filter((n) => !summary.includes(n)),
    ]
      .filter(Boolean)
      .join('\n'),
    weekly: [
      '# ' + md(title) + ' · 数据复盘',
      md(scope),
      md(summary),
      ...(attention ? [md(attention.line)] : []),
      ...(comparison &&
      result.comparisonText &&
      !summary.includes(result.comparisonText) &&
      metric.change < 0
        ? [md(result.comparisonText)]
        : []),
      ...alerts.map((a) => md(a.text)),
      ...(groups.length > 1 ? ['## 按' + md(dimension) + '分组（最多十项）', table(rows)] : []),
      ...(subgroups.length
        ? [
            '## 各' + md(dimension) + '的' + md(result.subdimension) + '表现（每组最多十项）',
            table([[dimension, result.subdimension, metric.label, ...columns], ...subgroups]),
          ]
        : []),
      ...(next ? ['## 下一步', md(next)] : []),
      '## 数据说明',
      md(notes.join(' · ')),
    ].join('\n\n'),
  }
}
