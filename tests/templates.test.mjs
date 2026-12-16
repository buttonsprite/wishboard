import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { sample, validateSpec } from '../src/data.js'
import { prepare } from '../src/import.js'
import { template, templateIndex, defaults, layouts, plan, queryOf, toAgent } from '../src/templates.js'
import { library, themes } from '../src/catalog.js'
import { summarize } from '../src/github-source.js'
const data = sample()
test('the website and distributed template index have the same 5 layouts, 36 themes and 84 components', () => {
  for (const path of ['docs/templates.json', 'references/templates.json']) {
    const catalog = JSON.parse(readFileSync(path, 'utf8'))
    assert.deepEqual(catalog, templateIndex)
    assert.deepEqual(
      [catalog.layouts.length, catalog.themes.length, catalog.components.length],
      [5, 36, 84],
    )
  }
  for (const [layout] of layouts)
    for (const { id: theme } of themes) {
      const selection = { ...defaults, theme, layout }
      const spec = plan(data, selection)
      assert.equal(spec.theme, theme)
      assert.deepEqual(spec.template, selection)
      assert.equal(template(toAgent(selection)).layout, layout)
      validateSpec(data, spec)
    }
})
test('the clipboard is a field-independent recipe, not a data export', () => {
  const choice = {
    ...defaults,
    theme: 'swiss',
    layout: 'compare',
    components: ['line', 'rank'],
    format: 'weekly',
  }
  const message = toAgent({ ...choice, file: 'sensitive.txt', data, profile: 'someone' })
  assert.doesNotMatch(message, /sensitive|someone|283086|天猫|销售额|店铺经营/)
  assert.deepEqual(template(message), choice)
  assert.deepEqual(template('https://buttonsprite.github.io/wishboard/?' + queryOf(choice)), choice)
  const sales = prepare({
    file: 'shops.csv',
    grid: [
      ['门店', '日期', '实付金额'],
      ['X', '2026-03-01', 150],
      ['Y', '2026-03-02', 170],
    ],
  })
  const spec = plan(sales, template(message), { focus: '实付金额', group: '门店' })
  assert.equal(spec.widgets[0].m, 2)
  assert.equal(spec.filter, 0)
  assert.equal(spec.date, 1)
  assert.equal(spec.widgets.filter((w) => w.id === 'rank').length, 1)
  assert.equal(spec.widgets.at(-1).id, 'line')
})
test('one extra chart can be added even when the template omits it; unknown or incompatible selections fail clearly', () => {
  for (const { id } of library)
    assert.ok(plan(data, { ...defaults, components: [id] }).widgets.some((w) => w.id === id))
  for (const bad of [
    { layout: 'bad' },
    { theme: 'bad' },
    { format: 'foo' },
    { wishboard: 2 },
    { components: ['constructor'] },
  ]) {
    assert.throws(() => template({ ...defaults, ...bad }))
  }
  const d = prepare({
    file: 'sample',
    grid: [
      ['store', 'x'],
      ['A', 3],
      ['B', -2],
    ],
  })
  assert.throws(() => plan(d, { ...defaults, layout: 'trend' }), /日期/)
  assert.throws(() => plan(d, { ...defaults, layout: 'share' }), /非负/)
  assert.throws(() => plan(d, { ...defaults, components: ['flow'] }), /分组/)
  assert.throws(() => plan(d, { ...defaults, components: ['scatter'] }), /数值指标/)
})
test('GitHub daily charts use daily values, separate from project totals', () => {
  const source = { account: 'example', captured_at: '2026-12-16T09:00:00Z', errors: [], repos: [] }
  const counter = { count: 5, uniques: 2, days: { '2026-12-14': [3, 2], '2026-12-15': [2, 1] } }
  source.repos.push({
    id: 2,
    name: 'test',
    kind: 'project',
    stars: 1,
    clones: counter,
    views: counter,
    releases: { assets: [] },
  })
  const recipe = { ...defaults, layout: 'trend', theme: 'press', components: ['line'] }
  const result = summarize(source, null, { theme: recipe.theme, view: 'trend', template: recipe })
  assert.equal(result.data.github.daily.rows.length, 2)
  assert.equal(result.spec.widgets.at(-1).daily, true)
  assert.equal(result.spec.widgets[0].comparison, true)
})
