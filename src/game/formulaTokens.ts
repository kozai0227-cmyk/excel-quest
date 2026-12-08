import { addr, parseAddr, toggleAbsAt } from './formula'
import { tr } from './lang'

/** スマホ用の「数式ボタン」の ひとまとまり */
export interface ChipGroup {
  label: string
  chips: string[]
  /** 数字キーのように 決まった並びで 表示する */
  keypad?: boolean
}

/** 町（ダンジョン）の順番。ここまでに 習った関数だけを ボタンに出す */
const ORDER = ['celuno', 'cave', 'calculet', 'tower', 'sansho', 'temple', 'ifport', 'ship', 'lookup', 'library', 'pivoria', 'treasury', 'textria', 'printing', 'koyomi', 'clock', 'hope', 'castle']
const FUNCS_AT: Record<string, string[]> = {
  calculet: ['SUM', 'AVERAGE', 'MAX', 'MIN', 'COUNT'],
  sansho: ['ROUND'],
  ifport: ['IF', 'AND', 'OR', 'COUNTIF', 'SUMIF'],
  lookup: ['VLOOKUP', 'IFERROR', 'XLOOKUP'],
  pivoria: ['SUMIFS', 'COUNTIFS', 'AVERAGEIF', 'MAXIFS', 'MINIFS'],
  textria: ['LEFT', 'RIGHT', 'MID', 'LEN', 'TRIM', 'SUBSTITUTE', 'FIND'],
  koyomi: ['YEAR', 'MONTH', 'DAY', 'WEEKDAY', 'EDATE', 'EOMONTH', 'DATEDIF'],
}
export const ALL_FUNCS = Object.values(FUNCS_AT).flat()

/** 覚えたスキル → 使える関数（戦闘の ひっかけ用。まだ習っていない関数は 出さない） */
const SKILL_FUNCS: Record<string, string[]> = {
  SUM: ['SUM'],
  AVERAGE: ['AVERAGE'],
  MAXMIN: ['MAX', 'MIN'],
  COUNT: ['COUNT'],
  round: ['ROUND'],
  if: ['IF'],
  andor: ['AND', 'OR'],
  countif: ['COUNTIF', 'SUMIF'],
  vlookup: ['VLOOKUP'],
  iferror: ['IFERROR'],
  xlookup: ['XLOOKUP'],
  countifs: ['COUNTIFS'],
  sumifs: ['SUMIFS'],
  averageif: ['AVERAGEIF', 'MAXIFS', 'MINIFS'],
  leftright: ['LEFT', 'RIGHT'],
  mid: ['MID'],
  len: ['LEN'],
  clean: ['TRIM', 'SUBSTITUTE'],
  find: ['FIND'],
  dateparts: ['YEAR', 'MONTH', 'DAY'],
  weekday: ['WEEKDAY'],
  edate: ['EDATE', 'EOMONTH'],
  datedif: ['DATEDIF'],
}
export const learnedFuncs = (skills: string[]) => skills.flatMap((s) => SKILL_FUNCS[s] ?? [])

export function funcsFor(town: string): string[] {
  const n = ORDER.indexOf(town)
  const upto = n < 0 ? ORDER : ORDER.slice(0, n + 1)
  return upto.flatMap((t) => FUNCS_AT[t] ?? [])
}

const COMPARE = ['>=', '<=', '>', '<', '<>']
const ARITH = ['+', '-', '*', '/']
const PUNCT = ['(', ')', ':', ',']
const TOKEN = /"[^"]*"?|\$?[A-Z]{1,3}\$?\d+|[A-Z][A-Z0-9.]*|\d+(?:\.\d+)?|<>|>=|<=|[=+\-*/(),:<>&^]|./gu

/** 数式を ボタン単位に 区切る */
export function tokenize(s: string): string[] {
  return s.match(TOKEN) ?? []
}

/** 数式を ボタン単位に 区切る。関数名は 最初の カッコと ひとまとめ（SUM( ）。先頭の = は 最初から 入っているので はずす */
export function formulaChips(s: string): string[] {
  const t = tokenize(s.replace(/\$/g, ''))
  const out: string[] = []
  for (let i = 0; i < t.length; i++) {
    if (/^[A-Z][A-Z0-9.]*$/.test(t[i]) && !isRef(t[i]) && t[i + 1] === '(') {
      out.push(t[i] + '(')
      i++
    } else out.push(t[i])
  }
  return out[0] === '=' ? out.slice(1) : out
}

const REF = /^\$?[A-Z]{1,3}\$?\d+$/
const RANGE = /^\$?[A-Z]{1,3}\$?\d+:\$?[A-Z]{1,3}\$?\d+$/
export const isRef = (t: string) => REF.test(t)
/** セル参照か 範囲（表を タップ・ドラッグして 入れた もの） */
export const isRefOrRange = (t: string) => REF.test(t) || RANGE.test(t)

