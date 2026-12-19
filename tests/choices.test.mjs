import test from 'node:test'
import assert from 'node:assert/strict'
import { resolveChoice, demoPreview, sampleTopics } from '../src/choices.js'
import { unpack } from '../src/io.js'
import { execFileSync } from 'node:child_process'
import { mkdtempSync, readFileSync, readdirSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'

const folder = () => mkdtempSync(join(tmpdir(), 'wishflow-'))
const run = (...args) =>
  JSON.parse(
    execFileSync(process.execPath, ['scripts/wishboard.mjs', ...args], {
      encoding: 'utf8',
      stdio: 'pipe',
    }),
  )
test('analysis precedes visual comparison, style and format decisions are independent', () => {
  for (const { id } of sampleTopics) {
    const state = demoPreview(id)
    assert.equal(state.spec.template.format, null)
    assert.equal(state.choices.length, 4)
    assert.throws(() => resolveChoice(state, '', 'board'))
    assert.throws(() => resolveChoice(state, 'D', null))
    assert.throws(() => resolveChoice(state, 'Z', 'all'))
    const output = resolveChoice(state, 'D', 'message')
    assert.equal(output.spec.theme, 'swiss')
    assert.equal(output.spec.template.format, 'message')
    assert.equal(output.data, state.data)
    assert.equal(output.choices, undefined)
    assert.equal(output.spec.widgets[0].m, id === 'refunds' ? 7 : 4)
    assert.ok(!output.spec.widgets.slice(0, 4).some((w) => w.m === 6))
  }
})
test('preview does not create deliverables; delivery preserves the exact authorized data snapshot', () => {
  const dir = folder(),
    source = join(dir, 'stores.csv'),
    preview = join(dir, 'looks.html')
  writeFileSync(source, '日期,区域,实收\n2026-12-05,南,60\n2026-12-06,北,50')
  const info = run(
    'preview',
    source,
    '--layout',
    'compare',
    '--metric',
    '实收',
    '--group',
    '区域',
    '--out',
    preview,
    '--styles',
    'swiss,press',
  )
  assert.deepEqual(
    info.choices.map((c) => c.code),
    ['A', 'B'],
  )
  assert.equal(info.widgets[0].aggregate, 110)
  assert.equal(readdirSync(dir).length, 2)
  const html = readFileSync(preview, 'utf8')
  writeFileSync(source, '日期,区域,实收\n2026-12-05,南,500')
  for (const [fmt, files] of [
    ['board', ['看板.html']],
    ['message', ['简报.txt']],
    ['weekly', ['复盘.md']],
    ['all', ['看板.html', '简报.txt', '复盘.md']],
  ]) {
    const out = join(dir, fmt)
    run('deliver', preview, '--choice', 'B', '--format', fmt, '--out', out)
    assert.deepEqual(readdirSync(out).sort(), files.sort())
    if (files.includes('看板.html')) {
      const app = unpack(readFileSync(join(out, '看板.html'), 'utf8'))
      assert.equal(app.spec.theme, 'press')
      assert.equal(app.spec.template.format, fmt)
      assert.deepEqual(app.data, unpack(html).data)
    }
    if (files.includes('简报.txt')) assert.match(readFileSync(join(out, '简报.txt'), 'utf8'), /110/)
  }
  assert.equal(readFileSync(preview, 'utf8'), html)
})
test('public examples and local figures agree on their source, scope and results', () => {
  const index = JSON.parse(readFileSync('docs/demo-results.json', 'utf8'))
  assert.equal(index.topics.length, 4)
  for (const topic of index.topics) {
    const result = run('preview', '--demo', '--topic', topic.id, '--out', join(folder(), 'preview.html'))
    assert.equal(result.visible, 1200)
    assert.equal(topic.aggregate, result.widgets[0].aggregate)
    assert.equal(topic.previous, result.widgets[0].previous)
    assert.equal(
      topic.groups.reduce((n, g) => n + g.value, 0),
      topic.aggregate,
    )
    assert.match(topic.message, /模拟数据/)
    assert.equal(topic.styles.length, 4)
  }
})

test('Published weekly examples use the same simulated store and an aggregate-only copy', () => {
  const board = unpack(readFileSync('docs/weekly.html', 'utf8'))
  const report = readFileSync('examples/weekly.md', 'utf8')
  const share = readFileSync('docs/share.html', 'utf8')
  // HTML embeds the store as JSON, which omits the undefined worksheet name.
  const expected = JSON.parse(JSON.stringify(demoPreview('channels').data))
  assert.deepEqual(board.data, expected)
  assert.equal(board.spec.period, 7)
  assert.equal(board.filter, '小红书')
  for (const output of [report, share]) {
    assert.match(output, /模拟数据/)
    assert.match(output, /11,771/)
    assert.match(output, /9,336/)
    assert.match(output, /26.1%/)
  }
  assert.match(report, /云感精华水.*474/)
  assert.doesNotMatch(share, /<script|wish-data|天猫|云感精华水|店铺经营.csv/)
})
