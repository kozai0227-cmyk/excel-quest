import { useEffect, useRef, useState } from 'react'
import { tr } from '../game/lang'
import { leftText, useDaily, useDailyNotice } from '../game/daily'
import { sfx } from '../game/sound'
import './Daily.css'

/**
 * 今日の ミッション カード：3つの 目標と 進み具合の バー、日付が 変わるまでの 時間。
 * 3つ とも 終えたら 金色の「コンプリート」に 変わる。
 */
export function DailyCard({ compact = false }: { compact?: boolean }) {
  const info = useDaily()
  return (
    <section
      className={`daily-card${compact ? ' compact' : ''}${info.allDone ? ' all' : ''}`}
      aria-label={tr(`今日の ミッション ${info.doneCount}/3`, `Daily missions ${info.doneCount}/3`)}
    >
      <header className="dc-head">
        <span className="dc-title">
          <span className="dc-chest" aria-hidden>
            {info.allDone ? '🏆' : '🎯'}
          </span>
          {tr('今日の ミッション', 'Daily Missions')}
        </span>
        <span className="dc-left">{info.allDone ? tr('✓ コンプリート！', '✓ Complete!') : `⏱ ${leftText(info.msLeft)}`}</span>
      </header>
      <ul className="dc-list">
        {info.list.map((m, i) => (
          <li key={m.id} className={m.done ? 'done' : m.n > 0 ? 'going' : ''} style={{ animationDelay: `${i * 50}ms` }}>
            <span className="dc-ico" aria-hidden>
              {m.done ? '✓' : m.icon}
            </span>
            <span className="dc-body">
              <span className="dc-label">{m.label}</span>
              <span className="dc-barrow">
                <span className="dc-bar">
                  <i style={{ width: `${(m.n / m.target) * 100}%` }} />
                </span>
                <b className="dc-num">
                  {m.n}
                  <small>/{m.target}</small>
                </b>
              </span>
            </span>
          </li>
        ))}
      </ul>
    </section>
  )
}

/** ミッションを 達成した 瞬間に 画面の 上から 出る 知らせ（約2.8秒で 引っこむ。押すと すぐ とじる） */
export function DailyToast() {
  const [n, dismiss] = useDailyNotice()
  // 引っこみ中の 知らせの key（次の 知らせに 持ちこさない ように key で 覚える）
  const [leftKey, setLeftKey] = useState(0)
  const timer = useRef<number>(0)
  useEffect(() => {
    if (!n) return
    const k = n.key
    sfx(n.all ? 'mission' : 'coin')
    timer.current = window.setTimeout(() => setLeftKey(k), n.all ? 3400 : 2600)
    return () => clearTimeout(timer.current)
  }, [n?.key]) // eslint-disable-line react-hooks/exhaustive-deps
  if (!n) return null
  const leaving = leftKey === n.key
  const all = n.all
  return (
    <div
      key={n.key}
      className={`daily-toast${all ? ' all' : ''}${leaving ? ' out' : ''}`}
      role="status"
      onClick={() => setLeftKey(n.key)}
      onAnimationEnd={(e) => {
        if (leaving && e.target === e.currentTarget) dismiss()
      }}
    >
      <span className="dt-badge" aria-hidden>
        <span className="dt-ico">{all ? '🏆' : n.mission.icon}</span>
        <span className="dt-check">✓</span>
      </span>
      <span className="dt-text">
        <small>{all ? tr('今日の ミッション コンプリート！', 'All daily missions complete!') : tr('ミッション 達成！', 'Mission complete!')}</small>
        <b>{all ? tr('また あした 新しい ミッションが 届くよ', 'New missions arrive tomorrow') : n.mission.label}</b>
      </span>
      <span className="dt-pips" aria-label={`${n.info.doneCount}/3`}>
        {n.info.list.map((m) => (
          <i key={m.id} className={m.done ? 'on' : ''} />
        ))}
      </span>
    </div>
  )
}
