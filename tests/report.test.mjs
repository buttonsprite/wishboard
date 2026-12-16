import { test } from 'node:test'
import assert from 'node:assert/strict'
import { mkdtempSync, readFileSync, writeFileSync, existsSync } from 'node:fs'
import { execFileSync } from 'node:child_process'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { summarize } from '../src/github-source.js'
import { unpack } from '../src/io.js'

const opts = { view: 'compare', theme: 'swiss' }
const fixture = (year, n, second, downloads) => {
  const project = (id, name, v, zip) => {
    const metric = {
      count: v,
      uniques: 1,
      days: Object.fromEntries(
        Array.from({ length: 14 }, (_, i) => [
          year + '-12-' + String(i + 1).padStart(2, '0'),
          i === 13 ? [v, 1] : [0, 0],
        ]),
      ),
    }
    return {
      id,
      name,
      kind: 'project',
      stars: 0,
      views: metric,
      clones: metric,
      releases: { assets: zip ? [{ id: 1, tag: 'v1', name: 'build.zip', downloads }] : [] },
    }
  }
  return {
    account: 'example',
    captured_at: year + '-12-15T08:00:00Z',
    errors: [],
    repos: [project(1, 'left', n, true), project(2, 'right', second, false)],
  }
}
const run = (...args) =>
  execFileSync(process.execPath, ['scripts/report.mjs', ...args], { encoding: 'utf8', stdio: 'pipe' })
test('presentation options survive a change in winner, zero and absent are distinct', () => {
  const a = fixture(2024, 70, 8, 3),
    b = fixture(2025, 20, 80, 4)
  const first = summarize(a, null, opts),
    second = summarize(b, a, opts)
  assert.match(first.data.github.advice.title, /left/)
  assert.match(second.data.github.advice.title, /right/)
  assert.equal(second.data.github.versions[0][4], 1)
  assert.equal(second.data.rows[0][2], null)
  assert.equal(second.spec.theme, 'swiss')
  assert.equal(second.data.github.count, 14)
  assert.match(second.data.github.range, /2025/)
  b.repos[0].releases.assets[0].id = 2
  assert.equal(summarize(b, a, opts).data.github.versions[0][4], null)
})
test('misaligned windows are cropped to common dates and incomplete weeks are hidden', () => {
  const sample = fixture(2025, 12, 13, 2)
  delete sample.repos[1].views.days['2025-12-01']
  const d = summarize(sample, null, opts).data
  assert.equal(d.github.count, 13)
  assert.equal(d.github.week, false)
  assert.equal(d.rows[0][7], null)
  assert.equal(d.rows[1][5], null)
})
test('CLI auto baseline, saved preferences, failure and same-capture replay', () => {
  const tmp = mkdtempSync(join(tmpdir(), 'wb-replay-')),
    out = join(tmp, 'output'),
    src = join(tmp, 'source.json')
  const feed = (snap) => {
    writeFileSync(src, JSON.stringify(snap))
    return run('--snapshot', src, '--out', out)
  }
  const board = () => readFileSync(join(out, '看板.html'), 'utf8')
  feed(fixture(2024, 19, 1, 5))
  writeFileSync(
    join(out, '设置.json'),
    JSON.stringify({ ...opts, view: 'trend', theme: 'press', format: 'all' }),
  )
  const next = fixture(2025, 2, 9, 7)
  feed(next)
  feed(next)
  const result = unpack(board())
  assert.equal(result.data.github.view, 'trend')
  assert.equal(result.spec.theme, 'press')
  assert.equal(result.data.github.versions[0][4], 2)
  const before = board()
  assert.throws(() => feed({ ...next, errors: ['no traffic'] }))
  assert.throws(() => feed(fixture(2023, 10, 2, 3)))
  assert.equal(before, board())
  assert.match(readFileSync(join(out, '复盘.md'), 'utf8'), /right/)
})
test('regular sheet report uses actual filtered values and only the selected text format', () => {
  const out = mkdtempSync(join(tmpdir(), 'wb-message-'))
  run('--board', 'examples/门店晨报.html', '--format', 'message', '--out', out)
  assert.match(readFileSync(join(out, '简报.txt'), 'utf8'), /1,600/)
  assert.equal(existsSync(join(out, '看板.html')), false)
})
