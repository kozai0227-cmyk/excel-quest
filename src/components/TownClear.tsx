import { useEffect, useMemo, useRef, useState } from 'react'
import { ENEMIES } from '../data/bosses'
import { CHAPTERS, chapterTag } from '../data/chapters'
import { enemyName } from '../data/en'
import { mapName } from '../data/maps'
import { townQuests } from '../data/quests'
import { bossArt, hasBossArt } from '../game/bossArt'
import { useKeys } from '../game/keys'
import { isEn, tr } from '../game/lang'
import { sfx } from '../game/sound'
import { reduceMotion } from './QuestClear'
import './TownClear.css'

/** 町の 悩みを すべて 解決した ときの 達成カード（App が 出し、とじたら close を 呼ぶ） */
export interface TownClearReq {
  town: string
  /** 開いた 場所と 待っている ボスの 一文（会話で 出していた ものと 同じ） */
  hint: string
  close(): void
}

/**
 * 町の 依頼を ぜんぶ 解いた 瞬間の 達成カード。
 * 依頼の スタンプが 1つずつ 押され、そろうと 結界の 錠が はずれて、次に 行く 場所と ボスの 影が 見える。
 * これまでは 会話の 文字（「悩みを すべて 解決した！」「結界が とける音が した」）で 流れて しまい、
 * 章の いちばん 大きな 区切りなのに 達成感も「次は どこへ」も 伝わりにくかった
 */
export function TownClear({ req }: { req: TownClearReq }) {
  const quick = reduceMotion()
  const quests = useMemo(() => townQuests(req.town).filter((q) => q.kind !== 'puzzle'), [req.town])
  const ch = CHAPTERS.find((c) => c.towns.includes(req.town))
  const bossId = ch?.bosses[ch.towns.indexOf(req.town)]
  const boss = bossId ? ENEMIES[bossId] : undefined
  const art = useMemo(() => (boss && hasBossArt(boss.sprite) ? bossArt(boss.sprite).toDataURL() : ''), [boss])
  // 町の 名前は 前の 飾り（「はじまりの村」など）を 取って 短く
  const town = isEn() ? mapName(req.town).split(',')[0] : mapName(req.town).split(/\s+/).pop()!
  const hint = req.hint.replace(/^[（(]|[）)]$/g, '')

  // 押された スタンプの 数 → そろったら 結界が とける
  const [stamped, setStamped] = useState(quick ? quests.length : 0)
  const open = stamped >= quests.length
  const closing = useRef(false)
  useEffect(() => {
    if (quick) {
      sfx('barrier')
      return
    }
    const ts: number[] = []
    const first = 520
    const gap = 150
    quests.forEach((_, i) =>
      ts.push(
        window.setTimeout(
          () => {
            setStamped(i + 1)
            sfx('blip')
          },
          first + i * gap,
        ),
      ),
    )
    ts.push(window.setTimeout(() => sfx('barrier'), first + quests.length * gap + 260))
    return () => ts.forEach(clearTimeout)
  }, []) // eslint-disable-line react-hooks/exhaustive-deps

  const close = () => {
    if (closing.current) return
    // スタンプの 途中で 押したら、まず 最後まで 見せる
    if (!open) {
      setStamped(quests.length)
      return
    }
    closing.current = true
    sfx('select')
    req.close()
  }
  useKeys((k) => {
    if (k === 'ok' || k === 'cancel') close()
  })

  const confetti = useMemo(
    () =>
      Array.from({ length: 24 }, (_, i) => ({
        left: `${(i * 41 + 7) % 100}%`,
        delay: `${(i % 6) * 0.09}s`,
        dur: `${1.6 + (i % 5) * 0.25}s`,
        color: ['#ffd76a', '#34b578', '#5ab0ff', '#ff7a8a', '#c58bff'][i % 5],
        rot: `${(i * 53) % 360}deg`,
      })),
    [],
  )

  return (
    <div className={`tc-layer${open ? ' open' : ''}`} onClick={(e) => e.target === e.currentTarget && close()}>
      {open && !quick && (
        <div className="tc-confetti" aria-hidden="true">
          {confetti.map((c, i) => (
            <i
              key={i}
              style={{
                left: c.left,
                background: c.color,
                animationDelay: c.delay,
                animationDuration: c.dur,
                rotate: c.rot,
              }}
            />
          ))}
        </div>
      )}
      <div className="tc-card" role="dialog" aria-modal="true" aria-labelledby="tc-title">
        <div className="tc-glow" aria-hidden="true" />
        <div className="tc-trophy" aria-hidden="true">
          <span className="tc-rays" />
          <span className="tc-cup">🏆</span>
        </div>
        {ch && <p className="tc-tag">{chapterTag(ch)}</p>}
        <h3 id="tc-title">
          <span className="tc-town">{town}</span>
          <span className="tc-head">{tr('悩みを すべて 解決！', 'All requests solved!')}</span>
        </h3>

        <ol className="tc-stamps" aria-label={tr(`依頼 ${quests.length}つ 解決`, `${quests.length} requests solved`)}>
          {quests.map((q, i) => (
            <li key={q.id} className={i < stamped ? 'on' : ''} title={q.title}>
              <i>{i < stamped ? '✓' : ''}</i>
            </li>
          ))}
        </ol>
        <p className="tc-count">
          <b>
            {stamped}
            <small>/{quests.length}</small>
          </b>
          {tr('の 依頼を 達成', ' requests done')}
        </p>

        <div className="tc-seal">
          <div className="tc-foe" aria-hidden="true">
            {art && <img src={art} alt="" />}
            <span className="tc-lock">{open ? '🔓' : '🔒'}</span>
          </div>
          <div className="tc-seal-text">
            <p className="tc-seal-head">{open ? tr('結界が とけた！', 'The barrier lifted!') : tr('結界が とけていく……', 'The barrier is fading...')}</p>
            {/* とける 前から 場所を とって おく（カードの 高さが 変わって はねない ように） */}
            <p className="tc-hint">{hint}</p>
            {boss && (
              <p className="tc-next">
                <span>⚔️ {tr('次の ボス', 'Next boss')}</span> {enemyName(boss)}
              </p>
            )}
          </div>
        </div>

        <button type="button" className="tc-ok" onClick={close}>
          {tr('つぎの 目的地へ', 'Onward')}
        </button>
      </div>
    </div>
  )
}
