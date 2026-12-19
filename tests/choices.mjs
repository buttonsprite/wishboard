import { launch } from './launch.mjs'
import { pathToFileURL } from 'node:url'
import { join } from 'node:path'
import { mkdirSync, readFileSync, mkdtempSync } from 'node:fs'
import { execFileSync } from 'node:child_process'
import { tmpdir } from 'node:os'
import assert from 'node:assert/strict'
import { sampleTopics, defaultLooks } from '../src/choices.js'

const b = await launch()
const tmp = mkdtempSync(join(tmpdir(), 'wish-samples-'))
const app = process.env.PREVIEW_URL || pathToFileURL('docs/index.html').href
const dest = process.argv.includes('--assets') ? 'docs/choices' : tmp
mkdirSync(dest, { recursive: true })
const p = await b.newPage({ viewport: { width: 1280, height: 972 } })
p.setDefaultTimeout(7000)
const errors = []
p.on('pageerror', (err) => errors.push(err.message))
p.on('console', (m) => {
  if (m.type() === 'error') errors.push(m.text())
})
const cli = (...args) =>
  JSON.parse(execFileSync(process.execPath, ['scripts/wishboard.mjs', ...args], { encoding: 'utf8' }))
try {
  for (const { id } of sampleTopics) {
    const file = join(tmp, id + '.html')
    const info = cli('preview', '--demo', '--topic', id, '--out', file)
    const primary = info.widgets[0].aggregate
    const expected = id === 'refunds' ? '¥7,552' : '¥283,086'
    assert.equal(primary, id === 'refunds' ? 7552 : 283086)
    for (const address of [pathToFileURL(file).href, app + '?sample=' + id]) {
      await p.goto(address)
      await p.locator('.variation').first().waitFor()
      await p.evaluate(() => document.fonts.ready)
      await p.waitForTimeout(180)
      assert.equal(await p.locator('.variation').count(), 4)
      for (const item of await p.locator('.variation').all())
        assert.equal(await item.locator('.big').first().innerText(), expected)
      assert.equal(await p.locator('.variation .notice').count(), 0)
      if (address.startsWith(app))
        await p.locator('.comparison-page').screenshot({ path: join(dest, id + '.png') })
      await p.getByRole('button', { name: 'D 瑞士网格' }).click()
      await p.locator('dialog .swiss').waitFor()
      await p.keyboard.press('Escape')
    }
    const delivery = join(tmp, id)
    const result = cli('deliver', file, '--choice', 'D', '--format', 'all', '--out', delivery)
    assert.equal(result.files.length, 3)
    assert.ok(readFileSync(join(delivery, '复盘.md'), 'utf8').includes(expected))
    await p.goto(pathToFileURL(join(delivery, '看板.html')).href)
    assert.equal(await p.locator('main.swiss .big').first().innerText(), expected)
    assert.equal(await p.locator('.variation').count(), 0)
    await p.goto(app + '?sample=' + id + '&choice=D&format=board')
    assert.equal(await p.locator('main.swiss .big').first().innerText(), expected)
    console.log(id, expected, 'OK')
  }
  await p.setViewportSize({ width: 390, height: 844 })
  await p.goto(app + '?sample=channels')
  await p.getByRole('button', { name: 'A 晴空蓝' }).waitFor()
  assert.equal(await p.evaluate(() => document.body.scrollWidth <= window.innerWidth), true)
  for (const [width, height] of [
    [390, 844],
    [1360, 940],
  ]) {
    await p.setViewportSize({ width, height })
    await p.goto(new URL('weekly.html', app).href)
    await p.locator('.reading').waitFor()
    await p.evaluate(() => document.fonts.ready)
    assert.equal(await p.locator('.metric .big').first().innerText(), '¥11,771')
    assert.match(await p.locator('.reading').innerText(), /40.5%/)
    assert.equal(await p.locator('main').evaluate((el) => el.scrollWidth <= el.clientWidth + 1), true)
    if (process.argv.includes('--assets') && width === 1360) {
      await p.waitForTimeout(180)
      await p.screenshot({ path: 'assets/brand/weekly.png' })
    }
    await p.goto(new URL('share.html', app).href)
    assert.equal(await p.locator('script').count(), 0)
    assert.match(await p.locator('main').innerText(), /11,771/)
    assert.match(await p.locator('main').innerText(), /模拟数据/)
  }
  assert.deepEqual(errors, [])
  console.log('PASS', tmp)
} finally {
  await b.close()
}
