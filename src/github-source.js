import { execFile } from 'node:child_process'
import { promisify } from 'node:util'
import { chart } from './catalog.js'
import { makeWidget, restyle, validateSpec } from './data.js'

const run = promisify(execFile)
const integer = (n) => Number.isSafeInteger(n) && n >= 0
const accountName = /^[a-z0-9][a-z0-9-]{0,38}$/i
const repoName = /^[A-Za-z0-9_.-]+$/
const plus = (ns) => ns.reduce((a, b) => a + b, 0)
const unique = (xs) => new Set(xs).size === xs.length
const dateOnly = (iso) => iso.slice(0, 10)
function check(value, message) {
  if (!value) throw Error(message)
}
async function get(route) {
  try {
    const { stdout } = await run('gh', ['api', '--method', 'GET', route], {
      timeout: 45000,
      maxBuffer: 20 * 1024 * 1024,
      env: { ...process.env, GH_PROMPT_DISABLED: '1' },
    })
    return JSON.parse(stdout)
  } catch (e) {
    const code = e.stderr?.match(/HTTP \d{3}/)?.[0] || e.code || '读取失败'
    throw Error('GitHub 读取失败（' + code + '），请检查 gh 登录、流量权限和网络。')
  }
}
async function pages(route) {
  const all = []
  for (let page = 1; page <= 20; page++) {
    const result = await get(route + (route.includes('?') ? '&' : '?') + 'per_page=100&page=' + page)
    check(Array.isArray(result), '无法读取完整列表')
    all.push(...result)
    if (result.length < 100) return all
  }
  throw Error('列表未取完，保留上次结果')
}
export async function collect(account) {
  check(accountName.test(account), '请指定 GitHub 用户名。')
  const me = await get('user')
  check(me.login?.toLowerCase() === account.toLowerCase(), '请在自己电脑上登录对应账号。')
  const all = (await pages('users/' + account + '/repos?type=owner')).filter(
    (r) => r.private === false && r.owner?.login === me.login,
  )
  check(all.length === me.public_repos && unique(all.map((r) => r.id)), '仓库清单不完整。')
  const repos = []
  for (const r of all.filter((r) => !r.fork && r.name.toLowerCase() !== account.toLowerCase())) {
    check(repoName.test(r.name), '请检查仓库名。')
    const path = 'repos/' + account + '/' + r.name + '/'
    const [views, clones, releases] = await Promise.all([
      get(path + 'traffic/views'),
      get(path + 'traffic/clones'),
      pages(path + 'releases'),
    ])
    const metric = (response, key) => {
      check(Array.isArray(response[key]), '流量字段缺失')
      const days = Object.fromEntries(
        response[key].map((d) => [dateOnly(d.timestamp), [d.count, d.uniques]]),
      )
      check(Object.keys(days).length === response[key].length, '每日流量重复')
      return { count: response.count, uniques: response.uniques, days }
    }
    const assets = releases
      .filter((v) => !v.draft)
      .flatMap((v) =>
        v.assets
          .filter((a) => /\.zip$/i.test(a.name))
          .map((a) => ({ id: a.id, tag: v.tag_name, name: a.name, downloads: a.download_count })),
      )
    repos.push({
      id: r.id,
      name: r.name,
      kind: 'project',
      stars: r.stargazers_count,
      views: metric(views, 'views'),
      clones: metric(clones, 'clones'),
      releases: { assets },
    })
  }
  return { account: me.login, captured_at: new Date().toISOString(), repos, errors: [] }
}

