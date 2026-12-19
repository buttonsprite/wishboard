import React from 'react'
import { formula, human, model } from './data'
import { analyze, fields, paths, displayWidget, metricInfo } from './insights'
import { Modal } from './Dialogs'

export function reading(state, sel) {
  const { spec, data, filter } = state
  const insights = analyze(state, sel)
  const dims = fields(data, spec, sel)
  const fixed = paths(data, spec, filter)
  const locked = Object.keys(fixed).map((key) => data.cols.find((c) => c.label === key)?.i)
  const widgets = []
  for (const w of spec.widgets) {
    let shown = displayWidget(w, dims, locked)
    if (!shown) continue
    if (
      locked.length &&
      ['bar', 'rank', 'dot', 'lollipop', 'bullet'].includes(shown.id) &&
      widgets.some(
        (v) =>
          v.dim === shown.dim &&
          v.m === shown.m &&
          ['bar', 'rank', 'dot', 'lollipop', 'bullet'].includes(v.id),
      )
    ) {
      if (dims[1]) shown = { ...shown, dim: dims[1].i, title: undefined }
      else if (sel.date >= 0 && sel.period !== 1) shown = { ...shown, id: 'line', title: undefined }
      else continue
    }
    if (shown.id === 'details' && widgets.some((v) => v.id === 'details')) continue
    widgets.push(shown)
  }
  if (locked.length && !dims.length && !widgets.some((w) => w.id === 'details'))
    widgets.push({ ...spec.widgets[0], id: 'details', title: undefined, span: 12 })
  return { insights, dims, widgets }
}

export function Lead({ insights: r, spec, remove }) {
  const { metric, range, attention, facts } = r
  const risk = metric.notes.filter((n) => !r.headline.includes(n))
  const mainFact = facts.length ? facts.at(-1) : ''
  const scope = Object.entries(spec.where || {})
  return (
    <div className="reading" aria-live="polite">
      <div className="period-line">
        {scope.map(([key, v]) => (
          <button key={key} onClick={() => remove(key)} aria-label={'取消筛选' + key + v}>
            {v} ×
          </button>
        ))}
        {range ? (
          <span>
            {range.current.join(' 至 ')}
            {range.prior && metric.coverage.comparable ? '　对比 ' + range.prior.join(' 至 ') : ''}
          </span>
        ) : null}
      </div>
      <p>
        {r.headline}
        {mainFact}
      </p>
      {attention && <p className="caution">{attention.line}</p>}
      {risk.length > 0 && <p className="caution">{risk.join('')}</p>}
      {r.alerts.length > 0 && (
        <p className="caution">已达到 {r.alerts[0].threshold}% 的变动提醒阈值。</p>
      )}
    </div>
  )
}

export function Evidence({ data, sel, widget, close }) {
  const m = model(data, sel, widget),
    info = metricInfo(m)
  const clean = data.audit
  const row = (label, text) => (
    <div>
      <dt>{label}</dt>
      <dd>{text}</dd>
    </div>
  )
  return (
    <Modal title={m.label} close={close}>
      <div className="proof">
        <strong>{info.formatted}</strong>
        <dl>
          {row('计算方式', formula(data, widget))}
          {row(
            '数据来源',
            [
              data.sample
                ? '模拟数据'
                : data.sources
                  ? data.sources.length + ' 份表格，最近为 ' + data.file
                  : data.file,
              data.name,
            ]
              .filter(Boolean)
              .join(' · '),
          )}
          {row('有效记录', human(info.valid) + ' / ' + human(m.rows.length) + ' 行')}
          {sel.bounds && row('本期', sel.bounds.current.join(' 至 '))}
          {sel.bounds?.prior &&
            row(
              '比较期',
              sel.bounds.prior.join(' 至 ') + (info.previous != null ? ' · ' + info.previousText : ''),
            )}
          {clean &&
            Boolean(clean.totals || clean.duplicates) &&
            row(
              '全表清洗',
              [
                clean.totals && !data.options?.keepTotals ? '已排除 ' + clean.totals + ' 行汇总' : '',
                clean.duplicates
                  ? (data.options?.dedupe ? '已去除 ' : '保留了 ') + clean.duplicates + ' 行重复记录'
                  : '',
              ]
                .filter(Boolean)
                .join('，') || '保留汇总行',
            )}
        </dl>
        {info.notes.map((n) => (
          <p key={n}>{n}</p>
        ))}
      </div>
    </Modal>
  )
}
