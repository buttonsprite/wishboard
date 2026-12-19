import test from 'node:test'
import assert from 'node:assert/strict'
import { mkdtempSync, readFileSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { execFileSync } from 'node:child_process'
import { analyze } from '../src/insights.js'
import { scope } from '../src/options.js'
import { demoPreview, sampleTopics } from '../src/choices.js'
import { sheetReports } from '../src/summaries.js'
import { unpack } from '../src/io.js'
const dir = () => mkdtempSync(join(tmpdir(), 'wb-review-'))
const run = (...args) =>
  JSON.parse(
    execFileSync(process.execPath, ['scripts/wishboard.mjs', ...args], {
      encoding: 'utf8',
      stdio: 'pipe',
    }),
  )
const read = (f) => readFileSync(f, 'utf8')
const demo = () => demoPreview('refunds', 'C', 'all')
const split = { where: JSON.stringify({ 商品: '轻量防风外套' }), by: '渠道' }
test('Ranking question and unique reversal survive all three outputs, including the channel evidence', () => {
  const data = demo(),
    r = analyze(data),
    s = sheetReports(data)
  for (const text of [r.lead, s.message, s.weekly]) {
    assert.match(text, /轻量防风外套.*1,692/)
    assert.match(text, /云感精华水.*唯一.*247/)
    assert.match(text, /天猫.*217/)
  }
  assert.ok(r.lead.indexOf('轻量防风外套') < r.lead.indexOf('7,552'))
  assert.equal(r.exception.name, '云感精华水')
  assert.equal(r.exception.child.name, '天猫')
  assert.equal(r.exception.child.change, 217)
  assert.match(s.weekly, /变化率/)
  assert.match(s.weekly, /-¥819/)
  assert.doesNotMatch(s.weekly, /¥-819/)
})
test('Group drop in currency and largest relative drop are independent and scoped', () => {
  const state = scope(demo(), split)
  const r = analyze(state)
  assert.deepEqual(r.range.current, ['2026-11-15', '2026-12-14'])
  assert.deepEqual(r.range.prior, ['2026-10-16', '2026-11-14'])
  assert.equal(r.extremes.largestDecrease[0].name, '天猫')
  assert.equal(r.extremes.largestRateDrop[0].name, '抖音')
  assert.equal(r.groups.find((g) => g.name === '抖音').rate, -301 / 494)
  assert.match(r.comparisonText, /天猫.*548.*抖音.*60.9%/)
  assert.match(sheetReports(state).weekly, /60.9%/)
})
test('Calendar month-to-date is a different query, independent of the previous rolling window', () => {
  const s = scope(demo(), { ...split, compare: 'month' })
  const r = analyze(s)
  assert.deepEqual(r.range.current, ['2026-12-01', '2026-12-14'])
  assert.deepEqual(r.range.prior, ['2026-11-01', '2026-11-14'])
  assert.equal(r.groups[0].name, '京东')
  assert.equal(r.groups[0].value, 324)
  assert.equal(r.extremes.largestRateDrop[0].change, -573)
  assert.equal(r.extremes.largestRateDrop[0].rateText, '-65.3%')
  assert.match(r.lead, /上月同期/)
  assert.deepEqual(analyze(scope(s, { period: '30' })).range, analyze(scope(demo(), split)).range)
})
test('Ties, zero baseline and missing groups cannot manufacture a sole exception', () => {
  const d = dir(),
    src = join(d, 'test.csv')
  writeFileSync(
    src,
    '日期,区域,收入\n2026-01-01,甲,0\n2026-01-01,乙,80\n2026-01-01,丙,80\n2026-01-02,甲,10\n2026-01-02,乙,40\n2026-01-02,丙,40\n2026-01-02,丁,2',
  )
  const r = run(
    'build',
    src,
    '--period',
    '1',
    '--group',
    '区域',
    '--metric',
    '收入',
    '--out',
    join(d, 'a.html'),
  ).analysis
  assert.equal(r.groups.find((g) => g.name === '甲').rate, null)
  assert.equal(r.groups.find((g) => g.name === '丁').rate, null)
  assert.equal(r.exception, null)
  assert.equal(r.extremes.largestRateDrop.length, 2)
  assert.doesNotMatch(r.lead, /唯一|Infinity|NaN/)
})
test('Month rollover, leap February and gaps are handled without comparing different lengths', () => {
  for (const [end, cutoff, start] of [
    ['2024-03-31', '2024-03-29', '2024-02-01'],
    ['2025-03-31', '2025-03-28', '2025-02-01'],
    ['2026-01-02', '2026-01-02', '2025-12-01'],
  ]) {
    const d = dir(),
      f = join(d, 'table.csv')
    writeFileSync(f, '日期,金额\n' + start + ',30\n' + cutoff + ',35\n' + end + ',20')
    const r = run('build', f, '--compare', 'month', '--out', join(d, 'a.html')).analysis
    assert.equal(r.range.current[1], cutoff)
    assert.equal(r.range.prior[0], start)
    assert.equal(r.metric.previous, null)
    assert.match(r.lead, /暂不比较/)
  }
})
test('An explicit agent finding appears in the same snapshot only and never in the share file', () => {
  const d = dir(),
    src = join(d, 'table.csv'),
    report = join(d, 'report')
  writeFileSync(src, '渠道,收入\n甲,90\n乙,80')
  const line = '甲比乙多 10 元。'
  const result = run('run', src, '--finding', line, '--format', 'all', '--share', '--out', report)
  assert.ok(result.lead.includes(line))
  for (const f of result.files) {
    if (f.endsWith('分享版.html')) assert.ok(!read(f).includes(line))
    else if (f.endsWith('看板.html')) assert.ok(analyze(unpack(read(f))).lead.includes(line))
    else assert.ok(read(f).includes(line))
  }
  assert.ok(!run('explain', '--project', report, '--filter', '甲').lead.includes(line))
  writeFileSync(src, '渠道,收入\n甲,80\n乙,90')
  assert.ok(!run('run', '--out', report).lead.includes(line))
})
test('All topics have four prebuilt style choices, matching messages, reports and follow-up facts', () => {
  for (const { id } of sampleTopics) {
    const index = JSON.parse(read('docs/demo/' + id + '.json'))
    assert.equal(index.styles.length, 4)
    for (const option of index.styles) {
      const state = unpack(read('docs/demo/' + id + '-' + option.code + '.html'))
      assert.ok(state.data.sample)
      assert.equal(state.spec.theme, option.theme)
      assert.equal(state.choices, undefined)
      assert.equal(sheetReports(state).message, read('docs/demo/' + id + '.txt').trim())
      assert.equal(sheetReports(state).weekly, read('docs/demo/' + id + '.md').trim())
      assert.equal(index.lead, analyze(state).lead)
    }
  }
  const index = JSON.parse(read('docs/demo/refunds.json'))
  assert.equal(index.followUp.rolling.extremes.largestRateDrop[0].name, '抖音')
  assert.equal(index.followUp.month.groups[0].name, '京东')
})
test('One-step demo delivery has no preview dependency or need for a local repository', () => {
  const target = dir()
  const d = run(
    'deliver',
    '--demo',
    '--topic',
    'refunds',
    '--choice',
    'C',
    '--format',
    'all',
    '--out',
    target,
  )
  assert.equal(d.files.length, 3)
  assert.equal(d.theme, 'press')
  assert.equal(d.analysis.exception.change, 247)
  const r = run(
    'explain',
    '--demo',
    '--topic',
    'refunds',
    '--where',
    split.where,
    '--by',
    split.by,
    '--compare',
    'month',
  )
  assert.equal(r.groups[0].value, 324)
  assert.equal(r.extremes.largestRateDrop[0].name, '天猫')
})
test('Percent point change is not a relative percent change and analysis text stays out of layout recipes', () => {
  const d = dir(),
    src = join(d, 'rates.csv'),
    config = join(d, 'layout.json')
  writeFileSync(
    src,
    '日期,站点,转化率\n2026-05-01,A,20%\n2026-05-01,B,30%\n2026-05-02,A,10%\n2026-05-02,B,28%',
  )
  const r = run(
    'build',
    src,
    '--period',
    '1',
    '--group',
    '站点',
    '--metric',
    '转化率',
    '--finding',
    'A 站点的转化率减半。',
    '--config',
    config,
    '--out',
    join(d, 'board.html'),
  ).analysis
  assert.equal(r.extremes.largestRateDrop[0].rateText, '-50%')
  assert.equal(r.extremes.largestRateDrop[0].difference, '-10 个百分点')
  assert.ok(!read(config).includes('减半'))
})
