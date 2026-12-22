import {
  readFileSync,
  existsSync,
  mkdirSync,
  writeFileSync,
  renameSync,
  rmSync,
  readdirSync,
  statSync,
  realpathSync,
} from 'node:fs'
import { resolve, join } from 'node:path'
import { createHash, randomUUID } from 'node:crypto'
import { readTables, prepare, csv } from './import.js'
import { appHTML } from './runtime.js'
import { select, compatible } from './data.js'
import { analyze } from './insights.js'
import { sheetReports } from './summaries.js'
import { embed, unpack } from './io.js'
import { shareHTML } from './share.js'
import { version } from './options.js'

const hash = (bytes) => createHash('sha256').update(bytes).digest('hex')
const json = (v) => JSON.stringify(v, null, 2) + '\n'
const read = (p) => JSON.parse(readFileSync(p, 'utf8'))
const writeNew = (path, s) => writeFileSync(path, s, { flag: 'wx', mode: 0o600 })
const more = (a, b) => (a > b ? a : b)
function clockDate(d) {
  return [
    d.getFullYear(),
    String(d.getMonth() + 1).padStart(2, '0'),
    String(d.getDate()).padStart(2, '0'),
  ].join('-')
}
export function outputs(state, format, template, result) {
  if (!['board', 'message', 'weekly', 'all', 'share'].includes(format))
    throw Error('请选择 board、message、weekly、all 或 share。')
  const files = new Map()
  if (format === 'share') files.set('分享版.html', shareHTML(state))
  if (format === 'board' || format === 'all') files.set('看板.html', embed(template, state))
  if (['message', 'weekly', 'all'].includes(format)) {
    const reports = sheetReports(state, result)
    if (format !== 'weekly') files.set('简报.txt', reports.message + '\n')
    if (format !== 'message') files.set('复盘.md', reports.weekly + '\n')
  }
  return files
}
function unique(data, key) {
  if (!key) return
  const columns = key.split(',').map((v) => data.cols.find((c) => c.label === v.trim())?.i)
  if (columns.includes(undefined)) throw Error('业务主键字段缺失。')
  const seen = new Set()
  for (const row of data.rows) {
    const parts = columns.map((i) => row[i])
    if (parts.includes(null)) throw Error('业务主键存在空值。')
    const id = JSON.stringify(parts)
    if (seen.has(id)) throw Error('检测到重复业务主键，未保存。请核对明细或提供完整快照。')
    seen.add(id)
  }
}
function append(prev, next, key) {
  const old = prev.data
  if (old.cols.length !== next.cols.length) throw Error('两表列数变化，不能追加。')
  const order = old.cols.map((c) => {
    const col = next.cols.find(
      (n) => n.label === c.label && n.type === c.type && n.prefix === c.prefix && n.suffix === c.suffix,
    )
    if (!col) throw Error('请核对追加字段及单位「' + c.label + '」。')
    return col.i
  })
  const extra = next.rows.map((r) => order.map((i) => r[i]))
  const date = prev.spec.date
  if (!key) {
    if (date < 0 || old.rows.some((r) => !r[date]) || extra.some((r) => !r[date]))
      throw Error('没有完整日期时请指定 --key 业务主键。')
    const latest = old.rows.reduce((d, r) => more(d, r[date]), '')
    if (extra.some((r) => r[date] <= latest))
      throw Error('日期重叠或早于上期，请核对追加范围，或提供业务主键。')
  }
  const rows = old.rows.concat(extra)
  if (rows.length > 100000 || rows.length * old.cols.length > 2000000)
    throw Error('追加后超过 10 万行或 200 万格，请先缩小范围。')
  const cols = old.cols.map((c, i) => {
    const values = rows.map((r) => r[i]).filter((v) => v != null)
    return {
      ...c,
      unique: new Set(values).size,
      empty: rows.length - values.length,
      invalid: (c.invalid || 0) + (next.cols[order[i]].invalid || 0),
    }
  })
  const audit = { ...next.audit }
  for (const n of ['raw', 'blank', 'headers', 'totals', 'duplicates', 'missing', 'invalid', 'formula'])
    audit[n] += old.audit[n]
  return {
    ...next,
    rows,
    cols,
    audit,
    lines: old.lines.concat(next.lines),
    sources: [...(old.sources || [old.file]), next.file],
  }
}
export function getLast(root) {
  const pointer = join(root, 'current.json')
  if (!existsSync(pointer)) return null
  const file = read(pointer)
  if (file.kind !== 'wishboard-series' || !/^\d+-[\da-f-]{36}$/.test(file.id))
    throw Error('请选择 Wishboard 的复盘目录。')
  const path = join(root, 'history', file.id, 'state.json')
  if (realpathSync(path) !== join(realpathSync(root), 'history', file.id, 'state.json'))
    throw Error('历史文件超出复盘目录。')
  const stored = read(path)
  if (
    !Array.isArray(file.files) ||
    file.files.some(
      (f) =>
        !['分享版.html', '看板.html', '复盘.md', '简报.txt', '当前筛选.csv', '提醒.txt'].includes(f),
    )
  )
    throw Error('交付清单无效。')
  return { ...stored, id: file.id, files: file.files }
}
function reportStatus(root, last) {
  return {
    version,
    id: last.id,
    updated: last.state.data.updated,
    format: last.state.spec.delivery,
    mode: last.mode,
    files: last.files.map((name) => join(root, 'history', last.id, '交付', name)),
  }
}
export function runSeries(src, o, { getInput, design }) {
  if (!o.out) throw Error('需要 --out 专用复盘目录。')
  const root = resolve(o.out)
  mkdirSync(root, { recursive: true, mode: 0o700 })
  const lock = join(root, '.updating')
  if (existsSync(lock)) throw Error('复盘目录正在更新，请稍后再试。')
  mkdirSync(lock)
  let stage
  try {
    const last = getLast(root)
    if (!last && readdirSync(root).some((f) => f !== '.updating'))
      throw Error('首次运行请使用空的专用目录。')
    if (o.reuse && last) throw Error('此目录已有设置，请勿同时指定 --reuse。')
    const source = src ? realpathSync(src) : last?.source
    if (!source) throw Error('首次运行请指定表格或数据文件夹。')
    if (source === realpathSync(root) || source.startsWith(realpathSync(root) + '/'))
      throw Error('请分开保存数据和复盘结果。')

    const mode = o.mode ?? last?.mode ?? 'replace'
    if (!['replace', 'append'].includes(mode)) throw Error('更新方式需为 replace 或 append。')
    const key = o.key ?? last?.key

    let prev = last?.state
    if (o.reuse) {
      prev = unpack(readFileSync(o.reuse, 'utf8'))
      if (!prev?.spec || prev.choices || prev.data.github) throw Error('需要普通表格生成的交互看板。')
    }
    if (prev?.data.sample && mode === 'append') throw Error('不能将业务数据追加到模拟表。')
    const overrides = Object.keys(o).filter((k) => !['out', 'mode', 'key'].includes(k))
    const seen = new Set(last?.seen || [])
    const collectFolder = mode === 'append' && statSync(source).isDirectory()
    const sources = collectFolder
      ? readdirSync(source, { withFileTypes: true })
          .filter((f) => f.isFile() && !/^[.~]/.test(f.name) && /\.(csv|tsv|xlsx|json)$/i.test(f.name))
          .map((f) => join(source, f.name))
          .sort()
      : [source]
    if (!sources.length) throw Error('数据文件夹中没有可读取的表格。')
    const pending = []
    let digest = last?.digest
    let rowCount = 0
    for (const input of sources) {
      const raw = getInput(input, {})
      const fingerprint = hash(raw.bytes)
      if (mode === 'append' && seen.has(fingerprint)) {
        if (!collectFolder && fingerprint !== last?.digest)
          throw Error('这批数据已经追加过，未重复计入。')
        continue
      }
      if (
        last &&
        last.digest === fingerprint &&
        !overrides.length &&
        source === last.source &&
        mode === last.mode &&
        key === last.key
      )
        continue
      const tables = readTables(raw.bytes, raw.name),
        sheetName = o.sheet ?? prev?.data.name
      const tab = sheetName ? tables.find((t) => t.name === sheetName) : tables[0]
      if (!tab) throw Error('原工作表已不存在，请重新指定 --sheet。')
      const settings = prev?.data.options ?? {}
      const incoming = prepare(tab, {
        header: o.header ?? settings.header,
        dedupe: o.dedupe ?? settings.dedupe,
        keepTotals: o['keep-totals'] ?? settings.keepTotals,
      })
      const dateName = o.date ?? prev?.data.cols[prev.spec.date]?.label
      const date =
        incoming.cols.find((c) => (dateName ? c.label === dateName : c.type === 'date'))?.i ?? -1
      const first = incoming.rows.reduce((d, r) => (r[date] && r[date] < d ? r[date] : d), '9999-12-31')
      rowCount += incoming.rows.length
      if (rowCount > 100000 || rowCount * incoming.cols.length > 2000000)
        throw Error('输入批次超过 10 万行或 200 万格。')
      pending.push({ incoming, first, date })
      digest = fingerprint
      seen.add(digest)
    }
    if (
      !pending.length &&
      last &&
      !overrides.length &&
      mode === last.mode &&
      key === last.key &&
      source === last.source
    ) {
      const r = analyze(last.state)
      return {
        ...reportStatus(root, last),
        ...r,
        unchanged: true,
        alerts: [],
        records: prev.data.rows.length,
        visible: r.records,
        added: 0,
        audit: prev.data.audit,
      }
    }
    if (!pending.length && (o.header || o.sheet || o.dedupe || o['keep-totals']))
      throw Error('追加历史不能重新解释表头或更改清洗方式。')
    pending.sort((a, b) => a.first.localeCompare(b.first))
    let data = mode === 'append' ? prev?.data : null
    let baseSpec = prev?.spec
    for (const { incoming, date } of pending) {
      data = data ? append({ data, spec: baseSpec }, incoming, key) : incoming
      baseSpec ??= { date }
    }
    if (!data) throw Error('没有可用数据。')
    unique(data, key)
    if (prev && o.template) throw Error('后续更新沿用已存模板。新模板请使用新目录。')
    if (prev && mode === 'replace' && prev.spec.date >= 0) {
      const mapped = compatible(prev.data, data, prev.spec)
      const lastDate = select(prev.data, {
        ...prev.spec,
        range: undefined,
        week: false,
        compare: 'none',
      }).end
      const latest = select(data, { ...mapped, range: undefined, week: false, compare: 'none' }).end
      if (latest < lastDate) throw Error('新表早于上次数据，已保留上次结果。')
    }
    const state = design(data, o, prev)
    const format = o.format ?? prev?.spec.delivery ?? state.spec.template?.format ?? 'board'
    if (o.filtered && format === 'share') throw Error('分享版不能包含筛选明细。')
    state.spec.delivery = format
    if (state.spec.template && format !== 'share') state.spec.template.format = format
    state.data.updated = new Date().toISOString()
    const selection = select(data, state.spec, state.filter)
    const result = analyze(state, selection)
    const files = outputs(state, format, appHTML(), result)
    const prefs =
      format === 'share'
        ? {}
        : { share: o.share ?? last?.prefs?.share, filtered: o.filtered ?? last?.prefs?.filtered }
    if (prefs.share) files.set('分享版.html', shareHTML(state))
    if (prefs.filtered) files.set('当前筛选.csv', csv({ ...data, rows: selection.current }))
    if (result.alerts.length && format !== 'share')
      files.set('提醒.txt', result.alerts.map((a) => a.text).join('\n') + '\n')
    const id = Date.now() + '-' + randomUUID()
    const entry = {
      source,
      key,
      mode,
      digest,
      state,
      prefs,
      seen: mode === 'append' ? [...seen] : [digest],
    }
    const history = join(root, 'history')
    mkdirSync(history, { recursive: true, mode: 0o700 })
    if (realpathSync(history) !== join(realpathSync(root), 'history'))
      throw Error('历史目录不能是链接。')
    stage = join(root, '.stage-' + id)
    mkdirSync(join(stage, '交付'), { recursive: true, mode: 0o700 })
    writeNew(join(stage, 'state.json'), JSON.stringify(entry))
    for (const [name, value] of files) writeNew(join(stage, '交付', name), value)
    const pointer = {
      kind: 'wishboard-series',
      id,
      files: [...files.keys()],
      version,
      updated: state.data.updated,
    }
    renameSync(stage, join(history, id))
    const tmp = join(lock, 'current.json')
    writeNew(tmp, json(pointer))
    renameSync(tmp, join(root, 'current.json'))
    return {
      ...reportStatus(root, { ...entry, ...pointer }),
      ...result,
      unchanged: false,
      records: data.rows.length,
      visible: selection.current.length,
      added: data.rows.length - (prev?.data.rows.length || 0),
      audit: data.audit,
    }
  } finally {
    if (stage) rmSync(stage, { recursive: true, force: true })
    rmSync(lock, { recursive: true, force: true })
  }
}
export function due(now, at, days, completed) {
  return (
    clockDate(now) !== completed &&
    days.includes(now.getDay() || 7) &&
    now.getHours() * 60 + now.getMinutes() >= at
  )
}
export function schedule(o, services, print) {
  if (!o.out || !getLast(resolve(o.out))) throw Error('请先成功运行一次 run。')
  if (!/^([01]\d|2[0-3]):[0-5]\d$/.test(o.at || '')) throw Error('请指定当地时间 --at HH:mm。')
  const [h, m] = o.at.split(':').map(Number)
  const days = (o.days ?? '1,2,3,4,5,6,7').split(',').map(Number)
  if (days.some((d) => !Number.isInteger(d) || d < 1 || d > 7))
    throw Error('--days 请用 1 到 7 表示周一至周日。')
  const status = join(resolve(o.out), '.schedule.json')
  let completed = existsSync(status) ? read(status).date : null
  function check() {
    const now = new Date()
    if (!due(now, h * 60 + m, days, completed)) return
    try {
      const result = runSeries(null, { out: o.out }, services)
      print(result)
      const tmp = status + '.' + randomUUID()
      writeNew(tmp, json({ date: clockDate(now), id: result.id }))
      renameSync(tmp, status)
    } catch (e) {
      console.error('更新未完成，已保留上次结果。' + e.message)
    }
    completed = clockDate(now)
  }
  check()
  const timer = setInterval(check, 30000)
  process.on('SIGINT', () => clearInterval(timer))
  console.error('按本机时间 ' + o.at + ' 在指定日期检查。Ctrl+C 停止。')
}
