import { useEffect, useRef, useState } from 'react'
import './MenuToast.css'
import { tr } from '../game/lang'
import { reduceMotion } from './QuestClear'

/** メニューの 知らせ（セーブ・入力方式の 切りかえ など）。key が 変わる たびに 出しなおす */
export interface MenuNotice {
  key: number
  kind: 'save' | 'info'
  /** info の ときの 絵 */
  icon?: string
  text: string
  /** セーブ：場所・Lv・時刻 */
  sub?: string
}

/**
 * 会話窓の 代わりに 画面の 上（PC は 右下の あいた 所）から すっと 出て 消える 丸い 札。
 * セーブは 緑の 丸に チェックが 描かれて 波紋が 広がる。押すと すぐ とじる。
 */
export function MenuToast({ n, onDone }: { n: MenuNotice | null; onDone(): void }) {
  const [leftKey, setLeftKey] = useState(0)
  const timer = useRef(0)
  useEffect(() => {
    if (!n) return
    const k = n.key
    // 長い 文は 読める だけの 時間 出しておく
    const ms = n.kind === 'save' ? 2400 : Math.min(6000, 2600 + n.text.length * 35)
    timer.current = window.setTimeout(() => leave(k), ms)
    return () => clearTimeout(timer.current)
  }, [n?.key]) // eslint-disable-line react-hooks/exhaustive-deps
  const leave = (k: number) => {
    // 動きを へらす 設定では 引っこむ アニメが 無いので すぐ 消す
    if (reduceMotion()) return onDone()
    setLeftKey(k)
  }
  if (!n) return null
  const leaving = leftKey === n.key
  return (
    <div
      key={n.key}
      className={`menu-toast ${n.kind}${leaving ? ' out' : ''}`}
      role="status"
      aria-live="polite"
      onClick={(e) => {
        e.stopPropagation()
        leave(n.key)
      }}
      onAnimationEnd={(e) => {
        if (leaving && e.target === e.currentTarget) onDone()
      }}
    >
      <span className="mt-badge" aria-hidden>
        {n.kind === 'save' ? (
          <>
            <span className="mt-ripple" />
            <svg viewBox="0 0 24 24" className="mt-check">
              <path d="M6 12.5l4 4 8-9" />
            </svg>
          </>
        ) : (
          <span className="mt-ico">{n.icon ?? 'ℹ️'}</span>
        )}
      </span>
      <span className="mt-text">
        <b>{n.text}</b>
        {n.sub && <small>{n.sub}</small>}
      </span>
    </div>
  )
}

/** セーブの 知らせの 下の 行：「セルノ ・ Lv5 ・ 14:32」 */
export function saveSub(place: string, lv: number, d = new Date()) {
  const t = `${d.getHours()}:${String(d.getMinutes()).padStart(2, '0')}`
  return `${place} ・ Lv${lv} ・ ${t}`
}

export const SAVE_TITLE = () => tr('セーブしました', 'Game saved')
