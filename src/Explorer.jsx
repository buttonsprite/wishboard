import React, { useEffect, useLayoutEffect, useRef, useState } from 'react'
import { X, ChevronLeft, ChevronRight, Check, ArrowUpRight } from 'lucide-react'
import { themes, library } from './catalog'
import { makeWidget, restyle, profile } from './data'
import { Select, themeStyle } from './Palette'
export function Mini({ children, width }) {
  const ref = useRef(null)
  const [scale, setScale] = useState(0.4)
  useLayoutEffect(() => {
    const el = ref.current
    const ro = new ResizeObserver(() => setScale(el.clientWidth / width))
    ro.observe(el)
    setScale(el.clientWidth / width)
    return () => ro.disconnect()
  }, [width])
  return (
    <div className="mini" ref={ref} aria-hidden="true" inert>
      <div style={{ width, transform: 'scale(' + scale + ')', transformOrigin: 'top left' }}>
        {children}
      </div>
    </div>
  )
}
export function Explorer({ mode, t, spec, sel, data, Widget, close, apply, add }) {
  const [tab, switchTab] = useState(mode),
    [group, category] = useState(''),
    [page, turn] = useState(0)
  const lib = tab ? library : themes,
    filtered = lib.filter((t) => !group || t.group === group)
  const size = 6,
    pages = Math.ceil(filtered.length / size)
  const choices = filtered.slice(page * size, (page + 1) * size)
  const { dims, numeric } = profile(data)
  const header = useRef(null),
    body = useRef(null)
  useEffect(() => {
    const node = header.current
    node.showModal()
    return () => node.close()
  }, [])
  useEffect(() => {
    body.current.scrollTop = 0
  }, [tab, page, group])
  const onTab = (i) => {
    switchTab(i)
    turn(0)
    category('')
  }
  return (
    <dialog className="explorer" ref={header} onCancel={close}>
      <header>
        <div className="tabs">
          {['风格对照', '组件图鉴'].map((v, i) => (
            <button key={i} onClick={() => onTab(i)} aria-pressed={tab === i}>
              {v}
            </button>
          ))}
        </div>
        <div className="spacer" />
        <Select
          label="图鉴分类"
          value={group}
          items={[
            ['', tab ? '全部组件' : '全部风格'],
            ...[...new Set(lib.map((t) => t.group))].map((g) => [g, g]),
          ]}
          onChange={(v) => {
            category(v)
            turn(0)
          }}
        />
        <button className="icon" aria-label="关闭图鉴" onClick={close}>
          <X />
        </button>
      </header>
      <div className={'exbody ' + (tab ? 'atoms' : 'looks')} ref={body}>
        {choices.map((entry) => {
          if (tab) {
            const reason =
              entry.date && spec.date < 0
                ? '需要日期列'
                : entry.two && numeric.length < 2
                  ? '需要两个数值列'
                  : entry.cross && dims.length < 2
                    ? '需要两个分组字段'
                    : ''
            const w = makeWidget(entry.id, data)
            return (
              <div
                role="button"
                tabIndex={reason ? -1 : 0}
                aria-disabled={!!reason}
                aria-label={'使用' + entry.name}
                key={entry.id}
                onClick={() => !reason && add(entry.id)}
                onKeyDown={(e) => {
                  if (!reason && e.key === 'Enter') add(entry.id)
                }}
              >
                <Mini width={520}>
                  <div className={'board mini-atom ' + t.style} style={themeStyle(t)}>
                    {reason ? (
                      <p>{reason}</p>
                    ) : (
                      <Widget data={data} w={w} index={0} t={t} sel={sel} preview />
                    )}
                  </div>
                </Mini>
                <div className="caption">
                  <b>{entry.name}</b>
                  <small>{entry.id}</small>
                  {!reason && <ArrowUpRight />}
                </div>
              </div>
            )
          }
          const demo = restyle(spec, entry.id)
          return (
            <div
              role="button"
              key={entry.id}
              tabIndex={0}
              aria-label={'选用' + entry.name}
              onClick={() => apply(entry.id)}
              onKeyDown={(e) => {
                if (e.key === 'Enter') apply(entry.id)
              }}
            >
              <Mini width={1100}>
                <div className={'board mini-theme ' + entry.style} style={themeStyle(entry)}>
                  <div className="boardhead">
                    <h1>{spec.title}</h1>
                  </div>
                  <div className="widgets">
                    {demo.widgets
                      .filter((_, i, all) => all.slice(0, i + 1).reduce((n, w) => n + w.span, 0) <= 24)
                      .map((w, i) => (
                        <Widget key={i} w={w} data={data} index={i} sel={sel} t={entry} preview />
                      ))}
                  </div>
                </div>
              </Mini>
              <div className="caption">
                <b>{entry.name}</b>
                <small>{entry.id}</small>
                {spec.theme === entry.id ? <Check /> : <ArrowUpRight />}
              </div>
            </div>
          )
        })}
      </div>
      <footer>
        <button className="icon" aria-label="上一页" disabled={!page} onClick={() => turn(page - 1)}>
          <ChevronLeft />
        </button>
        <span>
          {page + 1} / {pages}
        </span>
        <button
          className="icon"
          aria-label="下一页"
          disabled={page === pages - 1}
          onClick={() => turn(page + 1)}
        >
          <ChevronRight />
        </button>
      </footer>
    </dialog>
  )
}
