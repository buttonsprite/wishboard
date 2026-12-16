import { launch, url } from './launch.mjs'
import { library, themes } from '../src/catalog.js'
import assert from 'node:assert/strict'
import { mkdtempSync, readFileSync, mkdirSync } from 'node:fs'
import { join } from 'node:path'
import { tmpdir } from 'node:os'
import { pathToFileURL } from 'node:url'
import { unpack, embed } from '../src/io.js'
import { sample, defaultSpec, makeWidget } from '../src/data.js'
import { writeFileSync } from 'node:fs'
const dir = mkdtempSync(join(tmpdir(), 'wishboard-test-')),
  shots = process.env.SHOTS || dir
mkdirSync(shots, { recursive: true })
const errors = []
const b = await launch()
const p = await b.newPage({ viewport: { width: 1536, height: 1024 }, acceptDownloads: true })
p.setDefaultTimeout(4500)
p.on('pageerror', (e) => {
  errors.push(e.message)
  console.error(e)
})
p.on('console', (m) => {
  if (['error', 'warning'].includes(m.type())) {
    errors.push(m.text())
    console.log(m.text().slice(0, 180))
  }
})
p.on('request', (r) => {
  if (/^https?:/.test(r.url())) errors.push('外部请求 ' + r.url())
})
const btn = (s, loc = p) => loc.getByRole('button', { name: s, exact: true })
const select = (label, value) =>
  p
    .locator('select[aria-label="' + label + '"]')
    .first()
    .selectOption(value)
