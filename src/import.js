import Papa from 'papaparse'
import { unzipSync, strFromU8 } from 'fflate'
import { XMLParser } from 'fast-xml-parser'

const array = (x) => (x == null ? [] : Array.isArray(x) ? x : [x])
const clean = (x) => String(x ?? '').trim()
const MAX = 16 * 1024 * 1024
function excel(bytes) {
  let size = 0
  const entries = unzipSync(bytes, {
    filter: (e) => {
      if (
        !/^xl\/(worksheets\/[^/]+|styles|sharedStrings|workbook|_rels\/workbook\.xml\.rels)(\.xml)?$/i.test(
          e.name,
        )
      )
        return false
      if ((size += e.originalSize) > 60 * 1024 * 1024)
        throw Error('工作簿过大，请把需要的工作表另存为 CSV。')
      return true
    },
  })
  const parser = new XMLParser({
    ignoreAttributes: false,
    attributeNamePrefix: '@',
    removeNSPrefix: true,
    parseTagValue: false,
    trimValues: false,
  })
  function xml(path) {
    if (!entries[path]) return {}
    const str = strFromU8(entries[path])
    if (/<!DOCTYPE/i.test(str)) throw Error('无法读取这个工作簿，请另存为 CSV。')
    return parser.parse(str)
  }
  const book = xml('xl/workbook.xml').workbook,
    rels = array(xml('xl/_rels/workbook.xml.rels').Relationships?.Relationship)
  const rich = (v) =>
    array(v?.r ?? v)
      .map((r) => r?.t?.['#text'] ?? r?.t ?? '')
      .join('')
  const shared = array(xml('xl/sharedStrings.xml').sst?.si).map(rich)
  const style = xml('xl/styles.xml').styleSheet
  const formats = new Map(array(style?.numFmts?.numFmt).map((f) => [f['@numFmtId'], f['@formatCode']]))
  const styles = array(style?.cellXfs?.xf).map((f) => {
    const id = +f['@numFmtId'],
      fmt = (formats.get(String(id)) || '').replace(/"[^"]+"|\[[^\]]+\]/g, '')
    return (id >= 14 && id <= 17) ||
      id === 22 ||
      (id >= 27 && id <= 36) ||
      (id >= 50 && id <= 58) ||
      /[yd]/i.test(fmt)
      ? 'date'
      : id === 9 || id === 10 || fmt.includes('%')
        ? 'percent'
        : null
  })
  const epoch = /^(1|true)$/.test(book?.workbookPr?.['@date1904'])
    ? Date.UTC(1904, 0, 1)
    : Date.UTC(1899, 11, 30)
  return array(book?.sheets?.sheet)
    .filter((s) => !s['@state'] || s['@state'] === 'visible')
    .map((s) => {
      const path =
        rels.find((r) => r['@Id'] === s['@id'])?.['@Target'] ||
        'worksheets/sheet' + s['@sheetId'] + '.xml'
      const rows = array(
        xml(path.startsWith('/') ? path.slice(1) : 'xl/' + path).worksheet?.sheetData?.row,
      )
      const grid = rows.map((r) => {
        const row = []
        for (const c of array(r.c)) {
          const t = c['@t'],
            fmt = styles[+c['@s']],
            value = c.v?.['#text'] ?? c.v
          const col = c['@r']
            ? [...c['@r'].replace(/\d/g, '')].reduce((a, v) => a * 26 + v.charCodeAt(0) - 64, 0) - 1
            : row.length
          let result =
            t === 's' ? shared[+value] : t === 'inlineStr' ? rich(c.is) : t === 'e' ? '#ERROR!' : value
          if (c.f != null && !clean(value)) result = '#公式未计算'
          if ((!t || t === 'n') && clean(value) && Number.isFinite(+value)) {
            if (fmt === 'date')
              result = new Date(epoch + Math.floor(+value) * 86400000).toISOString().slice(0, 10)
            if (fmt === 'percent') result = Number((+value * 100).toPrecision(12)) + '%'
          }
          if (clean(result)) row[col] = result
        }
        return row
      })
      return { name: s['@name'], grid }
    })
    .filter((s) => s.grid.some((r) => r.length))
}
export function readTables(bytes, filename = '输入.csv') {
  if (bytes.length > MAX) throw Error('文件超过 16 MB，请拆分后再导入。')
  let tables
  if (/\.xlsx$/i.test(filename) || (bytes[0] === 80 && bytes[1] === 75)) {
    tables = excel(bytes)
  } else {
    if (/\.xls$/i.test(filename)) throw Error('请把旧版 Excel 另存为 .xlsx 或 CSV。')
    let content
    try {
      content = new TextDecoder('utf-8', { fatal: true }).decode(bytes)
    } catch {
      content = new TextDecoder('gb18030').decode(bytes)
    }
    if (/\.json$/i.test(filename) || /^\s*[\[{]/.test(content)) {
      const data = JSON.parse(content)
      const rows = Array.isArray(data) ? data : (data.rows ?? data.items ?? data.data)
      if (
        !Array.isArray(rows) ||
        !rows.length ||
        rows.some((r) => r == null || typeof r !== 'object' || Array.isArray(r))
      )
        throw Error('需要一组记录，例如 [{"渠道":"门店","销量":10}]。')
      const head = [...new Set(rows.flatMap(Object.keys))]
      tables = [
        {
          grid: [
            head,
            ...rows.map((r) =>
              head.map((k) =>
                Object.hasOwn(r, k)
                  ? typeof r[k] === 'object' && r[k] !== null
                    ? JSON.stringify(r[k])
                    : r[k]
                  : null,
              ),
            ),
          ],
        },
      ]
    } else {
      const parsed = Papa.parse(content.trim(), {
        skipEmptyLines: 'greedy',
        delimitersToGuess: [',', '\t', ';', '|', '，'],
      })
      if (parsed.errors.some((e) => e.type === 'Quotes')) throw Error('表格的引号没有配对，请检查 CSV。')
      tables = [{ grid: parsed.data }]
    }
  }
  if (!tables.length) throw Error('没有找到可读取的工作表。')
  return tables.map((t) => ({ ...t, file: filename }))
}
export function dateOf(x) {
  const parts = clean(x).match(
    /^(\d{4})[-/.年](\d{1,2})[-/.月](\d{1,2})(?:日)?(?:[ T]\d{1,2}:\d{2}.*)?$/,
  )
  if (!parts) return null
  const [, y, m, d] = parts.map(Number),
    date = new Date(Date.UTC(y, m - 1, d))
  return date.getUTCFullYear() === y && date.getUTCMonth() === m - 1 && date.getUTCDate() === d
    ? date.toISOString().slice(0, 10)
    : null
}
export function numberOf(x) {
  if (x == null || x === '') return null
  let text = clean(x)
    .normalize('NFKC')
    .replace(/^[(](.*)[)]$/, '-$1')
    .replace(/[¥$€£元\s]/g, '')
  if (!/^[+-]?(?:(?:\d{1,3}(?:,\d{3})+|\d+)(?:\.\d*)?|\.\d+)(?:[eE][+-]?\d+)?%?$/.test(text)) return null
  const n = Number(text.replace(/[,%]/g, ''))
  return Number.isFinite(n) ? n : null
}
const empty = /^(?:-|—|–|N\/A|NULL|NA|无数据|#ERROR!|#公式未计算)?$/i
const subtotal =
  /^(?:.*?(?:小计|合计|总计|汇总|总和)|小计|合计|总计|汇总|总和|(?:grand |sub)?total)(?:行)?[:：]?$/i
export function prepare({ grid, file, name }, opts = {}) {
  const header =
    opts.header != null
      ? Number(opts.header) - 1
      : Math.max(
          0,
          grid.findIndex((r) => r.filter((x) => clean(x)).length >= 2),
        )
  if (!grid[header]) throw Error('找不到表头，请检查文件。')
  const names = new Set()
  const heads = Array.from(grid[header], (v, i) => {
    let base = clean(v) || '字段' + (i + 1),
      key = base,
      k = 1
    while (names.has(key)) key = base + ' (' + ++k + ')'
    names.add(key)
    return key
  })
  if (heads.length > 200 || grid.length > 100100 || grid.length * heads.length > 2000000)
    throw Error('单表最多 10 万行、200 列、200 万格，请先选取需要的范围。')
  const audit = {
    header: header + 1,
    raw: grid.length - header - 1,
    blank: 0,
    headers: 0,
    totals: 0,
    duplicates: 0,
    missing: 0,
    invalid: 0,
    formula: 0,
  }
  const rows = [],
    seen = new Set(),
    lines = []
  for (let i = header + 1; i < grid.length; i++) {
    const r = grid[i],
      vals = heads.map((_, k) => clean(r[k]))
    if (!vals.some(Boolean)) {
      audit.blank++
      continue
    }
    if (r.slice(heads.length).some((v) => clean(v)))
      throw Error('第 ' + (i + 1) + ' 行比表头更宽，请检查分隔符或表头位置。')
    if (vals.every((v, k) => v === heads[k])) {
      audit.headers++
      continue
    }
    if (vals.some((v) => subtotal.test(v))) {
      audit.totals++
      if (!opts.keepTotals) continue
    }
    const key = JSON.stringify(vals)
    if (seen.has(key)) {
      audit.duplicates++
      if (opts.dedupe) continue
    }
    seen.add(key)
    rows.push(
      vals.map((x) => {
        if (/^#(公式未计算|ERROR!)/.test(x)) audit.formula++
        if (empty.test(x)) {
          audit.missing++
          return null
        }
        return x
      }),
    )
    lines.push(i + 1)
  }
  if (!rows.length) throw Error('没有明细行，请检查表头、工作表或汇总行设置。')
  const cols = heads.map((label, i) => {
    const all = rows.map((r) => r[i]).filter((x) => x !== null),
      unique = new Set(all).size
    const looksDate = /日期|时间|年月日|date|time|^day$/i.test(label)
    const isId =
      /编号|号码|订单号|单号|编码|条码|手机|电话|邮编|学号|工号|(^|[^a-z])id$|[a-z]Id$|code$|phone|^年份$|^年$|^序号$|^排名$/.test(
        label,
      ) || /^id$|_id$|ID$|^year$/i.test(label)
    const nums = all.filter((v) => numberOf(v) != null),
      dates = all.filter((v) => dateOf(v))
    const type =
      dates.length && dates.length / all.length >= 0.75
        ? 'date'
        : !looksDate &&
            !isId &&
            nums.length &&
            nums.length / all.length >= 0.75 &&
            !nums.some((v) => /^0\d+$/.test(v) || /^\d{16,}$/.test(v))
          ? 'number'
          : 'text'
    const percent = nums.some((v) => /[%％]$/.test(v)),
      currency = nums.map((v) => v.match(/[¥￥$€£]/)?.[0]?.replace('￥', '¥')).filter(Boolean)
    const prefix =
      currency[0] ||
      (/销售额|金额|营业额|营收|成交额|实付|支出|花费|单价|客单价|成本|收入|退款额|费用/.test(label)
        ? '¥'
        : '')
    const avg =
      percent ||
      /率|均|比例|占比|单价|价格|评分|温度|折扣|满意度|price|average|ratio|rate|percent|ctr|roi|score/i.test(
        label,
      )
    let invalid = 0
    for (const r of rows) {
      const v = r[i]
      if (v == null || type === 'text') continue
      r[i] = type === 'number' ? numberOf(v) : dateOf(v)
      if (r[i] == null) {
        invalid++
        audit.invalid++
      }
    }
    if (type === 'number' && new Set(currency).size > 1)
      throw Error('「' + label + '」含多种货币，请先统一币种或分表。')
    if (type === 'number' && percent && nums.some((v) => !/[%％]$/.test(v) && numberOf(v) !== 0))
      throw Error('「' + label + '」混用了百分号和普通数字，请先统一格式。')
    return {
      label,
      i,
      type,
      unique,
      empty: rows.length - all.length,
      invalid,
      prefix: percent ? '' : prefix,
      suffix: percent ? '%' : '',
      op: avg ? 'mean' : 'sum',
    }
  })
  return {
    file,
    name,
    cols,
    rows,
    lines,
    audit,
    options: { dedupe: !!opts.dedupe, keepTotals: !!opts.keepTotals, header: header + 1 },
  }
}
export function csv(data) {
  return (
    '\uFEFF' +
    Papa.unparse(
      [
        data.cols.map((c) => c.label),
        ...data.rows.map((row) =>
          row.map((v, i) => (v == null ? '' : data.cols[i].suffix ? v + data.cols[i].suffix : v)),
        ),
      ],
      { escapeFormulae: true },
    )
  )
}
