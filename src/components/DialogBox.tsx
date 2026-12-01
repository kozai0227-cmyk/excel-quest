import { useEffect, useRef, useState } from 'react'
import { useKeys } from '../game/keys'
import { useInputMode } from '../game/inputMode'
import { Portrait, type PortraitSrc } from './Portrait'
import { cue, sfx } from '../game/sound'
import { npcName } from '../data/en'
import { typeStep, useTextSpeed } from '../game/textSpeed'
import './DialogBox.css'

/** 動きを 減らす 設定なら 文字送りを せず すぐ 全部 出す */
const calm = () => typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches

// 会話の 中の 関数名・数式・セル番地・エラー表示は 学ぶ 言葉なので、金色の 札に して 目立たせる
const FUNCS = new Set(
  'SUM AVERAGE COUNT COUNTA COUNTIF COUNTIFS SUMIF SUMIFS AVERAGEIF AVERAGEIFS MAX MIN MAXIFS MINIFS ROUND ROUNDUP ROUNDDOWN IF IFS AND OR NOT VLOOKUP XLOOKUP HLOOKUP INDEX MATCH IFERROR LEN LEFT RIGHT MID FIND TRIM SUBSTITUTE TEXT VALUE WEEKDAY MONTH DAY YEAR DATE DATEDIF EDATE EOMONTH TODAY DAYS CONCAT TEXTJOIN UNIQUE FILTER SORT TRUE FALSE'.split(' '),
)
const TERM = /(=?[A-Z][A-Z0-9]*(?:\.[A-Z]+)?\([^()]*\)|#(?:REF!|DIV\/0!|N\/A|NAME\?|VALUE!)|\b[A-Z]{2,}[A-Z0-9]*\b|(?<![A-Za-z0-9$])\$?[A-Z]{1,2}\$?[0-9]{1,4}(?::\$?[A-Z]{1,2}\$?[0-9]{1,4})?(?![A-Za-z0-9]))/g
const isTerm = (w: string) => !/^[A-Z]{2,}[A-Z0-9]*$/.test(w) || FUNCS.has(w)
function withTerms(text: string) {
  return text.split(TERM).map((part, i) =>
    i % 2 && isTerm(part) ? (
      <b key={i} className="dlg-term">
        {part}
      </b>
    ) : (
      part
    ),
  )
}

export interface DialogReq {
  id: number
  speaker?: string
  pages: string[]
  choices?: string[]
  portrait?: PortraitSrc
  /** 'modern' は転生前（現代パート）用のウィンドウ */
  variant?: 'dq' | 'modern'
  tagColor?: string
  resolve: (choice: number) => void
}

export function DialogBox({ req }: { req: DialogReq }) {
  const [page, setPage] = useState(0)
  const [shown, setShown] = useState(0)
  const [cursor, setCursor] = useState(0)
  const text = req.pages[page] ?? ''
  const typing = shown < text.length
  const last = page === req.pages.length - 1
  const choosing = last && !typing && !!req.choices
  const modern = req.variant === 'modern'
  // 設定の「メッセージの 速さ」に 合わせた 文字送り
  const step = typeStep(modern ? 28 : 22, useTextSpeed())
  // 選んだ ボタンを 一瞬 光らせてから 進む（押した 手ごたえ）。2度 押しも 防ぐ
  const [picked, setPicked] = useState<number | null>(null)
  const pickTimer = useRef<ReturnType<typeof setTimeout>>(undefined)
  useEffect(() => () => clearTimeout(pickTimer.current), [])
  // キーボード・十字ボタンで 動かした ときだけ カーソル枠を 出す（指で 押す ときは じゃまに なる）
  const keyboard = useInputMode() === 'keyboard'
  const [keyed, setKeyed] = useState(false)
  const ring = keyboard || keyed

  const pickedRef = useRef(false)
  const choose = (i: number, sound: 'select' | 'cancel' = 'select') => {
    if (pickedRef.current) return
    pickedRef.current = true
    sfx(sound)
    setCursor(i)
    setPicked(i)
    pickTimer.current = setTimeout(() => req.resolve(i), 140)
  }

  // メッセージに 合わせた 効果音（レベルアップ・アイテム など）
  useEffect(() => {
    cue(text)
  }, [page]) // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    if (!typing) return
    if ((!modern && calm()) || !step.ms) return setShown(text.length)
    const t = setTimeout(() => setShown((n) => n + step.chars), step.ms)
    return () => clearTimeout(t)
  }, [typing, shown, modern, text.length, step.ms, step.chars])

  const advance = () => {
    if (typing) return setShown(text.length)
    if (choosing) return choose(cursor)
    sfx('blip')
    if (!last) {
      setPage(page + 1)
      setShown(0)
      return
    }
    req.resolve(-1)
  }

  useKeys((k) => {
    if (pickedRef.current) return
    if (choosing && (k === 'up' || k === 'down')) {
      sfx('cursor')
      setKeyed(true)
      const n = req.choices!.length
      setCursor((c) => (c + (k === 'down' ? 1 : n - 1)) % n)
    } else if (k === 'ok') advance()
    else if (k === 'cancel') {
      if (choosing) choose(req.choices!.length - 1, 'cancel')
      else advance()
    }
  })

  const choices = choosing && (
    <div className={`${modern ? 'win' : 'dlg-choices'} choice-win ${ring ? 'ring' : ''}`} role="menu">
      {req.choices!.map((c, i) => (
        <button
          type="button"
          role="menuitem"
          key={c}
          className={`opt ${i === cursor ? 'on' : ''} ${i === 0 ? 'first' : ''} ${picked === i ? 'picked' : ''}`}
          style={{ animationDelay: `${i * 55}ms` }}
          onPointerEnter={(e) => e.pointerType === 'mouse' && setCursor(i)}
          onClick={(e) => {
            e.stopPropagation()
            choose(i)
          }}
        >
          {c}
        </button>
      ))}
    </div>
  )

  if (modern)
    return (
      <>
        {choices}
        <div className={`vn-win dialog-win ${req.portrait ? 'has-portrait' : ''} ${req.speaker ? 'named' : ''} ${choosing ? 'choosing' : ''}`} onClick={advance}>
          {req.portrait && <Portrait src={req.portrait} />}
          <div className="dialog-body">
            {req.speaker && (
              <div className="speaker" style={req.tagColor ? { background: req.tagColor } : undefined}>
                {npcName(req.speaker)}
              </div>
            )}
            <div className="dialog-text">
              {text.slice(0, shown)}
              {!typing && !choosing && (
                <span className="next" aria-hidden="true">
                  ▼
                </span>
              )}
            </div>
          </div>
        </div>
      </>
    )

  // フィールドの 会話：戦闘の メッセージ窓・状態カードと おそろいの 半透明カード。
  // 顔は 角の 丸い 額に、名前は 上の 縁の 札に。まだ 送っていない 文字の 場所も とっておき、行が がたつかない
  const pages = req.pages.length
  const dots = Math.min(pages, 6)
  const at = pages > 6 ? Math.round((page / (pages - 1)) * 5) : page
  return (
    <div
      className={`win dlg dialog-win ${req.portrait ? 'has-portrait' : ''} ${req.speaker ? 'named' : ''} ${choosing ? 'choosing' : ''}`}
      onClick={advance}
    >
      {choices}
      {req.portrait && <Portrait key={`f-${req.id}`} src={req.portrait} className="portrait dlg-face" />}
      <div className="dialog-body">
        {req.speaker && <div className="speaker">{npcName(req.speaker)}</div>}
        <p key={page} className="dialog-text dlg-text" role="status" aria-live="polite" aria-label={text}>
          <span aria-hidden="true">{withTerms(text.slice(0, shown))}</span>
          <span className="dlg-rest" aria-hidden="true">
            {text.slice(shown)}
          </span>
        </p>
      </div>
      {!choosing && (
        <div className="dlg-foot" aria-hidden="true">
          {dots > 1 && (
            <span className="dlg-dots">
              {Array.from({ length: dots }, (_, n) => (
                <i key={n} className={n < at ? 'done' : n === at ? 'now' : ''} />
              ))}
            </span>
          )}
          <span className={`dlg-next ${typing ? 'wait' : ''}`}>▼</span>
        </div>
      )}
    </div>
  )
}
