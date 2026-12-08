import { useEffect, useMemo, useRef, useState, type CSSProperties, type ReactNode } from 'react'
import { makeCtx, type QuestDef } from '../data/quests'
import { tr } from '../game/lang'
import { npcName } from '../data/en'
import { addr, colName, evaluate, formatValue, parseAddr, type Grid, type Value } from '../game/formula'
import { guideChips, pickRef, rangeCells, stepCells, toggleLastRef, tryFormula, type GuideStep, type TryResult } from '../game/guide'
import { FormulaPad } from './FormulaPad'
import { FormulaLine } from './FormulaLine'
import { colorParts, REF_COLORS, refCellColors, refSegments } from '../game/formulaTokens'
import { useCellPick } from './useCellPick'
import { useFitWidths } from './useFitWidths'
import { stretchWidths, useBoxSize } from './useStretch'
import { jingle, sfx } from '../game/sound'
import { QuestClear } from './QuestClear'
import { Portrait, type PortraitSrc } from './Portrait'
import { withTerms } from './terms'
import { SPEAKER_LOOKS } from '../data/maps'

interface Props {
  quest: QuestDef
  steps: GuideStep[]
  onClear(hintsUsed: number): void
  exp?: number
  onClose(): void
}

/** 表の 行番号の 列の 幅・見出し行の 高さ（px） */
const ROWHEAD_W = 30
const HEAD_H = 24

const shuffle = <T,>(a: T[]) => [...a].sort(() => Math.random() - 0.5)

/** 2つの 表で 中身が 変わった セル */
function diffCells(a: Grid, b: Grid): string[] {
  const out: string[] = []
  b.forEach((row, r) => row.forEach((cell, c) => (a[r]?.[c]?.raw !== cell.raw || !!a[r]?.[c]?.bold !== !!cell.bold) && out.push(addr(r, c))))
  return out
}

/**
 * スマホ用の 依頼画面（ステップ式）。
 * 表は タップで 数式を のぞける。答えは 選択肢か、数式ボタン（または 表の タップ・長押しドラッグ）で 組み立てる。
 */
