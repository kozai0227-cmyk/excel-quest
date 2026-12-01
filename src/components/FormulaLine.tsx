import type { FormulaPart } from '../game/formulaTokens'

interface Props {
  target: string
  parts: FormulaPart[]
  placeholder?: string
  /** 正解して 入った あと（カーソルを 消す） */
  done?: boolean
  className?: string
}

/** スマホ：組み立て中の 数式。関数・参照（色つき）・記号を 色分けし、さいごに 押した 部品を はねさせる */
export function FormulaLine({ target, parts, placeholder, done, className = '' }: Props) {
  return (
    <div className={`fpad-formula ${className}`} aria-live="polite">
      <span className="fpad-target">{target}</span>
      <span className="fpad-text">
        <span className="fl-eq">=</span>
        {parts.map((p, i) => (
          <span key={`${i}-${p.text}`} className={`fl-${p.kind} ${p.color !== undefined ? `rc${p.color}` : ''} ${p.last ? 'fl-last' : ''}`}>
            {p.text}
          </span>
        ))}
        {!done && <span className="fl-caret" aria-hidden="true" />}
        {!parts.length && placeholder && <span className="fpad-ph">{placeholder}</span>}
      </span>
    </div>
  )
}