function validate(snap) {
  check(
    accountName.test(snap?.account) &&
      Number.isFinite(Date.parse(snap.captured_at)) &&
      Array.isArray(snap.repos) &&
      !snap.errors?.length,
    '快照不完整。',
  )
  const projects = snap.repos.filter((r) => r.kind === 'project')
  check(
    projects.length && unique(projects.map((r) => r.id)) && unique(projects.map((r) => r.name)),
    '找不到项目或有重复项目。',
  )
  for (const r of projects) {
    check(
      repoName.test(r.name) && !['.', '..'].includes(r.name) && integer(r.id) && integer(r.stars),
      '项目指标不完整。',
    )
    for (const m of [r.views, r.clones]) {
      const days = Object.entries(m?.days ?? {})
      check(
        days.length &&
          integer(m.uniques) &&
          integer(m.count) &&
          m.uniques <= m.count &&
          days.every(
            ([date, x]) =>
              /^\d{4}-\d\d-\d\d$/.test(date) &&
              Number.isFinite(Date.parse(date)) &&
              integer(x[0]) &&
              integer(x[1]) &&
              x[0] >= x[1],
          ) &&
          plus(days.map(([, x]) => x[0])) === m.count,
        r.name + ' 的日流量不完整或与合计不同。',
      )
    }
    const list = r.releases?.assets
    check(
      Array.isArray(list) &&
        unique(list.map((a) => a.id)) &&
        list.every((a) => integer(a.id) && typeof a.tag === 'string' && integer(a.downloads)),
      'ZIP 附件记录不完整。',
    )
  }
  return projects
}
function asTable(head, rows, file, nums, dates = []) {
  return {
    file,
    rows,
    cols: head.map((label, i) => ({
      label,
      i,
      type: nums.includes(i) ? 'number' : dates.includes(i) ? 'date' : 'text',
      unique: new Set(rows.map((r) => r[i]).filter((x) => x != null)).size,
      empty: rows.filter((r) => r[i] == null).length,
      invalid: 0,
      prefix: '',
      suffix: '',
      op: 'sum',
    })),
    audit: {
      header: 1,
      raw: rows.length,
      blank: 0,
      headers: 0,
      totals: 0,
      duplicates: 0,
      missing: rows.flat().filter((x) => x == null).length,
      invalid: 0,
      formula: 0,
    },
    options: { dedupe: false, keepTotals: false, header: 1 },
  }
}
export function summarize(snap, previous, settings, aliases = {}) {
  const projects = validate(snap)
  const prior = previous ? validate(previous) : []
  if (previous)
    check(
      previous.account === snap.account &&
        Date.parse(snap.captured_at) > Date.parse(previous.captured_at),
      '请用同一账号、早于当前采集时间的完整快照作比较。',
    )
  const old = new Map(prior.map((r) => [r.id, r]))
  const common = Object.keys(projects[0].views.days)
    .filter((d) => projects.every((r) => r.views.days[d] && r.clones.days[d]))
    .sort()
    .slice(-14)
  check(
    common.length > 0 &&
      common.every((d, i) => i === 0 || Date.parse(d) - Date.parse(common[i - 1]) === 86400000),
    '没有连续可比的日期，保留上次看板。',
  )
  const count = common.length,
    week = count === 14,
    range = common[0] + ' 至 ' + common.at(-1)
  const rows = [],
    days = [],
    versions = []
  const period = (r) => plus(common.map((d) => r.days[d][0]))
  for (const r of projects) {
    const name = Object.hasOwn(aliases, r.name) ? aliases[r.name] : r.name
    check(typeof name === 'string' && name.trim(), '请检查项目显示名')
    const assets = r.releases.assets,
      baseline = old.get(r.id)?.releases?.assets || []
    const start = new Map(baseline.map((a) => [a.id, a.downloads]))
    const sum = assets.length ? plus(assets.map((a) => a.downloads)) : null
    const delta = (a) =>
      start.has(a.id) && a.downloads >= start.get(a.id) ? a.downloads - start.get(a.id) : null
    const changes = (xs) => (xs.length && xs.every((a) => delta(a) != null) ? plus(xs.map(delta)) : null)
    for (const tag of new Set(assets.map((a) => a.tag))) {
      const files = assets.filter((a) => a.tag === tag)
      versions.push([name, tag, files.length, plus(files.map((a) => a.downloads)), changes(files)])
    }
    for (const d of common) days.push([d, name, r.views.days[d][0], r.clones.days[d][0]])
    const first = week ? plus(common.slice(0, 7).map((d) => r.clones.days[d][0])) : null
    const clones = period(r.clones)
    rows.push([
      name,
      clones,
      sum,
      period(r.views),
      r.stars,
      Object.keys(r.views.days).length === count ? r.views.uniques : null,
      Object.keys(r.clones.days).length === count ? r.clones.uniques : null,
      first,
      week ? clones - first : null,
      changes(assets),
      r.name,
    ])
  }
  check(unique(rows.map((r) => r[0])), '项目显示名重复。')
  rows.sort((a, b) => b[1] - a[1] || (b[2] ?? 0) - (a[2] ?? 0))
  const head = [
    '项目',
    '克隆',
    'ZIP 下载',
    '浏览',
    'Star',
    '独立访客',
    '去重克隆',
    '前 7 天克隆',
    '后 7 天克隆',
    'ZIP 新增',
    '仓库',
  ]
  const data = asTable(head, rows, '项目对比.csv', [1, 2, 3, 4, 5, 6, 7, 8, 9])
  const daily = asTable(['日期', '项目', '浏览', '克隆'], days, '每日流量.csv', [2, 3], [0])
  const when = (iso) => new Date(iso).toISOString().slice(0, 16).replace('T', ' ') + ' UTC'
  const captured = when(snap.captured_at),
    base = previous ? when(previous.captured_at) : null
  const advice = recommend(rows, versions, count)
  const zipDisplay = rows.some((r) => r[2] > 0)
  const widget = (id, m, span, title) =>
    makeWidget(id, data, { m, span, title, dim: 0, split: 10, other: 3, slot: id })
  const widgets = [
    widget('number', 1, 3, count + ' 天克隆'),
    widget('number', 2, 3, '累计 ZIP 下载'),
    widget('number', 3, 3, count + ' 天浏览'),
    widget('number', 4, 3, '当前 Star'),
    widget('rank', 1, 7, '项目克隆次数'),
    zipDisplay ? widget('donut', 2, 5, 'ZIP 下载占比') : widget('rank', 3, 5, '项目浏览次数'),
    { ...widget('details', 1, 12, '项目明细'), comparison: true },
  ]
  const { view, theme, template } = settings
  if (template) {
    if (template.layout === 'detail') widgets.unshift(widgets.pop())
    if (template.layout === 'share') widgets.splice(4, 2, widget('donut', 1, 7, '克隆占比'), widgets[5])
    if (template.layout === 'compare') widgets[5] = widget('bar', 3, 5, '项目浏览次数')
    if (template.layout === 'trend') widgets.unshift(widgets.pop())
  }
  const spec = restyle(
    {
      title: snap.account + ' · 项目对比',
      theme,
      audience: 'team',
      date: -1,
      period: 0,
      filter: 0,
      widgets,
    },
    theme,
  )
  if (template) {
    spec.template = template
    for (const id of template.components) {
      if (spec.widgets.some((w) => w.id === id)) continue
      if (chart[id].cross || ['goal', 'gauge', 'funnel'].includes(id))
        throw Error('请先确认「' + chart[id].name + '」需要的额外业务字段。')
      const time = chart[id].date
      const extra = makeWidget(id, time ? daily : data, {
        m: time ? 3 : 1,
        other: time ? 2 : 3,
        dim: time ? 1 : 0,
        span: chart[id].metric ? 3 : 12,
      })
      if (time) extra.daily = true
      spec.widgets.push(extra)
    }
  }
  validateSpec(data, spec)
  data.updated = snap.captured_at
  data.github = {
    account: snap.account,
    view,
    range,
    count,
    week,
    captured,
    base,
    advice,
    daily,
    versions,
  }
  return { data, spec, filter: '', preview: true }
}

