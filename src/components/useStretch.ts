import { useLayoutEffect, useState, type RefObject } from 'react'

/** 入れものの 大きさ（px）を 見張る。表を 画面の 広さに 合わせる ため */
export function useBoxSize(box: RefObject<HTMLElement | null>) {
  const [size, setSize] = useState({ w: 0, h: 0 })
  useLayoutEffect(() => {
    const el = box.current
    if (!el) return
    const read = () => setSize((s) => (s.w === el.clientWidth && s.h === el.clientHeight ? s : { w: el.clientWidth, h: el.clientHeight }))
    read()
    if (typeof ResizeObserver === 'undefined') return
    const ro = new ResizeObserver(read)
    ro.observe(el)
    return () => ro.disconnect()
  }, [box])
  return size
}

/**
 * 列の 幅を、入れものの 横幅いっぱいまで 同じ 割合で 広げる（細い 表の 右に 白い 空きが 残らない ように）。
 * avail：列に 使える 幅。cap：何倍まで 広げるか（広げすぎて 間のびしない ため）
 */
export function stretchWidths(widths: number[], avail: number, cap: number) {
  const total = widths.reduce((a, b) => a + b, 0)
  if (!total || avail <= total) return widths
  const k = Math.min(avail / total, cap)
  const out = widths.map((w) => Math.floor(w * k))
  // 端数は 最後の 列に 足して、ぴったり 横幅に そろえる
  if (k < cap) out[out.length - 1] += Math.floor(avail) - out.reduce((a, b) => a + b, 0)
  return out
}
