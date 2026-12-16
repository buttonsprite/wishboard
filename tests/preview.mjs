import { launch } from './launch.mjs'
import { pathToFileURL } from 'node:url'
import { readFileSync, mkdtempSync } from 'node:fs'
import { execFileSync } from 'node:child_process'
import { template } from '../src/templates.js'
import { unpack } from '../src/io.js'
import assert from 'node:assert/strict'
import { tmpdir } from 'node:os'
import { join } from 'node:path'

const browser = await launch()
const page = await browser.newPage({
  viewport: { width: 1536, height: 1024 },
  permissions: ['clipboard-read', 'clipboard-write'],
})
const app = process.env.PREVIEW_URL || pathToFileURL('docs/index.html').href
const assets = process.argv.includes('--assets')
const shots = process.env.SHOTS || mkdtempSync(join(tmpdir(), 'templates-'))
const messages = []
const button = (name) => page.getByRole('button', { name, exact: true })
page.on('pageerror', (e) => {
  console.error(e.message)
  messages.push(String(e))
})
page.on('console', (msg) => {
  if (msg.type() === 'error') messages.push(msg.text())
})
page.setDefaultTimeout(6500)
const wait = async () => {
  await page.evaluate(() => document.fonts.ready)
  await page.waitForTimeout(270)
}
const capture = async (name) => {
  await wait()
  await page.mouse.move(0, 0)
  await page.screenshot({ path: join(shots, name + '.png') })
  if (assets && name === 'gallery') await page.screenshot({ path: 'assets/brand/gallery.png' })
}
try {
  if (assets) {
    for (const [f, size] of [
      ['wishboard', 512],
      ['wordmark', 960],
    ]) {
      const mark = readFileSync('assets/brand/' + f + '.svg', 'utf8')
      await page.setContent(
        '<style>body{margin:0;}svg{display:block;width:' + size + 'px}</style>' + mark,
      )
      await page
        .locator('svg')
        .screenshot({
          path: 'assets/brand/' + (f === 'wishboard' ? 'icon' : f) + '.png',
          omitBackground: f === 'wordmark',
        })
    }
  }
  await page.goto(app + '#start')
  await button('选择瑞士网格').waitFor()
  assert.equal(await page.locator('dialog[open],input[type=file]').count(), 0)
  assert.equal(await page.locator('.pick-option').count(), 36)
  await capture('gallery')
  await button('选择瑞士网格').click()
  await button('对比排名').click()
  await page.getByLabel('汇报格式').selectOption('weekly')
  await capture('compare')
  await button('图表组件').click()
  await button('业务').click()
  await capture('components')
  await button('趋势').click()
  await button('选择折线图').click()
  await button('看板模板').click()
  assert.equal(await button('选择瑞士网格').getAttribute('aria-pressed'), 'true')
  await button('放大预览瑞士网格').click()
  await capture('preview')
  await page.getByRole('dialog').getByText('选用模板').click()
  await button('复制给 AI').click()
  await button('已复制').or(page.locator('dialog textarea')).waitFor()
  const text = (await page.locator('dialog textarea').count())
    ? await page.locator('dialog textarea').inputValue()
    : await page.evaluate(() => navigator.clipboard.readText())
  console.log(text)
  const expected = {
    wishboard: 1,
    layout: 'compare',
    theme: 'swiss',
    format: 'weekly',
    components: ['line'],
  }
  assert.deepEqual(template(text), expected)
  assert(!/店铺|283,086|天猫|2026-|\.csv/.test(text))
  const path = join(shots, 'handoff.html')
  execFileSync(process.execPath, [
    'scripts/wishboard.mjs',
    'build',
    'examples/含汇总的门店明细.csv',
    '--metric',
    '实付金额',
    '--dedupe',
    '--group',
    '门店',
    '--template',
    text,
    '--out',
    path,
  ])
  const board = unpack(readFileSync(path, 'utf8'))
  assert.deepEqual(board.spec.template, expected)
  const res = JSON.parse(
    execFileSync(
      process.execPath,
      ['scripts/report.mjs', '--board', path, '--out', join(shots, 'brief')],
      { encoding: 'utf8' },
    ),
  )
  assert.equal(res.format, 'weekly')
  assert.match(readFileSync(join(shots, 'brief', '复盘.md'), 'utf8'), /1,600/)
  await page.reload()
  assert.equal(await button('选择瑞士网格').getAttribute('aria-pressed'), 'true')
  await page.goto(pathToFileURL(path).href)
  assert.equal(await page.locator('main.swiss .big').first().innerText(), '¥1,600')
  await page.setViewportSize({ width: 390, height: 844 })
  await page.goto(app)
  await button('选择晴空蓝').waitFor()
  await capture('mobile')
  assert.equal(await page.evaluate(() => document.body.scrollWidth <= innerWidth), true)
  await button('放大预览晴空蓝').click()
  await page.locator('dialog .look-board').waitFor()
  await capture('mobile-detail')
  await page.keyboard.press('Escape')
  await page.setViewportSize({ width: 1376, height: 930 })
  await page.goto(app + '#editor')
  await page.reload()
  await page.locator('.toolbar').waitFor()
  await wait()
  if (assets) await page.screenshot({ path: 'assets/brand/editor.png' })
  assert.deepEqual(messages, [])
  console.log('PASS', app, shots)
} finally {
  await browser.close()
}
