import { useSyncExternalStore } from 'react'

/**
 * メッセージの 速さ（会話・物語・戦闘の 文字送り）。設定で 選べる
 * - slow：ゆっくり 読みたい 人 向け
 * - normal：今までと 同じ
 * - fast：さくさく 進めたい 人 向け
 * - instant：文字送り なしで すぐ 全部 出す
 */
export type TextSpeed = 'slow' | 'normal' | 'fast' | 'instant'
export const TEXT_SPEEDS: readonly TextSpeed[] = ['slow', 'normal', 'fast', 'instant']

const KEY = 'excel-quest-text-speed'
/** 1文字に かける 時間の 倍率（instant は 0 ＝ すぐ 全部） */
const RATE: Record<TextSpeed, number> = { slow: 1.9, normal: 1, fast: 0.4, instant: 0 }

const load = (): TextSpeed => {
  try {
    const v = typeof localStorage !== 'undefined' ? localStorage.getItem(KEY) : null
    return v && (TEXT_SPEEDS as readonly string[]).includes(v) ? (v as TextSpeed) : 'normal'
  } catch {
    return 'normal'
  }
}

let speed: TextSpeed = load()
const listeners = new Set<() => void>()

export const getTextSpeed = () => speed

export function setTextSpeed(s: TextSpeed) {
  if (s === speed) return
  speed = s
  try {
    localStorage.setItem(KEY, s)
  } catch {
    /* 保存できなくても この回は 使える */
  }
  listeners.forEach((f) => f())
}

/** となりの 速さへ（左右キー用。はしで 止まる） */
export const stepTextSpeed = (dir: 1 | -1) => {
  const i = TEXT_SPEEDS.indexOf(speed) + dir
  if (i >= 0 && i < TEXT_SPEEDS.length) setTextSpeed(TEXT_SPEEDS[i])
}

const subscribe = (f: () => void) => {
  listeners.add(f)
  return () => {
    listeners.delete(f)
  }
}

/** いまの 速さ（設定を 変えたら 画面も すぐ 変わる） */
export const useTextSpeed = () => useSyncExternalStore(subscribe, getTextSpeed, getTextSpeed)

/**
 * 文字送りの 1歩に かける ミリ秒。0 なら 文字送りを せず すぐ 全部 出す。
 * とても 速い ときは 1歩で 何文字も 進めて、タイマーの 細かさに 頼らない
 */
export function typeStep(baseMs: number, s: TextSpeed = speed): { ms: number; chars: number } {
  const r = RATE[s]
  if (!r) return { ms: 0, chars: Infinity }
  const ms = baseMs * r
  return ms < 14 ? { ms: 14, chars: Math.max(1, Math.round(14 / ms)) } : { ms: Math.round(ms), chars: 1 }
}
