import React, { useEffect, useState, useRef, useMemo } from 'react'
import { createRoot } from 'react-dom/client'
import {
  Palette,
  Blocks,
  Database,
  ChevronDown,
  Sheet,
  Undo2,
  Redo2,
  Eye,
  Download,
  Upload,
  CalendarDays,
  Ellipsis,
  PenLine,
  FileCode2,
  FileJson,
  FileSpreadsheet,
  RefreshCw,
  Plus,
  X,
  SlidersHorizontal,
  ArrowLeft,
  Check,
  Printer,
  FolderSync,
} from 'lucide-react'
import { themes, chart } from './catalog'
import { readTables, csv } from './import'
import {
  sample,
  select,
  model,
  titleFor,
  makeWidget,
  defaultSpec,
  profile,
  human,
  iso,
  restyle,
} from './data'
import { save, snapshot, embed } from './io'
import { Gallery, Select, themeStyle } from './Palette'
import { Viz, Metric } from './viz'
import { Wizard, DataPanel, Fields, Edit, Sync, Modal, Report } from './Dialogs'
import { Explorer } from './Explorer'
import wordmark from '../assets/brand/wordmark.svg?inline'
import Comparison from './Comparison'
import { demoPreview } from './choices'
import { TemplateGallery } from './TemplateGallery'
import './style.css'
import { reading, Lead, Evidence } from './Reading'
import { shareHTML } from './share'
import { fixFocus } from './insights'
import { GitIntro, GitCompare } from './GitHub'
import './github.css'

