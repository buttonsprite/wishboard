import React, { useState } from 'react'
import { select, makeWidget, model } from './data'
import { Viz } from './viz'
export function GitIntro({ data, filter }) {
  const gh = data.github
  if (!gh) return null
  const row = data.rows.find((r) => r[0] === filter)
  const advice = gh.advice
  return (
    <div className="github-lead">
      <div>
        <strong>{row ? row[0] : advice.title}</strong>
        <p>
          {row
            ? (gh.week
                ? '前 7 天克隆 ' + row[7] + ' 次，后 7 天 ' + row[8] + ' 次。'
                : '共同统计期内克隆 ' + row[1] + ' 次。') +
              (row[2] == null
                ? '未发布 ZIP 附件。'
                : 'ZIP 累计下载 ' +
                  row[2] +
                  ' 次' +
                  (row[9] == null ? '。' : '，本次新增 ' + row[9] + ' 次。'))
            : advice.copy}
        </p>
      </div>
      <div className="github-stamp">
        <b>{gh.range} UTC</b>
        <span>Star 和 ZIP 截至 {gh.captured}</span>
      </div>
    </div>
  )
}
export function GitCompare({ m, t }) {
  const [tab, setTab] = useState(
    m.data.github.view === 'versions' ? 3 : m.data.github.view === 'trend' ? 1 : 0,
  )
  const [sort, setSort] = useState([1, -1])
  const selected = new Set(m.rows.map((r) => r[0]))
  const gh = m.data.github
  const order = (k) => setSort([k, sort[0] === k ? -sort[1] : -1])
  const rows = m.rows.slice().sort((a, b) => {
    const x = a[sort[0]],
      y = b[sort[0]]
    if (x == null) return y == null ? 0 : 1
    if (y == null) return -1
    return sort[1] * (typeof x === 'string' ? x.localeCompare(y, 'zh-CN') : x - y)
  })
  const cols = [
    [0, '项目'],
    [1, gh.count + ' 天克隆'],
    ...(gh.week
      ? [
          [7, '前 7 天'],
          [8, '后 7 天'],
        ]
      : []),
    [2, '累计 ZIP'],
    [9, 'ZIP 新增'],
    [3, '浏览'],
    [5, '独立访客'],
    [4, 'Star'],
  ]
  const series = gh.daily,
    span = tab === 1 ? 3 : 2
  const ts = {
    ...select(series, { date: 0, filter: 1, period: 0 }),
    current: series.rows.filter((r) => selected.has(r[1])),
  }
  const graph = makeWidget('multi', series, { m: span, dim: 1, op: 'sum' })
  const versions = gh.versions.filter((r) => selected.has(r[0]))
  return (
    <div className="gh-panel">
      <div className="gh-tabs">
        {['项目对比', '每天的克隆', '每天的浏览', '各版本下载'].map((x, i) => (
          <button key={i} aria-pressed={i === tab} onClick={() => setTab(i)}>
            {x}
          </button>
        ))}
      </div>
      {tab === 0 ? (
        <div className="gridwrap">
          <table className="gh-table">
            <thead>
              <tr>
                {cols.map(([i, label]) => (
                  <th
                    key={i}
                    aria-sort={sort[0] === i ? (sort[1] === -1 ? 'descending' : 'ascending') : 'none'}
                  >
                    <button onClick={() => order(i)}>
                      {label}
                      {i === sort[0] && <span>{sort[1] === -1 ? '↓' : '↑'}</span>}
                    </button>
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {rows.map((r) => (
                <tr key={r[0]}>
                  {cols.map(([i]) => (
                    <td key={i}>
                      {i === 0 ? (
                        <a
                          target="_blank"
                          rel="noreferrer"
                          href={
                            'https://github.com/' +
                            encodeURIComponent(gh.account) +
                            '/' +
                            encodeURIComponent(r[10])
                          }
                        >
                          {r[0]}
                        </a>
                      ) : r[i] == null ? (
                        <span className="gh-na">{i === 2 ? '无附件' : '—'}</span>
                      ) : i === 9 && r[i] > 0 ? (
                        '+' + r[i]
                      ) : (
                        r[i]
                      )}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : tab === 3 ? (
        versions.length ? (
          <div className="gridwrap">
            <table className="gh-table">
              <thead>
                <tr>
                  {['项目', 'Release', 'ZIP 附件数', '累计下载', '新增下载'].map((h) => (
                    <th key={h}>{h}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {versions.map((r) => (
                  <tr key={r[0] + r[1]}>
                    {r.map((x, i) => (
                      <td key={i}>
                        {i === 1 ? (
                          <a
                            target="_blank"
                            rel="noreferrer"
                            href={
                              'https://github.com/' +
                              encodeURIComponent(gh.account) +
                              '/' +
                              encodeURIComponent(rows.find((q) => q[0] === r[0])[10]) +
                              '/releases/tag/' +
                              encodeURIComponent(x)
                            }
                          >
                            {x}
                          </a>
                        ) : x == null ? (
                          '—'
                        ) : i === 4 && x > 0 ? (
                          '+' + x
                        ) : (
                          x
                        )}
                      </td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <div className="notice">该项目未发布 ZIP 附件。</div>
        )
      ) : (
        <Viz m={model(series, ts, graph)} t={t} />
      )}
      {tab === 0 || tab === 3 ? (
        <p className="gh-note">
          {gh.base
            ? 'ZIP 新增对比 ' + gh.base + ' 同一附件，无法比较时留空。'
            : '首期没有 ZIP 下载基准。'}
          {tab === 3 ? '统计公开 Release 中上传的 ZIP，包含案例包。' : '访客只在每个项目内去重。'}
          克隆和下载无法确认实际试用人数。
        </p>
      ) : (
        <p className="gh-note">日期按 UTC 统计，鼠标移到图上可查看当天次数。</p>
      )}
    </div>
  )
}