const snap = async (name) => {
  await p.waitForTimeout(180)
  await p.screenshot({ path: join(shots, name + '.png') })
}
const metric = () => p.locator('main .big').first().innerText()
const testFile = 'examples/含汇总的门店明细.csv'
const upload = async (file) => {
  await p.locator('input[type=file]').setInputFiles(file)
  await p.locator('dialog[open]').waitFor()
}
try {
  await p.goto(new URL('../examples/风格与组件图鉴.html', url).href)
  await p.locator('dialog[open]').waitFor()
  assert.equal(await p.locator('.exbody .caption').count(), 6)
  await btn('选用晨报').click()
  assert.equal(await p.locator('main.press').count(), 1)
  await p.goto(new URL('../examples/店铺经营概览.html', url).href)
  assert.equal(await metric(), '¥283,086')
  await p.goto(url)
  assert.equal(p.url(), url)
  assert.match(await p.title(), /Wishboard/)
  assert.equal(await metric(), '¥283,086')
  assert.equal(await p.locator('main .widget').count(), 8)
  assert.equal(await p.locator('vite-error-overlay').count(), 0)
  assert.equal(await p.locator('.gridwrap th').getByText('销售额', { exact: true }).count(), 1)
  await snap('首页')
  await btn('同屏对比').click()
  await snap('风格对照')
  await btn('下一页').click()
  await btn('上一页').click()
  await btn('组件图鉴', p.locator('dialog')).click()
  await select('图鉴分类', '业务')
  assert.match(await p.locator('dialog .goal').innerText(), /90.7%/)
  await snap('业务组件')
  await btn('使用桑基图').click()
  await btn('添加到看板').click()
  assert.equal(await p.locator('main .type-flow').count(), 1)
  await p.reload()
  await select('筛选分组', '天猫')
  assert.equal(await metric(), '¥118,163')
  await select('时间范围', '7')
  assert.notEqual(await metric(), '¥118,163')
  await btn('撤销').click()
  assert.equal(await metric(), '¥118,163')
  await btn('重做').click()
  assert.notEqual(await metric(), '¥118,163')
  await p.reload()
  for (const t of themes) {
    await p
      .locator('aside .thumb')
      .filter({ has: p.locator('span', { hasText: new RegExp('^' + t.name + '$') }) })
      .click()
    assert.equal(await p.locator('main.' + t.style).count(), 1)
    assert.equal(await metric(), '¥283,086')
    if (['terminal', 'press', 'swiss', 'nebula', 'mint', 'pop'].includes(t.id)) await snap(t.name)
  }
  console.log('All themes OK')
  await p.reload()
  await btn('组件').click()
  assert.equal(await p.locator('.parts button').count(), library.length)
  await snap('组件')
  await p.locator('.parts button').filter({ hasText: '折线图' }).first().click()
  await select('指标', '5')
  await btn('添加到看板').click()
  assert.equal(await p.locator('main .widget').count(), 9)
  await p.locator('main .widget').last().locator('button.more').click()
  await btn('移除').click()
  assert.equal(await p.locator('main .widget').count(), 8)
  await btn('数据').click()
  await btn('自动更新').click()
  await btn('GitHub CLI').click()
  assert.match(await p.locator('textarea').inputValue(), /--github/)
  await snap('自动更新')
  await btn('关闭').click()
  await upload(testFile)
  assert.match(await p.locator('dialog').innerText(), /5 行明细/)
  await p.locator('dialog .toggle input').first().check()
  assert.match(await p.locator('dialog').innerText(), /4 行明细/)
  await snap('清洗')
  await btn('下一步').click()
  await p.locator('.audiences button').nth(1).click()
  await btn('下一步').click()
  await p.locator('dialog .thumb').nth(2).click()
  await snap('风格选择')
  await btn('生成看板').click()
  assert.equal(await metric(), '¥1,600')
  await btn('预览').click()
  assert.equal(await p.locator('aside').count(), 0)
  await btn('返回编辑').click()
  await btn('导出').click()
  const pending = p.waitForEvent('download')
  await btn('交互看板 HTML').click()
  const out = join(dir, 'export.html')
  await (await pending).saveAs(out)
  assert.equal(unpack(readFileSync(out, 'utf8')).data.rows.length, 4)
  await p.goto(pathToFileURL(out).href)
  assert.equal(await metric(), '¥1,600')
  await select('筛选分组', '城南')
  assert.equal(await metric(), '¥1,100')
  await btn('编辑').click()
  await upload({
    name: '本周.csv',
    mimeType: 'text/csv',
    buffer: Buffer.concat([readFileSync(testFile), Buffer.from('2026/12/03,城南,00005,350,1,3%\n')]),
  })
  assert.equal(await p.locator('dialog .toggle input').first().isChecked(), true)
  await btn('沿用当前看板').click()
  assert.equal(await metric(), '¥1,950')
  assert.match(await p.locator('.footnote').innerText(), /更新/)
  await upload({
    name: '下周.csv',
    mimeType: 'text/csv',
    buffer: Buffer.from(
      '门店,日期,订单号,实付金额,件数,折扣率\n城西,2026-12-08,00001,500,3,10%\n城东,2026-12-09,00002,120,1,4%',
    ),
  })
  await btn('沿用当前看板').click()
  assert.equal(await metric(), '¥620')
  assert.equal(await p.locator('main.press').count(), 1)
  console.log('import, clean, export, reopen, reuse OK')
  await p.goto(url)
  for (const [width, height, name] of [
    [1280, 800, '笔记本'],
    [390, 844, '手机'],
    [360, 780, '小屏'],
  ]) {
    await p.setViewportSize({ width, height })
    await snap(name)
    assert.equal(await p.locator('main').evaluate((el) => el.scrollWidth <= el.clientWidth + 1), true)
  }
  await btn('风格').click()
  await p.locator('aside .thumb').nth(5).click()
  assert.equal(await p.locator('main.glow').count(), 1)
  await p.setViewportSize({ width: 1536, height: 1024 })
  const html = readFileSync(new URL(url), 'utf8')
  const data = sample(),
    spec = defaultSpec(data)
  for (let i = 0; i < library.length; i += 12) {
    spec.widgets = library
      .slice(i, i + 12)
      .map((c) => makeWidget(c.id, data, { span: c.metric ? 3 : 6 }))
    const path = join(dir, 'all' + i + '.html')
    writeFileSync(path, embed(html, { data, spec, preview: true }))
    await p.goto(pathToFileURL(path).href)
    await p.waitForTimeout(190)
    const issues = await p.evaluate(() =>
      [...document.querySelectorAll('.widget')]
        .filter(
          (w) =>
            w.querySelector('.notice') ||
            /NaN|undefined|Infinity/.test(w.innerHTML) ||
            !w.querySelector('svg,.big,table,.horizontal,.calendar,.leaders,.strip,.waffle,.goal'),
        )
        .map((w) => w.className),
    )
    assert.equal(await p.locator('.widget').count(), spec.widgets.length)
    assert.deepEqual(issues, [])
  }
  console.log('All ' + library.length + ' components rendered, no bad markup')
  assert.deepEqual(errors, [])
  console.log('PASS', shots)
} finally {
  await b.close()
}
