import { readFileSync, existsSync } from 'node:fs'
const pkg = JSON.parse(readFileSync('package-lock.json', 'utf8')).packages
const names = new Set()
function collect(name) {
  if (names.has(name)) return
  names.add(name)
  Object.keys(pkg['node_modules/' + name]?.dependencies ?? {}).forEach(collect)
}
Object.keys(pkg[''].dependencies)
  .filter((k) => !['vite', 'vite-plugin-singlefile', 'esbuild'].includes(k))
  .forEach(collect)
export const notices = [...names]
  .sort()
  .map((name) => {
    const p = 'node_modules/' + name
    const { license, version } = pkg[p]
    const file = ['LICENSE', 'LICENSE.md', 'LICENSE.txt'].find((f) => existsSync(p + '/' + f))
    const notice = file
      ? readFileSync(p + '/' + file, 'utf8').trim()
      : JSON.parse(readFileSync(p + '/package.json', 'utf8')).author
    return [name + ' ' + version + ' (' + license + ')', notice].join('\n')
  })
  .join('\n\n')
