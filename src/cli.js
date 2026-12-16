import {
  readFileSync,
  writeFileSync,
  renameSync,
  statSync,
  readdirSync,
  existsSync,
  mkdirSync,
  realpathSync,
} from 'node:fs'
import { resolve, join, basename, dirname } from 'node:path'
import { parseArgs } from 'node:util'
import { execFileSync } from 'node:child_process'
import { fileURLToPath } from 'node:url'
import { createHash } from 'node:crypto'
import { readTables, prepare, csv } from './import.js'
import {
  sample,
  defaultSpec,
  restyle,
  makeWidget,
  compatible,
  validateSpec,
  profile,
  select,
  model,
  titleFor,
} from './data.js'
import { embed, unpack } from './io.js'
import { template as readTemplate, plan, templateIndex } from './templates.js'
import { comparisons, resolveChoice, demoPreview, sampleTopics } from './choices.js'
import { githubReports, sheetReports } from './summaries.js'
import { themes, library, chart, ops, audiences } from './catalog.js'
const usage =
  'Wishboard · Node.js 20+\\n' +
  [
    'node scripts/wishboard.mjs preview --demo --topic channels --out 小样.html',
    'node scripts/wishboard.mjs preview 文件.xlsx --layout compare --metric 销售额 --group 门店 --out 小样.html',
    'node scripts/wishboard.mjs deliver 小样.html --choice B --format all --out 交付目录',
    'node scripts/wishboard.mjs topics',
    'node scripts/wishboard.mjs catalog',
    'node scripts/wishboard.mjs templates',
    'node scripts/wishboard.mjs build 数据.csv --template 模板.json --metric 销售额 --group 渠道 --out 看板.html',
    'node scripts/wishboard.mjs inspect 文件.xlsx [--sheet 表名] [--header 2]',
    'node scripts/wishboard.mjs build 文件.csv --out 看板.html [--theme sky] [--audience overview] [--metric 销售额] [--group 渠道] [--date 日期] [--period 30] [--charts spark,stream,donut,table]',
    'node scripts/wishboard.mjs build --demo --out 看板.html [--clean 明细.csv] [--config 版式.json]',
    'node scripts/wishboard.mjs build 新表.xlsx --reuse 看板.html --out 本期.html',
    'node scripts/wishboard.mjs watch 文件或文件夹 --out 看板.html [--reuse 看板.html] [--seconds 5]',
    '输入源还可选 --stdin csv|json、--github 公开账号、--sqlite 文件 --table 表名。',
    '数据选项有 --dedupe、--keep-totals、--title、--op sum|mean|median|max|min|count|last、--theme、--audience。',
  ].join('\n')