function recommend(rows, versions, count) {
  const [first] = rows,
    [name, n, zip, , , , , before, after, added] = first
  const ties = rows.filter((r) => r[1] === n)
  const topZip = Math.max(0, ...rows.map((r) => r[2] ?? 0))
  const summary =
    count +
    ' 天内，' +
    name +
    '共有 ' +
    n +
    ' 次克隆' +
    (zip != null ? '，ZIP 累计下载 ' + zip + ' 次' : '，未发布 ZIP 附件') +
    '。'
  const trend = before == null ? '' : '前 7 天克隆 ' + before + ' 次，后 7 天 ' + after + ' 次。'
  const changed = versions.filter((r) => r[0] === name && r[4] > 0)
  const change =
    added > 0
      ? '新增 ' +
        added +
        ' 次 ZIP 下载' +
        (changed.length <= 3 ? '来自 ' + changed.map((r) => r[1]).join('、') : '') +
        '。'
      : added === 0
        ? '与上次采集相比，ZIP 下载没有增加。'
        : ''
  if (!n)
    return {
      title: '暂不按克隆量选主推项目',
      copy: '共同统计期内没有克隆记录。',
      next: '先邀请目标用户完成一次试用，再根据反馈选项目。',
    }
  if (ties.length > 1 && ties.filter((r) => (r[2] ?? 0) === (zip ?? 0)).length > 1)
    return {
      title: '领先项目并列',
      copy:
        ties
          .filter((r) => (r[2] ?? 0) === (zip ?? 0))
          .map((r) => r[0])
          .join('、') +
        ' 各有 ' +
        n +
        ' 次克隆。',
      next: '同一场景分别试推，比较实际反馈。',
    }
  const conflict = topZip > (zip ?? 0)
  const other = conflict ? '累计 ZIP 下载最多的是' + rows.find((r) => r[2] === topZip)[0] + '。' : ''
  const recent = before != null ? rows.slice(1).sort((a, b) => b[8] - a[8])[0] : null
  const challenger =
    recent && recent[8] > after
      ? recent[0] + ' 后 7 天克隆 ' + recent[8] + ' 次，超过' + name + '的 ' + after + ' 次。'
      : ''
  const next = challenger
    ? '主推' + name + '，同时向一小组用户展示' + recent[0] + '。分别记录完成首次试用的人数。'
    : conflict
      ? '先做小范围试用，比较两边的有效反馈。'
      : '用一个能当场完成的案例邀请试用，记录实际完成的人数。'
  return {
    title: (conflict ? '优先试推' : '下周主推') + name,
    copy: summary + trend + change + other,
    challenger,
    next,
  }
}