export function GuidedQuest({ quest, steps, onClear, onClose, exp }: Props) {
  const history = useMemo(() => quest.history?.() ?? [], [quest])
  const [grid, setGrid] = useState<Grid>(() => quest.grid())
  const actions = useRef(new Set<string>())
  const [i, setI] = useState(0)
  const step = steps[i]
  const puzzle = quest.kind === 'puzzle'
  const last = i === steps.length - 1

  const [solved, setSolved] = useState(false)
  const [picked, setPicked] = useState<string[]>([])
  const [chips, setChips] = useState<string[]>([])
  const [trial, setTrial] = useState<TryResult | null>(null)
  const [msg, setMsg] = useState<string | null>(null)
  const [hintOpen, setHintOpen] = useState(false)
  const [hints, setHints] = useState(0)
  // やることは ステップの 問題文で 伝わるので、最初は 閉じて 表を 広く 見せる
  const [brief, setBrief] = useState(false)
  const card = useRef<HTMLDivElement>(null)
  const [changed, setChanged] = useState<{ cells: string[]; key: number }>({ cells: [], key: 0 })
  const [cleared, setCleared] = useState(false)
  // 答えた 手ごたえ：まちがえた ボタン（や 数式）を ゆらす。key を 変えて アニメを 毎回 やり直す
  const [shake, setShake] = useState<{ target: string; key: number }>({ target: '', key: 0 })
  const nudge = (target: string) => setShake((s) => ({ target, key: s.key + 1 }))
  // この ステップで まちがえた 回数（2回で ヒントを すすめる。0回で 正解なら「一発正解」）
  const [tries, setTries] = useState(0)
  const miss = (target: string, m: string) => {
    sfx('wrong')
    nudge(target)
    setTries((t) => t + 1)
    setMsg(m)
  }

  const focusOf = (s: GuideStep) => (s.kind === 'formula' ? s.target : s.focus?.split(':')[0]) ?? null
  const [inspect, setInspect] = useState<string | null>(() => focusOf(steps[0]))

  const order = useMemo(() => (step.kind === 'choice' ? shuffle([step.answer, ...step.wrong]) : []), [step])
  // 選択肢の 中の セル番地・範囲に 色を つける（表計算アプリの 数式と 同じ：同じ セルは どの 選択肢でも 同じ 色）。
  // 色は セル番地の 順（列→行）で 決める。正解の 参照から 決めると「青い 番地が 正解」と わかって しまうため
  const optRefs = useMemo(() => {
    if (step.kind !== 'choice') return new Map<string, ReturnType<typeof refSegments>>()
    const opts = [step.answer, ...step.wrong]
    const keys = new Set(opts.flatMap((c) => refSegments(c, new Map()).flatMap((x) => (x.ref ? [x.ref] : []))))
    const colorOf = new Map([...keys].sort((a, b) => a.localeCompare(b, 'en', { numeric: true })).map((k, n) => [k, n % REF_COLORS]))
    return new Map(opts.map((c) => [c, refSegments(c, colorOf)]))
  }, [step])
  /** 表で 囲んで 見せる 選択肢（まちがえた ものは その 参照先を 点線で、正解は 実線で） */
  const [peek, setPeek] = useState<string | null>(null)
  const groups = useMemo(
    () => (step.kind === 'formula' ? guideChips(step, grid.length, grid[0].length, quest.town) : []),
    [step], // eslint-disable-line react-hooks/exhaustive-deps
  )

  const shown = trial?.grid ?? grid
  const values = useMemo(() => trial?.values ?? evaluate(shown), [shown, trial])

  const markChanged = (cells: string[]) => setChanged((c) => ({ cells, key: c.key + 1 }))

  const choose = (c: string) => {
    if (step.kind !== 'choice' || solved || picked.includes(c)) return
    // 選んだ 答えが セルを 指して いるなら、表で その 場所を 見せ、名前ボックスにも 出す
    const firstRef = optRefs.get(c)?.find((x) => x.ref)?.ref
    setPeek(firstRef ? c : null)
    if (firstRef) setInspect(firstRef.split(':')[0])
    if (c !== step.answer) {
      setPicked([...picked, c])
      miss(c, puzzle ? tr('……石版は 反応しない。', '...The tablet does not respond.') : tr('ちがうようだ……。もう一度 考えてみよう。', "That doesn't seem right... Think it over again."))
      return
    }
    sfx('correct')
    const next = step.apply ? step.apply(grid, history) : grid
    markChanged(diffCells(grid, next))
    setGrid(next)
    step.actions?.forEach((a) => actions.current.add(a))
    setSolved(true)
    setMsg(null)
  }

  const editChips = (next: string[]) => {
    setChips(next)
    setTrial(null)
    setMsg(null)
  }

  const submit = () => {
    if (step.kind !== 'formula' || !chips.length) return
    const r = tryFormula(grid, step, '=' + chips.join(''), puzzle)
    if (r.msg) {
      setTrial(r)
      miss('formula', r.msg)
      if (r.wrong[0]) setInspect(r.wrong[0])
      return
    }
    sfx('correct')
    setGrid(r.grid)
    setTrial(null)
    markChanged(stepCells(step))
    if (step.fill) actions.current.add('fill')
    setInspect(step.target)
    setSolved(true)
    setMsg(null)
  }

  const next = () => {
    if (last) {
      // 念のため 元の 依頼の 判定でも 確かめる
      const res = quest.check(makeCtx(grid, evaluate(grid), actions.current))
      if (res === null) {
        jingle('clear')
        setCleared(true)
      } else {
        sfx('wrong')
        setMsg(res)
      }
      return
    }
    sfx('select')
    const s = steps[i + 1]
    setI(i + 1)
    setSolved(false)
    setPicked([])
    setChips([])
    setTrial(null)
    setMsg(null)
    setHintOpen(false)
    setTries(0)
    setShake({ target: '', key: 0 })
    setPeek(null)
    setInspect(focusOf(s))
    card.current?.scrollTo({ top: 0 })
  }

  // 数式の 入力中は、表を タップ・ドラッグして セル・範囲を 入れられる
  const picking = step.kind === 'formula' && !solved
  const pickFromSheet = (ref: string) => {
    setInspect(ref.split(':')[0])
    if (ref !== (step.kind === 'formula' ? step.target : '')) editChips(pickRef(chips, ref))
  }

  // 表の 目立たせる 場所
  const focus = new Set(step.kind === 'formula' ? [step.target] : step.focus ? rangeCells(step.focus) : [])
  // 組み立て中の 数式：参照ごとに 色を つけ、表の 同じ セルも 同じ 色で 囲む（表計算アプリと 同じ）
  const painted = useMemo(() => colorParts(step.kind === 'formula' ? chips : []), [step.kind, chips])
  const fillArea = new Set(step.kind === 'formula' && step.fill ? rangeCells(step.fill) : [])
  const wrong = new Set(trial?.wrong ?? [])
  // えらぶ 問題で 選んだ 答えの 参照先（表の セル → 色）
  const peekCells = useMemo(
    () => (peek && optRefs.get(peek) ? refCellColors(optRefs.get(peek)!, grid.length, grid[0].length) : null),
    [peek, optRefs, grid],
  )

  const fillEnd = step.kind === 'formula' && step.fill ? step.fill.split(':')[1] : null

  // 正解したら、緑に なった 答え（や 数式）が 判定シートの 上に 見えるように 送る
  useEffect(() => {
    if (!solved) return
    const id = requestAnimationFrame(() => card.current?.querySelector('.guide-choice.yes, .fpad-formula')?.scrollIntoView({ block: 'nearest' }))
    return () => cancelAnimationFrame(id)
  }, [solved, i])

  const canHint = !puzzle && !!step.hint
  const openHint = () => {
    if (!hintOpen) setHints((h) => h + 1)
    setHintOpen(!hintOpen)
  }

  /** まちがいの 知らせ（まちがえる たびに ポンと 出直す。2回 まちがえたら ヒントを すすめる） */
  const feedback = msg && (
    <div key={shake.key} className="qs-fb guide-fb" role="alert">
      <span className="qs-fb-badge" aria-hidden="true">
        ✕
      </span>
      <div className="qs-fb-body">
        {!solved && (
          <b className="qs-fb-title">{puzzle ? tr('反応が ない……', 'No response...') : tries >= 3 ? tr('あきらめないで！', "Don't give up!") : tries === 2 ? tr('もう一息！', 'Almost there!') : tr('おしい！', 'Not quite!')}</b>
        )}
        <p>{msg}</p>
        {!solved && tries >= 2 && canHint && !hintOpen && (
          <button className="qs-fb-hint" onClick={openHint}>
            💡 {tr('ヒントを 見てみる？', 'Want a hint?')}
          </button>
        )}
      </div>
    </div>
  )

  // 問題を 出すのは 依頼人：顔の 横の ふきだしに 問題文。まちがえると 首を かしげ、正解で はねる
  const asker: PortraitSrc | null = !puzzle && SPEAKER_LOOKS[quest.npc] ? { spec: SPEAKER_LOOKS[quest.npc] } : null
  const mood = solved ? 'yay' : msg ? 'oops' : ''

  const filled = i + (solved ? 1 : 0)
  // 選択肢が どれも 短いときは 2列に 並べて、親指の 届く 範囲に まとめる
  const twoCols = step.kind === 'choice' && order.length === 4 && order.every((c) => c.length <= 9)

  return (
    <div className="quest-overlay guided">
      <div className="quest">
        <header className="gq-head">
          <button className="gq-x" onClick={onClose} aria-label={tr('あきらめる', 'Give up')} title={tr('あきらめる', 'Give up')}>
            <svg viewBox="0 0 16 16" aria-hidden="true">
              <path d="M3 3l10 10M13 3L3 13" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" />
            </svg>
          </button>
          {/* 進み具合：1本の バー。正解すると のびる */}
          <div
            className="gq-bar"
            role="progressbar"
            aria-valuemin={0}
            aria-valuemax={steps.length}
            aria-valuenow={filled}
            aria-label={tr(`${steps.length}ステップ中 ${filled}`, `${filled} of ${steps.length} steps`)}
          >
            <span style={{ width: `${(filled / steps.length) * 100}%` }} />
          </div>
          <div className="gq-count">
            {i + 1}
            <small>/{steps.length}</small>
          </div>
        </header>
        <div className="gq-sub">
          <span className={`gq-tag ${puzzle ? 'puzzle' : ''}`}>{puzzle ? tr('🧩 謎解き', '🧩 Puzzle') : tr('📜 依頼', '📜 Request')}</span>
          <span className="gq-title">
            {quest.title}
            {!puzzle && <small>{tr(`${quest.npc}より`, `from ${npcName(quest.npc)}`)}</small>}
          </span>
          <button className={`gq-brief-btn ${brief ? 'on' : ''}`} aria-expanded={brief} onClick={() => setBrief(!brief)}>
            {brief ? tr('▲ とじる', '▲ Hide') : tr('📋 やること', '📋 Task')}
          </button>
        </div>
        {brief && (
          <div className="gq-brief">
            <ol>
              {quest.task.map((t, k) => (
                <li key={t} style={{ '--i': k } as CSSProperties}>
                  <span className="gq-brief-no">{k + 1}</span>
                  {t}
                </li>
              ))}
            </ol>
            <p className="brief-note">{tr('※ 表計算ソフトでの やり方。ここでは 下の 質問に 答えて 進めよう', '* These are the steps in a spreadsheet app. Here, answer the questions below to move ahead.')}</p>
          </div>
        )}

        <Sheet
          grid={shown}
          values={values}
          colWidths={quest.colWidths}
          focus={focus}
          fillArea={fillArea}
          wrong={wrong}
          changed={changed}
          inspect={inspect}
          onInspect={setInspect}
          onPick={picking ? pickFromSheet : null}
          refs={picking ? painted.cells : peekCells ?? undefined}
          peekNo={!!peekCells && !solved}
          peekKey={shake.key}
        />

        <div ref={card} className={`guide-card ${solved ? 'solved' : ''}`}>
          <div key={i} className="guide-step">
            <div className="guide-head">
              <span className="guide-kind">{step.kind === 'choice' ? tr('えらぶ', 'Choose') : tr('数式を 作る', 'Build a formula')}</span>
              {canHint && !solved && (
                <button className={`guide-hint-btn ${hintOpen ? 'on' : ''}`} aria-expanded={hintOpen} onClick={openHint}>
                  💡 {hintOpen ? tr('ヒントを とじる', 'Hide hint') : tr('ヒント', 'Hint')}
                </button>
              )}
            </div>
            {asker ? (
              <div className={`gq-ask ${mood}`}>
                <Portrait key={`${mood}-${shake.key}`} src={asker} className="gq-ask-face" />
                <p className="guide-q gq-ask-q" aria-label={tr(`${quest.npc}の 質問：${step.q}`, `${npcName(quest.npc)} asks: ${step.q}`)}>
                  {withTerms(step.q, 'quiz-term')}
                </p>
              </div>
            ) : (
              <p className="guide-q">{withTerms(step.q, 'quiz-term')}</p>
            )}
            {hintOpen && !solved && <p className="hint guide-hint">💡 {withTerms(step.hint ?? '', 'quiz-term')}</p>}
            {!solved && step.kind !== 'choice' && feedback}

            {step.kind === 'choice' ? (
              <div className={`guide-choices ${twoCols ? 'two' : ''}`}>
                {order.map((c, k) => (
                  <button
                    key={shake.target === c ? `${c}-${shake.key}` : c}
                    style={{ '--i': k } as CSSProperties}
                    className={`guide-choice ${picked.includes(c) ? 'no' : ''} ${solved && c === step.answer ? 'yes' : ''} ${solved && c !== step.answer ? 'dim' : ''} ${shake.target === c ? 'shake' : ''}`}
                    disabled={solved || picked.includes(c)}
                    onClick={() => choose(c)}
                  >
                    <span className="num" aria-hidden="true">
                      {k + 1}
                    </span>
                    <span className="txt">
                      {(optRefs.get(c) ?? [{ text: c }]).map((x, j) =>
                        x.ref ? (
                          <span key={j} className={`gq-rf rc${x.color}`}>
                            {x.text}
                          </span>
                        ) : (
                          x.text
                        ),
                      )}
                    </span>
                  </button>
                ))}
                {/* まちがいの 知らせは 選択肢の 下に 出す（ボタンが 指の 下で ずれないように） */}
                {!solved && feedback}
              </div>
            ) : (
              <>
                <FormulaLine
                  key={shake.target === 'formula' ? shake.key : 0}
                  className={`${shake.target === 'formula' ? 'shake' : ''} ${solved ? 'ok' : ''}`}
                  target={step.target}
                  parts={painted.parts}
                  done={solved}
                  placeholder={solved ? undefined : tr('ボタンか、表を タップ（長押しで 範囲）', 'Tap a button or the sheet (hold for a range)')}
                />
                {!solved && (
                  <>
                    <FormulaPad
                      groups={groups}
                      onChip={(t) => editChips([...chips, t])}
                      actions={[
                        { label: 'F4 ($)', kind: 'abs', onClick: () => editChips(toggleLastRef(chips)), disabled: !chips.length },
                        { label: tr('クリア', 'Clear'), kind: 'clear', onClick: () => editChips([]), disabled: !chips.length },
                        { label: '⌫', kind: 'del', onClick: () => editChips(chips.slice(0, -1)), disabled: !chips.length },
                      ]}
                    />
                    <button className="guide-go gq-go" disabled={!chips.length || !!trial} onClick={submit}>
                      {fillEnd ? tr(`${step.target} に 入れて、${fillEnd} まで オートフィル`, `Enter in ${step.target} and AutoFill to ${fillEnd}`) : tr(`${step.target} に 入れる`, `Enter in ${step.target}`)}
                    </button>
                  </>
                )}
              </>
            )}
          </div>
        </div>

        {/* 判定シート：正解すると 画面の 下から すべり出る。説明と 大きな「つづける」 */}
        {solved && (
          <div key={i} className="gq-sheet" role="status">
            <div className="gq-sheet-top">
              <span className="gq-badge" aria-hidden="true">
                ✓
              </span>
              <b className="gq-mark">{puzzle ? tr('石版が 光った！', 'The tablet glows!') : tr('せいかい！', 'Correct!')}</b>
              {tries === 0 && !puzzle && <span className="gq-perfect">{tr('⚡ 一発正解', '⚡ First try')}</span>}
            </div>
            <p className="gq-explain">{withTerms(step.explain, 'quiz-term')}</p>
            {feedback}
            <button className="guide-go gq-next" onClick={next}>
              {last ? tr('これで どうだ！', 'How about this!') : tr('つづける', 'Continue')}
            </button>
          </div>
        )}
      </div>

      {cleared && <QuestClear quest={quest} hints={hints} exp={exp} onContinue={() => onClear(hints)} />}
    </div>
  )
}

