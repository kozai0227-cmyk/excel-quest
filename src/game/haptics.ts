import { useSyncExternalStore } from 'react'
import { Haptics, ImpactStyle, NotificationType } from '@capacitor/haptics'
import { isTouchDevice } from './layout'
import { isNative } from './native'

/**
 * 触覚フィードバック（ブルッと ふるえる 手ごたえ）。
 * 効果音と 同じ 瞬間に 鳴らすので、音を 消して 遊んでいる 人にも 正解・ダメージ・決定の 手ごたえが 伝わる。
 * - iPhone アプリ版：Taptic Engine（@capacitor/haptics）
 * - ブラウザ版：振動が 使える 端末（Android など）だけ navigator.vibrate。使えない ブラウザでは 何も しない
 */
export type Feel = 'tap' | 'soft' | 'medium' | 'heavy' | 'success' | 'warning' | 'error' | 'rumble'

const KEY = 'excel-quest-haptics'

const canVibrate = () => typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function'
/** この 端末で ふるえさせられるか（設定に 行を 出すか どうか）。PC の ブラウザは vibrate が あっても ふるえないので 出さない */
export const hapticsSupported = isNative || (canVibrate() && isTouchDevice)

let enabled = (() => {
  try {
    return localStorage.getItem(KEY) !== 'off'
  } catch {
    return true
  }
})()
const listeners = new Set<() => void>()

export const isHapticsOn = () => enabled
export function setHapticsOn(on: boolean) {
  if (on === enabled) return
  enabled = on
  try {
    localStorage.setItem(KEY, on ? 'on' : 'off')
  } catch {
    /* 保存できなくても この回は 使える */
  }
  listeners.forEach((f) => f())
  // オンに したら 見本に 1回 ふるわせる
  if (on) haptic('success')
}
const subscribe = (f: () => void) => {
  listeners.add(f)
  return () => {
    listeners.delete(f)
  }
}
export const useHapticsOn = () => useSyncExternalStore(subscribe, isHapticsOn, isHapticsOn)

/** ブラウザ版の 振動パターン（ミリ秒） */
const WEB: Record<Feel, number | number[]> = {
  tap: 6,
  soft: 10,
  medium: 18,
  heavy: 30,
  success: [12, 70, 22],
  warning: [20, 60, 20],
  error: [28, 50, 28, 50, 28],
  rumble: [60, 40, 60, 40, 90],
}

// 同じ 瞬間に いくつも 重なると ぶるぶる するだけで 意味が なくなるので、すぐ あとの 弱い ものは 省く
const RANK: Record<Feel, number> = { tap: 0, soft: 1, medium: 2, heavy: 3, warning: 3, success: 4, error: 4, rumble: 4 }
let lastAt = -Infinity
let lastRank = -1

function native(f: Feel) {
  const run = (): Promise<void> => {
    switch (f) {
      case 'tap':
        return Haptics.selectionStart().then(() => Haptics.selectionChanged()).then(() => Haptics.selectionEnd())
      case 'soft':
        return Haptics.impact({ style: ImpactStyle.Light })
      case 'medium':
        return Haptics.impact({ style: ImpactStyle.Medium })
      case 'heavy':
        return Haptics.impact({ style: ImpactStyle.Heavy })
      case 'success':
        return Haptics.notification({ type: NotificationType.Success })
      case 'warning':
        return Haptics.notification({ type: NotificationType.Warning })
      case 'error':
        return Haptics.notification({ type: NotificationType.Error })
      case 'rumble':
        // ゴゴゴ：重い ふるえを 3回
        return Haptics.impact({ style: ImpactStyle.Heavy }).then(() => {
          setTimeout(() => void Haptics.impact({ style: ImpactStyle.Heavy }).catch(() => {}), 180)
          setTimeout(() => void Haptics.impact({ style: ImpactStyle.Medium }).catch(() => {}), 380)
        })
    }
  }
  void run().catch(() => {})
}

/** 手ごたえを 1回 返す（設定で 切って いれば 何も しない） */
export function haptic(f: Feel) {
  if (!enabled || !hapticsSupported) return
  const now = performance.now()
  if (now - lastAt < 60 && RANK[f] <= lastRank) return
  lastAt = now
  lastRank = RANK[f]
  if (isNative) return native(f)
  try {
    navigator.vibrate(WEB[f])
  } catch {
    /* 振動できない ときは 何も しない */
  }
}
