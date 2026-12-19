import React, { useId, useLayoutEffect, useRef, useState } from 'react'
import { line, area, curveMonotoneX, curveLinear, curveStepAfter, arc, pie } from 'd3-shape'
import { scaleLinear } from 'd3-scale'
import { quantile, bin, group, extent } from 'd3-array'
import { hierarchy, treemap, pack, partition } from 'd3-hierarchy'
import { ArrowDownRight, ArrowUpRight } from 'lucide-react'
import { sum, stats, human, short, day, iso, by, keyOf } from './data'
import { chart } from './catalog'
import { inverse, isStock } from './insights'
const action = (m, g) =>
  m.drill
    ? {
        role: 'button',
        tabIndex: 0,
        'aria-label': '查看' + g.name + '，' + m.fmt(g.v),
        onClick: () => m.drill(g.name),
        onKeyDown: (e) => {
          if (e.key === 'Enter' || e.key === ' ') {
            e.preventDefault()
            m.drill(g.name)
          }
        },
      }
    : {}
const tau = Math.PI * 2
const cn = (s, n = 7) => (String(s).length > n ? String(s).slice(0, n) + '…' : String(s))
const pct = (v) => human(v * 100, 1) + '%'
const tip = (...args) => ({ 'data-tip': args.join('\n') })
const color = (t, i) => t.colors[i % t.colors.length]
const limit = (items, n = 6, agg = (rs) => rs.length) => {
  if (items.length <= n) return items
  const rows = items.slice(n - 1).flatMap((g) => g.rows)
  return [
    ...items.slice(0, n - 1),
    { name: '其余 ' + (items.length - n + 1) + ' 项', rows, v: agg(rows) },
  ]
}
const curve = (t) =>
  ['press', 'sketch', 'swiss', 'book', 'terminal', 'draft'].includes(t.style)
    ? curveLinear
    : t.style === 'pixel'
      ? curveStepAfter
      : curveMonotoneX
