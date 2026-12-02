import { useEffect, useRef, useState } from 'react'
import { tr } from '../game/lang'
import { useKeys } from '../game/keys'
import { sfx } from '../game/sound'
import type { StreakInfo } from '../game/streak'
import { reduceMotion } from './QuestClear'
import './StreakUp.css'

/** 節目の 日数（金色の 特別な 形に する） */
const MILESTONES = [3, 7, 14, 30, 50, 100, 150, 200, 365]
const WEEKDAYS = () => tr('日月火水木金土', 'SMTWTFS').split('')

/**
 * 冒険（依頼・戦闘）で その日 はじめて 遊んだ ときの「連続記録 のびた！」画面。
 * 数字が 1つ くり上がり、今週の 今日の 丸に 火が ともる（Duolingo の 連続記録の 演出の ような もの）。
 * フィールドに もどって 会話が 終わってから 出す（App 側で 待つ）。
 */
export function StreakUp({ info, onClose }: { info: StreakInfo; onClose(): void }) {
  const quick = reduceMotion()
  const { count, best } = info
  const milestone = MILESTONES.includes(count)
  const newBest = count > 1 && count >= best
  // 0：前の 数字 → 1：くり上がった（今日の 丸も ともる）
  const [lit, setLit] = useState(quick)
  const closing = useRef(false)
  useEffect(() => {
    const t = window.setTimeout(
      () => {
        setLit(true)
        sfx('mission')
      },
      quick ? 0 : 650,
    )
    return () => clearTimeout(t)
  }, [quick])

  const close = () => {
    if (closing.current) return
    closing.current = true
    sfx('select')
    onClose()
  }
  useKeys((k) => {
    if (k === 'ok' || k === 'cancel') close()
  })

  const wd = WEEKDAYS()
  const msg =
    count === 1
      ? tr('連続記録 スタート！ あしたも 冒険か ふくしゅうを すると 2日に のびる。', 'Your streak has begun! Play or review tomorrow to make it 2 days.')
      : milestone
        ? tr(`${count}日 連続 達成！ 毎日の 積み重ねが 力に なっている。`, `${count} days in a row! Every day adds up.`)
        : newBest
          ? tr('自己ベスト 更新中！ あしたも 待ってるぞ。', "That's your best yet! See you tomorrow.")
          : tr(`自己ベストは ${best}日。あしたも 続けよう！`, `Your best is ${best} days. Keep it going tomorrow!`)

  return (
    <div className={`streakup-layer${milestone ? ' gold' : ''}`} onClick={(e) => e.target === e.currentTarget && close()}>
      <div className={`streakup${lit ? ' lit' : ''}`} role="dialog" aria-modal="true" aria-label={tr(`${count}日 連続`, `${count}-day streak`)}>
        <div className="su-glow" aria-hidden="true" />
        <div className="su-fire" aria-hidden="true">
          <span className="su-flame">🔥</span>
          {!quick && (
            <span className="su-sparks">
              {Array.from({ length: 8 }, (_, i) => (
                <i key={i} style={{ ['--a' as string]: `${i * 45}deg` }} />
              ))}
            </span>
          )}
        </div>
        <div className="su-count" aria-live="polite">
          <span className="su-roll">
            <b className="su-old">{Math.max(0, count - 1)}</b>
            <b className="su-new">{count}</b>
          </span>
        </div>
        <p className="su-label">{tr('日 連続！', 'day streak!')}</p>
        {milestone && <p className="su-badge">{tr(`🏅 ${count}日の 節目`, `🏅 ${count}-day milestone`)}</p>}
        <ol className="su-week">
          {info.week.map((d) => (
            <li key={d.date.getTime()} className={`${d.done && !d.isToday ? 'done' : ''}${d.isToday ? ' today' : ''}`}>
              <span>{wd[d.date.getDay()]}</span>
              <i aria-label={d.done ? tr('達成', 'done') : tr('未', 'not yet')}>{d.done && (!d.isToday || lit) ? '✓' : ''}</i>
            </li>
          ))}
        </ol>
        <p className="su-msg">{msg}</p>
        <button type="button" className="su-ok" onClick={close}>
          {tr('つづける', 'Continue')}
        </button>
      </div>
    </div>
  )
}

/** 開発用：?streakup=日数 で 見る ための 仮の 記録（直近 日数分 やった ことに する） */
export function fakeStreak(n: number, now = new Date()): StreakInfo {
  return {
    count: n,
    today: true,
    best: n,
    week: Array.from({ length: 7 }, (_, i) => ({
      date: new Date(now.getFullYear(), now.getMonth(), now.getDate() + i - 6),
      done: 6 - i < n,
      isToday: i === 6,
    })),
  }
}