const print = (x) => console.log(JSON.stringify(x, null, 2))
function write(path, text) {
  mkdirSync(dirname(path), { recursive: true })
  const tmp = path + '.' + process.pid + '.' + Date.now() + '.tmp'
  writeFileSync(tmp, text, { flag: 'wx', mode: 0o600 })
  renameSync(tmp, path)
}
function recent(folder) {
  const list = readdirSync(folder, { withFileTypes: true })
    .filter((f) => f.isFile() && !/^[.~]/.test(f.name) && /\.(csv|tsv|xlsx|json)$/i.test(f.name))
    .map((f) => join(folder, f.name))
  list.sort((a, b) => statSync(b).mtimeMs - statSync(a).mtimeMs)
  if (!list.length) throw Error('没有找到 CSV、TSV、XLSX 或 JSON 数据。')
  return list[0]
}
function query(cmd, args) {
  return execFileSync(cmd, args, {
    timeout: 30000,
    encoding: 'utf8',
    maxBuffer: 16 * 1024 * 1024,
    stdio: ['ignore', 'pipe', 'pipe'],
  })
}
function getInput(src, o) {
  if (o.demo) return { data: sample(), key: 'demo' }
  if (o.github) {
    if (!/^[a-zA-Z0-9][a-zA-Z0-9-]{0,38}$/.test(o.github)) throw Error('需要 GitHub 用户名或组织名。')
    const rows = JSON.parse(
      query('gh', [
        'repo',
        'list',
        o.github,
        '--visibility',
        'public',
        '--limit',
        '100',
        '--json',
        'name,stargazerCount,forkCount',
      ]),
    ).map((r) => ({ 仓库: r.name, Star: r.stargazerCount, Fork: r.forkCount }))
    return { name: o.github + ' 公开仓库.json', bytes: Buffer.from(JSON.stringify(rows)) }
  }
  if (o.sqlite) {
    if (!o.table || !/^[\p{L}\p{N}_ \-]+$/u.test(o.table) || !statSync(o.sqlite).isFile())
      throw Error('请选择存在的数据库，并用 --table 指定表或视图。')
    const result = query('sqlite3', [
      '-readonly',
      '-json',
      resolve(o.sqlite),
      'SELECT * FROM "' + o.table + '" LIMIT 100001;',
    ])
    return { name: o.table + '.json', bytes: Buffer.from(result || '[]') }
  }
  if (o.stdin) {
    if (!['json', 'csv', 'tsv'].includes(o.stdin)) throw Error('请用 --stdin json、csv 或 tsv。')
    return { name: '输入.' + o.stdin, bytes: readFileSync(0) }
  }
  const file = statSync(src).isDirectory() ? recent(src) : src
  if (statSync(file).size > 16 * 1024 * 1024) throw Error('数据超过 16 MB，请先缩小范围。')
  return { name: basename(file), bytes: readFileSync(file) }
}
function summary(data, spec, filter) {
  const { file, name, audit, rows, cols, updated, options } = data
  const result = { file, sheet: name, updated, records: rows.length, audit, options, columns: cols }
  if (spec) {
    const sel = select(data, spec, filter)
    result.visible = sel.current.length
    result.theme = spec.theme
    result.widgets = spec.widgets.map((w) => {
      const m = model(data, sel, w)
      return {
        id: w.id,
        title: titleFor(m),
        metric: m.label,
        operation: w.op,
        ...(chart[w.id].metric ? { aggregate: m.v, previous: m.previous } : {}),
      }
    })
  }
  return result
}
function design(data, o, prev) {
  const { metrics, dims, dates } = profile(data)
  const column = (list, key) => {
    const c = list.find((c) => c.label === key)
    if (!c) throw Error('未找到可用的「' + key + '」字段。')
    return c
  }
  if (o.template) {
    const recipe = readTemplate(
      o.template.includes('\n') || o.template.trim().startsWith('{') || /^https?:/.test(o.template)
        ? o.template
        : readFileSync(o.template, 'utf8'),
    )
    const spec = plan(data, recipe, {
      focus: o.metric,
      group: o.group,
      date: o.date,
      period: o.period,
      op: o.op,
      other: o.other,
      title: o.title,
    })
    return { data, spec, filter: '', preview: true }
  }
  let spec = prev
    ? compatible(prev.data, data, prev.spec)
    : defaultSpec(data, o.audience, o.theme, o.metric ? column(metrics, o.metric).i : undefined)
  if (o.title) spec.title = o.title
  if (o.theme) spec = restyle(spec, o.theme)
  if (o.date) spec.date = column(dates, o.date).i
  if (o.period) spec.period = Number(o.period)
  if (o.group) spec.filter = column(dims, o.group).i
  const m = o.metric ? column(metrics, o.metric) : metrics[0]
  if (o.charts || o.metric || o.op || o.other) {
    const ids = o.charts ? o.charts.split(',') : spec.widgets.map((w) => w.id)
    spec.widgets = ids.map((id, i) => {
      if (!Object.hasOwn(chart, id)) throw Error('未知组件 ' + id)
      const base = o.charts ? makeWidget(id, data) : spec.widgets[i]
      if (!o.charts && i > 0 && chart[id].metric) return base
      const dim = o.group ? spec.filter : base.dim
      const other = o.other ? column(metrics, o.other) : metrics.find((c) => c.i !== m.i)
      if (!o.metric && !o.other && chart[id].two && base.other !== -1) return { ...base, dim }
      if (chart[id].two && (!other || other.i === -1 || m.i === other.i))
        throw Error('组件需要两个数值列。')
      return {
        ...base,
        m: m.i,
        op: o.op || m.op,
        dim,
        other: other?.i ?? -1,
        split: dims.find((c) => c.i !== dim)?.i ?? dim,
      }
    })
  }
  if (o.group && !o.charts)
    spec.widgets = spec.widgets.map((w) => ({
      ...w,
      dim: spec.filter,
      split: dims.find((c) => c.i !== spec.filter)?.i ?? spec.filter,
    }))
  if (o.charts) {
    const cards = spec.widgets.filter((w) => chart[w.id].metric)
    const graphs = spec.widgets.filter((w) => !chart[w.id].metric)
    for (const w of cards) w.span = cards.length <= 4 ? 12 / cards.length : 3
    if (graphs.length % 2 === 1) graphs.at(-1).span = 12
  }
  validateSpec(data, spec)
  let filter = prev?.filter || ''
  if (filter && !select(data, spec, filter).choices.includes(filter))
    throw Error('原先的筛选值已经不存在，请重新选取。')
  return { data, spec, filter, preview: true }
}
const appFile = fileURLToPath(new URL('../assets/wishboard.html', import.meta.url))
function deliver(input, o) {
  if (!input || !o.out || !o.choice || !o.format)
    throw Error('请提供小样文件、--choice、--format 和输出目录。')
  const draft = unpack(readFileSync(input, 'utf8'))
  const state = resolveChoice(draft, o.choice, o.format)
  const folder = resolve(o.out)
  const include = (k) => o.format === 'all' || o.format === k
  const outputs = new Map()
  if (include('board')) outputs.set('看板.html', embed(readFileSync(appFile, 'utf8'), state))
  if (o.format !== 'board') {
    const reports = state.data.github ? githubReports(state) : sheetReports(state)
    if (include('message')) outputs.set('简报.txt', reports.message + '\n')
    if (include('weekly')) outputs.set('复盘.md', reports.weekly + '\n')
  }
  if ([...outputs.keys()].some((name) => existsSync(join(folder, name))))
    throw Error('输出文件已存在，请指定新的交付目录。')
  for (const [file, content] of outputs) write(join(folder, file), content)
  print({
    files: [...outputs.keys()].map((file) => join(folder, file)),
    theme: state.spec.theme,
    format: o.format,
    records: state.data.rows.length,
  })
}

