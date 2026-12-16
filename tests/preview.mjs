import { launch } from './launch.mjs'
import { pathToFileURL } from 'node:url'
import { readFileSync } from 'node:fs'
import assert from 'node:assert/strict'
import { tmpdir } from 'node:os'
import { join } from 'node:path'

const browser=await launch()
const page=await browser.newPage({viewport:{width:1440,height:950}})
const app=process.env.PREVIEW_URL||pathToFileURL('docs/index.html').href
const assets=process.argv.includes('--assets')
const messages=[]
const button=(name)=>page.getByRole('button',{name,exact:true})
page.on('pageerror',e=>messages.push(String(e)))
page.on('console',msg=>{if(msg.type()==='error')messages.push(msg.text())})
page.setDefaultTimeout(8000)
const wait=async()=>{await page.evaluate(()=>document.fonts.ready);await page.waitForTimeout(150)}
const capture=async(name,selector)=>{await wait();if(assets)await page.locator(selector).screenshot({path:'assets/brand/'+name+'.png'})}
try{
  if(assets){
    const mark=readFileSync('assets/brand/wishboard.svg','utf8')
    await page.setContent('<style>body{margin:0;background:white}svg{display:block;width:512px}</style>'+mark)
    await page.locator('svg').screenshot({path:'assets/brand/icon.png'})
  }
  await page.goto(app+'#start')
  await page.getByRole('heading',{name:'想从哪里开始？'}).waitFor()
  await wait()
  await page.screenshot({path:join(tmpdir(),'wishboard-first-choice.png')})
  await page.getByText('先试一份示例',{exact:true}).click()
  await page.getByText('这份看板给谁看？',{exact:true}).waitFor()
  await button('下一步').click()
  await page.locator('dialog .thumb').nth(4).click()
  await button('生成看板').click()
  await page.locator('main.swiss').waitFor()
  assert.equal(await page.locator('main .big').first().innerText(),'¥283,086')
  await button('预览').click()
  await button('汇报').click()
  assert.match(await page.locator('dialog').innerText(),/283,086/)
  await button('团队复盘').click()
  await page.locator('dialog table').first().waitFor()
  await button('关闭').click()
  await button('返回编辑').click()
  await page.goto(app)
  await page.reload()
  await page.locator('main.plain .big').first().waitFor()
  await page.mouse.move(0,0)
  await capture('editor','.app')
  await button('同屏对比').click()
  await page.locator('dialog .exbody').waitFor()
  assert.equal(await page.locator('dialog .exbody .caption').count(),6)
  await capture('gallery','.explorer')
  await page.goto(app+'#start')
  await page.reload()
  const fileChooser=page.waitForEvent('filechooser')
  await page.getByText('用我的表格',{exact:true}).click()
  await (await fileChooser).setFiles('examples/含汇总的门店明细.csv')
  await page.locator('dialog .toggle input').first().check()
  await button('下一步').click()
  await button('下一步').click()
  await button('生成看板').click()
  assert.equal(await page.locator('main .big').first().innerText(),'¥1,600')
  await page.setViewportSize({width:390,height:844})
  await page.reload()
  await page.getByText('连接已有数据源',{exact:true}).click()
  await button('GitHub CLI').click()
  assert.match(await page.locator('textarea').inputValue(),/--github/)
  assert.deepEqual(messages,[])
  console.log('PASS',app,'demo, import, report and mobile source choices')
}finally{await browser.close()}
