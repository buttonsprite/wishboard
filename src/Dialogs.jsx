import React, { useEffect, useRef, useState } from 'react'
import {
  Check,
  X,
  FileSpreadsheet,
  Upload,
  RefreshCw,
  ChevronRight,
  ArrowDownToLine,
  Copy,
  FolderSync,
  Terminal,
  Database,
  Table2,
  Cloud,
  ArrowRight,
} from 'lucide-react'
import { audiences, themes, chart } from './catalog'
import { human, profile, defaultSpec, compatible, model, select, titleFor } from './data'
import { prepare, csv } from './import'
import { save } from './io'
import { githubReports, sheetReports } from './summaries'
import { Select, Thumbnail, Configure } from './Palette'
import { Metric, Viz } from './viz'
import { themeStyle } from './Palette'

export function Modal({ title, close, children, wide }) {
  const ref = useRef()
  useEffect(() => {
    const el = ref.current
    el.showModal()
    return () => el.close()
  }, [])
  return (
    <dialog
      ref={ref}
      onCancel={close}
      onClick={(e) => {
        if (e.target === ref.current) close()
      }}
      className={wide ? 'wide' : ''}
    >
      <div className="dialog-body">
        <header>
          <h2>{title}</h2>
          <button className="icon" aria-label="关闭" onClick={close}>
            <X />
          </button>
        </header>
        {children}
      </div>
    </dialog>
  )
}
export function Audit({ data }) {
  const { audit: a, rows, cols, options } = data
  return (
    <div className="audit">
      <strong>
        {human(rows.length)} 行明细 · {cols.length} 列
      </strong>
      <p>
        {[
          a.blank ? '已跳过 ' + a.blank + ' 个空行' : '',
          a.headers ? '已跳过 ' + a.headers + ' 个重复表头' : '',
          a.totals ? (options.keepTotals ? '已保留 ' : '已排除 ') + a.totals + ' 个汇总行' : '',
          a.duplicates ? (options.dedupe ? '已删除 ' : '已保留 ') + a.duplicates + ' 个重复行' : '',
          a.missing ? a.missing + ' 个空值' : '',
          a.invalid ? a.invalid + ' 个无效值按空值处理' : '',
          a.formula ? a.formula + ' 个公式缺少有效结果，请在 Excel 重算后保存' : '',
        ]
          .filter(Boolean)
          .join('，') || '未发现空值、汇总行或重复行'}
      </p>
    </div>
  )
}
export function DataPanel({ data, spec, update, open, upload, changeAudience }) {
  const { dims, dates } = profile(data)
  return (
    <div className="scroll data-panel">
      <h3>
        <FileSpreadsheet />
        {data.file}
      </h3>
      <Audit data={data} />
      <button className="rowbtn" onClick={() => open('detail')}>
        查看字段和计算方式
        <ChevronRight />
      </button>
      <div className="field">
        <span>给谁看</span>
        <Select label="给谁看" value={spec.audience} items={audiences} onChange={changeAudience} />
      </div>
      <div className="field">
        <span>筛选条件</span>
        <Select
          label="筛选条件"
          value={spec.filter}
          items={dims.map((c) => [c.i, c.label])}
          onChange={(v) => update({ filter: +v })}
        />
      </div>
      {dates.length > 0 && (
        <div className="field">
          <span>时间字段</span>
          <Select
            label="时间字段"
            value={spec.date}
            items={dates.map((c) => [c.i, c.label])}
            onChange={(v) => update({ date: +v })}
          />
        </div>
      )}
      <div className="data-tools">
        <button className="rowbtn" onClick={upload}>
          <RefreshCw />
          换表更新
          <ChevronRight />
        </button>
        <button className="rowbtn" onClick={() => open('sync')}>
          <FolderSync />
          自动更新
          <ChevronRight />
        </button>
        <button
          className="rowbtn"
          onClick={() => save('整理后-' + spec.title + '.csv', csv(data), 'text/csv')}
        >
          <ArrowDownToLine />
          下载整理后的表格
        </button>
      </div>
    </div>
  )
}
export function Fields({ data }) {
  return (
    <>
      <Audit data={data} />
      <div className="reviewgrid">
        <table>
          <thead>
            <tr>
              <th>字段</th>
              <th>类型</th>
              <th>默认计算</th>
              <th>空值 / 无效</th>
            </tr>
          </thead>
          <tbody>
            {data.cols.map((c) => (
              <tr key={c.i}>
                <td>{c.label}</td>
                <td>{{ number: '数值', date: '日期', text: '分类' }[c.type]}</td>
                <td>{c.type === 'number' ? (c.op === 'mean' ? '简单平均' : '求和') : '—'}</td>
                <td>
                  {c.empty} / {c.invalid}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <p className="muted">空值不参与计算。百分比默认取简单平均。可在单个组件中调整计算方式。</p>
    </>
  )
}
export function Wizard({ demo = false, tables, old, finish, close }) {
  const cleaning = {
    dedupe: old.data.options?.dedupe || false,
    keepTotals: old.data.options?.keepTotals || false,
  }
  const [sheet, choose] = useState(
      Math.max(
        0,
        tables.findIndex((t) => t.name === old.data.name),
      ),
    ),
    [opts, setOpts] = useState(cleaning),
    [aud, chooseAud] = useState('overview'),
    [theme, chooseTheme] = useState(old.spec.theme),
    [step, go] = useState(demo ? 1 : 0)
  const table = tables[sheet]
  const { data, error } = React.useMemo(() => {
    try {
      return { data: demo ? old.data : prepare(table, opts) }
    } catch (e) {
      return { error: e.message }
    }
  }, [demo, old.data, table, opts])
  let reuse, reason
  if (data && !old.data.sample)
    try {
      reuse = compatible(old.data, data, old.spec)
    } catch (e) {
      reason = e.message
    }
  const modes = audiences
  const [focus, pick] = useState('')
  const metrics = data ? profile(data).numeric : []
  const metric = metrics.find((c) => c.label === focus) || metrics[0]
  return (
    <Modal title={['确认表格', '这份看板给谁看？', '喜欢哪种风格？'][step]} close={close} wide>
      {step === 0 ? (
        <>
          <div className="filename">
            <FileSpreadsheet />
            {table.file}
          </div>
          <div className="inline">
            {tables.length > 1 && (
              <Select
                label="工作表"
                items={tables.map((t, i) => [i, t.name])}
                value={sheet}
                onChange={(v) => {
                  choose(+v)
                  setOpts(cleaning)
                }}
              />
            )}
            <Select
              label="表头"
              value={opts.header ?? data?.audit.header ?? 1}
              items={table.grid.slice(0, 30).map((_, i) => [i + 1, '第 ' + (i + 1) + ' 行是表头'])}
              onChange={(v) => setOpts({ ...opts, header: +v })}
            />
          </div>
          <div className="reviewgrid">
            <table>
              <tbody>
                {table.grid
                  .slice(
                    (opts.header ?? data?.audit.header ?? 1) - 1,
                    (opts.header ?? data?.audit.header ?? 1) + 4,
                  )
                  .map((r, i) => (
                    <tr key={i}>
                      {Array.from(r, (v, j) => (i === 0 ? <th key={j}>{v}</th> : <td key={j}>{v}</td>))}
                    </tr>
                  ))}
              </tbody>
            </table>
          </div>
          {data && <Audit data={data} />}
          {error && <p className="error">{error}</p>}
          {(data?.audit.duplicates > 0 || opts.dedupe) && (
            <label className="toggle">
              <input
                type="checkbox"
                checked={!!opts.dedupe}
                onChange={(e) => setOpts({ ...opts, dedupe: e.target.checked })}
              />
              只保留完全相同行中的第一行
            </label>
          )}
          {(data?.audit.totals > 0 || error || opts.keepTotals) && (
            <label className="toggle">
              <input
                type="checkbox"
                checked={!!opts.keepTotals}
                onChange={(e) => setOpts({ ...opts, keepTotals: e.target.checked })}
              />
              保留合计和小计行
            </label>
          )}
          {reason && <p className="muted">{reason}</p>}
        </>
      ) : step === 1 ? (
        <>
          <div className="audiences">
            {modes.map(([id, name, desc]) => (
              <button key={id} onClick={() => chooseAud(id)} aria-pressed={aud === id}>
                <b>{name}</b>
                <span>{desc}</span>
                {aud === id && <Check />}
              </button>
            ))}
          </div>
          {metrics.length > 1 && (
            <div className="field">
              <span>最关心什么</span>
              <Select
                label="最关心什么"
                items={metrics.map((c) => [c.label, c.label])}
                value={metric.label}
                onChange={pick}
              />
            </div>
          )}
        </>
      ) : (
        <div className="thumbs chooser">
          {themes.map((t) => (
            <Thumbnail key={t.id} t={t} selected={theme === t.id} onClick={() => chooseTheme(t.id)} />
          ))}
        </div>
      )}
      <footer>
        {step > (demo ? 1 : 0) && (
          <button className="btn" onClick={() => go(step - 1)}>
            上一步
          </button>
        )}
        {step === 0 && reuse ? (
          <>
            <button className="btn" onClick={() => go(1)}>
              重新选版式
            </button>
            <button className="btn primary" onClick={() => finish(data, reuse)}>
              沿用当前看板
            </button>
          </>
        ) : (
          <button
            className="btn primary"
            disabled={!data}
            onClick={() =>
              step < 2 ? go(step + 1) : finish(data, defaultSpec(data, aud, theme, metric?.i))
            }
          >
            {step === 2 ? '生成看板' : '下一步'}
            <ArrowRight />
          </button>
        )}
      </footer>
    </Modal>
  )
}
export function Edit({ draft, apply, close, spec, data, t, remove, move }) {
  const [w, change] = useState(draft.w),
    existing = draft.index !== undefined
  const m = React.useMemo(() => model(data, select(data, spec), w), [data, spec, w])
  return (
    <Modal title={existing ? '调整组件' : '添加组件'} close={close}>
      <div className={'mini-board board ' + t.style} style={themeStyle(t)}>
        <section className={'widget ' + (chart[w.id].metric ? 'metric' : '')}>
          <h3>{titleFor(m)}</h3>
          {chart[w.id].metric ? <Metric m={m} t={t} index={0} /> : <Viz m={m} t={t} />}
        </section>
      </div>
      <Configure data={data} spec={spec} values={w} change={change} />
      <footer>
        {existing && (
          <>
            <button className="text-danger" onClick={remove}>
              移除
            </button>
            <button className="btn" disabled={!draft.index} onClick={() => move(-1)}>
              前移
            </button>
            <button
              className="btn"
              disabled={draft.index === spec.widgets.length - 1}
              onClick={() => move(1)}
            >
              后移
            </button>
          </>
        )}
        <button className="btn primary" onClick={() => apply(w)}>
          {existing ? '完成' : '添加到看板'}
        </button>
      </footer>
    </Modal>
  )
}
const sync = [
  [
    FolderSync,
    '本地文件夹',
    '把新表放进固定文件夹。',
    '单独建一个文件夹，只放同一格式的 Excel 或 CSV。新文件的列名和单位保持一致。',
    '监视我指定的文件夹，每次使用最近修改的表，保留旧表原件和当前看板版式。',
  ],
  [
    Terminal,
    'GitHub CLI',
    '选公开仓库概览，或查看自己的流量和下载。',
    '选择自己的 GitHub 账号。安装 GitHub CLI 后，在终端运行 gh auth login，用浏览器完成授权。',
    '先检查 gh、Node.js 和登录状态。让我选公开仓库的 Star 和 Fork，或我本人项目的流量和下载复盘。后者用 scripts/report.mjs --github，先选数据视图和汇报格式，授权后才安排定时任务。',
  ],
  [
    Cloud,
    '在线表格',
    '读取已授权的表格。',
    '在电脑上打开已有的飞书或 Google Sheets 连接器，选中要用的表。没有连接器时，先下载 CSV。',
    '检查现有的表格连接器或 CLI，让我选择表和工作表。仅在已有读取权限时，定期将所选列导出成固定 CSV 供 watch 使用。缺权限时教我手动导出，无需公开链接。',
  ],
  [
    Database,
    'SQLite',
    '从本机表或视图读取。',
    '选择一个数据库文件和一张表。建议先准备只含所需列的视图。',
    '检查 sqlite3 是否支持 -readonly -json，让我选择本地数据库和表名。用 --sqlite 和 --table 以只读方式每 60 分钟刷新。',
  ],
]
export function Sync() {
  const [i, set] = useState(0),
    [copied, copy] = useState(false)
  const text =
    '请用 Wishboard 的 SKILL.md 帮我设置看板自动更新。' +
    sync[i][4] +
    ' 先让我选择数据源、频率和输出位置，再试跑一次并核对行数。只通过本机授权，不要在聊天里索取密码。告诉我如何启动、验证和停止。'
  return (
    <>
      <div className="sync-options">
        {sync.map(([Icon, name], k) => (
          <button
            key={k}
            aria-pressed={k === i}
            onClick={() => {
              set(k)
              copy(false)
            }}
          >
            <Icon />
            {name}
          </button>
        ))}
      </div>
      <h3>{sync[i][2]}</h3>
      <ol className="steps">
        <li>{sync[i][3]}</li>
        <li>把下面这段话交给能访问 Wishboard 的本地 agent，按提示选择数据源和保存位置。</li>
        <li>
          {i === 1
            ? '先核对项目和日期。需要定时更新时，让 agent 确认运行时间和停止方法。'
            : '保持终端运行。刷新看板网页，核对更新时间和行数。按 Ctrl + C 停止。'}
        </li>
      </ol>
      <textarea readOnly value={text} onFocus={(e) => e.target.select()} />
      <footer>
        <button
          className="btn primary"
          onClick={async () => {
            try {
              await navigator.clipboard.writeText(text)
              copy(true)
            } catch {
              document.querySelector('textarea').select()
              copy(document.execCommand('copy'))
            }
          }}
        >
          {copied ? <Check /> : <Copy />}
          {copied ? '已复制' : '复制给 agent'}
        </button>
      </footer>
    </>
  )
}

function ReportBody({ text }) {
  const plain = (s) => s.replace(/\\([\\\x60*_[\]|<>~#])/g, '$1').replaceAll('**', '')
  return (
    <>
      {text.split('\n\n').map((block, i) => {
        if (block.startsWith('| ')) {
          const rows = block
            .split('\n')
            .filter((_, k) => k !== 1)
            .map((line) => line.slice(2, -2).split(' | ').map(plain))
          return (
            <div key={i} className="reviewgrid">
              <table>
                <thead>
                  <tr>
                    {rows[0].map((x, j) => (
                      <th key={j}>{x}</th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {rows.slice(1).map((r, k) => (
                    <tr key={k}>
                      {r.map((x, j) => (
                        <td key={j}>{x}</td>
                      ))}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )
        }
        if (/^##? /.test(block)) return <h3 key={i}>{plain(block.replace(/^##? /, ''))}</h3>
        if (block.startsWith('**') && block.endsWith('**'))
          return <strong key={i}>{plain(block)}</strong>
        return <p key={i}>{plain(block)}</p>
      })}
    </>
  )
}
export function Report({ state, close }) {
  const [periodical, choose] = useState(false),
    [feedback, say] = useState('')
  const reports = React.useMemo(
    () => (state.data.github ? githubReports(state) : sheetReports(state)),
    [state],
  )
  const text = periodical ? reports.weekly : reports.message
  const download = () =>
    save(
      state.spec.title.replace(/[\\/:?*"<>|]/g, '-') + (periodical ? '复盘.md' : '简报.txt'),
      text + '\n',
      periodical ? 'text/markdown;charset=utf-8' : 'text/plain;charset=utf-8',
    )
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(text)
      say('已复制')
    } catch {
      const el = document.createElement('textarea')
      el.value = text
      document.querySelector('dialog[open]').append(el)
      el.select()
      try {
        say(document.execCommand('copy') ? '已复制' : '请另存')
      } finally {
        el.remove()
      }
    }
  }
  return (
    <Modal title={state.data.github ? '全部项目汇报' : '数据汇报'} close={close} wide>
      <div className="gh-tabs">
        {['消息简报', '团队复盘'].map((s, j) => (
          <button
            key={j}
            aria-pressed={periodical === !!j}
            onClick={() => {
              choose(!!j)
              say('')
            }}
          >
            {s}
          </button>
        ))}
      </div>
      <div className="report-paper" key={String(periodical)}>
        {periodical ? <ReportBody text={text} /> : text.split('\n').map((v, i) => <p key={i}>{v}</p>)}
      </div>
      <footer>
        <button className="btn" onClick={download}>
          <ArrowDownToLine />
          {periodical ? '保存 Markdown' : '保存文本'}
        </button>
        <button className="btn primary" onClick={copy}>
          <Copy />
          {feedback || (periodical ? '复制 Markdown' : '复制简报')}
        </button>
      </footer>
    </Modal>
  )
}
