import { launch } from './launch.mjs'
import { execFileSync } from 'node:child_process'
import { mkdirSync, mkdtempSync, readFileSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { pathToFileURL } from 'node:url'
import assert from 'node:assert/strict'
const tmp = mkdtempSync(join(tmpdir(), 'wish-reading-'))
const dir = process.env.SHOTS || tmp
mkdirSync(dir, { recursive: true })
const run = (...a) =>
  JSON.parse(execFileSync(process.execPath, ['scripts/wishboard.mjs', ...a], { encoding: 'utf8' }))
const b = await launch()
try {
  const page = await b.newPage({ viewport: { width: 1360, height: 925 } })
  const errors = []
  page.on('pageerror', (e) => errors.push(e.message))
  page.on('request', (r) => {
    if (/^https?:/.test(r.url())) errors.push('network request')
  })
  page.setDefaultTimeout(4500)
  const go = (path) => page.goto(pathToFileURL(path).href)
  const shot = async (name) => {
    await page.evaluate(() => document.fonts.ready)
    await page.waitForTimeout(140)
    await page.screenshot({ path: join(dir, name + '.png') })
    assert.ok(await page.locator('main').evaluate((e) => e.scrollWidth <= e.clientWidth + 1))
  }
  const btn = (name) => page.getByRole('button', { name, exact: true })
  const sample = join(tmp, 'demo.html')
  run('preview', '--demo', '--topic', 'channels', '--out', sample)
  const res = run('deliver', sample, '--choice', 'A', '--format', 'all', '--out', join(tmp, 'result'))
  await go(res.files[0])
  await page.getByLabel('时间范围').selectOption('7')
  await page.locator('.hrow').filter({ hasText: '小红书' }).press('Enter')
  await page.getByText(/云感精华水从/).waitFor()
  const intro = page.locator('.reading')
  assert.match(await intro.innerText(), /40.5%/)
  assert.equal(await page.getByLabel('筛选分组').inputValue(), '小红书')
  await shot('reader')
  await page.locator('button.big').first().click()
  assert.match(await page.getByRole('dialog').innerText(), /求和/)
  await shot('formula')
  await btn('关闭').click()
  await page.setViewportSize({ width: 390, height: 844 })
  await shot('mobile-reader')
  await page.setViewportSize({ width: 1360, height: 925 })
  await page.locator('.hrow').filter({ hasText: '美妆' }).click()
  await page.locator('.hrow').filter({ hasText: '云感精华水' }).click()
  await page.locator('.type-details').first().waitFor()
  await shot('detail')
  await btn('汇报').click()
  await btn('团队复盘').click()
  assert.doesNotMatch(await page.getByRole('dialog').innerText(), /小红书.*100%/)
  await btn('关闭').click()
  await btn('取消筛选商品云感精华水').click()
  await btn('取消筛选品类美妆').click()
  await btn('编辑').click()
  const download = async (name, path) => {
    await btn('导出').click()
    const pending = page.waitForEvent('download')
    await btn(name).click()
    await (await pending).saveAs(path)
    return readFileSync(path, 'utf8')
  }
  const csv = await download('当前筛选 CSV', join(tmp, 'current.csv'))
  assert.equal(csv.trim().split('\n').length, 71)
  assert.doesNotMatch(csv, /天猫|京东/)
  const share = join(tmp, 'share.html')
  const text = await download('分享当前汇总', share)
  assert.doesNotMatch(text, /script|wish-data|云感精华水|天猫|京东|店铺经营.csv/)
  await go(share)
  assert.match(await page.locator('main').innerText(), /11,771/)
  await shot('share')
  const custom = join(tmp, 'a.csv')
  writeFileSync(
    custom,
    '渠道,访客数,成交人数,用户ID,金额,转化率\n甲,10,5,0001,12,50%\n乙,990,99,0001,6,10%',
  )
  for (const [op, metric, other, value] of [
    ['ratio', '成交人数', '访客数', '10.4%'],
    ['distinct', '用户ID', null, '1'],
    ['weighted', '转化率', '访客数', '10.4%'],
  ]) {
    const dest = join(tmp, op + '.html')
    run(
      'build',
      custom,
      '--op',
      op,
      '--metric',
      metric,
      ...(other ? ['--other', other] : []),
      '--group',
      '渠道',
      '--out',
      dest,
    )
    await go(dest)
    assert.equal(await page.locator('.metric .big').first().innerText(), value)
    await shot(op)
    await btn('编辑').click()
    await page.locator('.metric .more').first().click()
    await page.getByRole('dialog').waitFor()
    await btn('关闭').click()
  }
  await go('docs/demo/refunds-C.html')
  const reading = page.locator('main.press .reading')
  assert.match(await reading.innerText(), /轻量防风外套.*1,692.*云感精华水.*唯一.*247.*217/s)
  await shot('refunds-board')
  await page.getByLabel('筛选分组').selectOption('轻量防风外套')
  assert.match(await reading.innerText(), /天猫.*769/)
  await btn('汇报').click()
  await btn('团队复盘').click()
  assert.match(await page.getByRole('dialog').innerText(), /抖音.*60.9%/s)
  await btn('关闭').click()
  await page.getByLabel('时间范围').selectOption('month')
  assert.match(await reading.innerText(), /2026-12-01.*2026-12-14.*2026-11-01.*京东.*324/s)
  assert.doesNotMatch(await reading.innerText(), /云感精华水/)
  await page.setViewportSize({ width: 390, height: 844 })
  await shot('month-phone')
  await page.getByLabel('时间范围').selectOption('30')
  await page.getByLabel('筛选分组').selectOption('')
  assert.match(await reading.innerText(), /天猫增加 ¥217/)
  await shot('refunds-phone')
  assert.deepEqual(errors, [])
  console.log(
    'PASS reader, evidence, keyboard, linked drill and undo, share file, CSV and calculations',
    dir,
  )
} finally {
  await b.close()
}
