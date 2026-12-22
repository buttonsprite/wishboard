import { readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'

// The standalone CLI has its own immutable copy of the offline app.
// Skill bundles keep the HTML alongside the commands so it can also be opened directly.
export const standalone = typeof WISHBOARD_OFFLINE_HTML === 'string'
export const appFile = standalone
  ? undefined
  : fileURLToPath(new URL('../assets/wishboard.html', import.meta.url))
export function appHTML() {
  const html = standalone ? WISHBOARD_OFFLINE_HTML : readFileSync(appFile, 'utf8')
  if (!html.includes('id="wish-data"')) throw Error('看板模板不完整，请从同一版本恢复安装包。')
  return html
}
