import { useEffect, useRef, useState } from 'react'
import './ComboBadge.css'
import { tr } from '../game/lang'
import { FLINCH_STREAK } from '../game/rage'

/**
 * 戦闘の 右上に 出す「れんぞく正解」バッジ。
 * 2問 つづけて 正解すると 🔥 と 数字が 出て、正解の たびに ぽんっと はねる。
 * ボス戦では「ひるむ まで あと◯問」を 丸い 目盛りで いつも 見せる。
 * まちがえて れんぞくが 切れたら、消える 前に 少し ゆれて しぼむ。
 */
export function ComboBadge({ combo, boss }: { combo: number; boss: boolean }) {
  // 切れた 瞬間だけ「さっきまでの 数」を 残して しぼむ 演出を 見せる
  const prev = useRef(combo)
  const [broke, setBroke] = useState(0)
  useEffect(() => {
    if (combo === 0 && prev.current >= 2) {
      setBroke(prev.current)
      const t = setTimeout(() => setBroke(0), 650)
      prev.current = combo
      return () => clearTimeout(t)
    }
    prev.current = combo
  }, [combo])

  const shown = broke || combo
  const lit = shown >= 2
  if (!lit && !boss) return null

  const step = combo % FLINCH_STREAK
  const flinched = combo > 0 && step === 0
  const left = FLINCH_STREAK - step
  const ready = boss && !flinched && left === 1
  const tier = shown >= 7 ? 'tier-3' : shown >= 5 ? 'tier-2' : ''
  const hint = flinched
    ? tr('ひるませた！', 'Flinched!')
    : combo === 0
      ? tr(`${FLINCH_STREAK}れんぞくで ひるむ`, `${FLINCH_STREAK} in a row to flinch`)
      : tr(`あと${left}問で ひるむ${left === 1 ? '！' : ''}`, `${left} more to flinch${left === 1 ? '!' : ''}`)

  return (
    <div
      className={`combo-badge ${lit ? 'lit' : ''} ${tier} ${ready ? 'ready' : ''} ${flinched ? 'flinched' : ''} ${broke ? 'broke' : ''}`}
      role="status"
      aria-label={boss ? `${tr(`${combo}れんぞく正解`, `${combo} in a row`)}、${hint}` : tr(`${combo}れんぞく正解`, `${combo} in a row`)}
    >
      {lit && (
        <div className="cb-row" key={broke ? 'broke' : shown}>
          <span className="cb-flame" aria-hidden>
            🔥
          </span>
          <b className="cb-num">{shown}</b>
          <span className="cb-label">{tr('れんぞく', 'in a row')}</span>
        </div>
      )}
      {boss && (
        <div className="cb-flinch">
          <span className="cb-pips" aria-hidden>
            {Array.from({ length: FLINCH_STREAK }, (_, i) => (
              <i key={i} className={flinched || i < step ? 'on' : ''} style={{ animationDelay: `${i * 0.06}s` }} />
            ))}
          </span>
          <span className="cb-hint">{hint}</span>
        </div>
      )}
    </div>
  )
}
