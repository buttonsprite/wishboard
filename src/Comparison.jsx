import React, { useMemo, useState, useEffect } from 'react'
import { ArrowUpRight } from 'lucide-react'
import { themes } from './catalog'
import { select, restyle, iso, human } from './data'
import { themeStyle } from './Palette'
import { Mini } from './Explorer'
import { Modal } from './Dialogs'

export default function Comparison({ state, Widget, Logo }) {
  const { data, spec, filter, choices } = state
  const selected = useMemo(() => select(data, spec, filter), [data, spec, filter])
  const [focus, set] = useState(null)
  useEffect(() => {
    document.title = spec.title + ' · 风格对照'
  }, [spec.title])
  const dates = selected.period && selected.end ? iso(selected.start) + ' 至 ' + iso(selected.end) : null
  const cards = choices.map((c) => ({
    ...c,
    t: themes.find((t) => t.id === c.theme),
    design: restyle(spec, c.theme),
  }))
  function view(card, full) {
    const { design, t } = card
    let units = 0
    const shown = full ? design.widgets : design.widgets.filter((w) => (units += w.span) <= 24)
    return (
      <div className={'board look-board ' + t.style + (full ? ' enlarged' : '')} style={themeStyle(t)}>
        <div className="boardhead">
          <h1>{design.title}</h1>
        </div>
        <div className="widgets">
          {shown.map((w, i) => (
            <Widget key={w.id + i} w={w} index={i} data={data} t={t} sel={selected} preview />
          ))}
        </div>
      </div>
    )
  }
  return (
    <main className="comparison-page">
      <header>
        <Logo />
        <span>
          {[data.sample ? '模拟数据' : data.file, filter, dates, human(selected.current.length) + ' 行']
            .filter(Boolean)
            .join(' · ')}
        </span>
      </header>
      <section
        aria-label="同一份数据的风格小样"
        className={'pick-grid variations num-' + choices.length}
      >
        {cards.map((card, i) => (
          <article key={card.theme} className="pick-item">
            <div
              role="button"
              tabIndex={0}
              onKeyDown={(e) => {
                if (e.key === 'Enter' || e.key === ' ') {
                  e.preventDefault()
                  set(i)
                }
              }}
              className="variation"
              aria-label={card.code + ' ' + card.name}
              onClick={() => set(i)}
            >
              <div className="pick-frame">
                <Mini width={1060}>{view(card, false)}</Mini>
              </div>
              <span className="variant-label">
                <b>{card.code}</b>
                {card.name}
                <ArrowUpRight />
              </span>
            </div>
          </article>
        ))}
      </section>
      {focus !== null && (
        <Modal
          close={() => set(null)}
          title={cards[focus].code + ' · ' + cards[focus].name + '　回对话回复 ' + cards[focus].code}
          wide
        >
          <div className="zoom-look">{view(cards[focus], true)}</div>
        </Modal>
      )}
    </main>
  )
}
