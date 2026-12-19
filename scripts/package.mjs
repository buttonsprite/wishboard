import { build } from 'esbuild'
import { writeFileSync, readFileSync } from 'node:fs'
import { templateIndex } from '../src/templates.js'
import { themes, library, audiences, ops } from '../src/catalog.js'
import { sampleTopics, demoPreview, resolveChoice } from '../src/choices.js'
import { sheetReports } from '../src/summaries.js'
import { scope } from '../src/options.js'
import { shareHTML } from '../src/share.js'
import { sample, defaultSpec, select, model, iso } from '../src/data.js'
import { csv } from '../src/import.js'
import { embed } from '../src/io.js'
import { notices } from './notices.mjs'
const page = readFileSync('dist/index.html', 'utf8').replace(
  /<\/body>(?=\s*<\/html>\s*$)/,
  () =>
    '<template id="third-party-notices">' +
    notices.replaceAll('&', '&amp;').replaceAll('<', '&lt;') +
    '</template></body>',
)
writeFileSync('assets/wishboard.html', page)
writeFileSync('docs/index.html', page)
for (const file of ['docs/templates.json', 'references/templates.json'])
  writeFileSync(file, JSON.stringify(templateIndex, null, 2) + '\n')
writeFileSync('references/THIRD-PARTY-NOTICES.txt', notices)
await build({
  entryPoints: { wishboard: 'src/cli.js', report: 'src/report.js' },
  bundle: true,
  platform: 'node',
  target: 'node20',
  format: 'esm',
  outdir: 'scripts',
  outExtension: { '.js': '.mjs' },
  minify: true,
  legalComments: 'eof',
  banner: {
    js: "import {createRequire as __createRequire} from 'node:module';const require=__createRequire(import.meta.url);",
  },
})
writeFileSync('references/catalog.json', JSON.stringify({ themes, library, ops, audiences }, null, 2))
writeFileSync(
  'examples/风格与组件图鉴.html',
  embed(readFileSync('assets/wishboard.html', 'utf8'), { gallery: true }),
)
const data = sample()
writeFileSync('examples/店铺经营.csv', csv(data))
writeFileSync(
  'examples/店铺经营概览.html',
  embed(readFileSync('assets/wishboard.html', 'utf8'), { data, spec: defaultSpec(data), preview: true }),
)

// The checked-in example has no timestamp, so rebuilding does not change its provenance.
const { readTables, prepare, csv: toCSV } = await import('../src/import.js')
const store = prepare(
  readTables(readFileSync('examples/含汇总的门店明细.csv'), '含汇总的门店明细.csv')[0],
  { dedupe: true },
)
const spec = { ...defaultSpec(store, 'brief', 'press'), title: '门店晨报' }
writeFileSync('examples/门店晨报.html', embed(page, { data: store, spec, preview: true }))
writeFileSync('examples/整理后门店明细.csv', toCSV(store))

const topics = sampleTopics.map((topic) => {
  const draft = demoPreview(topic.id)
  const board = resolveChoice(draft, 'A', 'all')
  const sel = select(board.data, board.spec, '')
  const m = model(board.data, sel, board.spec.widgets[0])
  return {
    ...topic,
    scope: { start: iso(sel.start), end: iso(sel.end), records: sel.current.length },
    aggregate: m.v,
    previous: m.previous,
    groups: m.groups.map((g) => ({ name: g.name, value: g.v })),
    styles: draft.choices.map((c) => ({
      ...c,
      url:
        'https://buttonsprite.github.io/wishboard/?sample=' +
        topic.id +
        '&choice=' +
        c.code +
        '&format=board',
    })),
    ...sheetReports(board),
  }
})
const prepared =
  JSON.stringify({ source: 'Wishboard 模拟店铺数据，禁止当作用户真实数据', topics }, null, 2) + '\n'
for (const f of ['docs/demo-results.json', 'references/demo-results.json']) writeFileSync(f, prepared)

// These public examples must always be built from the bundled synthetic store.
// Never copy a local agent project or its saved source paths into Pages.
const weekly = scope(demoPreview('channels', 'A', 'all'), {
  period: '7',
  filter: '小红书',
  drill: '渠道,品类,商品',
})
weekly.spec.title = '渠道销售周报 · 模拟数据'
writeFileSync('docs/weekly.html', embed(page, weekly))
writeFileSync('docs/share.html', shareHTML(weekly, '小红书周报'))
writeFileSync('examples/weekly.md', sheetReports(weekly).weekly + '\n')