function useBox() {
  const ref = useRef(null),
    [box, set] = useState([400, 220])
  useLayoutEffect(() => {
    const el = ref.current
    const update = () => {
      const w = el.clientWidth,
        h = el.clientHeight
      if (w && h) set((prev) => (prev[0] === w && prev[1] === h ? prev : [w, h]))
    }
    const ro = new ResizeObserver(update)
    ro.observe(el)
    update()
    return () => ro.disconnect()
  }, [])
  return [ref, ...box]
}
function Plot({ children }) {
  const [ref, W, H] = useBox()
  return (
    <div ref={ref} className="plot">
      <svg width="100%" height="100%" viewBox={'0 0 ' + W + ' ' + H}>
        {children(W, H)}
      </svg>
    </div>
  )
}
function Notice({ children }) {
  return <div className="notice">{children}</div>
}
function Legend({ items, t }) {
  return (
    <div className="legend">
      {items.map(({ name }, i) => (
        <span key={i} title={name}>
          <i style={{ background: color(t, i) }} />
          {cn(name, 10)}
        </span>
      ))}
    </div>
  )
}
export function Spark({ values, fill, t, bars = false }) {
  const id = 'sp' + useId().replace(/:/g, '')
  const lo = Math.min(...values),
    hi = Math.max(...values)
  const X = (_, i) => (i * 96) / Math.max(values.length - 1, 1) + 2,
    Y = (v) => 31 - (27 * (v - lo)) / (hi - lo || 1)
  const path = line().x(X).y(Y).curve(curve(t))(values)
  return (
    <svg className="spark" viewBox="0 0 100 36" preserveAspectRatio="none" aria-hidden="true">
      <defs>
        <linearGradient id={id} x2="0" y2="1">
          <stop stopColor={fill} stopOpacity=".26" />
          <stop offset="1" stopColor={fill} stopOpacity=".01" />
        </linearGradient>
      </defs>
      {bars ? (
        values.map((v, i) => (
          <rect
            key={i}
            x={(100 * i) / values.length}
            y={Y(v)}
            width={70 / values.length}
            height={36 - Y(v)}
            rx="1"
            fill={fill}
          />
        ))
      ) : (
        <>
          <path d={path + ' L98 36 L2 36Z'} fill={'url(#' + id + ')'} />
          <path
            d={path}
            fill="none"
            stroke={fill}
            strokeWidth="1.9"
            strokeLinejoin="round"
            strokeLinecap="round"
            vectorEffect="non-scaling-stroke"
          />
        </>
      )}
    </svg>
  )
}
export function Metric({ m, t, index, evidence }) {
  const { w, values, v, previous, fmt, groups, rows, series } = m
  const val =
    {
      peak: () => fmt(stats(values, 'max')),
      low: () => fmt(stats(values, 'min')),
      median: () => fmt(quantile(values, 0.5)),
      average: () => fmt(stats(values, 'mean')),
      count: () => human(rows.length),
      unique: () => human(groups.length),
      range: () => fmt(stats(values, 'min')) + ' – ' + fmt(stats(values, 'max')),
      quartile: () => fmt(quantile(values, 0.25)) + ' – ' + fmt(quantile(values, 0.75)),
    }[w.id]?.() ?? fmt(v)
  const spark = ['columns', 'spark'].includes(w.id)
  const delta = previous != null && previous > 0 && v != null ? (v - previous) / previous : null
  const trend = series.length > 1 ? series : groups
  const Value = evidence ? 'button' : 'div'
  const baseline =
    m.sel.compare === 'month' ? '较上月同期' : m.sel.compare === 'year' ? '同比' : '较上期'
  const direction = delta === 0 ? '' : delta > 0 !== inverse(m.label) ? 'up' : 'down'
  return (
    <>
      <Value
        onClick={evidence}
        aria-label={evidence ? m.label + ' ' + val + '，查看计算依据' : undefined}
        className={'big ' + (val.length > 10 ? 'small' : '')}
        title={evidence ? '查看计算依据' : val}
      >
        {val}
      </Value>
      <div className="under">
        {spark || w.id === 'delta' ? (
          delta != null ? (
            <div className="growth" {...tip('上期 ' + fmt(previous), '本期 ' + fmt(v))}>
              <b
                className={direction}
                aria-label={
                  baseline +
                  (delta === 0 ? '持平' : (delta > 0 ? '上升' : '下降') + pct(Math.abs(delta)))
                }
              >
                {delta === 0 ? (
                  '持平'
                ) : (
                  <>
                    {delta > 0 ? <ArrowUpRight /> : <ArrowDownRight />}
                    {pct(Math.abs(delta))}
                  </>
                )}
              </b>
              <span>{baseline}</span>
            </div>
          ) : (
            <span>
              {m.check.reason
                ? '覆盖不足'
                : w.id === 'delta'
                  ? '上期 ' + fmt(previous)
                  : series.length
                    ? series.length + ' 个时间点'
                    : human(rows.length) + ' 条记录'}
            </span>
          )
        ) : (
          <span>{w.id === 'quartile' ? '25% – 75%' : w.id === 'range' ? '最小值 – 最大值' : ''}</span>
        )}
        {spark && trend.length > 1 && (
          <Spark
            t={t}
            fill={color(t, index)}
            values={trend.slice(-48).map((p) => p.v)}
            bars={w.id === 'columns' || t.style === 'swiss' || t.style === 'pixel'}
          />
        )}
      </div>
    </>
  )
}
function axes(W, H, labels, values, opt = {}) {
  const L = opt.left || Math.min(56, W * 0.18),
    R = opt.right || 12,
    T = 10,
    B = H - 29,
    rw = W - L - R
  const [min, max] = extent(values)
  const y = scaleLinear()
    .domain([Math.min(min || 0, 0), Math.max(max || 0, 0) || 1])
    .nice(4)
    .range([B, T])
  const bw = rw / Math.max(labels.length, 1),
    x = (i) =>
      L + (opt.bar ? (i + 0.5) * bw : labels.length <= 1 ? rw / 2 : (i * rw) / (labels.length - 1))
  const gap = Math.max(
    1,
    Math.ceil((labels.length - 1) / Math.max(1, Math.floor(rw / (opt.step || 66)))),
  )
  const grid = (
    <g className="axis">
      {y.ticks(4).map((v) => (
        <g key={v}>
          <line
            x1={L}
            x2={W - R}
            y1={y(v)}
            y2={y(v)}
            className="rule"
            strokeDasharray={v ? '3 4' : ''}
          />
          <text x={L - 9} y={y(v) + 4} textAnchor="end">
            {short(v)}
          </text>
        </g>
      ))}
      {labels.map((label, i) => {
        const last = i === labels.length - 1
        if (!last && (i % gap || labels.length - i - 1 < gap * 0.65)) return null
        return (
          <text
            key={i}
            textAnchor={last && !opt.bar ? 'end' : !i && !opt.bar ? 'start' : 'middle'}
            x={x(i)}
            y={H - 5}
          >
            {label}
          </text>
        )
      })}
    </g>
  )
  return { x, y, L, B, T, R, rw, bw, grid }
}
function timeline(m, t) {
  const { w, series, groups, fmt, agg, vals, other } = m,
    id = w.id
  const multi = ['stream', 'multi', 'stack', 'percent', 'bump', 'slope'].includes(id),
    stack = ['stream', 'stack', 'percent'].includes(id)
  const cats = multi ? limit(groups, 5, agg) : [{ name: m.label, rows: m.rows }]
  const names = cats.map((c) => c.name)
  const colors = stack ? [t.colors[0], t.colors[1], t.colors[4], t.colors[5], t.colors[2]] : t.colors
  const bar = ['bars', 'stack', 'percent', 'change', 'combo'].includes(id)
  if (stack && (m.values.some((v) => v < 0) || !['sum', 'count'].includes(w.op)))
    return <Notice>堆叠图需要可相加的非负数，请改用多条折线。</Notice>
  if (id === 'rolling' && w.unit !== 'day') return <Notice>七日均线请切换为按日查看。</Notice>
  const dataset = id === 'slope' ? [series[0], series.at(-1)] : series
  const otherVals = id === 'combo' ? dataset.map((p) => agg(p.rows, other)) : []
  const points = dataset.map((p, i) => {
    const split = new Map()
    if (multi) for (const g of by(p.rows, w.dim)) split.set(g.name, agg(g.rows))
    const a = cats.map((c, j) => {
      if (!multi) return p.v
      if (j === 4 && groups.length > 5)
        return agg(p.rows.filter((r) => !names.slice(0, 4).includes(keyOf(r, w.dim)))) ?? 0
      return split.get(c.name) ?? (stack ? 0 : null)
    })
    if (id === 'percent') return a.map((v) => (p.v ? (100 * v) / p.v : 0))
    if (id === 'bump')
      return a.map((v) => (v == null ? null : a.filter((x) => x != null && x > v).length + 1))
    if (id === 'change') return [i ? p.v - dataset[i - 1].v : null]
    if (id === 'rolling')
      return [
        p.v,
        stats(
          dataset
            .slice(Math.max(0, i - 6), i + 1)
            .filter((g) => Date.parse(p.name) - Date.parse(g.name) < 7 * day)
            .map((g) => g.v),
          'mean',
        ),
      ]
    return a
  })
  if (id === 'cumulative') {
    let acc = 0
    for (const a of points) a[0] = acc += a[0]
  }
  const bounds = id === 'ribbon' ? dataset.map((p) => extent(vals(p.rows))) : []
  const extentVals = stack ? points.map(sum) : [...points.flat(), ...bounds.flat()]
  const legend =
    id === 'rolling'
      ? [...cats, { name: '近 7 日均值' }]
      : id === 'combo'
        ? [...cats, { name: other.label + '（右轴）' }]
        : cats
  const labels = dataset.map((p) => (p.name.length === 7 ? p.name : p.name.slice(5).replace('-', '/')))
  return (
    <>
      {legend.length > 1 && <Legend items={legend} t={{ colors }} />}
      <Plot>
        {(W, H) => {
          const { grid, x, y, L, B, bw, T, rw } = axes(W, H, labels, extentVals, {
            bar,
            right: id === 'combo' ? 54 : 12,
          })
          const second = scaleLinear()
            .domain([Math.min(0, ...otherVals), Math.max(1, ...otherVals)])
            .nice(4)
            .range([B, T])
          const base = (i, j) => (stack ? sum(points[i].slice(0, j)) : 0)
          const pathCurve = id === 'step' ? curveStepAfter : curve(t)
          const modes = id === 'rolling' ? legend : cats
          const last = dataset.length - 1
          return (
            <>
              {grid}
              {modes.map((c, j) => {
                const coords = points.map((a, i) => [
                  x(i),
                  y(base(i, j) + a[j]),
                  y(base(i, j)),
                  a[j] != null,
                ])
                const fill = colors[j]
                if (bar)
                  return (
                    <g key={j}>
                      {coords.map(([cx, cy, b, ok], i) =>
                        ok ? (
                          <rect
                            key={i}
                            x={cx - bw * 0.35}
                            y={Math.min(cy, b)}
                            width={bw * 0.7}
                            height={Math.abs(b - cy)}
                            rx={stack ? 0 : Math.min(4, bw / 5)}
                            fill={id === 'change' && points[i][0] < 0 ? t.colors[3] : fill}
                          />
                        ) : null,
                      )}
                    </g>
                  )
                return (
                  <g key={j}>
                    {id === 'ribbon' && (
                      <path
                        fill={fill}
                        opacity=".2"
                        d={area()
                          .curve(pathCurve)
                          .x((_, i) => x(i))
                          .y0((a) => y(a[0]))
                          .y1((a) => y(a[1]))(bounds)}
                      />
                    )}
                    {['stream', 'area'].includes(id) && (
                      <path
                        fill={id === 'area' ? 'url(#grad' + m.uid + ')' : fill}
                        d={area()
                          .x((d) => d[0])
                          .y0((d) => d[2])
                          .y1((d) => d[1])
                          .curve(pathCurve)(coords)}
                      />
                    )}
                    {!['stream', 'dots'].includes(id) && (
                      <path
                        d={line()
                          .defined((d) => d[3])
                          .curve(pathCurve)(coords)}
                        fill="none"
                        strokeWidth={2.5}
                        strokeLinejoin="round"
                        stroke={fill}
                      />
                    )}
                    {(id === 'dots' || last < 8 || id === 'bump') &&
                      coords.map(([cx, cy, , ok], i) =>
                        ok ? <circle key={i} cx={cx} cy={cy} r="3.5" fill={fill} /> : null,
                      )}
                  </g>
                )
              })}
              {id === 'area' && (
                <defs>
                  <linearGradient id={'grad' + m.uid} x2="0" y2="1">
                    <stop stopColor={colors[0]} stopOpacity=".6" />
                    <stop offset="1" stopColor={colors[0]} stopOpacity=".03" />
                  </linearGradient>
                </defs>
              )}
              {id === 'combo' && (
                <g className="axis">
                  {second.ticks(4).map((n) => (
                    <text key={n} x={L + rw + 5} y={second(n) + 4}>
                      {short(n)}
                    </text>
                  ))}
                  <path
                    d={line()
                      .defined((d) => d != null)
                      .x((_, i) => x(i))
                      .y(second)
                      .curve(pathCurve)(otherVals)}
                    stroke={colors[1]}
                    strokeWidth="2.5"
                    fill="none"
                  />
                </g>
              )}
              {points.map((a, i) => {
                const space = bar ? bw : rw / Math.max(last, 1)
                return (
                  <g
                    key={i}
                    className="hoverline"
                    {...tip(
                      dataset[i].name,
                      ...a.map(
                        (v, j) =>
                          modes[j].name +
                          '   ' +
                          (id === 'percent' ? human(v) + '%' : id === 'bump' ? human(v) : fmt(v)),
                      ),
                      ...(id === 'combo' ? [other.label + '   ' + human(otherVals[i])] : []),
                    )}
                  >
                    <rect
                      x={Math.max(L, x(i) - space / 2)}
                      width={bar || !last ? space : !i || i === last ? space / 2 : space}
                      y={T}
                      height={B - T}
                      fill="transparent"
                    />
                    <line x1={x(i)} x2={x(i)} y1={T} y2={B} stroke={t.ink} strokeDasharray="4 3" />
                  </g>
                )
              })}
            </>
          )
        }}
      </Plot>
    </>
  )
}
function calendar(m, t) {
  const series = m.series
  if (m.w.id === 'weekday') {
    const items = Array.from('一二三四五六日', (d, j) => ({
      name: '周' + d,
      v:
        m.agg(
          m.rows.filter((r) => r[m.sel.date] && (new Date(r[m.sel.date]).getUTCDay() + 6) % 7 === j),
        ) ?? 0,
    }))
    return columns({ ...m, groups: items, w: { ...m.w, id: 'bar' } }, t)
  }
  if (m.w.unit !== 'day') return <Notice>日历需要按日查看。</Notice>
  const [lo, hi] = extent(series.map((p) => p.v)),
    map = new Map(series.map((p) => [p.name, p.v]))
  const end = Date.parse(series.at(-1).name),
    start = Math.max(Date.parse(series[0].name), end - 363 * day),
    n = 1 + (end - start) / day
  const linear = m.w.id === 'horizon'
  return (
    <>
      <div className="axisnote">
        {iso(start)} 至 {iso(end)}
      </div>
      <div
        className="calendar"
        style={{
          gridTemplateColumns: 'repeat(' + (linear ? Math.min(n, 48) : Math.ceil(n / 7)) + ',1fr)',
          gridTemplateRows: linear ? 'auto' : 'repeat(7, 1fr)',
          gridAutoFlow: linear ? 'row' : 'column',
        }}
      >
        {Array.from({ length: n }, (_, i) => {
          const s = iso(start + i * day),
            v = map.get(s)
          return (
            <div
              key={i}
              {...tip(s, m.fmt(v))}
              style={{
                background: v == null ? 'var(--rule)' : t.colors[0],
                opacity: v == null ? 1 : 0.13 + (0.87 * (v - lo)) / (hi - lo || 1),
              }}
            />
          )
        })}
      </div>
    </>
  )
}
function horizontal(m, t) {
  const { groups, fmt, w } = m,
    items = groups.slice(0, 8)
  const avg = stats(
      groups.map((g) => g.v),
      'mean',
    ),
    dev = w.id === 'diverge',
    range = w.id === 'dumbbell',
    bullet = w.id === 'bullet'
  const values = items.map((g) => (dev ? g.v - avg : g.v)),
    ends = items.map((g) => (range ? extent(m.vals(g.rows)) : [0, 0]))
  const x = scaleLinear()
    .domain([
      Math.min(0, ...values, ...ends.flat()),
      Math.max(0, ...values, ...ends.flat(), bullet ? avg : 0) || 1,
    ])
    .range([0, 100])
  return (
    <div className="horizontal">
      {items.map((g, i) => {
        const v = values[i],
          a = range ? x(ends[i][0]) : x(0),
          b = range ? x(ends[i][1]) : x(v),
          c = color(t, dev && v < 0 ? 3 : 0)
        return (
          <div
            className="hrow"
            {...action(m, g)}
            key={i}
            {...tip(
              g.name,
              fmt(v),
              ...(range ? ends[i].map(fmt) : []),
              ...(bullet || dev ? ['均值 ' + fmt(avg)] : []),
            )}
          >
            <span>{g.name}</span>
            <div className={'track ' + w.id}>
              <i
                style={{
                  left: Math.min(a, b) + '%',
                  width: Math.abs(a - b) + '%',
                  background: c,
                  opacity: w.id === 'rank' ? 1 - i * 0.08 : 1,
                }}
              />
              {['lollipop', 'dot', 'dumbbell'].includes(w.id) && (
                <b style={{ left: b + '%', background: c }} />
              )}
              {range && <b style={{ left: a + '%', background: t.colors[1] }} />}
              {bullet && <em style={{ left: x(avg) + '%' }} />}
            </div>
            <strong>{fmt(v)}</strong>
          </div>
        )
      })}
    </div>
  )
}
function columns(m, t) {
  const { groups, w, fmt, agg } = m,
    id = w.id
  const items = groups.slice(0, 12),
    cross = chart[id].cross
  const cats = cross ? limit(by(m.rows, w.split), 5, agg) : [{ name: m.label }]
  const sets = items.map((g) =>
    cats.map((c, j) => {
      if (!cross) return g.v
      const rs = g.rows.filter((r) =>
        j === 4 && c.name.startsWith('其余 ')
          ? !cats.slice(0, 4).some((k) => k.name === keyOf(r, w.split))
          : keyOf(r, w.split) === c.name,
      )
      const v = agg(rs) ?? 0
      return id === 'normalized' ? (g.v ? (v / g.v) * 100 : 0) : v
    }),
  )
  const stacked = ['stacked', 'normalized'].includes(id),
    water = id === 'waterfall',
    pareto = id === 'pareto'
  if ((stacked || pareto) && (m.values.some((n) => n < 0) || !['sum', 'count'].includes(w.op)))
    return <Notice>请选用非负且可以相加的指标。</Notice>
  const running = items.map((_, i) => sum(items.slice(0, i + 1).map((g) => g.v)))
  const all = sum(groups.map((g) => g.v))
  return (
    <>
      {cross && <Legend items={cats} t={t} />}
      <Plot>
        {(W, H) => {
          const { grid, x, y, bw, T, B } = axes(
            W,
            H,
            items.map((g) =>
              /^\d{4}-\d{2}-\d{2}$/.test(g.name) ? g.name.slice(5).replace('-', '/') : cn(g.name, 5),
            ),
            water ? running : stacked ? sets.map(sum) : sets.flat(),
            { bar: true },
          )
          return (
            <>
              {grid}
              {sets.map((list, i) =>
                list.map((v, j) => {
                  const start = water ? running[i] - v : stacked ? sum(list.slice(0, j)) : 0,
                    width = (bw * 0.72) / (stacked ? 1 : list.length)
                  return (
                    <rect
                      key={i + '-' + j}
                      x={x(i) - bw * 0.36 + (stacked ? 0 : j * width)}
                      width={width * 0.97}
                      y={Math.min(y(start + v), y(start))}
                      height={Math.abs(y(start + v) - y(start))}
                      rx={stacked ? 0 : 3}
                      fill={color(t, water && v < 0 ? 3 : j)}
                      {...tip(
                        items[i].name,
                        cats[j].name,
                        id === 'normalized' ? human(v) + '%' : fmt(v),
                        ...(pareto ? ['累计占比 ' + pct(running[i] / (all || 1))] : []),
                      )}
                    />
                  )
                }),
              )}
              {pareto && (
                <path
                  d={line()
                    .x((_, i) => x(i))
                    .y((v) => B - (v / (all || 1)) * (B - T))(running)}
                  fill="none"
                  stroke={t.colors[3]}
                  strokeWidth="3"
                />
              )}
            </>
          )
        }}
      </Plot>
    </>
  )
}

