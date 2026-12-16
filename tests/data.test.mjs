import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync, writeFileSync, mkdirSync, mkdtempSync, existsSync, statSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { execFileSync, spawn } from 'node:child_process'
import { setTimeout as delay } from 'node:timers/promises'
import { zipSync, strToU8 } from 'fflate'
import { readTables, prepare, numberOf, dateOf, csv } from '../src/import.js'
import { compatible, select, sample, defaultSpec, model, validateSpec } from '../src/data.js'
import { embed, unpack } from '../src/io.js'
const dir = mkdtempSync(join(tmpdir(), 'wishboard-'))
const fixture = 'examples/含汇总的门店明细.csv',
  file = readTables(readFileSync(fixture), fixture)[0]
const cli = 'scripts/wishboard.mjs'
const run = (args, opts) =>
  JSON.parse(
    execFileSync(process.execPath, [cli, ...args], { encoding: 'utf8', stdio: 'pipe', ...opts }),
  )
const payload = (p) => unpack(readFileSync(p, 'utf8'))
test('header, subtotals, refund, identical rows, id and rate', () => {
  const data = prepare(file),
    dedup = prepare(file, { dedupe: true })
  assert.equal(data.rows.length, 5)
  assert.deepEqual(data.rows[0], ['2026-12-01', '城南', '00001', 1200, 3, 5])
  assert.equal(data.audit.headers, 1)
  assert.equal(data.audit.totals, 2)
  assert.equal(data.audit.duplicates, 1)
  assert.equal(data.cols.at(-1).op, 'mean')
  assert.equal(dedup.rows.length, 4)
  const spec = defaultSpec(dedup)
  const summary = model(dedup, select(dedup, spec), spec.widgets[0])
  assert.equal(summary.v, 1600)
  assert.equal(summary.groups[0].v, 1100)
  assert.equal(prepare(file, { keepTotals: true }).rows.length, 7)
  assert.equal(
    prepare(readTables(Buffer.from(csv(dedup)))[0])
      .rows.at(-1)
      .at(-1),
    4,
  )
})
test('locale, dates, malformed rows, csv protection', () => {
  assert.equal(numberOf('(¥1,230.35)'), -1230.35)
  assert.equal(numberOf('1,2'), null)
  assert.equal(dateOf('2026/2/29'), null)
  assert.equal(dateOf('2024年2月29日'), '2024-02-29')
  assert.throws(() =>
    prepare({
      grid: [
        ['a', 'b'],
        ['x', 'y', 'z'],
      ],
    }),
  )
  assert.throws(() =>
    prepare({
      grid: [
        ['a', 'b'],
        ['A', '12%'],
        ['B', '20'],
      ],
    }),
  )
  const raw = prepare({
    grid: [
      ['v', 'n'],
      ['=2+5', '22'],
    ],
  })
  assert.match(csv(raw), /'=2\+5/)
  const html = embed('<script id="wish-data">null</script>', { title: '</script>&<img>' })
  assert.equal(html.match(/<\/script>/g).length, 1)
  assert.equal(unpack(html).title, '</script>&<img>')
})
test('xlsx multiple sheets, shared/inline strings, dates, percent format, formula', () => {
  const entries = {
    'xl/workbook.xml':
      '<workbook xmlns:r="abc"><sheets><sheet name="汇总" sheetId="1" r:id="rId2"/><sheet name="明细" sheetId="2" r:id="rId1"/></sheets></workbook>',
    'xl/_rels/workbook.xml.rels':
      '<Relationships><Relationship Id="rId1" Target="worksheets/sheet1.xml"/><Relationship Id="rId2" Target="/xl/worksheets/sheet2.xml"/></Relationships>',
    'xl/styles.xml':
      '<styleSheet><cellXfs><xf numFmtId="0"/><xf numFmtId="14"/><xf numFmtId="10"/></cellXfs></styleSheet>',
    'xl/sharedStrings.xml': '<sst><si><t>日期</t></si></sst>',
    'xl/worksheets/sheet1.xml':
      '<worksheet><sheetData><row><c r="A1" t="s"><v>0</v></c><c r="B1" t="inlineStr"><is><t>占比</t></is></c><c r="C1" t="inlineStr"><is><t>销量</t></is></c></row><row><c r="A2" s="1"><v>45292</v></c><c r="B2" s="2"><v>0.35</v></c><c r="C2"><f>3+2</f><v>5</v></c></row><row><c r="A3" s="1"><v>45293</v></c><c r="C3"><f>5+2</f></c></row></sheetData></worksheet>',
    'xl/worksheets/sheet2.xml':
      '<worksheet><sheetData><row><c r="A1" t="str"><v>汇总</v></c></row></sheetData></worksheet>',
  }
  const bytes = zipSync(Object.fromEntries(Object.entries(entries).map(([k, v]) => [k, strToU8(v)])))
  const sheets = readTables(bytes, 'a.xlsx')
  assert.deepEqual(
    sheets.map((s) => s.name),
    ['汇总', '明细'],
  )
  const d = prepare(sheets[1])
  assert.equal(d.cols[0].label, '日期')
  assert.deepEqual(d.rows, [
    ['2024-01-01', 35, 5],
    ['2024-01-02', null, null],
  ])
  assert.equal(d.audit.formula, 1)
})
test('respects filter, date window, previous period and column reorder', () => {
  const d = sample(),
    spec = defaultSpec(d),
    s = select(d, spec)
  assert.equal(s.current.length, 1200)
  assert.equal(s.prior.length, 1200)
  assert.equal(model(d, s, spec.widgets[0]).v, 283086)
  assert.equal(model(d, select(d, spec, '天猫'), spec.widgets[0]).v, 118163)
  const d2 = {
    ...d,
    cols: d.cols.toReversed().map((c, i) => ({ ...c, i })),
    rows: d.rows.map((r) => r.toReversed()),
  }
  const s2 = compatible(d, d2, spec)
  assert.equal(model(d2, select(d2, s2), s2.widgets[0]).v, 283086)
  assert.throws(() => compatible(d, prepare(file), spec))
  assert.throws(() => validateSpec(d, { ...spec, theme: 'missing' }))
})
test('CLI config round trip and external CLI stdin', () => {
  const cfg = join(dir, 'a.json'),
    out = join(dir, 'a.html')
  const args = [
    'build',
    fixture,
    '--theme',
    'press',
    '--group',
    '门店',
    '--metric',
    '实付金额',
    '--dedupe',
    '--out',
    out,
    '--config',
    cfg,
  ]
  assert.equal(run(args).widgets[0].aggregate, 1600)
  assert.equal(run(['build', fixture, '--reuse', cfg, '--out', out, '--dedupe']).theme, 'press')
  const result = run(['build', '--stdin', 'json', '--out', out], {
    input: '[{"名称":"A","计数":3},{"名称":"B","计数":4}]',
  })
  assert.equal(result.records, 2)
  assert.equal(result.widgets[0].aggregate, 7)
  assert.throws(() => run(['build', fixture, '--out', out, '--reuse', out]))
  assert.equal(payload(out).data.rows[0][0], 'A')
})
test('read-only SQLite table', (t) => {
  if (!process.env.PATH || !['darwin', 'linux'].includes(process.platform)) return t.skip()
  const db = join(dir, 'test.db')
  try {
    execFileSync('sqlite3', [
      db,
      'create table sales(store text, sales real);insert into sales values ("A",15),("B",24);'.replaceAll(
        '"',
        "'",
      ),
    ])
  } catch (e) {
    if (e.code === 'ENOENT') return t.skip()
    throw e
  }
  const before = statSync(db).mtimeMs
  const result = run(['build', '--sqlite', db, '--table', 'sales', '--out', join(dir, 'db.html')])
  assert.equal(result.widgets[0].aggregate, 39)
  assert.equal(statSync(db).mtimeMs, before)
})
test('watch: latest file, unchanged source, schema mismatch keeps last good file', async () => {
  const folder = join(dir, 'incoming'),
    out = join(dir, 'live.html')
  mkdirSync(folder)
  writeFileSync(join(folder, '1.csv'), '渠道,收入\n抖音,10\n天猫,30')
  const proc = spawn(process.execPath, [cli, 'watch', folder, '--seconds', '1', '--out', out], {
    stdio: 'pipe',
  })
  let log = ''
  proc.stderr.on('data', (d) => (log += d))
  const until = async (fn) => {
    for (let i = 0; i < 45; i++) {
      if (fn()) return
      await delay(100)
    }
    throw Error('timeout ' + log)
  }
  try {
    await until(() => existsSync(out))
    assert.equal(payload(out).data.rows.length, 2)
    await delay(80)
    writeFileSync(join(folder, '2.csv'), '收入,渠道\n65,门店')
    await until(() => payload(out).data.file === '2.csv')
    assert.equal(payload(out).data.rows[0][0], 65)
    const last = readFileSync(out, 'utf8')
    writeFileSync(join(folder, '3.csv'), '来源,客流量\n线上,39')
    await until(() => log.includes('保留上次看板'))
    assert.equal(readFileSync(out, 'utf8'), last)
  } finally {
    proc.kill('SIGINT')
  }
})

test('GitHub CLI receives only public visibility and selected fields (isolated fixture)', (t) => {
  if (process.platform === 'win32') return t.skip()
  const bin = join(dir, 'bin')
  mkdirSync(bin)
  writeFileSync(
    join(bin, 'gh'),
    [
      '#!/bin/sh',
      '[ "$*" = "repo list demo-user --visibility public --limit 100 --json name,stargazerCount,forkCount" ] || exit 1',
      'echo \'[{"name":"paper","stargazerCount":60,"forkCount":3},{"name":"studio","stargazerCount":21,"forkCount":6}]\'',
    ].join('\n'),
    { mode: 0o700 },
  )
  const summary = run(['build', '--github', 'demo-user', '--out', join(dir, 'repo.html')], {
    env: { ...process.env, PATH: bin },
  })
  assert.equal(summary.widgets[0].aggregate, 81)
  assert.equal(summary.widgets[1].aggregate, 9)
})
test('selected focus is used for the first KPI and trend and separate ratio operands', () => {
  const d = sample(),
    s = defaultSpec(d, 'overview', 'sky', 6)
  assert.equal(s.widgets[0].m, 6)
  assert.equal(s.widgets[4].m, 6)
  assert.equal(new Set(s.widgets.slice(0, 4).map((w) => w.m)).size, 4)
  const path = join(dir, 'chart.html')
  run(['build', '--demo', '--charts', 'goal,gauge', '--out', path])
  const { spec, data } = payload(path)
  assert.equal(data.cols[spec.widgets[0].other].label, '目标销售额')
  assert.equal(data.cols[spec.widgets[1].other].label, '访客数')
})
