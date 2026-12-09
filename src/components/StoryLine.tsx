import { useEffect, useState, type CSSProperties } from 'react'
import { useKeys } from '../game/keys'
import { useInputMode } from '../game/inputMode'
import { cue, sfx } from '../game/sound'
import { tr } from '../game/lang'
import { reduceMotion } from './QuestClear'
import { typeStep, useTextSpeed } from '../game/textSpeed'
import { glueJa } from './terms'
import './StoryLine.css'

/**
 * プロローグ・エピローグ（現代パート）の 会話ウインドウ。
 * 画面の どこを タップしても 進む。話す 人ごとに 名札と 左の すじの 色が 変わり、
 * 地の文は 名札なし、（ ）の 心の声は 「心の声」の 札と やわらかい 文字で 見分けられる
 */
export function StoryLine({
  id,
  speaker,
  color,
  text: rawText,
  hint,
  onNext,
}: {
  id: number
  speaker?: string
  color?: string
  text: string
  /** はじめの 1行だけ「タップで すすむ」の 案内を 出す */
  hint?: boolean
  onNext(): void
}) {
  // 分かち書きで 折り返す ので、閉じかっこの 後ろで 行が 切れない ように つなぐ
  const text = glueJa(rawText)
  const [cur, setCur] = useState(id)
  const [shown, setShown] = useState(() => (reduceMotion() ? text.length : 0))
  if (cur !== id) {
    setCur(id)
    setShown(reduceMotion() ? text.length : 0)
  }
  const typing = shown < text.length
  const keyboard = useInputMode() === 'keyboard'
  const thought = /^[（(]/.test(text)
  const kind = thought ? 'thought' : speaker ? 'talk' : 'narr'

  useEffect(() => {
    cue(text)
  }, [id]) // eslint-disable-line react-hooks/exhaustive-deps

  // 設定の「メッセージの 速さ」に 合わせた 文字送り
  const step = typeStep(28, useTextSpeed())
  useEffect(() => {
    if (!typing) return
    if (!step.ms) return setShown(text.length)
    const t = setTimeout(() => setShown((n) => n + step.chars), step.ms)
    return () => clearTimeout(t)
  }, [typing, shown, step.ms, step.chars, text.length])

  const advance = () => {
    if (typing) return setShown(text.length)
    sfx('blip')
    onNext()
  }
  useKeys((k) => {
    if (k === 'ok' || k === 'cancel') advance()
  })

  return (
    <>
      {/* 画面全体が タップの 受け口（SKIP ボタンは この上に ある） */}
      <div className="sl-tap" onClick={advance} aria-hidden="true" />
      <div
        className={`sl-win sl-${kind}`}
        style={color ? ({ '--sl-tone': color } as CSSProperties) : undefined}
        onClick={advance}
        role="button"
        aria-label={tr('次へ', 'Next')}
      >
        {speaker && (
          <div className="sl-tag" key={`${speaker}-${kind}`}>
            <span className="sl-name">{speaker}</span>
            {thought && <span className="sl-think">{tr('心の声', 'thinking')}</span>}
          </div>
        )}
        <p className="sl-text" key={id}>
          {text.slice(0, shown)}
          <span className="sl-rest">{text.slice(shown)}</span>
        </p>
        <div className={`sl-foot ${typing ? '' : 'ready'}`}>
          {hint && !typing && (
            <span className="sl-hint">{keyboard ? tr('Enter で すすむ', 'Press Enter to continue') : tr('タップで すすむ', 'Tap to continue')}</span>
          )}
          <span className="sl-next" aria-hidden="true">
            <svg viewBox="0 0 24 24" width="1em" height="1em">
              <path d="M6 9.5l6 6 6-6" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" />
            </svg>
          </span>
        </div>
      </div>
    </>
  )
}

/** 物語の 進み具合の バーと、2回 押すと 飛ばせる SKIP ボタン（うっかり 押しても 物語が 消えない） */
export function StoryTop({ progress, onSkip }: { progress: number; onSkip(): void }) {
  const [armed, setArmed] = useState(false)
  useEffect(() => {
    if (!armed) return
    const t = setTimeout(() => setArmed(false), 2600)
    return () => clearTimeout(t)
  }, [armed])
  return (
    <div className="sl-top">
      <div className="sl-progress" role="progressbar" aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(progress * 100)}>
        <i style={{ width: `${Math.max(2, progress * 100)}%` }} />
      </div>
      <button
        type="button"
        className={`sl-skip ${armed ? 'armed' : ''}`}
        onClick={() => {
          if (armed) return onSkip()
          sfx('cursor')
          setArmed(true)
        }}
      >
        {armed ? tr('もう一度 押すと スキップ', 'Tap again to skip') : tr('スキップ', 'Skip')}
        <span className="sl-skip-ico" aria-hidden="true">
          ▶▶
        </span>
      </button>
    </div>
  )
}
