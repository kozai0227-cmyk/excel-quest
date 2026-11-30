import { useEffect, useState } from 'react'
import { CHAPTERS, chapterShort, chapterTag, chapterTopic } from '../data/chapters'
import { useKeys } from '../game/keys'
import { isNative } from '../game/native'
import { jingle, sfx } from '../game/sound'
import { FREE_CHAPTERS, buyFull, closeUnlock, loadPrice, openAppStore, restoreFull, useUnlocked } from '../game/store'
import { tr } from '../game/lang'
import { useInputMode } from '../game/inputMode'
import './Unlock.css'

const MESSAGES = {
  purchased: () => tr('ありがとう ございます！ すべての 章が 遊べるように なりました。', 'Thank you! Every chapter is now unlocked.'),
  restored: () => tr('購入を 復元しました。すべての 章が 遊べます。', 'Your purchase was restored. Every chapter is unlocked.'),
  pending: () => tr('購入の 承認待ちです。承認されると 自動で 解放されます。', 'Your purchase is awaiting approval. Chapters unlock automatically once it is approved.'),
  error: () => tr('購入できませんでした。通信を 確かめて、もう一度 お試しください。', 'The purchase could not be completed. Check your connection and try again.'),
  none: () => tr('この Apple アカウントでの 購入は 見つかりませんでした。', 'No purchase was found for this Apple Account.'),
  restoreError: () => tr('復元できませんでした。通信を 確かめて、もう一度 お試しください。', 'Could not restore. Check your connection and try again.'),
} as const

/**
 * 「全章解放」の 購入画面。第3章から 先の 入口や、ふくしゅうの書・設定から 開く。
 * ブラウザ版は 買えないので、アプリ版の 案内だけ 出す
 */
