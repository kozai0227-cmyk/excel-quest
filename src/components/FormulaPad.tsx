import { useState, type ReactNode } from 'react'
import './FormulaPad.css'
import type { ChipGroup } from '../game/formulaTokens'
import { sfx } from '../game/sound'

export interface PadAction {
  label: ReactNode
  onClick(): void
  kind?: 'main' | 'sub' | 'del' | 'clear' | 'abs'
  disabled?: boolean
}

interface Props {
  groups: ChipGroup[]
  onChip(t: string): void
  actions: PadAction[]
}

/** スマホ用：数式を ボタンで 組み立てる キーボード。押すと キーが 沈み、短い キーは 上に 大きな 吹き出しが 出る */
export function FormulaPad({ groups, onChip, actions }: Props) {
  const [hot, setHot] = useState<string | null>(null)
  // タップしても 入力欄の フォーカスを うばわない。押した キーを 覚えて 吹き出しを 出す
  const down = (id: string) => (e: React.PointerEvent) => {
    e.preventDefault()
    setHot(id)
  }
  const up = () => setHot(null)
  return (
    <div className="fpad" onPointerUp={up} onPointerCancel={up} onPointerLeave={up}>
      <div className="fpad-actions">
        {actions.map((a, i) => (
          <button
            key={i}
            type="button"
            className={`chip act ${a.kind ?? ''} ${hot === `a${i}` ? 'hot' : ''}`}
            disabled={a.disabled}
            onPointerDown={down(`a${i}`)}
            onClick={() => {
              sfx(a.kind === 'del' || a.kind === 'clear' ? 'cancel' : 'cursor')
              a.onClick()
            }}
          >
            {a.label}
          </button>
        ))}
      </div>
      <div className="fpad-groups">
        {groups.map((g) => (
          <div key={g.label} className={`fpad-group ${g.keypad ? 'keypad' : ''}`}>
            <span className="fpad-label">{g.label}</span>
            <div className="fpad-chips">
              {g.chips.map((t) => {
                const id = `${g.label}:${t}`
                const isFn = t.endsWith('(') && t.length > 1
                return (
                  <button
                    key={t}
                    type="button"
                    className={`chip ${isFn ? 'fn' : /^\$?[A-Z]{1,3}\$?\d+/.test(t) ? 'ref' : t.length <= 2 ? 'sym' : 'lit'} ${hot === id ? 'hot' : ''}`}
                    data-k={t.length <= 2 ? t : undefined}
                    onPointerDown={down(id)}
                    onClick={() => {
                      sfx('cursor')
                      onChip(t)
                    }}
                  >
                    {isFn ? (
                      <>
                        {t.slice(0, -1)}
                        <span className="chip-paren">(</span>
                      </>
                    ) : (
                      t
                    )}
                  </button>
                )
              })}
            </div>
          </div>
        ))}
      </div>
    </div>
  )
}