function Logo() {
  return (
    <div className="logo">
      <img src={wordmark} alt="Wishboard" width="160" height="43" />
    </div>
  )
}
function Widget({ w, index, data, t, sel, edit, unit, preview, drill, evidence }) {
  if (w.daily && data.github) {
    const names = new Set(sel.current.map((row) => row[0]))
    const daily = data.github.daily
    const window = select(daily, { date: 0, filter: 1, period: 0 })
    window.current = window.current.filter((row) => names.has(row[1]))
    return (
      <Widget
        w={{ ...w, daily: false }}
        index={index}
        data={daily}
        t={t}
        sel={window}
        preview
        unit={unit}
      />
    )
  }
  return <DataWidget {...{ w, index, data, t, sel, edit, unit, preview, drill, evidence }} />
}
function DataWidget({ w, index, data, t, sel, edit, unit, preview, drill, evidence }) {
  const m = useMemo(() => model(data, sel, w), [data, sel, w])
  const def = chart[w.id],
    title = titleFor(m)
  if (data.github && w.id === 'details' && w.comparison)
    return (
      <section aria-label="项目明细" className="widget gh-detail" style={{ '--span': w.span }}>
        {!preview && edit && (
          <button className="icon more" aria-label="调整明细" onClick={edit}>
            <Ellipsis />
          </button>
        )}
        <GitCompare m={m} t={t} />
      </section>
    )
  if (data.github && !m.values.length && [2, 9].includes(w.m)) {
    const none = m.rows.every((r) => r[2] == null)
    return (
      <section
        aria-label={title}
        className={'widget gh-none ' + (def.metric ? 'metric' : '')}
        style={{ '--span': w.span }}
      >
        <div className="widgethead">
          <h3>{title}</h3>
          {!preview && edit && (
            <button className="icon more" aria-label={'调整' + title} onClick={edit}>
              <Ellipsis />
            </button>
          )}
        </div>
        {def.metric ? (
          <div className="big">{none ? '无附件' : '无基准'}</div>
        ) : (
          <div className="notice">{none ? '该项目未发布 ZIP 附件' : '缺少可比基准'}</div>
        )}
      </section>
    )
  }
  const canGroup = !!unit && def.date && !['rolling', 'calendar', 'weekday', 'horizon'].includes(w.id)
  const alt = def.two && w.id !== 'matrix' ? m.label + ' / ' + m.other.label : ''
  return (
    <section
      className={'widget ' + (def.metric ? 'metric ' : '') + 'type-' + w.id}
      style={{ '--span': w.span }}
      aria-label={title}
    >
      <div className="widgethead">
        <h3 title={title}>{title}</h3>
        {canGroup && (
          <Select
            label="时间粒度"
            value={w.unit}
            onChange={unit}
            items={[
              ['day', '按日'],
              ['week', '按周'],
              ['month', '按月'],
            ]}
          />
        )}
        {!preview && (
          <button className="icon more" aria-label={'调整' + title} title="调整组件" onClick={edit}>
            <Ellipsis />
          </button>
        )}
      </div>
      {def.metric ? (
        <Metric m={m} index={index} t={t} evidence={evidence} />
      ) : (
        <>
          {alt && def.two && <div className="axisnote">{alt}</div>}
          <Viz m={drill ? { ...m, drill } : m} t={t} />
        </>
      )}
    </section>
  )
}
function initial() {
  const init = JSON.parse(document.getElementById('wish-data').textContent)
  if (init?.spec) return init
  const params = new URLSearchParams(location.search)
  if (params.has('sample')) {
    const topic = params.get('sample')
    try {
      const stage = demoPreview(topic, params.get('choice'), params.get('format'))
      if (stage) return stage
    } catch {
      const preview = demoPreview(topic)
      if (preview) return preview
    }
  }
  const data = sample()
  return { data, spec: defaultSpec(data), filter: '', gallery: init?.gallery }
}
const init = initial()
if (init.spec && !init.data.github && !init.choices) fixFocus(init.spec)
// An exported dashboard always takes precedence over the public design library.
const isTemplatePicker = !init.preview && !!init.data.sample && location.hash !== '#editor'
const tabs = [
  [Palette, '风格'],
  [Blocks, '组件'],
  [Database, '数据'],
]
function App() {
  const [history, record] = useState({ back: [], now: init, next: [] })
  const { now, back, next } = history,
    { data, spec, filter = '' } = now
  const [preview, setPreview] = useState(!!init.preview),
    [tab, setTab] = useState(0),
    [drawer, setDrawer] = useState(false)
  const [dialog, open] = useState(''),
    [menu, popup] = useState(''),
    [toast, say] = useState(''),
    [draft, config] = useState(null),
    [tables, load] = useState([]),
    [drag, setDrag] = useState(false)
  const main = useRef(),
    file = useRef(),
    tip = useRef(),
    timer = useRef()
  const t = themes.find((v) => v.id === spec.theme) ?? themes[0]
  const sel = useMemo(() => select(data, spec, filter), [data, spec, filter])
  const read = useMemo(
    () => (preview && !data.github && sel.current.length ? reading(now, sel) : null),
    [preview, now, sel],
  )
  const drill = (w, value) => {
    tip.current.hidden = true
    main.current.focus({ preventScroll: true })
    const col = data.cols[w.dim]
    if (!col) return
    if (w.dim === spec.filter) commit({ filter: value })
    else update({ where: { ...spec.where, [col.label]: value } })
    resetScroll()
  }
  const remove = (key) => {
    const where = { ...spec.where }
    delete where[key]
    update({ where })
  }
  const notify = (s) => {
    say(s)
    clearTimeout(timer.current)
    timer.current = setTimeout(() => say(''), 3500)
  }
  const commit = (v) => record({ back: [...back, now].slice(-25), now: { ...now, ...v }, next: [] })
  const update = (v) =>
    commit({
      spec: { ...spec, ...v },
      ...(Object.hasOwn(v, 'filter') ? { filter: '', spec: { ...spec, ...v, where: {} } } : {}),
    })
  const change = (index, w) => update({ widgets: spec.widgets.map((el, j) => (j === index ? w : el)) })
  const undo = () =>
    back.length && record({ back: back.slice(0, -1), now: back.at(-1), next: [now, ...next] })
  const redo = () => next.length && record({ back: [...back, now], now: next[0], next: next.slice(1) })
  const close = () => open('')
  const upload = () => {
    popup('')
    file.current.click()
  }
  async function ingest(f) {
    if (!f) return
    try {
      const result = readTables(new Uint8Array(await f.arrayBuffer()), f.name)
      load(result)
      open('wizard')
    } catch (e) {
      notify('读取失败，' + e.message)
    }
  }
  const show = (name) => {
    popup('')
    open(name)
  }
  function view() {
    popup('')
    setDrawer(false)
    setPreview(!preview)
  }
  const resetScroll = () => requestAnimationFrame(() => (main.current.scrollTop = 0))
  function switchTab(i) {
    setTab(i)
    setDrawer(true)
    popup('')
  }
  useEffect(() => {
    document.title = spec.title + ' · Wishboard'
  }, [spec.title])
  useEffect(() => {
    const cancel = (e) => {
      if (e.key === 'Escape' && !dialog) {
        if (menu) popup('')
        else if (drawer) setDrawer(false)
        else if (preview) setPreview(false)
      }
    }
    const outside = (e) => {
      if (!e.target.closest('.dropdown')) popup('')
    }
    window.addEventListener('keydown', cancel)
    window.addEventListener('pointerdown', outside)
    return () => {
      window.removeEventListener('keydown', cancel)
      window.removeEventListener('pointerdown', outside)
    }
  }, [menu, drawer, preview])
  const edit = (w, index) => {
    config({ w, index })
    show('edit')
  }
  const chooseWidget = (id) => edit(makeWidget(id, data))
  const chooseTheme = (theme) => {
    if (theme !== spec.theme) update(restyle(spec, theme))
    setDrawer(false)
  }
  function apply(w) {
    if (w.slot && draft.w.id !== w.id) w = { ...w, slot: undefined }
    if (draft.index === undefined) {
      update({ widgets: [...spec.widgets, w] })
      requestAnimationFrame(() =>
        main.current.querySelector('.widget:last-child')?.scrollIntoView({ behavior: 'smooth' }),
      )
    } else change(draft.index, w)
    close()
    setDrawer(false)
  }
  function move(step) {
    const i = draft.index,
      widgets = [...spec.widgets]
    if (step) {
      ;[widgets[i], widgets[i + step]] = [widgets[i + step], widgets[i]]
    } else widgets.splice(i, 1)
    update({ widgets })
    close()
  }
  const title = spec.title.replace(/[\\/:?*"<>|]/g, '-')
  async function download(kind) {
    popup('')
    if (kind === 'share') return save('分享版.html', shareHTML(now), 'text/html;charset=utf-8')
    if (kind === 'filtered')
      return save(title + '-筛选.csv', csv({ ...data, rows: sel.current }), 'text/csv')
    if (kind === 'html') {
      if (import.meta.env.DEV) {
        try {
          const response = await fetch('/assets/wishboard.html')
          if (!response.ok) throw Error()
          const file = embed(await response.text(), { data, spec, filter, preview: true })
          save(title + '.html', file, 'text/html;charset=utf-8')
        } catch {
          notify('找不到导出模板。请先运行 npm run build。')
        }
        return
      }
      save(title + '.html', snapshot(data, spec, filter), 'text/html;charset=utf-8')
    } else if (kind === 'csv') save(title + '.csv', csv(data), 'text/csv')
    else if (kind === 'json')
      save(
        title + '.json',
        JSON.stringify(
          {
            columns: data.cols.map(({ label, type, prefix, suffix }) => ({
              label,
              type,
              prefix,
              suffix,
            })),
            spec: { ...spec, finding: undefined },
          },
          null,
          2,
        ),
        'application/json',
      )
    else window.print()
  }
  const periodOpts = [[0, '全部时间'], ...[7, 14, 30, 90, 365].map((v) => [v, '近 ' + v + ' 天'])]
  periodOpts.splice(1, 0, ['month', '本月'])
  if (spec.week) periodOpts.unshift(['last-week', '最近完整周'])
  else if (spec.range) periodOpts.unshift(['custom', '指定日期'])
  else if (!periodOpts.some(([n]) => n === spec.period))
    periodOpts.push([spec.period, '近 ' + spec.period + ' 天'])
  function hover(e) {
    const el = e.target.closest('[data-tip]'),
      box = tip.current
    if (!el || dialog) {
      box.hidden = true
      return
    }
    box.textContent = el.dataset.tip
    box.hidden = false
    box.style.left = Math.max(6, Math.min(e.clientX + 14, innerWidth - box.offsetWidth - 10)) + 'px'
    box.style.top =
      (e.clientY + box.offsetHeight + 22 > innerHeight
        ? e.clientY - box.offsetHeight - 12
        : e.clientY + 13) + 'px'
  }
  return (
    <div
      className={'app ' + (preview ? 'preview ' : '') + (drawer ? 'open ' : '')}
      onDragOver={(e) => {
        e.preventDefault()
        if (e.dataTransfer.types.includes('Files')) setDrag(true)
      }}
      onDrop={(e) => {
        e.preventDefault()
        setDrag(false)
        ingest(e.dataTransfer.files[0])
      }}
      onDragLeave={(e) => {
        if (!e.relatedTarget) setDrag(false)
      }}
    >
      <input
        hidden
        type="file"
        accept=".xlsx,.csv,.tsv,.json"
        ref={file}
        onChange={(e) => {
          ingest(e.target.files[0])
          e.target.value = ''
        }}
      />
      {!preview && (
        <header className="toolbar">
          <Logo />
          <div className="divider" />
          <div className="dropdown source">
            <button className="toolbarlabel" onClick={() => popup(menu === 'source' ? '' : 'source')}>
              <Database />
              <span>{data.sample ? '示例数据' : data.file}</span>
              <ChevronDown className="chev" />
            </button>
            {menu === 'source' && (
              <div className="menu">
                <button onClick={upload}>
                  <Upload />
                  导入新表
                </button>
                <button onClick={() => show('detail')}>
                  <TableInspect />
                  查看字段
                </button>
                <button onClick={() => show('sync')}>
                  <FolderSync />
                  自动更新
                </button>
                {!data.sample && (
                  <button
                    onClick={() => {
                      const d = sample()
                      commit({ data: d, spec: defaultSpec(d), filter: '' })
                      popup('')
                    }}
                  >
                    <Sheet />
                    试用示例数据
                  </button>
                )}
              </div>
            )}
          </div>
          <div className="spacer" />
          <button className="icon history" aria-label="撤销" disabled={!back.length} onClick={undo}>
            <Undo2 />
          </button>
          <button className="icon history" aria-label="重做" disabled={!next.length} onClick={redo}>
            <Redo2 />
          </button>
          <div className="divider secondary" />
          <button className="btn see" onClick={view}>
            <Eye />
            <span>预览</span>
          </button>
          <div className="dropdown">
            <button className="btn primary" onClick={() => popup(menu === 'export' ? '' : 'export')}>
              <Download />
              导出
              <ChevronDown className="chev" />
            </button>
            {menu === 'export' && (
              <div className="menu exports">
                {!data.github && (
                  <button disabled={!sel.current.length} onClick={() => download('share')}>
                    <FileCode2 />
                    分享当前汇总
                  </button>
                )}
                <button onClick={() => download('html')}>
                  <FileCode2 />
                  交互看板 HTML
                </button>
                <button
                  disabled={!sel.current.length || !spec.widgets.length}
                  onClick={() => show('report')}
                >
                  <Sheet />
                  简报与复盘
                </button>
                {!data.github && (
                  <button disabled={!sel.current.length} onClick={() => download('filtered')}>
                    <FileSpreadsheet />
                    当前筛选 CSV
                  </button>
                )}
                <button onClick={() => download('csv')}>
                  <FileSpreadsheet />
                  整理后的 CSV
                </button>
                <button onClick={() => download('json')}>
                  <FileJson />
                  版式配置 JSON
                </button>
                <button onClick={() => download('print')}>
                  <Printer />
                  打印或存为 PDF
                </button>
                <small>交互看板和整理后的 CSV 含全表 {human(data.rows.length)} 行明细。</small>
              </div>
            )}
          </div>
        </header>
      )}
      {!preview && (
        <>
          <nav className="mobile">
            {tabs.map(([Icon, label], i) => (
              <button key={label} onClick={() => switchTab(i)}>
                <Icon />
                {label}
              </button>
            ))}
            <button onClick={upload}>
              <Upload />
              导入
            </button>
          </nav>
          {drawer && <div className="shade" onClick={() => setDrawer(false)} />}
          <aside>
            <nav className="tabs">
              {tabs.map(([Icon, label], i) => (
                <button key={label} aria-pressed={i === tab} onClick={() => switchTab(i)}>
                  <Icon />
                  {label}
                </button>
              ))}
              <button className="icon dismiss" onClick={() => setDrawer(false)} aria-label="收起">
                <X />
              </button>
            </nav>
            {tab < 2 ? (
              <Gallery
                expand={() => show('library')}
                key={tab}
                tab={tab}
                spec={spec}
                chooseTheme={chooseTheme}
                chooseWidget={chooseWidget}
                data={data}
              />
            ) : (
              <DataPanel
                data={data}
                spec={spec}
                update={update}
                open={open}
                upload={upload}
                changeAudience={(a) => {
                  update({ ...defaultSpec(data, a, spec.theme), title: spec.title })
                  notify('已更换布局，可以撤销')
                }}
              />
            )}
            <footer className="import">
              <button className="btn" onClick={upload}>
                <Upload />
                导入数据
              </button>
            </footer>
          </aside>
        </>
      )}
      <main
        className={'board ' + t.style}
        style={themeStyle(t)}
        ref={main}
        tabIndex={-1}
        onPointerMove={hover}
        onPointerLeave={() => (tip.current.hidden = true)}
        onScroll={() => (tip.current.hidden = true)}
      >
        <div className="sheet">
          <div className="boardhead">
            <h1>
              {spec.title}
              {!preview && (
                <button
                  className="icon title-edit"
                  title="修改标题"
                  aria-label="修改标题"
                  onClick={() => show('rename')}
                >
                  <PenLine />
                </button>
              )}
            </h1>
            <div className="filters">
              {spec.filter !== -2 && sel.choices.length > 0 && (
                <Select
                  label="筛选分组"
                  value={filter}
                  items={[
                    ['', '全部' + data.cols[spec.filter].label],
                    ...sel.choices.map((k) => [k, k]),
                  ]}
                  onChange={(v) => commit({ filter: v, spec: { ...spec, where: {} } })}
                />
              )}
              {spec.date >= 0 && (
                <Select
                  label="时间范围"
                  icon={CalendarDays}
                  value={
                    spec.compare === 'month'
                      ? 'month'
                      : spec.week
                        ? 'last-week'
                        : spec.range
                          ? 'custom'
                          : spec.period
                  }
                  items={periodOpts}
                  onChange={(v) =>
                    v !== 'custom' &&
                    update({
                      period: v === 'month' ? 0 : v === 'last-week' ? 7 : +v,
                      compare:
                        v === 'month' ? 'month' : spec.compare === 'month' ? 'previous' : spec.compare,
                      week: v === 'last-week',
                      range: undefined,
                    })
                  }
                />
              )}
              {preview && (
                <>
                  <button
                    className="btn editback"
                    disabled={!sel.current.length || !spec.widgets.length}
                    onClick={() => show('report')}
                  >
                    汇报
                  </button>
                  <button className="btn editback" onClick={view}>
                    <PenLine />
                    {init.preview ? '编辑' : '返回编辑'}
                  </button>
                </>
              )}
            </div>
          </div>
          {read && <Lead insights={read.insights} spec={spec} remove={remove} />}
          <GitIntro data={data} filter={filter} />
          {!sel.current.length ? (
            <div className="empty">
              <p>所选范围没有数据</p>
              <button
                className="btn"
                onClick={() =>
                  commit({
                    filter: '',
                    spec: {
                      ...spec,
                      period: 0,
                      week: false,
                      range: undefined,
                      where: {},
                      compare: 'previous',
                    },
                  })
                }
              >
                清除筛选
              </button>
            </div>
          ) : (
            <div className="widgets">
              {(read?.widgets || spec.widgets).map((w, i) => (
                <Widget
                  key={i + w.id}
                  w={w}
                  index={i}
                  data={data}
                  t={t}
                  sel={sel}
                  preview={preview}
                  drill={read?.dims.some((d) => d.i === w.dim) ? (value) => drill(w, value) : undefined}
                  evidence={
                    read && ['spark', 'columns', 'number', 'delta'].includes(w.id)
                      ? () => {
                          config({ w, index: i })
                          show('evidence')
                        }
                      : undefined
                  }
                  edit={() => edit(w, i)}
                  unit={!preview || data.github ? (v) => change(i, { ...w, unit: v }) : undefined}
                />
              ))}
            </div>
          )}
          {!preview && (
            <button className="add" onClick={() => switchTab(1)}>
              <Plus />
              添加组件
            </button>
          )}
          <div className="footnote">
            {data.sample ? '示例数据' : data.file}
            {data.name ? ' · ' + data.name : ''} · {human(sel.current.length)} 行
            {sel.period && sel.end ? ' · ' + iso(sel.start) + ' 至 ' + iso(sel.end) : ''}
            {data.updated ? ' · ' + new Date(data.updated).toLocaleString('zh-CN') + ' 更新' : ''}
          </div>
        </div>
      </main>
      {dialog === 'library' && (
        <Explorer
          {...{ t, spec, sel, data, Widget, close }}
          mode={tab === 1 ? 1 : 0}
          apply={(id) => {
            chooseTheme(id)
            close()
          }}
          add={(id) => {
            setDrawer(false)
            chooseWidget(id)
          }}
        />
      )}
      {dialog === 'wizard' && (
        <Wizard
          tables={tables}
          old={now}
          finish={(d, s) => {
            commit({
              data: d.sample ? d : { ...d, updated: new Date().toISOString() },
              spec: fixFocus({ ...s, where: {} }),
              filter: '',
            })
            setDrawer(false)
            close()
            load([])
            resetScroll()
          }}
          close={() => {
            close()
            load([])
          }}
        />
      )}
      {dialog === 'report' && <Report state={now} close={close} />}
      {dialog === 'sync' && (
        <Modal title="自动更新" close={close}>
          <Sync />
        </Modal>
      )}
      {dialog === 'evidence' && <Evidence data={data} sel={sel} widget={draft.w} close={close} />}
      {dialog === 'detail' && (
        <Modal title="数据概况" close={close}>
          <Fields data={data} />
        </Modal>
      )}
      {dialog === 'edit' && (
        <Edit {...{ draft, spec, data, t, apply, close, move }} remove={() => move(0)} />
      )}
      {dialog === 'rename' && (
        <Modal title="修改标题" close={close}>
          <form
            onSubmit={(e) => {
              e.preventDefault()
              const value = e.target.elements.title.value.trim()
              if (value) {
                update({ title: value })
                close()
              }
            }}
          >
            <input name="title" defaultValue={spec.title} required maxLength={64} />
            <footer>
              <button className="btn primary">保存</button>
            </footer>
          </form>
        </Modal>
      )}
      {toast && (
        <div role="status" className="toast">
          {toast}
        </div>
      )}
      {drag && (
        <div className="drag">
          <Upload />
          松开导入 Excel、CSV 或 JSON
        </div>
      )}
      <div ref={tip} hidden className="tip" />
    </div>
  )
}
function TableInspect() {
  return <SlidersHorizontal />
}
createRoot(document.getElementById('root')).render(
  init.choices ? (
    <Comparison state={init} Widget={Widget} Logo={Logo} />
  ) : isTemplatePicker ? (
    <TemplateGallery data={init.data} Widget={Widget} Logo={Logo} />
  ) : (
    <App />
  ),
)
