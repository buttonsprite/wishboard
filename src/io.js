export function payload(state) {
  return JSON.stringify(state).replace(/</g, '\\u003c').replace(/>/g, '\\u003e').replace(/&/g, '\\u0026')
}
export function embed(html, state) {
  const seed = /(<script[^>]*\bid="wish-data"[^>]*>)[\s\S]*?(<\/script>)/
  if (!seed.test(html)) throw Error('未找到可复用的 Wishboard 看板。')
  return html.replace(seed, (_, start, end) => start + payload(state) + end)
}
export function unpack(html) {
  const data = html.match(/<script[^>]*\bid="wish-data"[^>]*>([\s\S]*?)<\/script>/)
  return data ? JSON.parse(data[1]) : null
}
export function save(name, content, type) {
  const a = document.createElement('a')
  a.href = URL.createObjectURL(new Blob([content], { type }))
  a.download = name
  a.click()
  setTimeout(() => URL.revokeObjectURL(a.href), 15000)
}
export function snapshot(data, spec, filter) {
  const shell = document.documentElement.cloneNode(true)
  shell.querySelector('#root').replaceChildren()
  shell.querySelector('#wish-data').textContent = payload({ data, spec, filter, preview: true })
  return '<!doctype html>\n' + shell.outerHTML
}
