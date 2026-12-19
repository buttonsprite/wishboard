import React, { useState } from 'react'
import {
  Scan,
  Check,
  ChevronDown,
  Search,
  X,
  Plus,
  ChartArea,
  ChartColumn,
  ChartLine,
  ChartNoAxesCombined,
  ChartPie,
  ChartScatter,
  ChartBar,
  ChartRadar,
  ChartSpline,
  ChartColumnStacked,
  Table2,
  Grid2x2,
  Sheet,
  Waypoints,
  Ratio,
  CalendarDays,
  Hash,
  TrendingUp,
  LayoutDashboard,
  ChartBarStacked,
  ChartCandlestick,
  GalleryHorizontalEnd,
  ChartNoAxesGantt,
  ChartBellCurve,
  Rows3,
  CircleDot,
  TableProperties,
  Fingerprint,
  Shapes,
  ChartNetwork,
  ChartGantt,
  Braces,
} from 'lucide-react'
import { line, area, curveMonotoneX, curveStepAfter, curveLinear } from 'd3-shape'
import { chart, library, themes, ops } from './catalog'
import { profile } from './data'
export function Select({
  value,
  onChange,
  items,
  label,
  icon: Icon,
  style,
  className = '',
  disabled = false,
}) {
  const option = items.find((a) => String(a[0]) === String(value))
  return (
    <label className={'combo ' + className} style={style}>
      {Icon && <Icon />}
      <span>{option?.[1] ?? label}</span>
      <ChevronDown className="chev" />
      <select
        aria-label={label}
        value={value}
        disabled={disabled}
        onChange={(e) => onChange(e.target.value)}
      >
        {items.map(([v, k]) => (
          <option key={v} value={v}>
            {k}
          </option>
        ))}
      </select>
    </label>
  )
}
export function themeStyle(t) {
  const [a, b, c, d] = t.colors
  return { '--bg': t.bg, '--paper': t.paper, '--ink': t.ink, '--a': a, '--b': b, '--c': c, '--d': d }
}
export function Thumbnail({ t, selected, onClick }) {
  const c = t.colors,
    i = t.ink,
    p = t.paper,
    s = t.style
  const dark = ['terminal', 'blueprint', 'glow', 'noir', 'pixel', 'wall', 'brass', 'chalk'].includes(s)
  const flat = ['swiss', 'press', 'book', 'sketch', 'ink'].includes(s)
  const sharp = ['press', 'terminal', 'book', 'sketch', 'noir', 'ink', 'draft'].includes(s)
  const wave = [13, 18, 15, 23, 16, 19, 26, 27, 20, 25, 23, 30, 34],
    jag = [7, 12, 11, 18, 15, 22, 14, 15, 8, 20, 13, 24, 19, 21, 26, 21, 32, 25, 28, 24, 34, 30, 39]
  const points = sharp ? jag : wave
  const x = (_, k) => 7 + (k * 112) / (points.length - 1)
  const curve = sharp ? curveLinear : s === 'pixel' ? curveStepAfter : curveMonotoneX
  const panels = ['mint', 'bloom', 'salt', 'iris', 'forest', 'ice', 'candy'].includes(t.id)
  const bar = ['swiss', 'pop', 'pixel', 'ledger', 'candy', 'bauhaus', 'memo', 'wall'].includes(s)
  const headline = ['press', 'book'].includes(s)
  const name =
    {
      press: 'Daily Report',
      book: 'Overview',
      ink: 'REPORT',
      terminal: 'MARKET',
      swiss: 'ANALYTICS',
      pixel: 'STATS',
      blueprint: 'DATA',
    }[s] || 'Overview'
  return (
    <button className={'thumb ' + (selected ? 'chosen' : '')} aria-pressed={selected} onClick={onClick}>
      <div className="thumbframe" style={{ background: t.bg }}>
        <svg viewBox="0 0 126 79" aria-hidden="true">
          <defs>
            <linearGradient id={'gl' + t.id} x2="0" y2="1">
              <stop stopColor={c[0]} stopOpacity=".65" />
              <stop offset="1" stopColor={c[0]} stopOpacity="0" />
            </linearGradient>
          </defs>
          {headline && <path d="M7 5H119 M7 18H119 M7 20H119" stroke={i} strokeWidth=".8" />}
          <text
            x={headline ? 63 : 7}
            textAnchor={headline ? 'middle' : 'start'}
            fill={i}
            y={headline ? 15 : 12}
            fontSize={headline ? 10 : 6.5}
            fontWeight="750"
            fontFamily={
              headline ? 'Georgia,serif' : s === 'terminal' || s === 'pixel' ? 'monospace' : 'Arial'
            }
          >
            {name}
          </text>
          {!headline && (
            <>
              <rect x="97" y="7" width="14" height="5" rx="1" fill={flat ? i : c[0]} opacity=".85" />
              <circle cx="116" cy="9.5" r="2.5" fill={i} opacity=".55" />
            </>
          )}
          {[0, 1, 2].map((j) => (
            <g key={j} transform={'translate(' + (7 + 39 * j) + ' ' + (headline ? 22 : 17) + ')'}>
              <rect
                width="34"
                height="15"
                rx={flat ? 0 : 2}
                fill={s === 'swiss' && !j ? c[0] : s === 'candy' ? c[j] : dark ? i : p}
                stroke={i}
                strokeWidth={s === 'pop' ? 1 : 0.5}
                strokeOpacity={flat || s === 'pop' ? 0.6 : 0.14}
                fillOpacity={dark ? 0.06 : 1}
              />
              <path d="M3 4h10" stroke={i} opacity=".5" />
              <text x="3" y="12" fontSize="6.7" fontWeight="bold" fill={i}>
                {['28,640', '3,826', '6.24%'][j]}
              </text>
              <path d="M24 11l3 -3 2 1 3 -4" stroke={c[j]} fill="none" strokeWidth=".9" />
            </g>
          ))}
          {[45, 55, 65, 74].map((y) => (
            <line key={y} x1="7" x2="119" y1={y} y2={y} stroke={i} opacity=".15" strokeWidth=".5" />
          ))}
          {panels ? (
            <g>
              <circle cx="26" cy="56" r="14" stroke={c[1]} fill="none" strokeWidth="7" />
              <circle
                cx="26"
                cy="56"
                r="14"
                pathLength="100"
                strokeDasharray="63 100"
                stroke={c[0]}
                fill="none"
                strokeWidth="7"
              />
              {[12, 24, 19, 28, 31, 24, 27, 35].map((h, j) => (
                <rect
                  key={j}
                  x={53 + j * 8.4}
                  width="6"
                  y={73 - h}
                  height={h}
                  rx="1.8"
                  fill={c[j % 3 === 1 ? 1 : 0]}
                />
              ))}
            </g>
          ) : bar ? (
            <g>
              {[15, 21, 29, 17, 26, 31, 19, 24, 32, 22, 36].map((h, j) => (
                <rect
                  key={j}
                  x={7 + j * 10.3}
                  y={73 - h}
                  width="8"
                  height={h}
                  rx={flat ? 0 : 1}
                  fill={c[j % 3 === 0 || s === 'pixel' ? 1 : 0]}
                />
              ))}
            </g>
          ) : sharp || dark ? (
            <g>
              {[1, 0].map((j) => (
                <g key={j}>
                  <path
                    d={area()
                      .curve(curve)
                      .x(x)
                      .y0(74)
                      .y1((d, k) => 74 - d * (1 - j * 0.45) - Math.cos(k * 1.4) * j * 4)(points)}
                    opacity={j || flat ? 0 : 0.68}
                    fill={'url(#gl' + t.id + ')'}
                  />
                  <path
                    d={line()
                      .curve(curve)
                      .x(x)
                      .y((d, k) => 74 - d * (1 - j * 0.45) - Math.cos(k * 1.4) * j * 4)(points)}
                    fill="none"
                    stroke={c[j]}
                    strokeWidth={j ? 1 : 1.45}
                  />
                </g>
              ))}
            </g>
          ) : (
            [2, 1, 0].map((j) => (
              <path
                key={j}
                d={area()
                  .curve(curve)
                  .x(x)
                  .y0(74)
                  .y1((d, k) => 74 - d * (0.54 + j * 0.28) - Math.cos(k + j) * 2)(wave)}
                fill={j === 2 ? c[4] : c[j]}
              />
            ))
          )}
        </svg>
        {selected && (
          <b>
            <Check />
          </b>
        )}
      </div>
      <span>{t.name}</span>
    </button>
  )
}
const iconMap = {
  number: Hash,
  spark: TrendingUp,
  columns: ChartColumn,
  delta: Ratio,
  peak: ChartNoAxesCombined,
  low: ChartArea,
  median: GalleryHorizontalEnd,
  average: ChartCandlestick,
  count: Hash,
  unique: Fingerprint,
  range: Braces,
  quartile: ChartGantt,
  stream: ChartArea,
  line: ChartLine,
  multi: ChartSpline,
  step: ChartNoAxesGantt,
  dots: ChartScatter,
  bars: ChartColumn,
  stack: ChartColumnStacked,
  percent: ChartBarStacked,
  calendar: CalendarDays,
  weekday: ChartColumn,
  combo: ChartNoAxesCombined,
  slope: Waypoints,
  bump: ChartLine,
  rank: ChartBar,
  bar: ChartColumn,
  grouped: ChartColumnStacked,
  stacked: ChartBarStacked,
  radar: ChartRadar,
  donut: CircleDot,
  strip: ChartBarStacked,
  waffle: Grid2x2,
  tree: LayoutDashboard,
  bubble: Shapes,
  sunburst: ChartNetwork,
  hist: ChartColumn,
  box: ChartCandlestick,
  cdf: ChartBellCurve,
  heat: Grid2x2,
  details: Sheet,
  pivot: TableProperties,
  leaders: Rows3,
}
const base = [Hash, ChartArea, ChartBar, ChartPie, ChartScatter, ChartNoAxesCombined, Table2]
export function Gallery({ expand, tab, spec, chooseTheme, chooseWidget, data }) {
  const styles = tab === 0,
    [q, query] = useState(''),
    [show, search] = useState(false),
    [category, filter] = useState('')
  const all = styles ? themes : library
  const groups = [...new Set(all.map((t) => t.group))]
  const items = all.filter(
    (t) =>
      (!category || category === t.group) &&
      [t.name, t.group, t.id].join(' ').toLowerCase().includes(q.toLowerCase()),
  )
  const { dims, numeric } = profile(data)
  return (
    <>
      <div className="subhead">
        {show ? (
          <input
            autoFocus
            placeholder={styles ? '搜索风格' : '搜索组件'}
            value={q}
            onChange={(e) => query(e.target.value)}
          />
        ) : (
          <Select
            label="分类"
            value={category}
            onChange={filter}
            items={[['', styles ? '全部风格' : '全部组件'], ...groups.map((g) => [g, g])]}
          />
        )}
        {!show && (
          <button
            className="icon expand"
            title={styles ? '同屏对比' : '组件图鉴'}
            aria-label={styles ? '同屏对比' : '组件图鉴'}
            onClick={expand}
          >
            <Scan />
          </button>
        )}
        <button
          className="icon"
          aria-label={show ? '关闭搜索' : '搜索'}
          onClick={() => {
            search(!show)
            query('')
          }}
        >
          {show ? <X /> : <Search />}
        </button>
      </div>
      <div className="scroll palette">
        {!items.length && <p>没有匹配的结果</p>}
        {styles ? (
          <div className="thumbs">
            {items.map((t) => (
              <Thumbnail
                key={t.id}
                t={t}
                selected={spec.theme === t.id}
                onClick={() => chooseTheme(t.id)}
              />
            ))}
          </div>
        ) : (
          groups.map((g, i) => {
            const part = items.filter((c) => c.group === g)
            return part.length ? (
              <div className="parts" key={g}>
                <h4>{g}</h4>
                <div>
                  {part.map((c) => {
                    const Icon = iconMap[c.id] || base[i],
                      why =
                        c.date && spec.date < 0
                          ? '需要日期列'
                          : c.two && numeric.length < 2
                            ? '需要两个数值列'
                            : c.cross && dims.length < 2
                              ? '需要两个分组字段'
                              : ''
                    return (
                      <button
                        key={c.id}
                        title={why || '添加' + c.name}
                        disabled={!!why}
                        onClick={() => chooseWidget(c.id)}
                      >
                        <Icon />
                        <span>{c.name}</span>
                        {why ? <small>{why}</small> : <Plus className="plus" />}
                      </button>
                    )
                  })}
                </div>
              </div>
            ) : null
          })
        )}
      </div>
    </>
  )
}
export function Configure({ values, change, data, spec }) {
  const { metrics, dims, numeric } = profile(data),
    w = values,
    def = chart[w.id]
  if (w.paired || ['ratio', 'weighted', 'distinct'].includes(w.op))
    return (
      <div className="settings">
        <p>这项计算沿用生成时的口径。请在原对话中调整指标和统计方式。</p>
      </div>
    )
  const hide =
    (w.id === 'funnel' && w.stages?.length) ||
    ['summary', 'quality', 'details', 'count', 'unique'].includes(w.id)
  const list = (arr) => arr.map((c) => [c.i, c.label])
  function field(label, key, items, convert = Number) {
    return (
      <div className="field">
        <span>{label}</span>
        <Select
          label={label}
          items={items}
          value={w[key]}
          onChange={(v) => change({ ...w, [key]: convert(v) })}
        />
      </div>
    )
  }
  return (
    <div className="settings">
      <div className="field">
        <span>组件</span>
        <Select
          label="组件类型"
          value={w.id}
          items={library
            .filter(
              (c) =>
                (!c.date || spec.date >= 0) &&
                (!c.cross || dims.length > 1) &&
                (!c.two || numeric.length >= 2),
            )
            .map((c) => [c.id, c.group + ' / ' + c.name])}
          onChange={(id) => {
            const d = chart[id]
            change({
              ...w,
              id,
              ...(d.two && w.m === -1 ? { m: numeric[0].i, op: numeric[0].op } : {}),
              span: d.metric !== def.metric ? (d.metric ? 3 : 6) : w.span,
              unit: 'day',
              other: d.two ? numeric.find((c) => c.i !== (w.m === -1 ? numeric[0].i : w.m)).i : w.other,
            })
          }}
        />
      </div>
      {w.id === 'funnel' && (
        <div className="field">
          <span>阶段来源</span>
          <Select
            label="阶段来源"
            value={w.stages?.length ? 'cols' : 'dim'}
            items={
              numeric.length >= 2
                ? [
                    ['dim', '分类字段'],
                    ['cols', '多个数值列'],
                  ]
                : [['dim', '分类字段']]
            }
            onChange={(v) =>
              change({ ...w, stages: v === 'cols' ? numeric.slice(0, 4).map((c) => c.i) : undefined })
            }
          />
        </div>
      )}
      {w.id === 'funnel' &&
        w.stages?.length > 0 &&
        w.stages.map((i, k) => (
          <div className="field" key={k}>
            <span>阶段 {k + 1}</span>
            <Select
              label={'阶段 ' + (k + 1)}
              value={i}
              items={list(numeric)}
              onChange={(v) => change({ ...w, stages: w.stages.map((id, j) => (j === k ? +v : id)) })}
            />
          </div>
        ))}
      {!hide && w.id !== 'matrix' && (
        <div className="field">
          <span>
            {w.id === 'goal' ? '实际值' : w.id === 'gauge' || w.id.startsWith('ratio') ? '分子' : '指标'}
          </span>
          <Select
            label="指标"
            value={w.m}
            items={list(def.two ? numeric : metrics)}
            onChange={(v) => {
              const c = metrics.find((c) => c.i === +v)
              change({
                ...w,
                m: +v,
                op: c.op,
                other: def.two && w.other === +v ? numeric.find((k) => k.i !== +v).i : w.other,
              })
            }}
          />
        </div>
      )}
      {!hide &&
        w.m !== -1 &&
        ![
          'peak',
          'low',
          'median',
          'average',
          'range',
          'quartile',
          'box',
          'hist',
          'scatter',
          'rug',
          'cdf',
          'bins',
          'bees',
          'hex',
          'sized',
          'dumbbell',
          'ribbon',
          'gauge',
          'ratio',
          'ratioLine',
          'goal',
          'matrix',
          'boxby',
        ].includes(w.id) &&
        field('计算方式', 'op', Object.entries(ops), String)}
      {def.two &&
        w.id !== 'matrix' &&
        field(
          w.id === 'goal'
            ? '目标值'
            : w.id === 'gauge' || w.id.startsWith('ratio')
              ? '分母'
              : '第二指标',
          'other',
          list(numeric.filter((c) => c.i !== w.m)),
        )}
      {!(w.id === 'funnel' && w.stages?.length) &&
        (def.cross ||
          ['比较', '构成'].includes(def.group) ||
          [
            'table',
            'unique',
            'leaders',
            'dataBars',
            'trendTable',
            'ratio',
            'small',
            'boxby',
            'funnel',
            'multi',
            'stream',
            'stack',
            'percent',
            'slope',
            'bump',
          ].includes(w.id)) &&
        field('按什么分组', 'dim', list(dims))}
      {def.cross && field('再按什么拆分', 'split', list(dims))}
      {field('宽度', 'span', [
        [3, '四分之一'],
        [4, '三分之一'],
        [5, '较窄'],
        [6, '一半'],
        [7, '较宽'],
        [8, '三分之二'],
        [12, '整行'],
      ])}
    </div>
  )
}
