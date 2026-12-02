/**
 * 今日の ミッション（Duolingo の デイリークエストの ような もの）。
 * 毎日 3つ、日付で 決まる 小さな 目標（問題に 正解する・敵を 倒す・依頼か ふくしゅうを 終える）が 出る。
 * 冒険でも ふくしゅうの書でも 進むので、タイトルの 復習モードからも 使える。セーブとは 別に 保存する。
 */
import { useSyncExternalStore } from 'react'
import { tr } from './lang'

const KEY = 'excel-quest-daily-v1'
/** 連続正解の ミッションで めざす 連続数 */
export const COMBO_GOAL = 5

/** ミッションを 進める できごと */
export type DailyEvent = 'answer' | 'win' | 'finish' | 'combo'

export interface Mission {
  id: string
  event: DailyEvent
  target: number
  icon: string
  label: string
  /** どこで 進むか（小さな 説明） */
  where: string
}

export interface MissionState extends Mission {
  n: number
  done: boolean
}

export interface DailyInfo {
  list: MissionState[]
  doneCount: number
  allDone: boolean
  /** 次の 日付が 変わる まで（ミリ秒） */
  msLeft: number
}

interface Saved {
  date: string
  prog: Partial<Record<DailyEvent, number>>
  /** これまでに 3つ とも 達成した 回数 */
  total: number
}

const dayKey = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`

/** 日付から 0〜n-1 を 決める（同じ 日は いつも 同じ） */
function seed(d: Date, salt: number, n: number) {
  const x = d.getFullYear() * 372 + d.getMonth() * 31 + d.getDate() + salt * 7
  return ((x * 2654435761) >>> 0) % n
}

/** 今日の 3つ：① 正解の 数、② 敵を 倒す か 連続正解、③ 依頼か ふくしゅうを 終える */
export function missionsFor(d = new Date()): Mission[] {
  const answers = [6, 8, 10][seed(d, 1, 3)]
  const second: Mission =
    seed(d, 2, 2) === 0
      ? {
          id: 'win',
          event: 'win',
          target: [2, 3][seed(d, 3, 2)],
          icon: '⚔️',
          label: '',
          where: tr('戦闘', 'Battles'),
        }
      : {
          id: 'combo',
          event: 'combo',
          target: COMBO_GOAL,
          icon: '⚡',
          label: '',
          where: tr('戦闘・ふくしゅう', 'Battles or review'),
        }
  const list: Mission[] = [
    { id: 'answer', event: 'answer', target: answers, icon: '✏️', label: '', where: tr('戦闘・ふくしゅう', 'Battles or review') },
    second,
    { id: 'finish', event: 'finish', target: 1, icon: '📜', label: '', where: tr('依頼・ふくしゅう', 'Requests or review') },
  ]
  return list.map((m) => ({ ...m, label: labelOf(m) }))
}


function labelOf(m: Mission) {
  switch (m.event) {
    case 'answer':
      return tr(`問題に ${m.target}問 正解する`, `Answer ${m.target} questions correctly`)
    case 'win':
      return tr(`敵を ${m.target}体 たおす`, `Defeat ${m.target} enemies`)
    case 'combo':
      return tr(`${m.target}問 れんぞくで 正解する`, `Get ${m.target} correct in a row`)
    case 'finish':
      return tr('依頼か ふくしゅうを 1つ 終える', 'Finish a request or a review course')
  }
}

function load(now: Date): Saved {
  const date = dayKey(now)
  try {
    const v = JSON.parse(localStorage.getItem(KEY) ?? 'null')
    if (v && typeof v === 'object') {
      const total = Number(v.total) || 0
      if (v.date === date && v.prog && typeof v.prog === 'object') return { date, prog: v.prog, total }
      return { date, prog: {}, total }
    }
  } catch {
    /* 読めなければ 最初から */
  }
  return { date, prog: {}, total: 0 }
}

function store(s: Saved) {
  try {
    localStorage.setItem(KEY, JSON.stringify(s))
  } catch {
    /* 保存できない 環境では 何もしない */
  }
}

function infoFrom(s: Saved, now: Date): DailyInfo {
  const list = missionsFor(now).map((m) => {
    const n = Math.min(m.target, s.prog[m.event] ?? 0)
    return { ...m, n, done: n >= m.target }
  })
  const doneCount = list.filter((m) => m.done).length
  const end = new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1)
  return { list, doneCount, allDone: doneCount === list.length, msLeft: end.getTime() - now.getTime() }
}

export function getDaily(now = new Date()): DailyInfo {
  return infoFrom(load(now), now)
}

/** これまでに 3つ とも 達成した 日数 */
export const dailyTotal = () => load(new Date()).total

// ---------------------------------------------------------------- 達成の 知らせ（画面の 上の トースト）
export interface DailyNotice {
  key: number
  mission: MissionState
  info: DailyInfo
  /** この 知らせで 3つ とも そろった */
  all: boolean
}
let notices: DailyNotice[] = []
let ver = 0
const subs = new Set<() => void>()
const emit = () => {
  ver++
  subs.forEach((f) => f())
}
const subscribe = (f: () => void) => {
  subs.add(f)
  return () => subs.delete(f)
}

/** 先頭の 知らせ（なければ null）と、それを 片づける 関数 */
export function useDailyNotice(): [DailyNotice | null, () => void] {
  useSyncExternalStore(subscribe, () => ver)
  return [notices[0] ?? null, dismissNotice]
}
function dismissNotice() {
  notices = notices.slice(1)
  emit()
}

/** カードを 開いた まま 進んだ ときも 描きなおす ため */
export function useDaily(): DailyInfo {
  useSyncExternalStore(subscribe, () => ver)
  return getDaily()
}

/**
 * できごとを 記録する。
 * - answer / win / finish：数を amount だけ 足す
 * - combo：amount は いまの 連続数（今日の 最高を 覚える）
 */
export function dailyProgress(event: DailyEvent, amount = 1, now = new Date()) {
  const s = load(now)
  const before = infoFrom(s, now)
  const cur = s.prog[event] ?? 0
  if (event === 'combo') {
    if (amount <= cur) return
    s.prog.combo = amount
  } else s.prog[event] = cur + amount
  const after = infoFrom(s, now)
  if (!before.allDone && after.allDone) s.total++
  store(s)
  const newly = after.list.filter((m, i) => m.done && !before.list[i].done)
  newly.forEach((m, i) => notices.push({ key: Date.now() + Math.random(), mission: m, info: after, all: after.allDone && i === newly.length - 1 }))
  emit()
}

/** 日付が 変わるまでの 時間（「あと 5時間」） */
export function leftText(ms: number) {
  const h = Math.floor(ms / 3600000)
  if (h >= 1) return tr(`あと ${h}時間`, `${h}h left`)
  const m = Math.max(1, Math.ceil(ms / 60000))
  return tr(`あと ${m}分`, `${m}m left`)
}