function preview(input, o) {
  if (!o.out?.endsWith('.html')) throw Error('需要 --out 小样.html')
  if (existsSync(o.out)) throw Error('小样文件已存在，请换一个文件名。')
  if (o.choice || o.format || o.theme || o.reuse || o.charts)
    throw Error('小样阶段使用 --styles 指定候选风格，不预选最终风格或格式。')
  const styles = o.styles?.split(',').map((x) => x.trim())
  let draft
  if (o.board) {
    const state = unpack(readFileSync(o.board, 'utf8'))
    if (!state?.spec || !state?.data?.rows) throw Error('请提供已经生成的看板。')
    draft = comparisons(state, styles)
  } else if (o.topic) {
    if (!o.demo) throw Error('--topic 是内置演示数据的分析题，仅与 --demo 一起使用。')
    if (
      o.metric ||
      o.group ||
      o.template ||
      o.layout ||
      o.period ||
      o.date ||
      o.title ||
      o.op ||
      o.other
    )
      throw Error('自定义字段、标题与周期时请把 --topic 改成 --layout。')
    draft = demoPreview(o.topic, null, null, styles)
    if (!draft) throw Error('可选示例题目为 ' + sampleTopics.map((t) => t.id).join(', '))
  } else {
    const raw = getInput(input, o)
    let data = raw.data
    if (!data) {
      const tables = readTables(raw.bytes, raw.name)
      const sheet = o.sheet ? tables.find((t) => t.name === o.sheet) : tables[0]
      if (!sheet) throw Error('请核对工作表名称。')
      data = prepare(sheet, { header: o.header, dedupe: o.dedupe, keepTotals: o['keep-totals'] })
    }
    const spec = o.template
      ? design(data, o).spec
      : plan(
          data,
          {
            wishboard: 1,
            layout: o.layout || 'overview',
            format: 'board',
            theme: 'sky',
            components: [],
          },
          {
            focus: o.metric,
            group: o.group,
            date: o.date,
            period: o.period,
            op: o.op,
            other: o.other,
            title: o.title,
          },
        )
    draft = comparisons({ data, spec }, styles)
  }
  write(o.out, embed(readFileSync(appFile, 'utf8'), draft))
  const { data, spec, filter, choices } = draft
  print({
    out: resolve(o.out),
    choices,
    scope: data.sample ? '模拟数据' : data.file,
    ...summary(data, spec, filter),
  })
}
function main() {
  const options = Object.fromEntries(
    'out topic layout styles board choice format template theme audience sheet header title group metric other date op period charts clean config reuse seconds stdin github sqlite table'
      .split(' ')
      .map((k) => [k, { type: 'string' }]),
  )
  for (const k of ['dedupe', 'keep-totals', 'demo', 'help']) options[k] = { type: 'boolean' }
  const {
    positionals: [cmd, src, ...extra],
    values: o,
  } = parseArgs({ options, allowPositionals: true })
  if (o.help || !cmd) return console.log(usage.replace('\\n', '\n'))
  if (cmd === 'topics') return print(sampleTopics)
  if (cmd === 'deliver' && !extra.length) return deliver(src, o)
  if (cmd === 'preview') {
    if (extra.length || [src, o.board, o.demo, o.github, o.sqlite, o.stdin].filter(Boolean).length !== 1)
      throw Error('请只选一个数据来源。')
    return preview(src, o)
  }
  if (o.choice || o.format || o.styles || o.topic || o.layout || o.board)
    throw Error('请检查 preview 和 deliver 的选项。')
  if (cmd === 'templates') return print(templateIndex)
  if (o.template && (o.theme || o.audience || o.charts || o.reuse))
    throw Error('模板已指定布局和风格，请不要同时传入 --reuse、--theme、--audience 或 --charts。')
  if (cmd === 'catalog') return print({ audiences, themes, library, ops })
  const watch = cmd === 'watch'
  if (
    !['build', 'inspect', 'watch'].includes(cmd) ||
    extra.length ||
    [src, o.demo, o.sqlite, o.github, o.stdin].filter(Boolean).length !== 1
  )
    throw Error('请选择单一输入源。用 --help 查看用法。')
  if (watch && (o.demo || o.stdin)) throw Error('持续更新需要文件、文件夹、GitHub 或 SQLite。')
  if (o.clean && !/\.csv$/i.test(o.clean)) throw Error('明细输出请使用 .csv 文件名。')
  if (o.config && !/\.json$/i.test(o.config)) throw Error('版式输出请使用 .json 文件名。')
  if (cmd !== 'inspect' && !o.out?.endsWith('.html')) throw Error('请指定 --out 文件名.html。')
  const template = appFile
  const inputs = [src, o.sqlite, template, fileURLToPath(import.meta.url)]
    .filter(Boolean)
    .map((p) => realpathSync(p))
  const targets = [o.out, o.clean, o.config]
    .filter(Boolean)
    .map((p) => (existsSync(p) ? realpathSync(p) : resolve(p)))
  if (targets.some((p) => inputs.includes(p)) || new Set(targets).size !== targets.length)
    throw Error('输出不能覆盖原文件，不同输出须分开保存。')
  if (src && statSync(src).isDirectory() && targets.some((p) => dirname(p) === realpathSync(src)))
    throw Error('请将输出放到数据文件夹之外。')
  let prev
  if (o.reuse) {
    const str = readFileSync(o.reuse, 'utf8')
    if (o.reuse.endsWith('.html')) prev = unpack(str)
    else {
      const config = JSON.parse(str)
      prev = { data: { cols: config.columns }, spec: config.spec, fromJSON: true }
    }
    if (!prev?.data || !prev.spec) throw Error('请选择已导出的看板或版式配置。')
  }
  if (o.out && existsSync(o.out) && !unpack(readFileSync(o.out, 'utf8'))?.spec)
    throw Error('同名文件不是已生成的看板，请换一个输出名。')
  const seconds = Number(o.seconds ?? (o.github || o.sqlite ? 3600 : 3))
  if (watch && (!Number.isInteger(seconds) || seconds < (o.github ? 60 : 1) || seconds > 86400))
    throw Error('刷新间隔应为 1 到 86400 秒，GitHub 最短 60 秒。')
  let last = ''
  function run() {
    const raw = getInput(src, o)
    const key = raw.key ?? createHash('sha256').update(raw.name).update(raw.bytes).digest('hex')
    if (key === last) return
    let data = raw.data
    if (!data) {
      const tables = readTables(raw.bytes, raw.name)
      const target = o.sheet ?? prev?.data?.name
      const table = target ? tables.find((t) => t.name === target) : tables[0]
      if (!table) throw Error('找不到工作表，请选择 ' + tables.map((t) => t.name).join('、'))
      const opt = prev?.data?.options ?? {}
      data = prepare(table, {
        header: o.header ?? opt.header,
        dedupe: o.dedupe ?? opt.dedupe,
        keepTotals: o['keep-totals'] ?? opt.keepTotals,
      })
      if (cmd === 'inspect') return print({ ...summary(data), sheets: tables.map((t) => t.name) })
    }
    if (cmd === 'inspect') return print(summary(data))
    const state = design(data, o, prev)
    data.updated = new Date().toISOString()
    const html = embed(readFileSync(template, 'utf8'), state)
    if (o.config)
      write(
        o.config,
        JSON.stringify(
          {
            columns: data.cols.map(({ label, type, prefix, suffix }) => ({
              label,
              type,
              prefix,
              suffix,
            })),
            spec: state.spec,
          },
          null,
          2,
        ),
      )
    if (o.clean) write(o.clean, csv(data))
    write(o.out, html)
    last = key
    if (watch) prev = state
    print({ out: resolve(o.out), ...summary(data, state.spec, state.filter) })
  }
  run()
  if (watch) {
    console.error('每 ' + seconds + ' 秒检查一次。刷新页面查看结果，按 Ctrl+C 停止。')
    const timer = setInterval(() => {
      try {
        run()
      } catch (e) {
        console.error('保留上次看板。' + e.message)
      }
    }, seconds * 1000)
    process.on('SIGINT', () => clearInterval(timer))
  }
}
try {
  main()
} catch (e) {
  console.error(e.message)
  process.exitCode = 1
}
