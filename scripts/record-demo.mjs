// Record the actual local files in a Chromium session. No application or account capture.
import { launch } from '../tests/launch.mjs'
import { execFileSync } from 'node:child_process'
import { mkdtempSync, mkdirSync } from 'node:fs'
import { join, resolve } from 'node:path'
import { pathToFileURL } from 'node:url'
import { tmpdir } from 'node:os'
import assert from 'node:assert/strict'

const name = process.argv[2]
assert.ok(['workbuddy', 'doubao'].includes(name))
const root = resolve('work/v08/media', name)
mkdirSync(root, { recursive: true })
const tmp = mkdtempSync(join(tmpdir(), 'wish-record-'))
const wb = name === 'workbuddy'
const cli = wb ? join(tmp, 'skill', 'scripts', 'wishboard.mjs') : resolve('release/wishboard-cli.mjs')
if (wb)
  execFileSync('python3', ['-m', 'zipfile', '-e', 'release/wishboard-workbuddy.zip', join(tmp, 'skill')])
const cmd = (...argv) =>
  JSON.parse(execFileSync(process.execPath, [cli, ...argv], { cwd: tmp, encoding: 'utf8' }))
const topic = wb ? 'refunds' : 'channels'
const choice = wb ? 'C' : 'A'
cmd('preview', '--demo', '--topic', topic, '--out', 'options.html')
cmd('deliver', 'options.html', '--choice', choice, '--format', 'all', '--out', 'result')
cmd(
  'share',
  '--board',
  'result/看板.html',
  '--title',
  wb ? '全店退款' : '渠道销售',
  '--out',
  'share.html',
)
const b = await launch()
try {
  const viewport = { width: 1920, height: 1080 }
  const page = await b.newPage({ viewport, recordVideo: { dir: tmp, size: viewport } })
  const v = page.video()
  const errors = []
  page.on('pageerror', (e) => errors.push(e.message))
  page.on('request', (r) => {
    if (/^https?:/.test(r.url())) errors.push('nonlocal')
  })
  page.setDefaultTimeout(6500)
  const pause = (ms) => page.waitForTimeout(ms)
  const snap = async (n, ms) => {
    await page.mouse.move(10, 10)
    await page.evaluate(() => document.fonts.ready)
    await pause(380)
    await page.screenshot({ path: join(root, n + '.png') })
    await pause(ms)
  }
  const go = async (rel) => {
    await page.goto(pathToFileURL(join(tmp, rel)).href)
  }
  const btn = (t) => page.getByRole('button', { name: t, exact: true })
  await go('options.html')
  await page.locator('.variation').first().waitFor()
  assert.equal(await page.locator('.variation').count(), 4)
  await snap('01-样式', 2900)
  await btn(wb ? 'C 晨报' : 'A 晴空蓝').click()
  await page.locator('dialog').waitFor()
  await pause(1350)
  await go('result/看板.html')
  await page.locator('.reading').waitFor()
  assert.ok((await page.locator('.reading').innerText()).includes(wb ? '1,692' : '283,086'))
  await snap('02-看板', 3950)
  await page.locator('button.big').first().click()
  await snap('03-计算依据', 2100)
  await btn('关闭').click()
  await page.getByLabel('筛选分组').selectOption(wb ? '轻量防风外套' : '小红书')
  await pause(2450)
  await page.getByLabel('时间范围').selectOption(wb ? 'month' : '7')
  assert.ok((await page.locator('.reading').innerText()).includes(wb ? '65.3%' : '40.5%'))
  await snap('04-比较', 3500)
  await btn('汇报').click()
  await snap('05-简报', 2500)
  await btn('团队复盘').click()
  await snap('06-复盘', 3300)
  await btn('关闭').click()
  await page.getByLabel('筛选分组').selectOption('')
  await page.getByLabel('时间范围').selectOption('30')
  await pause(1650)
  await go('share.html')
  await page.locator('main').waitFor()
  assert.equal(await page.locator('script').count(), 0)
  await snap('07-分享', 2600)
  await page.close()
  const raw = await v.path()
  assert.deepEqual(errors, [])
  const file = join(root, 'Wishboard.mp4')
  execFileSync('ffmpeg', [
    '-v',
    'error',
    '-y',
    '-i',
    raw,
    '-an',
    '-c:v',
    'libx264',
    '-crf',
    '17',
    '-pix_fmt',
    'yuv420p',
    '-movflags',
    '+faststart',
    file,
  ])
  const seconds = Number(
    execFileSync(
      'ffprobe',
      ['-v', 'error', '-show_entries', 'format=duration', '-of', 'csv=p=0', file],
      { encoding: 'utf8' },
    ),
  )
  assert.ok(seconds >= 24)
  console.log(name, seconds, file)
} finally {
  await b.close()
}
