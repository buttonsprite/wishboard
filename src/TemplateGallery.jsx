import React, { useState, useEffect, useRef, useMemo, memo } from 'react'
import {
  Check,
  Copy,
  ArrowUpRight,
  ChartNoAxesCombined,
  FileText,
  MessageSquareText,
  Layers,
  CalendarDays,
  X,
  ClipboardCheck,
} from 'lucide-react'
import { Select, themeStyle } from './Palette'
import { Mini } from './Explorer'
import { themes, library, chart } from './catalog'
import { makeWidget, select } from './data'
import { defaults, formats, layouts, plan, fromQuery, queryOf, toAgent, home } from './templates'
import { Modal } from './Dialogs'
import './templates.css'

const initial = () => {
  try {
    return fromQuery(location.search)
  } catch {
    return defaults
  }
}
const formatIcons = {
  board: ChartNoAxesCombined,
  message: MessageSquareText,
  weekly: FileText,
  all: Layers,
}
const styleGroups = [['', '全部风格'], ...Array.from(new Set(themes.map((t) => t.group)), (g) => [g, g])]
const componentsGroups = Array.from(new Set(library.map((c) => c.group)), (g) => [g, g])

function Repo() {
  return (
    <a
      className="repo-link"
      href={home}
      target="_blank"
      rel="noreferrer"
      aria-label="GitHub"
      title="GitHub"
    >
      <svg viewBox="0 0 24 24" width="22" height="22" aria-hidden="true" fill="currentColor">
        <path d="M12 .7C5.6.7.5 5.9.5 12.3c0 5.1 3.3 9.4 7.86 10.93.58.1.79-.26.79-.56v-2.15c-3.2.7-3.88-1.35-3.88-1.35-.52-1.33-1.28-1.68-1.28-1.68-1.05-.72.08-.71.08-.71 1.16.08 1.78 1.19 1.78 1.19 1.03 1.77 2.7 1.26 3.36.97.1-.75.4-1.26.73-1.55-2.56-.3-5.25-1.29-5.25-5.72 0-1.27.45-2.3 1.19-3.11-.12-.29-.52-1.46.11-3.06 0 0 .97-.31 3.17 1.18a11 11 0 0 1 5.76 0c2.2-1.49 3.17-1.18 3.17-1.18.63 1.6.23 2.77.11 3.06.74.81 1.19 1.84 1.19 3.11 0 4.44-2.7 5.42-5.27 5.71.41.36.78 1.07.78 2.16v3.13c0 .31.21.67.79.56a11.52 11.52 0 0 0 7.87-10.93C23.56 5.9 18.4.7 12 .7Z" />
      </svg>
    </a>
  )
}
function Lazy({ children }) {
  const host = useRef(),
    [show, set] = useState(false)
  useEffect(() => {
    if (!('IntersectionObserver' in window)) {
      set(true)
      return
    }
    const observer = new IntersectionObserver(
      (entries) => {
        if (entries[0].isIntersecting) {
          set(true)
          observer.disconnect()
        }
      },
      { rootMargin: '290px 0px' },
    )
    observer.observe(host.current)
    return () => observer.disconnect()
  }, [])
  return (
    <div ref={host} className="lazy-look">
      {show && children}
    </div>
  )
}
const labels = {
  overview: '店铺经营概览',
  trend: '销售趋势',
  compare: '销售排名',
  share: '销售构成',
  detail: '销售明细',
}
const Look = memo(function Look({ Widget, data, sel, layout, theme, part, expanded = false, extras }) {
  const t = themes.find((t) => t.id === theme)
  const widgets = useMemo(() => {
    if (part) return [makeWidget(part, data, { span: 12 })]
    const recipe = { ...defaults, layout, theme, components: extras || [] }
    const { widgets } = plan(data, recipe)
    return expanded
      ? widgets
      : widgets.filter((_, i, list) => list.slice(0, i + 1).reduce((n, w) => n + w.span, 0) <= 24)
  }, [data, layout, theme, part, expanded, extras])
  const panel = (
    <div
      className={
        'board look-board ' + t.style + (part ? ' single-look' : '') + (expanded ? ' enlarged' : '')
      }
      style={themeStyle(t)}
    >
      {!part && (
        <div className="boardhead">
          <h1>{labels[layout]}</h1>
          <span className="look-dates">
            <CalendarDays />近 30 天
          </span>
        </div>
      )}
      <div className="widgets">
        {widgets.map((w, i) => (
          <Widget key={w.id + i} w={w} index={i} data={data} t={t} sel={sel} preview />
        ))}
      </div>
    </div>
  )
  return expanded ? panel : <Mini width={part ? 535 : 1060}>{panel}</Mini>
})
export function TemplateGallery({ data, Widget, Logo }) {
  const [recipe, set] = useState(initial),
    [atoms, switchTab] = useState(location.hash === '#components')
  const [group, category] = useState(''),
    [family, familySet] = useState(componentsGroups[0][0])
  const [zoom, inspect] = useState(null),
    [message, say] = useState(''),
    [fallback, showText] = useState('')
  const timer = useRef(null)
  const selected = themes.find((t) => t.id === recipe.theme)
  const list = atoms
    ? library.filter((c) => c.group === family)
    : themes.filter((t) => !group || t.group === group)
  const sel = useMemo(() => select(data, { date: 0, period: 30, filter: 1 }), [data])
  useEffect(() => {
    document.title = 'Wishboard · 看板模板'
    const sync = () => {
      set(initial())
      switchTab(location.hash === '#components')
      category('')
      inspect(null)
    }
    window.addEventListener('popstate', sync)
    return () => {
      window.removeEventListener('popstate', sync)
      clearTimeout(timer.current)
    }
  }, [])
  function update(next, tab = atoms) {
    const value = { ...recipe, ...next }
    set(value)
    switchTab(tab)
    say('')
    try {
      history.replaceState(null, '', '?' + queryOf(value) + (tab ? '#components' : ''))
    } catch {}
  }
  function changeTab(tab) {
    update({}, tab)
    window.scrollTo(0, 0)
  }
  function choose(id) {
    if (!atoms) {
      update({ theme: id })
      return
    }
    const cs = recipe.components
    update({ components: cs.includes(id) ? cs.filter((c) => c !== id) : [...cs, id] })
  }
  function changeGroup(id) {
    category(id)
    if (id && selected.group !== id) update({ theme: themes.find((t) => t.group === id).id })
    window.scrollTo(0, 0)
  }
  async function copy() {
    const value = toAgent(recipe)
    try {
      await navigator.clipboard.writeText(value)
      say(
        '已复制「' +
          selected.name +
          ' · ' +
          layouts.find(([k]) => k === recipe.layout)[1] +
          '」，粘贴到 AI 对话即可',
      )
      clearTimeout(timer.current)
      timer.current = setTimeout(() => say(''), 3400)
    } catch {
      showText(value)
    }
  }
  const copyButton = (
    <button className="pick-primary" onClick={copy}>
      {message ? <ClipboardCheck /> : <Copy />}
      {message ? '已复制' : '复制给 AI'}
    </button>
  )
  const nav = (
    <nav className="pick-nav" aria-label="模板与组件">
      {['看板模板', '图表组件'].map((label, i) => (
        <button key={label} aria-pressed={atoms === !!i} onClick={() => changeTab(!!i)}>
          {label}
          {i > 0 && recipe.components.length > 0 ? <span>{recipe.components.length}</span> : null}
        </button>
      ))}
    </nav>
  )
  return (
    <div className="picker">
      <header className="pick-top">
        <div className="pick-width">
          <Logo />
          {nav}
          <div className="spacer" />
          <Repo />
          {copyButton}
        </div>
      </header>
      <main className="pick-width">
        <div className="pick-options">
          <nav className="pick-filters" aria-label={atoms ? '组件类别' : '看板布局'}>
            {(atoms ? componentsGroups : layouts).map(([k, v]) => (
              <button
                key={k}
                aria-pressed={(atoms ? family : recipe.layout) === k}
                onClick={() => {
                  if (atoms) familySet(k)
                  else update({ layout: k })
                  window.scrollTo(0, 0)
                }}
              >
                {v}
              </button>
            ))}
          </nav>
          <div className="pick-selects">
            {atoms ? (
              <Select
                label="组件风格"
                items={themes.map((t) => [t.id, t.name])}
                value={recipe.theme}
                onChange={(theme) => {
                  category('')
                  update({ theme })
                }}
              />
            ) : (
              <Select label="风格分类" items={styleGroups} value={group} onChange={changeGroup} />
            )}
            <Select
              label="汇报格式"
              icon={formatIcons[recipe.format]}
              value={recipe.format}
              items={formats}
              onChange={(format) => update({ format })}
            />
          </div>
        </div>
        {recipe.components.length > 0 && (
          <div className="pick-extras">
            {recipe.components.map((id) => (
              <button
                key={id}
                onClick={() => update({ components: recipe.components.filter((c) => c !== id) })}
                aria-label={'移除' + chart[id].name}
              >
                {chart[id].name}
                <X />
              </button>
            ))}
          </div>
        )}
        <section
          className={'pick-grid' + (atoms ? ' pick-atoms' : '')}
          aria-label={atoms ? '可选图表' : '可选模板'}
        >
          {list.map((option, i) => {
            const active = atoms ? recipe.components.includes(option.id) : recipe.theme === option.id
            const preview = (
              <Look
                {...{ Widget, data, sel }}
                theme={atoms ? recipe.theme : option.id}
                layout={recipe.layout}
                part={atoms ? option.id : null}
              />
            )
            return (
              <article className={'pick-item' + (active ? ' is-picked' : '')} key={option.id}>
                <div
                  role="button"
                  className="pick-option"
                  aria-pressed={active}
                  aria-label={'选择' + option.name}
                  tabIndex={0}
                  onClick={() => choose(option.id)}
                  onKeyDown={(e) => {
                    if (['Enter', ' '].includes(e.key)) {
                      e.preventDefault()
                      choose(option.id)
                    }
                  }}
                >
                  <div className="pick-frame">
                    {i < 6 ? preview : <Lazy>{preview}</Lazy>}
                    {active && (
                      <span className="pick-check">
                        <Check />
                      </span>
                    )}
                  </div>
                  <span className="pick-caption">{option.name}</span>
                </div>
                <button
                  className="pick-zoom"
                  title={'放大预览' + option.name}
                  aria-label={'放大预览' + option.name}
                  onClick={() => inspect(option)}
                >
                  <ArrowUpRight />
                </button>
              </article>
            )
          })}
        </section>
      </main>
      {message && (
        <div className="toast" role="status">
          {message}
        </div>
      )}
      {fallback && (
        <Modal title="复制以下内容给 AI" close={() => showText('')}>
          <textarea readOnly autoFocus onFocus={(e) => e.target.select()} value={fallback} />
        </Modal>
      )}
      {zoom && (
        <Modal title={zoom.name} close={() => inspect(null)} wide>
          <div className="zoom-look">
            <Look
              {...{ Widget, data, sel }}
              theme={atoms ? recipe.theme : zoom.id}
              layout={recipe.layout}
              part={atoms ? zoom.id : null}
              expanded
              extras={recipe.components}
            />
          </div>
          <footer>
            <small>模拟店铺数据</small>
            <div className="spacer" />
            <button
              className="pick-primary"
              onClick={() => {
                choose(zoom.id)
                inspect(null)
              }}
            >
              {atoms ? (recipe.components.includes(zoom.id) ? '移除组件' : '添加组件') : '选用模板'}
            </button>
          </footer>
        </Modal>
      )}
    </div>
  )
}
