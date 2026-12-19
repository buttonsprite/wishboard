import { analyze } from './insights.js'
import { select, human } from './data.js'
// A new document made from allowlisted scalar aggregates only. No board template,
// groups, row values, title, source file, filter values, or executable payload.
const esc = (s) =>
  String(s).replace(
    /[&<>"']/g,
    (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c],
  )
export function shareHTML(state, heading) {
  const { data, spec, filter } = state
  if (data.github) throw Error('项目运营看板请使用专用汇报。')
  const sel = select(data, spec, filter)
  const { metric, dates, range } = analyze(state, sel)

  const current = esc(metric.formatted)
  const signed =
    metric.rate == null
      ? ''
      : metric.rate === 0
        ? '持平'
        : (metric.rate > 0 ? '增长 ' : '下降 ') + human(Math.abs(metric.rate) * 100, 1) + '%'
  const period =
    metric.previous != null ? esc(range.prior.join(' 至 ')) + '　' + esc(metric.previousText) : ''
  const max = Math.max(Math.abs(metric.value || 0), Math.abs(metric.previous || 0), 1)
  const bar = (n) => '<div><i style="width:' + Math.min(100, (100 * Math.abs(n)) / max) + '%"></i></div>'
  const title = esc(heading ? heading + ' · ' + metric.label : metric.label)
  const filtered = filter || Object.keys(spec.where || {}).length
  return `<!doctype html><html lang="zh-CN"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta http-equiv="Content-Security-Policy" content="default-src 'none'; style-src 'unsafe-inline'; base-uri 'none'"><title>${title} · 汇总</title><style>
 body{margin:0;background:#f6f7f4;color:#142d26;font:17px/1.6 system-ui,sans-serif;font-variant-numeric:tabular-nums}main{max-width:680px;margin:7vh auto;padding:clamp(22px,6vw,64px);background:white;border-top:5px solid #195e47;overflow-wrap:anywhere}h1{font-size:22px;margin:10px 0}strong{font-size:clamp(38px,8vw,72px);line-height:1.35;letter-spacing:-.04em}b{display:block;margin:0 0 30px}p,footer,small{font-size:15px;color:#50645c}div{height:12px;margin:9px 0 20px;background:#f0f2ed}i{display:block;height:100%;background:#237357}div+section i{background:#97a99e}footer{padding-top:18px;border-top:1px solid #dde2dc;margin-top:32px}</style></head><body><main><small>${data.sample ? '模拟数据 · ' : ''}${filtered ? '已筛选 · ' : ''}${esc(dates)} · ${human(sel.current.length)} 行</small><h1>${title}</h1><strong>${current}</strong><b>${signed}</b>
 ${period && metric.value != null && Math.min(metric.value, metric.previous) >= 0 ? '本期　' + current + bar(metric.value) + '<section>' + period + bar(metric.previous) + '</section>' : period}
 ${metric.notes.map((s) => '<p>' + esc(s) + '</p>').join('')}<footer>${esc(metric.formula)}</footer></main>
</body></html>`
}
