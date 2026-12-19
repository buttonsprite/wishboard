import { test } from 'node:test'
import assert from 'node:assert/strict'
import { execFileSync, spawn } from 'node:child_process'
import { readFileSync, writeFileSync, mkdtempSync, readdirSync, existsSync, mkdirSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join, basename } from 'node:path'
import { setTimeout as delay } from 'node:timers/promises'
import { due } from '../src/series.js'
import { unpack } from '../src/io.js'
import { analyze } from '../src/insights.js'
import { demoPreview } from '../src/choices.js'
const cli = 'scripts/wishboard.mjs'
const run = (...args) =>
  JSON.parse(execFileSync(process.execPath, [cli, ...args], { encoding: 'utf8', stdio: 'pipe' }))
const folder = () => mkdtempSync(join(tmpdir(), 'wish-v06-'))
const write = (dir, n, s) => {
  const p = join(dir, n)
  writeFileSync(p, s)
  return p
}
const read = (p) => readFileSync(p, 'utf8')
const batch = (n, start = 1, amount = 100) =>
  '日期,渠道,销售额,订单号\n' +
  Array.from(
    { length: n },
    (_, i) => '2026-12-' + String(i + start).padStart(2, '0') + ',甲,' + amount + ',D' + (i + start),
  ).join('\n')