/** F4：いちばん 最後の セル参照（範囲なら 両はし）の $ を 切り替える（A1 → $A$1 → A$1 → $A1 → A1） */
export function toggleLastRef(chips: string[]): string[] {
  for (let i = chips.length - 1; i >= 0; i--) {
    if (!isRefOrRange(chips[i])) continue
    const next = [...chips]
    next[i] = chips[i]
      .split(':')
      .map((a) => toggleAbsAt('=' + a, a.length + 1)?.text.slice(1) ?? a)
      .join(':')
    return next
  }
  return chips
}

/**
 * 表を タップ（ドラッグ）して 参照を 入れる。
 * 直前も 参照なら 置きかえる（Excel で 数式の 入力中に 別の セルを クリックしたときと 同じ）
 */
export function pickRef(chips: string[], ref: string): string[] {
  return chips.length && isRefOrRange(chips[chips.length - 1]) ? [...chips.slice(0, -1), ref] : [...chips, ref]
}
const pickN = <T,>(a: T[], n: number) => [...a].sort(() => Math.random() - 0.5).slice(0, n)
const byAddr = (a: string, b: string) => {
  const p = parseAddr(a)
  const q = parseAddr(b)
  return p.c - q.c || p.r - q.r
}

/**
 * 戦闘の数式問題用のボタン。模範解答（hint）に使う部品に、まぎらわしい部品を まぜる。
 * $ は ボタンにせず、F4 で付ける（Excel と同じ 操作を 身につけるため）。
 */
export function battlePad(hint: string, rows: number, cols: number, target: string, known: string[]): ChipGroup[] {
  const toks = formulaChips(hint) // 先頭の = は 最初から 入っている

  const funcs = new Set(toks.filter((t) => t.endsWith('(') && t.length > 1))
  for (const f of pickN(known.map((f) => f + '(').filter((f) => !funcs.has(f)), Math.max(2, 4 - funcs.size))) funcs.add(f)

  // セル：答えに使うもの ＋ そのとなり（ずれた参照の ひっかけ）
  const cells = new Set(toks.filter(isRef))
  const near: string[] = []
  for (const a of cells) {
    const { r, c } = parseAddr(a)
    for (const [dr, dc] of [[1, 0], [-1, 0], [0, 1], [0, -1]])
      if (r + dr >= 0 && r + dr < rows && c + dc >= 0 && c + dc < cols) near.push(addr(r + dr, c + dc))
  }
  for (const a of pickN(near.filter((a) => !cells.has(a) && a !== target), 3)) cells.add(a)

  const values = [...new Set(toks.filter((t) => /^\d/.test(t) || t.startsWith('"') || t === 'TRUE' || t === 'FALSE'))]
  const hasCmp = toks.some((t) => COMPARE.includes(t) || t === '=')

  return [
    ...(funcs.size ? [{ label: tr('関数', 'Functions'), chips: [...funcs].sort() }] : []),
    { label: tr('セル', 'Cells'), chips: [...cells].sort(byAddr) },
    { label: tr('記号', 'Symbols'), chips: [...PUNCT, ...ARITH, ...(toks.includes('&') ? ['&'] : []), ...(hasCmp ? [...COMPARE, '='] : [])] },
    ...(values.length ? [{ label: tr('値', 'Values'), chips: values }] : []),
  ]
}

// ---------------------------------------------------------------- 数式の 色分け（表計算アプリの ように 参照ごとに 色を つける）
export type PartKind = 'func' | 'ref' | 'num' | 'str' | 'op' | 'paren' | 'sep'
export interface FormulaPart {
  text: string
  kind: PartKind
  /** 参照の 色（0〜5。同じ 参照は 同じ 色） */
  color?: number
  /** もとの ボタンの 番号（さいごに 押した ものを はねさせる） */
  last?: boolean
}
export const REF_COLORS = 6