function polar(m, t) {
  const id = m.w.id,
    items = m.groups.slice(0, 9),
    n = items.length,
    max = items[0].v || 1
  if (items.some((g) => g.v < 0)) return <Notice>这个图形需要非负数。</Notice>
  return (
    <Plot>
      {(W, H) => {
        const r = Math.min(W * 0.36, H * 0.39),
          angle = (i) => (tau * i) / n,
          xy = (i, d) => [Math.sin(angle(i)) * d, -Math.cos(angle(i)) * d]
        return (
          <g transform={'translate(' + W / 2 + ',' + H / 2 + ')'}>
            {[1, 0.75, 0.5, 0.25].map((f) => (
              <circle key={f} r={r * f} fill="none" className="rule" />
            ))}
            {id === 'radar' && (
              <polygon
                points={items.map((g, i) => xy(i, (r * g.v) / max).join(',')).join(' ')}
                fill={color(t, 0)}
                fillOpacity=".22"
                stroke={color(t, 0)}
                strokeWidth="2"
              />
            )}
            {items.map((g, i) => {
              const a = angle(i),
                s = (tau / n) * 0.44,
                [x, y] = xy(i, r + 13)
              return (
                <g key={i} {...tip(g.name, m.fmt(g.v))}>
                  {id === 'radar' ? (
                    <circle
                      cx={xy(i, (r * g.v) / max)[0]}
                      cy={xy(i, (r * g.v) / max)[1]}
                      fill={t.colors[0]}
                      r="4"
                    />
                  ) : (
                    <path
                      d={arc()({
                        startAngle: a - s,
                        endAngle: a + s,
                        innerRadius: id === 'radial' ? r * 0.28 : 0,
                        outerRadius:
                          r * (id === 'radial' ? 0.28 + (0.72 * g.v) / max : Math.sqrt(g.v / max)),
                      })}
                      fill={color(t, i)}
                    />
                  )}
                  <text x={x} y={y + 4} textAnchor="middle">
                    {cn(g.name, 5)}
                  </text>
                </g>
              )
            })}
          </g>
        )
      }}
    </Plot>
  )
}
function composition(m, t) {
  const { groups, agg, w, fmt } = m,
    id = w.id
  const items = limit(groups, 6, agg),
    total = sum(items.map((g) => g.v))
  if (total <= 0 || m.values.some((v) => v < 0) || !['sum', 'count'].includes(w.op))
    return <Notice>占比需要可相加的非负数，请换成排名图或选择计数。</Notice>
  const part = (g) => pct(g.v / total)
  const explain = (g) => tip(g.name, fmt(g.v), part(g))
  const list = (
    <div className="shares">
      {items.map((g, i) => (
        <div key={i} {...explain(g)}>
          <i style={{ background: color(t, i) }} />
          <span>{g.name}</span>
          <b>{part(g)}</b>
        </div>
      ))}
    </div>
  )
  if (['tree', 'bubble', 'sunburst', 'mosaic'].includes(id))
    return (
      <Plot>
        {(W, H) => {
          const nested = chart[id].cross
          const nodes = items.map((g, i) => ({
            name: g.name,
            i,
            children: nested
              ? limit(by(g.rows, w.split), 8, agg).map((p, j) => ({
                  name: g.name + ' · ' + p.name,
                  i,
                  j,
                  v: agg(p.rows),
                }))
              : null,
            v: nested ? 0 : g.v,
          }))
          const root = hierarchy({ children: nodes }).sum((d) => d.v || 0)
          if (id === 'sunburst') {
            const r = Math.min(W, H) * 0.49
            partition().size([tau, r])(root)
            return (
              <g transform={'translate(' + W / 2 + ',' + H / 2 + ')'}>
                {root
                  .descendants()
                  .slice(1)
                  .map(({ data, value, x0, x1, y0, y1 }, i) => (
                    <path
                      key={i}
                      d={arc()({ startAngle: x0, endAngle: x1, innerRadius: y0, outerRadius: y1 })}
                      stroke={t.paper}
                      fill={color(t, data.i)}
                      fillOpacity={1 - (data.j || 0) * 0.08}
                      {...explain({ ...data, v: value })}
                    />
                  ))}
              </g>
            )
          }
          const circles = id === 'bubble'
          ;(circles ? pack() : treemap()).size([W, H]).padding(3)(root)
          return root.leaves().map(({ data, x0, y0, x1, y1, x, y, r }, i) => {
            const width = circles ? r * 1.6 : x1 - x0,
              height = circles ? r * 1.6 : y1 - y0
            return (
              <g
                key={i}
                {...explain(data)}
                fill={color(t, data.i)}
                fillOpacity={1 - (data.j || 0) * 0.08}
              >
                {circles ? (
                  <circle cx={x} cy={y} r={r} />
                ) : (
                  <rect x={x0} y={y0} width={width} height={height} rx="5" />
                )}
                {height > 28 && width > 42 && (
                  <text
                    x={circles ? x : (x0 + x1) / 2}
                    y={(circles ? y : (y0 + y1) / 2) + 4}
                    textAnchor="middle"
                    style={{ fill: data.i > 0 ? '#17172d' : 'white', fontWeight: 600 }}
                  >
                    {cn(data.name, Math.floor(width / 14))}
                  </text>
                )}
              </g>
            )
          })
        }}
      </Plot>
    )
  if (id === 'strip')
    return (
      <div className="stripwrap">
        <div className="strip">
          {items.map((g, i) => (
            <i key={i} style={{ flex: g.v, background: color(t, i) }} {...explain(g)} />
          ))}
        </div>
        {list}
      </div>
    )
  const half = id === 'half',
    dots = id === 'waffle' || id === 'pictogram'
  const arcs = pie()
    .value((g) => g.v)
    .sort(null)
    .startAngle(half ? -Math.PI / 2 : 0)
    .endAngle(half ? Math.PI / 2 : tau)
    .padAngle(0.024)(items)
  const ring = id !== 'pie'
  return (
    <div className="proportion">
      <div className="wheel">
        {dots ? (
          <div className={'waffle ' + id}>
            {Array.from({ length: 100 }, (_, i) => {
              const j = items.findIndex(
                (_, k) => Math.round((sum(items.slice(0, k + 1).map((g) => g.v)) * 100) / total) > i,
              )
              return <i key={i} style={{ background: color(t, j) }} {...explain(items[j])} />
            })}
          </div>
        ) : (
          <svg viewBox={half ? '0 0 200 105' : '0 0 200 200'}>
            <g transform="translate(100,100)">
              {id === 'concentric'
                ? items.map((g, i) => (
                    <circle
                      key={i}
                      cx="0"
                      cy="0"
                      r={94 - i * 13}
                      pathLength="100"
                      strokeDasharray={(g.v / total) * 100 + ' 100'}
                      strokeWidth="10"
                      fill="none"
                      stroke={color(t, i)}
                      transform="rotate(-90)"
                      {...explain(g)}
                    />
                  ))
                : arcs.map((a, i) => (
                    <path
                      key={i}
                      fill={color(t, i)}
                      d={arc()
                        .innerRadius(ring ? 67 : 0)
                        .outerRadius(98)
                        .cornerRadius(['swiss', 'press', 'pixel'].includes(t.style) ? 0 : 3)(a)}
                      {...explain(a.data)}
                    />
                  ))}
            </g>
          </svg>
        )}
        {id === 'donut' && (
          <div className="center">
            <strong>{groups.length}</strong>
            <span>{cn(m.dim.label, 6)}</span>
          </div>
        )}
      </div>
      {list}
    </div>
  )
}
function distribution(m, t) {
  const { values, fmt, w, rows, other } = m,
    id = w.id
  const [min, max] = extent(values)
  if (id === 'hist' || id === 'bins') {
    const bins = bin()
      .thresholds(10)(values)
      .map((b) => ({ name: short(b.x0) + '–' + short(b.x1), v: b.length }))
    return id === 'bins' ? (
      <Grid
        heads={['区间（左闭，末组含上限）', '频数', '占比']}
        body={bins.map((b) => [b.name, b.v, pct(b.v / values.length)])}
      />
    ) : (
      columns({ ...m, groups: bins, fmt: human, w: { ...w, id: 'bar' } }, t)
    )
  }
  const data = rows.filter(
    (r) => (w.m === -1 || r[w.m] != null) && (w.other === -1 || r[w.other] != null),
  )
  const sorted = values.slice().sort((a, b) => a - b)
  return (
    <Plot>
      {(W, H) => {
        const x = scaleLinear()
          .domain(min === max ? [min - 1, max + 1] : [min, max])
          .nice(5)
          .range([48, W - 15])
        const y = scaleLinear()
          .domain(
            ['scatter', 'sized', 'hex'].includes(id)
              ? extent(data, (r) => (w.other === -1 ? 1 : r[w.other]))
              : [0, 1],
          )
          .nice(4)
          .range([H - 29, 10])
        const axis = (
          <g className="axis">
            {x.ticks(4).map((v) => (
              <text key={v} x={x(v)} y={H - 7} textAnchor="middle">
                {short(v)}
              </text>
            ))}
            {!['bees', 'box', 'rug'].includes(id) &&
              y.ticks(4).map((v) => (
                <g key={v}>
                  <line x1="48" x2={W - 15} y1={y(v)} y2={y(v)} className="rule" />
                  <text x="40" y={y(v) + 4} textAnchor="end">
                    {short(v)}
                  </text>
                </g>
              ))}
          </g>
        )
        const fill = t.colors[0]
        if (id === 'box') {
          const [a, b, c] = [0.25, 0.5, 0.75].map((v) => quantile(sorted, v)),
            mid = H / 2
          return (
            <>
              {axis}
              <g {...tip('最小值、四分位数、中位数、最大值', ...[min, a, b, c, max].map(fmt))}>
                <line x1={x(min)} x2={x(max)} y1={mid} y2={mid} stroke={fill} />
                <rect
                  x={x(a)}
                  y={mid - 28}
                  height="56"
                  width={x(c) - x(a)}
                  fill={fill}
                  fillOpacity=".22"
                  stroke={fill}
                />
                {[min, b, max].map((v, i) => (
                  <line
                    key={i}
                    x1={x(v)}
                    x2={x(v)}
                    y1={mid - 28}
                    y2={mid + 28}
                    stroke={fill}
                    strokeWidth="2"
                  />
                ))}
              </g>
            </>
          )
        }
        if (id === 'cdf')
          return (
            <>
              {axis}
              <path
                d={line()
                  .curve(curveStepAfter)
                  .x(x)
                  .y((_, i) => y((i + 1) / sorted.length))(sorted)}
                stroke={fill}
                fill="none"
                strokeWidth="2.5"
              />
            </>
          )
        if (id === 'rug' || id === 'bees') {
          const columns = new Map()
          return (
            <>
              {axis}
              {sorted
                .filter((v, i) => i % Math.ceil(sorted.length / 2500) === 0)
                .map((v, i) => {
                  const k = Math.floor(x(v) / 7),
                    j = columns.get(k) || 0
                  columns.set(k, j + 1)
                  return id === 'rug' ? (
                    <line
                      key={i}
                      x1={x(v)}
                      x2={x(v)}
                      y1={H * 0.24}
                      y2={H * 0.75}
                      stroke={fill}
                      opacity=".35"
                      {...tip(fmt(v))}
                    />
                  ) : (
                    <circle
                      key={i}
                      r="3"
                      cx={k * 7}
                      cy={
                        (H - 20) / 2 +
                        (((j % Math.max(2, Math.floor((H - 42) / 7))) + 1) >> 1) * (j % 2 ? -7 : 7)
                      }
                      fill={fill}
                      opacity=".6"
                      {...tip(fmt(v))}
                    />
                  )
                })}
            </>
          )
        }
        const points = data.map((r) => [w.m === -1 ? 1 : r[w.m], w.other === -1 ? 1 : r[w.other]])
        if (id === 'hex') {
          const cells = [
              ...group(points, (p) => Math.floor(x(p[0]) / 12) + ',' + Math.floor(y(p[1]) / 12)),
            ],
            peak = stats(
              cells.map((c) => c[1].length),
              'max',
            )
          return (
            <>
              {axis}
              {cells.map(([k, list]) => {
                const [a, b] = k.split(',').map(Number)
                return (
                  <rect
                    key={k}
                    x={12 * a}
                    y={12 * b}
                    width="11"
                    height="11"
                    rx="2"
                    fill={fill}
                    opacity={0.15 + (0.85 * list.length) / peak}
                    {...tip(list.length + ' 条')}
                  />
                )
              })}
            </>
          )
        }
        const sizes =
          id === 'sized'
            ? [...group(points, (p) => p.join(','))].map(([, ps]) => [...ps[0], ps.length])
            : points
        return (
          <>
            {axis}
            {sizes
              .filter((_, i) => i % Math.ceil(sizes.length / 3000) === 0)
              .map(([a, b, n], i) => (
                <circle
                  key={i}
                  cx={x(a)}
                  cy={y(b)}
                  r={n ? Math.min(Math.sqrt(n) * 6, 24) : 3.5}
                  fill={fill}
                  fillOpacity=".48"
                  {...tip(
                    m.label + ' ' + fmt(a),
                    other.label + ' ' + human(b),
                    ...(n ? [n + ' 条'] : []),
                  )}
                />
              ))}
          </>
        )
      }}
    </Plot>
  )
}
function Grid({ heads, body }) {
  const [page, set] = useState(0)
  const p = Math.min(page, Math.max(0, Math.ceil(body.length / 15) - 1))
  return (
    <div className="gridwrap">
      <table>
        <thead>
          <tr>
            {heads.map((v, i) => (
              <th key={i}>{v}</th>
            ))}
          </tr>
        </thead>
        <tbody>
          {body.slice(15 * p, 15 * (p + 1)).map((r, i) => (
            <tr key={i}>
              {r.map((v, j) => (
                <td key={j} title={typeof v === 'string' ? v : undefined}>
                  {v}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
      {body.length > 15 && (
        <div className="pages">
          <button onClick={() => set(p - 1)} disabled={!p}>
            上一页
          </button>
          {p + 1} / {Math.ceil(body.length / 15)}
          <button onClick={() => set(p + 1)} disabled={(p + 1) * 15 >= body.length}>
            下一页
          </button>
        </div>
      )}
    </div>
  )
}
function tables(m, t) {
  const { groups, w, fmt, agg, rows, data, dim, label, split } = m,
    id = w.id
  const cols = data.cols,
    nums = cols.filter((c) => c.type === 'number')
  if (id === 'details')
    return (
      <Grid
        heads={cols.map((c) => c.label)}
        body={rows.map((r) => r.map((v, i) => (v == null ? '—' : v + cols[i].suffix)))}
      />
    )
  if (id === 'quality')
    return (
      <Grid
        heads={['列名', '有效值', '缺失', '完整度']}
        body={cols.map((c) => {
          const n = rows.filter((r) => r[c.i] != null).length
          return [c.label, n, rows.length - n, pct(n / rows.length)]
        })}
      />
    )
  if (id === 'summary')
    return (
      <Grid
        heads={['指标', '最小值', '中位数', '均值', '最大值']}
        body={(nums.length ? nums : [m.m]).map((c) => [
          c.label,
          ...['min', 'median', 'mean', 'max'].map((op) => human(agg(rows, c, op))),
        ])}
      />
    )
  if (['pivot', 'heat'].includes(id)) {
    const items = limit(by(rows, w.split), 12, agg)
    const values = groups.map((g) => {
      const sub = new Map(by(g.rows, w.split).map((k) => [k.name, k.rows]))
      return items.map((p, j) =>
        agg(
          j === 11 && p.name.startsWith('其余 ')
            ? g.rows.filter((r) => !items.slice(0, 11).some((c) => c.name === keyOf(r, w.split)))
            : sub.get(p.name) || [],
        ),
      )
    })
    const max = stats(values.flat().map(Math.abs), 'max') || 1
    return (
      <Grid
        heads={[dim.label + ' / ' + split.label, ...items.map((c) => c.name)]}
        body={groups.map((g, j) => [
          g.name,
          ...values[j].map((v) =>
            id === 'heat' ? (
              <span
                className="heat"
                style={{
                  background:
                    'color-mix(in srgb, ' +
                    color(t, v < 0 ? 3 : 0) +
                    ' ' +
                    (Math.abs(v) / max) * 52 +
                    '%, transparent)',
                }}
              >
                {fmt(v)}
              </span>
            ) : (
              fmt(v)
            ),
          ),
        ])}
      />
    )
  }
  if (id === 'leaders')
    return (
      <div className="leaders">
        {groups.slice(0, 3).map((g, i) => (
          <div key={i}>
            <b style={{ color: color(t, i) }}>0{i + 1}</b>
            <span>{g.name}</span>
            <strong>{fmt(g.v)}</strong>
          </div>
        ))}
      </div>
    )
  const extra = nums.filter((c) => c.i !== m.m.i && !isStock(c.label)).slice(0, 2)
  const bar = id === 'dataBars',
    trend = id === 'trendTable',
    top =
      stats(
        groups.map((g) => Math.abs(g.v)),
        'max',
      ) || 1
  const sparkMap = trend
    ? m.series.slice(-30).map((s) => new Map(by(s.rows, w.dim).map((g) => [g.name, agg(g.rows)])))
    : []
  return (
    <Grid
      heads={[
        '排名',
        dim.label,
        label,
        ...(bar ? ['相对大小'] : trend ? ['趋势'] : extra.map((c) => c.label)),
      ]}
      body={groups.map((g, i) => [
        <span className={'place p' + i}>{String(i + 1).padStart(2, '0')}</span>,
        m.drill ? (
          <button className="drill-link" onClick={() => m.drill(g.name)}>
            {g.name}
          </button>
        ) : (
          g.name
        ),
        fmt(g.v),
        ...(bar
          ? [<i className="cellbar" style={{ width: (Math.abs(g.v) / top) * 100 + '%' }} />]
          : trend
            ? [<Spark t={t} fill={t.colors[0]} values={sparkMap.map((s) => s.get(g.name) ?? 0)} />]
            : extra.map((c) => human(agg(g.rows, c)) + c.suffix)),
      ])}
    />
  )
}
export function Viz({ m, t }) {
  const uid = useId().replace(/:/g, '')
  const { w, values } = m,
    id = w.id,
    def = chart[id]
  if (!m.rows.length || (!values.length && !['quality', 'details', 'summary'].includes(id)))
    return <Notice>当前范围没有有效数据</Notice>
  if (def.date && !m.series.length) return <Notice>没有有效日期</Notice>
  if (
    def.date &&
    m.series.length === 1 &&
    !['calendar', 'horizon', 'weekday', 'bars', 'stack', 'percent', 'combo', 'trendTable'].includes(id)
  )
    return <Notice>需要至少两个时间点，请扩大时间范围。</Notice>
  if (def.group === '业务') return business(m, t)
  if (def.group === '表格' || id === 'heat') return tables(m, t)
  if (def.group === '构成') return composition(m, t)
  if (def.group === '分布') return distribution(m, t)
  if (['calendar', 'weekday', 'horizon'].includes(id)) return calendar(m, t)
  if (def.date) return timeline({ ...m, uid }, t)
  if (['radar', 'radial', 'polar'].includes(id)) return polar(m, t)
  if (['rank', 'lollipop', 'dot', 'diverge', 'bullet', 'dumbbell'].includes(id)) return horizontal(m, t)
  return columns(m, t)
}

function business(m, t) {
  const { rows, w, m: field, dim, split, other, agg, fmt, series, groups } = m,
    id = w.id
  if (id === 'matrix') {
    const cols = m.data.cols.filter((c) => c.type === 'number').slice(0, 10)
    const correlate = (a, b) => {
      const rs = rows.filter((r) => r[a.i] != null && r[b.i] != null)
      const u = stats(
          rs.map((r) => r[a.i]),
          'mean',
        ),
        v = stats(
          rs.map((r) => r[b.i]),
          'mean',
        )
      const dev = Math.sqrt(
        sum(rs.map((r) => (r[a.i] - u) ** 2)) * sum(rs.map((r) => (r[b.i] - v) ** 2)),
      )
      return dev ? sum(rs.map((r) => (r[a.i] - u) * (r[b.i] - v))) / dev : null
    }
    return (
      <Grid
        heads={['Pearson', ...cols.map((c) => c.label)]}
        body={cols.map((a) => [
          a.label,
          ...cols.map((b) => {
            const r = correlate(a, b)
            return (
              <span
                className="heat"
                style={{
                  background:
                    'color-mix(in srgb, ' +
                    color(t, r < 0 ? 3 : 0) +
                    ' ' +
                    Math.abs(r) * 50 +
                    '%, transparent)',
                }}
              >
                {human(r, 3)}
              </span>
            )
          }),
        ])}
      />
    )
  }
  if (id === 'boxby') {
    const items = groups.slice(0, 7)
    return (
      <Plot>
        {(W, H) => {
          const x = scaleLinear()
            .domain(extent(m.values))
            .range([W * 0.28, W - 12])
          return items.map((g, j) => {
            const v = m.vals(g.rows),
              qs = [0, 0.25, 0.5, 0.75, 1].map((q) => quantile(v, q)),
              [a, b, c, d, e] = qs.map(x)
            return (
              <g
                key={j}
                transform={'translate(0,' + (H * (j + 0.5)) / items.length + ')'}
                {...tip(g.name, qs.map(fmt).join(' / '))}
              >
                <text y="4">{cn(g.name, 6)}</text>
                <line x1={a} x2={e} stroke={t.colors[0]} />
                <rect x={b} width={d - b} y="-9" height="18" fill={t.colors[1]} rx="2" />
                <path d={'M' + c + ' -11v22'} stroke={t.ink} strokeWidth="2" />
              </g>
            )
          })
        }}
      </Plot>
    )
  }
  if (id === 'small') {
    const sets = series.map((p) => new Map(by(p.rows, w.dim).map((g) => [g.name, agg(g.rows)])))
    return (
      <div className="small-multiples">
        {groups.slice(0, 6).map((g, i) => (
          <div key={i} {...tip(g.name, fmt(g.v))}>
            <span>{cn(g.name, 10)}</span>
            <Spark t={t} fill={color(t, i)} values={sets.map((map) => map.get(g.name) ?? 0)} />
          </div>
        ))}
      </div>
    )
  }
  if (id === 'funnel') {
    const stages = w.stages?.length
      ? w.stages.map((i) => ({ name: m.data.cols[i].label, v: agg(rows, m.data.cols[i], 'sum') }))
      : by(rows, w.dim).map((g) => ({ ...g, v: agg(g.rows) }))
    if (stages.length > 10 || stages.some((g) => g.v < 0 || g.v == null))
      return <Notice>请选择最多十个阶段的非负数据。</Notice>
    const max =
      stats(
        stages.map((g) => g.v),
        'max',
      ) || 1
    return (
      <>
        {!w.stages?.length && <p className="axisnote">按{dim.label}首次出现的顺序</p>}
        <Plot>
          {(W, H) =>
            stages.map(({ name, v }, i) => {
              const h = H / stages.length,
                a = (v / max) * W * 0.24,
                b = ((stages[i + 1]?.v ?? v) / max) * W * 0.24,
                middle = W * 0.48,
                y = h * i
              return (
                <g key={i} {...tip(name, fmt(v))}>
                  <text y={y + h * 0.54}>{cn(name, 6)}</text>
                  <polygon
                    points={[
                      [middle - a, y],
                      [middle + a, y],
                      [middle + b, y + h - 3],
                      [middle - b, y + h - 3],
                    ]
                      .map((p) => p.join(','))
                      .join(' ')}
                    fill={color(t, i)}
                  />
                  <text x={W - 1} y={y + h * 0.54} textAnchor="end">
                    {w.stages?.length ? human(v) : fmt(v)}
                  </text>
                </g>
              )
            })
          }
        </Plot>
      </>
    )
  }
  if (id === 'flow') {
    if (m.values.some((v) => v < 0) || !['sum', 'count'].includes(w.op) || !(m.v > 0))
      return <Notice>桑基图需要可相加的非负数。</Notice>
    const left = limit(groups, 6, agg),
      right = limit(
        by(rows, w.split)
          .map((g) => ({ ...g, v: agg(g.rows) ?? 0 }))
          .sort((a, b) => b.v - a.v),
        6,
        agg,
      )
    const indices = new Map()
    right.forEach((g, i) => g.rows.forEach((r) => indices.set(r, i)))
    const vals = left.map((g) =>
      right.map((_, i) => agg(g.rows.filter((r) => indices.get(r) === i)) ?? 0),
    )
    return (
      <Plot>
        {(W, H) => {
          const x = W * 0.22,
            X = W - x,
            scale = (H - 14 * (Math.max(left.length, right.length) - 1)) / m.v
          const offsets = (groups) =>
            groups.map((_, i) => 14 * i + sum(groups.slice(0, i).map((g) => g.v)) * scale)
          const l = offsets(left),
            r = offsets(right)
          return (
            <>
              {vals.flatMap((row, j) =>
                row.map((v, i) => {
                  if (!v) return null
                  const y = l[j] + (sum(row.slice(0, i)) + v / 2) * scale,
                    Y = r[i] + (sum(vals.slice(0, j).map((row) => row[i])) + v / 2) * scale
                  return (
                    <path
                      key={j + '-' + i}
                      d={
                        'M' +
                        x +
                        ',' +
                        y +
                        'C' +
                        W / 2 +
                        ',' +
                        y +
                        ' ' +
                        W / 2 +
                        ',' +
                        Y +
                        ' ' +
                        X +
                        ',' +
                        Y
                      }
                      stroke={color(t, j)}
                      strokeWidth={v * scale}
                      strokeOpacity=".45"
                      fill="none"
                      {...tip(left[j].name + ' → ' + right[i].name, fmt(v))}
                    />
                  )
                }),
              )}
              {[left, right].map((side, k) =>
                side.map((g, i) => {
                  const y = k ? r[i] : l[i],
                    h = g.v * scale
                  return (
                    <g key={k + '-' + i} {...tip(g.name, fmt(g.v))}>
                      <rect x={k ? X : x - 6} y={y} width="6" height={h} fill={color(t, i)} />
                      <text
                        x={k ? X + 10 : x - 10}
                        y={Math.max(11, Math.min(H - 3, y + h / 2 + 4))}
                        textAnchor={k ? 'start' : 'end'}
                      >
                        {cn(g.name, Math.max(2, Math.floor((x - 12) / 12)))}
                      </text>
                    </g>
                  )
                }),
              )}
            </>
          )
        }}
      </Plot>
    )
  }
  const ratio = (rs) => {
    const valid = rs.filter((r) => r[other.i] != null && r[field.i] != null)
    const base = sum(valid.map((r) => r[other.i]))
    return base > 0 ? sum(valid.map((r) => r[field.i])) / base : null
  }
  const v = ratio(rows)
  if (
    (id === 'gauge' || id === 'goal') &&
    (field.prefix !== other.prefix || field.suffix !== other.suffix)
  )
    return <Notice>请选择两个相同单位的指标。</Notice>
  if (v == null || v < 0) return <Notice>请选择同一行有数值、分母合计为正的两列。</Notice>
  if (id === 'ratioLine') {
    const points = series.map((g) => ({ ...g, v: ratio(g.rows) })).filter((g) => g.v != null)
    if (points.length < 2) return <Notice>需要至少两个有效时间点。</Notice>
    return timeline({ ...m, w: { ...w, id: 'line' }, series: points, fmt: (n) => human(n, 4) }, t)
  }
  if (id === 'ratio')
    return horizontal(
      {
        ...m,
        groups: groups
          .map((g) => ({ ...g, v: ratio(g.rows) }))
          .filter((g) => g.v != null)
          .sort((a, b) => b.v - a.v),
        w: { ...w, id: 'rank' },
        fmt: (n) => human(n, 4),
      },
      t,
    )
  const fraction = Math.min(1, v)
  if (id === 'goal')
    return (
      <div className="goal">
        <strong>{pct(v)}</strong>
        <div>
          <i style={{ width: fraction * 100 + '%' }} />
        </div>
        <span>实际 / 目标</span>
      </div>
    )
  return (
    <div className="gauge">
      <svg viewBox="-105 -108 210 125">
        <path
          d={arc()({
            innerRadius: 77,
            outerRadius: 98,
            startAngle: -Math.PI / 2,
            endAngle: Math.PI / 2,
          })}
          fill="var(--rule)"
        />
        <path
          d={arc()({
            innerRadius: 77,
            outerRadius: 98,
            startAngle: -Math.PI / 2,
            endAngle: Math.PI * (fraction - 0.5),
          })}
          fill="var(--a)"
        />
        <text textAnchor="middle" y="-5" fontSize="25" fill={t.ink} fontWeight="600">
          {pct(v)}
        </text>
      </svg>
      <span>两列求和后相除，满刻度 100%</span>
    </div>
  )
}
