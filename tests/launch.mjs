import { chromium } from 'playwright-core'
import { existsSync, globSync } from 'node:fs'
import { homedir } from 'node:os'
import { pathToFileURL } from 'node:url'
import { resolve } from 'node:path'
export const url = pathToFileURL(resolve(process.env.BOARD || 'dist/index.html')).href
export const launch = () =>
  chromium.launch({
    executablePath:
      process.env.CHROME_PATH ||
      (!existsSync(chromium.executablePath())
        ? globSync(
            homedir() +
              '/Library/Caches/ms-playwright/chromium_headless_shell-*/*/chrome-headless-shell',
          )[0]
        : undefined),
  })
if (
  process.argv[1] === new URL(import.meta.url).pathname ||
  import.meta.url === pathToFileURL(process.argv[1] || '').href
) {
  const b = await launch()
  try {
    let p = await b.newPage({ viewport: { width: 1536, height: 1024 } })
    p.on('pageerror', (e) => console.log('pageerror', e))
    p.on('console', (m) => console.log(m.type(), m.text().slice(0, 140)))
    await p.goto(url)
    console.log(await p.title(), p.url(), (await p.locator('body').innerText()).slice(0, 460))
    for (let [name, width, height] of [
      ['首页', 1536, 1024],
      ['笔记本', 1280, 800],
      ['手机', 390, 844],
    ]) {
      await p.setViewportSize({ width, height })
      await p.waitForTimeout(300)
      await p.screenshot({ path: '../验收/' + name + '.png' })
    }
  } finally {
    await b.close()
  }
}