// ---------------------------------------------------------------- 表（見るだけ。タップで 数式を のぞける）
interface SheetProps {
  grid: Grid
  values: Value[][]
  colWidths?: number[]
  focus: Set<string>
  fillArea: Set<string>
  wrong: Set<string>
  changed: { cells: string[]; key: number }
  inspect: string | null
  onInspect(a: string): void
  /** 数式の 入力中：タップした セル・ドラッグした 範囲を 数式に 入れる */
  onPick: ((ref: string) => void) | null
  /** 数式が 参照している セル → 色 */
  refs?: Map<string, number>
  /** refs が まちがえた 選択肢の 参照先（点線で 囲み、✕ の 印） */
  peekNo?: boolean
  /** まちがえる たびに 囲みの 動きを やり直す */
  peekKey?: number
}

function Sheet({ grid, values, colWidths, focus, fillArea, wrong, changed, inspect, onInspect, onPick, refs, peekNo, peekKey }: SheetProps) {
  const scroller = useRef<HTMLDivElement>(null)
  const { selecting, handlers, ref } = useCellPick(onPick, scroller)
  const cols = grid[0].length
  // 画面の 広さに 合わせる：列は 横幅いっぱいまで、行は 指で 押しやすい 高さまで 広げ、
  // 下と 右の 余りは 薄い 空きマスで うめる（表計算アプリの ように シートが 画面の 端まで 続いて 見える）
  const box = useBoxSize(scroller)
  const rows = grid.length
  const rowH = box.h ? Math.max(28, Math.min(40, Math.floor((box.h - HEAD_H) / rows) - 1)) : 26
  const roomy = rowH >= 34
  // 列の 幅：依頼で 決めた 幅（少し 詰める）を もとに、文字が 切れない ところまで 広げる
  const fitWidths = useFitWidths(
    Array.from({ length: cols }, (_, c) => Math.round((colWidths?.[c] ?? 80) * 0.9)),
    grid.map((row, r) => row.map((cell, c) => ({ text: formatValue(values[r]?.[c] ?? null), bold: cell.bold }))),
    scroller,
    'td',
    roomy ? 16 : 12,
    220,
    roomy,
  )
  const widths = box.w ? stretchWidths(fitWidths, box.w - ROWHEAD_W - 1, 1.8) : fitWidths
  const restW = box.w ? box.w - ROWHEAD_W - 1 - widths.reduce((a, b) => a + b, 0) : 0
  const spareRows = box.h ? Math.max(0, Math.floor((box.h - HEAD_H - rows * (rowH + 1) - 2) / (rowH + 1))) : 0
  const spareCol = restW >= 24
  const flash = new Set(changed.cells)

  // 目立たせる セルが 見えるように スクロール
  // 選んだ 答えの 参照先を 見せて いる ときは そちらを 優先
  const peeking = !!refs && !onPick
  const target = (peeking && inspect) || ([...focus][0] ?? inspect)
  useEffect(() => {
    if (!target) return
    scroller.current?.querySelector(`[data-a="${target}"]`)?.scrollIntoView({ block: 'nearest', inline: 'nearest' })
  }, [target])

  const raw = inspect ? (() => {
    const { r, c } = parseAddr(inspect)
    return grid[r]?.[c]?.raw ?? ''
  })() : ''
  let bar: ReactNode = raw
  if (raw.startsWith('=')) bar = <span className="gs-formula">{raw}</span>

  return (
    <div className="gsheet">
      <div className="gs-bar">
        <span className="gs-name">{inspect ?? ''}</span>
        <span className="gs-fx">fx</span>
        <span className="gs-raw">{bar}</span>
      </div>
      <div className="gs-scroll" ref={scroller}>
        <table
          ref={ref}
          className={`gs-table ${onPick ? 'picking' : ''} ${roomy ? 'roomy' : ''} ${peeking ? `peek ${peekNo ? 'no' : 'yes'}` : ''}`}
          style={{ width: ROWHEAD_W + widths.reduce((a, b) => a + b, 0) + (spareCol ? restW : 0), '--gs-row': `${rowH}px` } as CSSProperties}
          {...handlers}
        >
          <colgroup>
            <col style={{ width: ROWHEAD_W }} />
            {widths.map((w, c) => (
              <col key={c} style={{ width: w }} />
            ))}
            {spareCol && <col style={{ width: restW }} />}
          </colgroup>
          <thead>
            <tr>
              <th />
              {widths.map((_, c) => (
                <th key={c}>{colName(c)}</th>
              ))}
              {spareCol && <th className="gs-spare">{colName(cols)}</th>}
            </tr>
          </thead>
          <tbody>
            {grid.map((row, r) => (
              <tr key={r}>
                <th>{r + 1}</th>
                {row.map((cell, c) => {
                  const a = addr(r, c)
                  const v = values[r]?.[c] ?? null
                  const cls = [
                    typeof v === 'number' ? 'num' : '',
                    typeof v === 'object' && v !== null ? 'err' : '',
                    cell.bold ? 'bold' : '',
                    focus.has(a) ? 'focus' : fillArea.has(a) ? 'area' : '',
                    wrong.has(a) ? 'wrong' : '',
                    a === inspect ? 'inspect' : '',
                    selecting.has(a) ? 'selecting' : '',
                    refs?.has(a) ? `ref rc${refs.get(a)}` : '',
                  ].join(' ')
                  // 選んだ 答えの 範囲は、外側の 辺だけを 囲んで 1つの 四角に 見せる（となりが 同じ 色なら その 辺は 引かない）
                  const edge = (rr: number, cc: number) => (refs?.get(addr(rr, cc)) === refs?.get(a) ? '0px' : '2px')
                  const edges =
                    peeking && refs.has(a)
                      ? ({ '--et': r ? edge(r - 1, c) : '2px', '--eb': edge(r + 1, c), '--el': c ? edge(r, c - 1) : '2px', '--er': edge(r, c + 1) } as CSSProperties)
                      : undefined
                  return (
                    <td key={flash.has(a) ? `${c}-${changed.key}` : peeking && refs.has(a) ? `${c}-p${peekKey}` : c} data-a={a} className={`${cls} ${flash.has(a) ? 'gs-new' : ''}`} style={edges} onClick={onPick ? undefined : () => onInspect(a)}>
                      {formatValue(v)}
                    </td>
                  )
                })}
                {spareCol && <td className="gs-spare" aria-hidden="true" />}
              </tr>
            ))}
            {Array.from({ length: spareRows }, (_, k) => (
              <tr key={`spare-${k}`} className="gs-spare" aria-hidden="true">
                <th>{rows + k + 1}</th>
                {widths.map((_, c) => (
                  <td key={c} />
                ))}
                {spareCol && <td />}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  )
}
