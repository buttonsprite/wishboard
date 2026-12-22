import {
  readFileSync as read,
  writeFileSync as write,
  existsSync,
  renameSync,
  mkdirSync,
  readdirSync,
  rmSync,
} from 'node:fs'
import { resolve, join } from 'node:path'
import { parseArgs } from 'node:util'
import { appHTML, standalone } from './runtime.js'
import { collect, summarize } from './github-source.js'
import { unpack, embed } from './io.js'
import { restyle, validateSpec } from './data.js'
import { shareHTML } from './share.js'
import { csv } from './import.js'
import { themes } from './catalog.js'
import { template as normalize } from './templates.js'

const help = [
  '示例选项见 references/reporting.md。每次只运行一遍。',
  'node scripts/report.mjs --github USER --out output [--previous earlier.json]',
  'node scripts/report.mjs --snapshot current.json --previous earlier.json --out output',
  'node scripts/report.mjs --board 看板.html --out output',
  '--template 模板.json   GitHub 项目汇报可直接套用网页选择。',
  '--theme swiss   --view compare|trend|versions   --format board|message|weekly|all',
  '--settings 设置.json   --aliases 别名.json   --out 专用输出文件夹',
].join('\n')
import { githubReports, sheetReports } from './summaries.js'
const json = (x) => JSON.stringify(x, null, 2) + '\n'
const readJSON = (path) => JSON.parse(read(path, 'utf8'))
async function main() {
  const { values: o } = parseArgs({
    options: {
      ...Object.fromEntries(
        'github template snapshot board previous out theme view format settings aliases'
          .split(' ')
          .map((k) => [k, { type: 'string' }]),
      ),
      help: { type: 'boolean' },
    },
  })
  if (o.help || !process.argv.slice(2).length)
    return console.log(
      standalone ? help.replaceAll('node scripts/report.mjs', 'wishboard report') : help,
    )
  if ([o.github, o.snapshot, o.board].filter(Boolean).length !== 1 || !o.out) throw Error(help)
  const root = resolve(o.out)
  const marker = join(root, '.wishboard-report')
  const old = existsSync(marker) ? readJSON(marker) : null
  if (existsSync(root) && !old && readdirSync(root).length) throw Error('请使用新的专用输出文件夹。')
  const prefFile = join(root, '设置.json')
  const prefs = o.settings ? readJSON(o.settings) : old && existsSync(prefFile) ? readJSON(prefFile) : {}
  if (o.board && o.template) throw Error('请先把模板交给 wishboard.mjs build，生成的看板已含模板。')
  const selected = o.template
    ? normalize(
        o.template.includes('\n') || o.template.trim().startsWith('{') || /^https?:/.test(o.template)
          ? o.template
          : read(o.template, 'utf8'),
      )
    : prefs.template
      ? normalize(prefs.template)
      : null
  const options = {
    ...(selected ? { template: selected } : {}),
    view:
      o.view ??
      (o.template ? (selected.layout === 'trend' ? 'trend' : 'compare') : undefined) ??
      prefs.view ??
      old?.view ??
      'compare',
    theme: o.theme ?? (o.template ? selected.theme : undefined) ?? prefs.theme ?? old?.theme ?? 'swiss',
    format:
      o.format ?? (o.template ? selected.format : undefined) ?? prefs.format ?? old?.format ?? 'all',
  }
  if (
    !['compare', 'trend', 'versions'].includes(options.view) ||
    !['all', 'board', 'message', 'weekly', 'share'].includes(options.format) ||
    !themes.some((t) => t.id === options.theme)
  )
    throw Error('展示方式、风格或汇报格式有误。')
  let snapshot, state, source, prev
  if (o.board) {
    state = unpack(read(o.board, 'utf8'))
    if (state?.choices) throw Error('请先用 wishboard.mjs deliver 选择风格和交付格式。')
    if (!state?.data?.cols || !state.spec?.widgets) throw Error('请选择已导出的 Wishboard 看板。')
    source = 'board'
    if (!o.theme && (!old || state.spec.template) && !o.settings) options.theme = state.spec.theme
    if (!o.format && !o.settings && (state.spec.delivery || state.spec.template?.format)) {
      const requested = state.spec.delivery ?? state.spec.template.format
      if (!['board', 'message', 'weekly', 'all', 'share'].includes(requested))
        throw Error('未知的汇报格式')
      options.format = requested
    }
    if (state.spec.theme !== options.theme) state.spec = restyle(state.spec, options.theme)
    validateSpec(state.data, state.spec)
    if (!state.data.github && options.view !== 'compare')
      throw Error('普通表格按原看板布局展示，trend 和 versions 用于 GitHub 运营数据。')
    if (state.data.github) {
      if (!state.data.github.account) throw Error('请用原始 GitHub 快照重新生成旧版看板。')
      state.data.github.view = options.view
    }
    state.preview = true
  } else {
    snapshot = o.github ? await collect(o.github) : readJSON(o.snapshot)
    source = 'github/' + snapshot.account
    const lastPath = join(root, '快照.json')
    if (o.previous) prev = readJSON(o.previous)
    else if (old && existsSync(lastPath)) {
      const last = readJSON(lastPath)
      if (Date.parse(snapshot.captured_at) < Date.parse(last.captured_at))
        throw Error('拒绝用旧快照覆盖新快照。')
      if (last.captured_at === snapshot.captured_at) {
        if (existsSync(join(root, '基准.json'))) prev = readJSON(join(root, '基准.json'))
      } else prev = last
    }
    state = summarize(snapshot, prev, options, o.aliases ? readJSON(o.aliases) : {})
  }
  if (old && old.source !== source) throw Error('请为不同来源使用不同的输出文件夹。')
  if (state.data.github && state.filter) throw Error('项目复盘使用全部项目，请先清除筛选。')
  const { message, weekly } = state.data.github ? githubReports(state) : sheetReports(state)
  const files = new Map(),
    want = (id) => options.format === 'all' || options.format === id
  if (options.format === 'share') files.set('分享版.html', shareHTML(state))
  if (want('board')) files.set('看板.html', embed(appHTML(), state))
  if (want('message')) files.set('简报.txt', message + '\n')
  if (want('weekly')) files.set('复盘.md', weekly + '\n')
  if (snapshot) {
    files.set('项目对比.csv', csv(state.data))
    files.set('每日流量.csv', csv(state.data.github.daily))
    files.set('快照.json', json(snapshot))
    if (prev) files.set('基准.json', json(prev))
  }
  files.set('设置.json', json(options))
  files.set('.wishboard-report', json({ source, ...options, created: Date.now() }))
  const inputs = [o.snapshot, o.board, o.previous, o.settings, o.aliases, o.template]
    .filter(Boolean)
    .map((p) => resolve(p))
  for (const k of files.keys())
    if (inputs.includes(join(root, k)) && k !== '设置.json' && k !== '基准.json')
      throw Error('输出会覆盖输入，请换一个文件夹。')
  mkdirSync(root, { recursive: true })
  const stage = join(root, '.stage-' + process.pid + '-' + Date.now())
  mkdirSync(stage)
  try {
    for (const [k, text] of files) write(join(stage, k), text, { mode: 0o600, flag: 'wx' })
    for (const k of files.keys()) renameSync(join(stage, k), join(root, k))
  } finally {
    rmSync(stage, { recursive: true, force: true })
  }
  console.log(
    json({
      out: root,
      generated: [...files.keys()].filter((k) => !k.startsWith('.')),
      summary: message,
      ...options,
    }),
  )
}
main().catch((e) => {
  console.error(e.message)
  process.exitCode = 1
})