const file = (r, ending) => r.files.find((f) => f.endsWith(ending))
test('Incomplete or gapped intervals never claim growth or trigger an alert', () => {
  const d = folder()
  for (const [name, text] of [
    ['ten', batch(10)],
    ['missing', batch(14).replace(/2026-12-03,.*\n/, '')],
    ['blank', batch(14).replace('100,D4', ',D4')],
  ]) {
    const r = run(
      'run',
      write(d, name + '.csv', text),
      '--period',
      '7',
      '--format',
      'all',
      '--alert',
      '2',
      '--out',
      join(d, name),
    )
    assert.equal(r.metric.previous, null)
    assert.ok(r.metric.coverage.reason)
    assert.equal(r.alerts.length, 0)
    assert.doesNotMatch(read(file(r, '复盘.md')), /133.3%|增长|最高点/)
    assert.match(read(file(r, '简报.txt')), /暂不比较/)
  }
  const r = run(
    'run',
    write(d, 'full.csv', batch(14)),
    '--layout',
    'trend',
    '--period',
    '7',
    '--format',
    'all',
    '--out',
    join(d, 'full'),
  )
  assert.match(r.headline, /持平/)
  assert.equal(r.metric.previous, 700)
  assert.doesNotMatch(read(file(r, '复盘.md')), /最高/)
})
test('Custom intervals and year comparison use exact dates and flag leap days', () => {
  const d = folder()
  const f = write(d, 'y.csv', '日期,销售额\n2023-02-28,10\n2024-02-28,11\n2024-02-29,2')
  const r = run(
    'build',
    f,
    '--from',
    '2024-02-28',
    '--to',
    '2024-02-28',
    '--compare',
    'year',
    '--out',
    join(d, 'a.html'),
  )
  assert.equal(r.analysis.metric.previous, 10)
  assert.equal(r.analysis.metric.value, 11)
  assert.equal(
    run('explain', '--board', r.out, '--from', '2024-02-28', '--to', '2024-02-29').metric.previous,
    null,
  )
  assert.throws(() => run('explain', '--board', r.out, '--from', '2024-02-30', '--to', '2024-03-01'))
})
test('Calculated metrics share a formula across previews, groups, reports and saved files', () => {
  const d = folder()
  const f = write(d, 'r.csv', '渠道,访客数,成交人数,成交率,用户ID\n甲,10,5,50%,0001\n乙,990,99,10%,0001')
  for (const [op, metric, other, expected] of [
    ['ratio', '成交人数', '访客数', 10.4],
    ['weighted', '成交率', '访客数', 10.4],
    ['distinct', '用户ID', null, 1],
    ['mean', '成交率', null, 30],
  ]) {
    const draft = run(
      'preview',
      f,
      '--metric',
      metric,
      '--group',
      '渠道',
      '--op',
      op,
      ...(other ? ['--other', other] : []),
      '--out',
      join(d, op + '.html'),
    )
    assert.equal(draft.widgets[0].aggregate, expected)
    const r = run('deliver', draft.out, '--choice', 'D', '--format', 'all', '--out', join(d, op))
    assert.equal(r.analysis.metric.value, expected)
    assert.ok(read(file(r, '复盘.md')).includes(r.analysis.metric.formula))
    assert.ok(read(file(r, '简报.txt')).includes(r.analysis.metric.formatted))
    if (other)
      assert.equal(
        run('explain', '--board', file(r, '看板.html'), '--where', '{"渠道":"甲"}').metric.value,
        50,
      )
  }
  const z = write(d, 'z.csv', '渠道,访客数,成交人数\n甲,0,1\n乙,0,2')
  const a = run(
    'build',
    z,
    '--metric',
    '成交人数',
    '--op',
    'ratio',
    '--other',
    '访客数',
    '--out',
    join(d, 'z.html'),
  )
  assert.equal(a.analysis.metric.value, null)
  assert.match(a.analysis.headline, /分母/)
  assert.throws(() =>
    run(
      'build',
      f,
      '--metric',
      '成交人数',
      '--op',
      'ratio',
      '--other',
      '缺失',
      '--out',
      join(d, 'bad.html'),
    ),
  )
})
test('Drill changes the grouping and isolates incremental contribution from the top seller', () => {
  const state = demoPreview('channels', 'D', 'all')
  state.spec.period = 7
  state.filter = '小红书'
  const r = analyze(state)
  assert.equal(r.dimension, '品类')
  assert.equal(r.driver.change, 986)
  assert.equal(r.metric.change, 2435)
  assert.equal(r.attention.change, 126)
  assert.equal(r.attention.leader.change, 138)
  assert.equal(r.attention.item.name, '云感精华水')
  assert.equal(r.attention.item.change, 120)
  const dir = folder(),
    out = join(dir, 'series')
  const direct = run(
    'run',
    'examples/店铺经营.csv',
    '--layout',
    'compare',
    '--period',
    '7',
    '--where',
    '{"渠道":"小红书"}',
    '--format',
    'weekly',
    '--out',
    out,
  )
  const follow = run(
    'explain',
    '--project',
    out,
    '--where',
    '{"渠道":"小红书","品类":"美妆"}',
    '--by',
    '商品',
  )
  assert.equal(follow.metric.value, 2746)
  assert.equal(follow.dimension, '商品')
  assert.doesNotMatch(read(file(direct, '复盘.md')), /小红书.*100%/)
  assert.equal(follow.driver.name, '云感精华水')
  assert.throws(() => run('explain', '--project', out, '--where', '{"渠道":"不存在"}'))
})
test('Static share has no hidden source, data labels, or executable payload. CSV includes the current selection only', () => {
  const d = folder()
  const source = write(
    d,
    'PRIVATE.csv',
    '渠道,订单号,销售额\n甲,SECRET-X,40\n甲,SECRET-Y,60\n乙,SECRET-Z,9732',
  )
  const result = run(
    'run',
    source,
    '--where',
    '{"渠道":"甲"}',
    '--group',
    '渠道',
    '--metric',
    '销售额',
    '--title',
    'PRIVATE BOARD',
    '--format',
    'board',
    '--filtered',
    '--share',
    '--out',
    join(d, 'review'),
  )
  const html = read(file(result, '分享版.html'))
  assert.doesNotMatch(html, /PRIVATE|SECRET|9732|订单号|wish-data|<script|乙|甲/)
  assert.match(html, /¥100/)
  assert.equal(unpack(html), null)
  assert.equal(unpack(read(file(result, '看板.html'))).data.rows.length, 3)
  const csv = read(file(result, '当前筛选.csv'))
  assert.match(csv, /SECRET-X/)
  assert.doesNotMatch(csv, /SECRET-Z/)
  const share = run('share', '--board', file(result, '看板.html'), '--out', join(d, 's.html'))
  assert.equal(share.detailRows, 0)
  assert.equal(read(share.out), html)
  const only = run('run', '--format', 'share', '--out', join(d, 'review'))
  assert.deepEqual(
    only.files.map((s) => basename(s)),
    ['分享版.html'],
  )
})
test('Repeated runs preserve history, choices, scope and thresholds without double counting', () => {
  const d = folder(),
    out = join(d, 'out')
  const first = write(d, 'first.csv', batch(7))
  const next = write(
    d,
    'next.csv',
    batch(7, 8, 130)
      .split('\n')
      .map((s) => s.split(',').reverse().join(','))
      .join('\n'),
  )
  const a = run(
    'run',
    first,
    '--group',
    '渠道',
    '--filter',
    '甲',
    '--theme',
    'press',
    '--period',
    '7',
    '--mode',
    'append',
    '--key',
    '订单号',
    '--alert',
    '20',
    '--format',
    'all',
    '--out',
    out,
  )
  const b = run('run', next, '--out', out)
  assert.equal(b.records, 14)
  assert.equal(b.visible, 7)
  assert.equal(b.metric.value, 910)
  assert.equal(b.metric.previous, 700)
  assert.equal(b.alerts.length, 1)
  assert.ok(file(b, '提醒.txt'))
  assert.equal(unpack(read(file(b, '看板.html'))).spec.theme, 'press')
  assert.equal(unpack(read(file(b, '看板.html'))).filter, '甲')
  assert.equal(unpack(read(file(a, '看板.html'))).data.rows.length, 7)
  const replay = run('run', '--out', out)
  assert.equal(replay.unchanged, true)
  assert.equal(replay.id, b.id)
  assert.equal(replay.alerts.length, 0)
  const before = read(join(out, 'current.json'))
  for (const path of [
    first,
    write(d, 'bad.csv', batch(1, 14, 2)),
    write(d, 'wrong.csv', '日期,销售额\n2026-12-15,2'),
  ]) {
    assert.throws(() => run('run', path, '--out', out))
    assert.equal(read(join(out, 'current.json')), before)
  }
  assert.equal(readdirSync(join(out, 'history')).length, 2)
  assert.equal(run('run', write(d, 'more.csv', batch(7, 15, 130)), '--out', out).metric.value, 910)
})
test('No key requires strictly new dates. Replacing a snapshot checks freshness and schema.', () => {
  const d = folder()
  const a = write(d, 'a.csv', batch(7))
  const b = write(d, 'b.csv', batch(7, 7))
  const c = write(d, 'c.csv', batch(7, 8))
  for (const mode of ['append', 'replace']) {
    const out = join(d, mode)
    run('run', a, '--out', out, '--mode', mode)
    if (mode === 'append') assert.throws(() => run('run', b, '--out', out))
    const updated = run('run', c, '--out', out)
    assert.equal(updated.records, mode === 'append' ? 14 : 7)
    assert.throws(() => run('run', a, '--out', out))
  }
})
test('Schedule follows local weekdays, runs once and emits only local files', async () => {
  const now = new Date(2026, 11, 14, 10, 0)
  assert.equal(due(now, 600, [1], null), true)
  assert.equal(due(now, 601, [1], null), false)
  assert.equal(due(now, 600, [1], '2026-12-14'), false)
  assert.equal(due(now, 600, [2], null), false)
  const d = folder(),
    out = join(d, 'out')
  const source = write(d, 'daily.csv', batch(7))
  run('run', source, '--period', '7', '--alert', '10', '--out', out)
  writeFileSync(source, batch(14).replace('100,D14', '500,D14'))
  const proc = spawn(process.execPath, [cli, 'schedule', '--at', '00:00', '--out', out], {
    stdio: 'pipe',
  })
  let log = ''
  proc.stderr.on('data', (buf) => (log += buf))
  try {
    for (let i = 0; i < 100 && !existsSync(join(out, '.schedule.json')); i++) await delay(60)
    assert.ok(existsSync(join(out, '.schedule.json')), log)
    assert.ok(read(join(out, 'current.json')).includes('提醒.txt'))
  } finally {
    proc.kill('SIGINT')
  }
})
test('A rolling full week catches up on multiple unseen files in date order, then skips unchanged data', () => {
  const d = folder(),
    source = join(d, 'inbox'),
    out = join(d, 'project')
  mkdirSync(source)
  write(source, 'b.csv', batch(7))
  write(source, 'a.csv', batch(7, 8, 110))
  write(source, 'c.csv', batch(3, 15, 190))
  const a = run('run', source, '--mode', 'append', '--period', 'last-week', '--out', out)
  assert.equal(a.records, 17)
  assert.deepEqual(a.range.current, ['2026-12-07', '2026-12-13'])
  assert.equal(a.metric.value, 760)
  assert.equal(run('run', '--out', out).unchanged, true)
  write(source, 'e.csv', batch(4, 18, 120))
  const b = run('run', '--out', out)
  assert.equal(b.records, 21)
  assert.equal(b.metric.previous, 760)
  assert.equal(b.added, 4)
  write(source, 'overlap.csv', batch(2, 19))
  assert.throws(() => run('run', '--out', out), /上次成功/)
  assert.equal(JSON.parse(read(join(out, 'current.json'))).id, b.id)
})
test('A follow-up inherits the saved channel and the weekly report already contains product-level figures', () => {
  const d = folder(),
    out = join(d, 'series')
  const r = run(
    'run',
    'examples/店铺经营.csv',
    '--filter',
    '小红书',
    '--group',
    '渠道',
    '--period',
    '7',
    '--metric',
    '销售额',
    '--drill',
    '渠道,品类,商品',
    '--format',
    'all',
    '--out',
    out,
  )
  assert.match(read(file(r, '复盘.md')), /美妆 \| 云感精华水 \| ¥1,872 \| ¥1,398 \| \+¥474/)
  const q = run('explain', '--project', out, '--where', '{"品类":"美妆"}', '--by', '商品')
  assert.equal(q.metric.value, 2746)
  assert.equal(q.driver.change, 474)
  assert.equal(run('explain', '--project', out, '--where', '{}').metric.value, 91431)
  const s = run(
    'share',
    '--project',
    out,
    '--title',
    '小红书 <确认范围>',
    '--out',
    join(d, 'external.html'),
  )
  assert.match(read(s.out), /小红书 &lt;确认范围&gt;/)
  assert.doesNotMatch(read(s.out), /天猫|云感精华水|<script|wish-data/)
})
test('Operand cards and the ratio use the same pairs. A reordered table preserves the calculation.', () => {
  const d = folder()
  const a = write(d, 'first.csv', '渠道,成交人数,访客数\n甲,10,100\n乙,,100\n丙,100,')
  const b = write(d, 'second.csv', '访客数,渠道,成交人数\n50,甲,10\n50,乙,\n,丙,100')
  const args = ['--out', join(d, 'review')]
  const first = run(
    'run',
    a,
    '--op',
    'ratio',
    '--metric',
    '成交人数',
    '--other',
    '访客数',
    '--group',
    '渠道',
    ...args,
  )
  const second = run('run', b, ...args)
  assert.equal(first.metric.value, 10)
  assert.equal(first.metric.valid, 1)
  assert.equal(second.metric.value, 20)
  const summary = run('preview', '--board', file(second, '看板.html'), '--out', join(d, 'looks.html'))
  assert.deepEqual(
    summary.widgets.slice(0, 3).map((w) => w.aggregate),
    [20, 10, 50],
  )
})
