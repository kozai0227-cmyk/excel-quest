import { PLAYER_SPEC } from '../data/maps'
import { tr } from '../game/lang'
import { sfx } from '../game/sound'
import type { GameState } from '../game/types'
import { Portrait } from './Portrait'
import './TitleConfirm.css'

const FACE = { spec: PLAYER_SPEC }

/**
 * タイトル：セーブが あるのに「はじめから」を 選んだ ときの 確認シート。
 * 消える ことに なる 冒険（顔・Lv・名前・場所・章・達成率・解いた 依頼など）を 見せ、
 * いちばん 押しやすい 所に 安全な「つづきから 遊ぶ」、その下に 赤い「はじめから 始める」。
 * cursor：0＝つづきから 1＝はじめから（キー操作の ときだけ 枠を 出す）
 */
export function TitleConfirm({
  save,
  sum,
  cursor,
  keyNav,
  onCursor,
  onCancel,
  onContinue,
  onNew,
}: {
  save: GameState
  sum: { chapter: string; place: string; pct: number }
  cursor: number
  keyNav: boolean
  onCursor(i: number): void
  onCancel(): void
  onContinue(): void
  onNew(): void
}) {
  const stats = [
    { icon: '📜', n: save.solved.length, label: tr('解いた 依頼', 'Solved') },
    { icon: '👑', n: save.bosses.length, label: tr('倒した ボス', 'Bosses') },
    { icon: '✨', n: save.skills.length, label: tr('覚えた ワザ', 'Skills') },
  ]
  return (
    <div
      className="tcf-layer"
      onClick={(e) => {
        if (e.target === e.currentTarget) {
          sfx('cancel')
          onCancel()
        }
      }}
    >
      <div className={`tcf-card ${keyNav ? 'key-nav' : ''}`} role="alertdialog" aria-modal="true" aria-labelledby="tcf-title" aria-describedby="tcf-desc">
        <button
          type="button"
          className="tcf-close"
          aria-label={tr('とじる', 'Close')}
          data-nosfx
          onClick={() => {
            sfx('cancel')
            onCancel()
          }}
        >
          ×
        </button>
        <div className="tcf-icon" aria-hidden>
          <span>↺</span>
        </div>
        <h2 id="tcf-title">{tr('はじめから 始めますか？', 'Start a new game?')}</h2>
        <p id="tcf-desc" className="tcf-desc">
          <span>{tr('いまの 冒険は 次の セーブで 上書きされます。', 'Your current adventure will be overwritten the next time you save.')}</span>
          <span>{tr('もとに もどす ことは できません。', "This can't be undone.")}</span>
        </p>
        <div className="tcf-save">
          <div className="tcf-save-top">
            <span className="tcf-face" aria-hidden>
              <Portrait src={FACE} className="portrait tcf-portrait" />
              <span className="tcf-lv">
                <small>Lv</small>
                {save.level}
              </span>
            </span>
            <span className="tcf-who">
              <b>{save.name}</b>
              <span>
                {sum.chapter}・{sum.place}
              </span>
            </span>
            <span className="tcf-pct">
              <b>{sum.pct}%</b>
              <small>{tr('達成率', 'done')}</small>
            </span>
          </div>
          <span className="tcf-bar" aria-hidden>
            <i style={{ width: `${Math.max(3, sum.pct)}%` }} />
          </span>
          <ul className="tcf-stats">
            {stats.map((s) => (
              <li key={s.label}>
                <span aria-hidden>{s.icon}</span>
                <b>{s.n}</b>
                <small>{s.label}</small>
              </li>
            ))}
          </ul>
        </div>
        <p className="tcf-keep">
          <span aria-hidden>✓</span>
          {tr('ふくしゅうの書の 連続日数と 苦手は そのまま 残ります', 'Your Book of Review streak and weak spots are kept')}
        </p>
        <div className="tcf-actions">
          <button
            type="button"
            className={`tcf-btn tcf-keep-btn ${cursor === 0 ? 'on' : ''}`}
            data-nosfx
            onPointerEnter={(e) => e.pointerType === 'mouse' && onCursor(0)}
            onClick={() => {
              sfx('select')
              onContinue()
            }}
          >
            <span aria-hidden>▶</span>
            {tr('つづきから 遊ぶ', 'Keep playing')}
          </button>
          <button
            type="button"
            className={`tcf-btn tcf-new-btn ${cursor === 1 ? 'on' : ''}`}
            data-nosfx
            onPointerEnter={(e) => e.pointerType === 'mouse' && onCursor(1)}
            onClick={() => {
              sfx('select')
              onNew()
            }}
          >
            {tr('はじめから 始める', 'Start over')}
          </button>
        </div>
      </div>
    </div>
  )
}