export function Unlock() {
  const unlocked = useUnlocked()
  const [price, setPrice] = useState<string | null>(null)
  const [priceFailed, setPriceFailed] = useState(false)
  const [busy, setBusy] = useState(false)
  const [msg, setMsg] = useState<string | null>(null)
  const [cursor, setCursor] = useState(0)

  useEffect(() => setCursor(0), [unlocked])
  useEffect(() => {
    if (!isNative || unlocked) return
    void loadPrice().then((p) => (p ? setPrice(p) : setPriceFailed(true)))
  }, [unlocked])

  const close = () => {
    if (busy) return
    sfx('cancel')
    closeUnlock()
  }
  const buy = async () => {
    if (busy) return
    sfx('select')
    setBusy(true)
    setMsg(null)
    const r = await buyFull()
    setBusy(false)
    if (r === 'purchased') jingle('clear')
    if (r !== 'cancelled') setMsg(MESSAGES[r]())
  }
  const restore = async () => {
    if (busy) return
    sfx('select')
    setBusy(true)
    setMsg(null)
    const r = await restoreFull()
    setBusy(false)
    if (r === 'restored') {
      jingle('clear')
      setMsg(MESSAGES.restored())
    }
    if (r === 'none') setMsg(MESSAGES.none())
    if (r === 'error') setMsg(MESSAGES.restoreError())
  }

  const toStore = () => {
    sfx('select')
    openAppStore()
  }
  const btns = unlocked
    ? [{ label: tr('とじる', 'Close'), run: close }]
    : !isNative
      ? [
          { label: tr('App Store で 見る', 'View on the App Store'), run: toStore, primary: true },
          { label: tr('とじる', 'Close'), run: close },
        ]
      : [
          { label: busy ? tr('処理中……', 'Processing...') : tr(`購入する${price ? `（${price}）` : ''}`, `Buy${price ? ` (${price})` : ''}`), run: buy, primary: true },
          { label: tr('購入を 復元', 'Restore Purchase'), run: restore },
          { label: tr('あとで', 'Later'), run: close },
        ]
  useKeys((k) => {
    if (busy) return
    if (k === 'up' || k === 'down') {
      sfx('cursor')
      setCursor((c) => (c + (k === 'up' ? btns.length - 1 : 1)) % btns.length)
    } else if (k === 'ok') btns[Math.min(cursor, btns.length - 1)].run()
    else if (k === 'cancel') close()
  })

  const keyNav = useInputMode() === 'keyboard'
  const paid = CHAPTERS.filter((ch) => ch.no > FREE_CHAPTERS)
  const hero = unlocked ? '🎉' : isNative ? '🔓' : '📱'
  const title = unlocked ? tr('全章解放 ずみ', 'All Chapters Unlocked') : isNative ? tr('全章解放', 'Unlock All Chapters') : tr('続きは アプリ版で', 'Continue in the App')
  const lead = unlocked
    ? [msg ?? tr('すべての 章が 遊べます。最後まで 冒険を 楽しんで ください！', 'Every chapter is playable. Enjoy the adventure to the very end!')]
    : isNative
      ? [tr(`第${FREE_CHAPTERS}章までは 無料で 遊べます。`, `Chapters 1-${FREE_CHAPTERS} are free to play.`), tr('「全章解放」で、この 先の 冒険が すべて 遊べます。', '"Unlock All Chapters" opens up the rest of the adventure.')]
      : [tr(`ブラウザ版は 第${FREE_CHAPTERS}章までの 体験版です。`, `The browser version is a trial up to Chapter ${FREE_CHAPTERS}.`), tr('この 先の 冒険は、iPhone アプリ版「イコール・クエスト」で 遊べます。', 'The rest of the adventure is available in the Equal Quest iPhone app.')]
  const perks: [string, string, string][] = [
    ['🗺️', unlocked ? tr(`全${CHAPTERS.length}章`, `All ${CHAPTERS.length}`) : `+${paid.length}`, unlocked ? tr('すべて 遊べる', 'chapters playable') : tr('章が 追加', 'more chapters')],
    ['📖', tr('全章', 'Every'), tr('ふくしゅう', 'chapter review')],
    isNative ? ['♾️', tr('買い切り', 'One-time'), tr('ずっと 遊べる', 'play forever')] : ['🎁', tr(`第${FREE_CHAPTERS}章まで`, `Ch. 1-${FREE_CHAPTERS}`), tr('アプリも 無料', 'free in app too')],
  ]
  const fine = unlocked
    ? null
    : isNative
      ? tr(
          'お支払いは App Store で 行われます。機種変更や 再インストールの あとは「購入を 復元」で 引き継げます（同じ Apple アカウントの 場合）。',
          'Payment is handled by the App Store. After changing devices or reinstalling, use "Restore Purchase" to get it back (with the same Apple Account).',
        )
      : tr('ブラウザ版の セーブデータは アプリ版に 引き継げません（アプリ版は 第1章から 始まります）。', "Browser saves can't be transferred to the app (the app starts from Chapter 1).")
  const notice = msg && !unlocked ? msg : isNative && !unlocked && priceFailed ? tr('App Store に つながりません。通信を 確かめて ください。', "Can't connect to the App Store. Please check your connection.") : null
  let delay = 0
  const next = () => `${0.18 + (delay++) * 0.045}s`
  return (
    <div className={`unlock ${unlocked ? 'is-owned' : ''} ${keyNav ? 'key-nav' : ''}`} role="dialog" aria-modal="true" aria-labelledby="ul-title">
      <div className="ul-glow" aria-hidden="true" />
      <button type="button" className="ul-close" data-nosfx aria-label={tr('とじる', 'Close')} disabled={busy} onClick={close}>
        ✕
      </button>
      <div className="ul-scroll">
        <header className="ul-hero">
          <div className="ul-badge" aria-hidden="true">
            <i className="ul-rays" />
            <span>{hero}</span>
          </div>
          <h2 id="ul-title">{title}</h2>
          <p className="ul-lead">
            {lead.map((l, i) => (
              <span key={i}>{l}</span>
            ))}
          </p>
        </header>
        <ul className="ul-perks">
          {perks.map(([icon, big, small], i) => (
            <li key={i} style={{ animationDelay: next() }}>
              <span aria-hidden="true">{icon}</span>
              <b>{big}</b>
              <small>{small}</small>
            </li>
          ))}
        </ul>
        <ol className="ul-road" aria-label={tr('章の 一覧', 'Chapters')}>
          {CHAPTERS.map((ch) => {
            const free = ch.no <= FREE_CHAPTERS
            const state = free ? 'free' : unlocked ? 'open' : 'locked'
            return (
              <li key={ch.no} className={`ul-ch is-${state}`} style={{ animationDelay: next() }}>
                <span className="ul-dot" aria-hidden="true">
                  {state === 'locked' ? '🔒' : free ? '✓' : ch.no === 8 ? '★' : ch.no}
                </span>
                <span className="ul-ch-text">
                  <b>
                    <em>{chapterTag(ch)}</em>
                    {chapterShort(ch)}
                  </b>
                  <small>{chapterTopic(ch)}</small>
                </span>
                {free && !unlocked && <span className="ul-pill">{tr('無料', 'Free')}</span>}
              </li>
            )
          })}
        </ol>
        {!unlocked && (
          <p className="ul-note">
            {isNative
              ? tr('1回 買えば ずっと 遊べます（買い切り）。', 'Buy once, play forever (one-time purchase).')
              : tr('アプリ版も 第2章までは 無料。この 先は「全章解放」（買い切り）で 遊べます。', 'Chapters 1-2 are free in the app too. Unlock the rest with "Unlock All Chapters" (one-time purchase).')}
          </p>
        )}
      </div>
      <footer className="ul-foot">
        {notice && (
          <p className="ul-msg" role="status">
            {notice}
          </p>
        )}
        <div className="ul-btns">
          {btns.map((b, i) => (
            <button
              key={b.label}
              type="button"
              data-nosfx
              disabled={busy}
              className={`ul-btn ${'primary' in b && b.primary ? 'primary' : i === 0 ? 'primary' : 'ghost'} ${i === cursor ? 'on' : ''}`}
              onPointerEnter={() => setCursor(i)}
              onClick={b.run}
            >
              {'primary' in b && b.primary && isNative && <span aria-hidden="true">🔓</span>}
              {'primary' in b && b.primary && !isNative && <span aria-hidden="true">📱</span>}
              {b.label}
            </button>
          ))}
        </div>
        {fine && <p className="ul-fine">{fine}</p>}
      </footer>
    </div>
  )
}