/** ボタンの 並びを 色分けした 部品に する。「B2 : B11」は ひとつの 範囲として 1色に まとめる。cells は 参照している セル → 色 */
export function colorParts(chips: string[]): { parts: FormulaPart[]; cells: Map<string, number> } {
  const parts: FormulaPart[] = []
  const cells = new Map<string, number>()
  const colorOf = new Map<string, number>()
  const paint = (ref: string) => {
    const key = ref.replace(/\$/g, '')
    let n = colorOf.get(key)
    if (n === undefined) colorOf.set(key, (n = colorOf.size % REF_COLORS))
    const [a, b = a] = key.split(':')
    const p = parseAddr(a)
    const q = parseAddr(b)
    // 広すぎる 範囲は 色を ぬらない（列まるごと など）
    if ((Math.abs(p.r - q.r) + 1) * (Math.abs(p.c - q.c) + 1) <= 600)
      for (let r = Math.min(p.r, q.r); r <= Math.max(p.r, q.r); r++)
        for (let c = Math.min(p.c, q.c); c <= Math.max(p.c, q.c); c++) if (!cells.has(addr(r, c))) cells.set(addr(r, c), n)
    return n
  }
  for (let i = 0; i < chips.length; i++) {
    const t = chips[i]
    const last = i === chips.length - 1
    // 「B2」「:」「B11」→ 範囲 B2:B11（:の あとが まだ なら B2: まで）
    if (isRef(t) && chips[i + 1] === ':') {
      const end = chips[i + 2] && isRef(chips[i + 2]) ? chips[i + 2] : ''
      const text = t + ':' + end
      parts.push({ text, kind: 'ref', color: paint(end ? text : t), last: i + (end ? 2 : 1) === chips.length - 1 })
      i += end ? 2 : 1
      continue
    }
    if (isRefOrRange(t)) parts.push({ text: t, kind: 'ref', color: paint(t), last })
    else if (/^[A-Z][A-Z0-9.]*\($/.test(t)) parts.push({ text: t.slice(0, -1), kind: 'func', last }, { text: '(', kind: 'paren' })
    else if (/^\d/.test(t)) parts.push({ text: t, kind: 'num', last })
    else if (t.startsWith('"')) parts.push({ text: t, kind: 'str', last })
    else if (t === '(' || t === ')') parts.push({ text: t, kind: 'paren', last })
    else if (t === ',' || t === ':') parts.push({ text: t, kind: 'sep', last })
    else parts.push({ text: t, kind: 'op', last })
  }
  return { parts, cells }
}

/** 文の 中の 一切れ：ref が あれば セル番地・範囲（色の 番号つき） */
export interface RefSegment {
  text: string
  ref?: string
  color?: number
}

// セル番地・範囲（$ つきも）。前後が 英数字の ときは 番地と みなさない（「A2B2」「LOG10(」「2B」など）
// （古い iOS の Safari は 後読みが 使えないので、前の 1文字は 取りこんで あとで 外す）
const REF_IN_TEXT = /(^|[^A-Za-z0-9$])(\$?[A-Z]{1,2}\$?\d{1,4}(?::\$?[A-Z]{1,2}\$?\d{1,4})?)(?![A-Za-z0-9(])/g

/**
 * 選択肢の 文から セル番地・範囲を 切り出す（"…" の 中の 文字や、「F2キー」の ような キーの 名前は 番地に しない）。
 * colorOf は ステップ全体で 共有する（同じ セルは どの 選択肢でも 同じ 色）。
 */
export function refSegments(text: string, colorOf: Map<string, number>): RefSegment[] {
  if (/F2\s*(キー|で|\(|（|key|for|to)/i.test(text) || /^(Press|押す)/.test(text)) return [{ text }]
  const out: RefSegment[] = []
  // "…" の 中は そのまま（文字列の 中の B6 は 参照ではない）
  text.split(/("[^"]*")/).forEach((part, k) => {
    if (k % 2 === 1) return out.push({ text: part })
    let at = 0
    for (const m of part.matchAll(REF_IN_TEXT)) {
      const start = m.index + m[1].length
      if (start > at) out.push({ text: part.slice(at, start) })
      const key = m[2].replace(/\$/g, '')
      let n = colorOf.get(key)
      if (n === undefined) colorOf.set(key, (n = colorOf.size % REF_COLORS))
      out.push({ text: m[2], ref: key, color: n })
      at = start + m[2].length
    }
    if (at < part.length) out.push({ text: part.slice(at) })
  })
  return out.filter((s) => s.text)
}

/** 切り出した 参照 → 表の セルごとの 色（rows×cols の 外は 入れない） */
export function refCellColors(segs: RefSegment[], rows: number, cols: number): Map<string, number> {
  const cells = new Map<string, number>()
  for (const s of segs) {
    if (!s.ref) continue
    const [a, b = a] = s.ref.split(':')
    const p = parseAddr(a)
    const q = parseAddr(b)
    for (let r = Math.min(p.r, q.r); r <= Math.min(Math.max(p.r, q.r), rows - 1); r++)
      for (let c = Math.min(p.c, q.c); c <= Math.min(Math.max(p.c, q.c), cols - 1); c++) if (!cells.has(addr(r, c))) cells.set(addr(r, c), s.color!)
  }
  return cells
}
