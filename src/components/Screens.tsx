import { useEffect, useRef, useState, type ReactNode } from 'react'
import { useKeys } from '../game/keys'
import { TitleScene } from './TitleScene'
import { enterFullscreen, isIosBrowser, isTouchDevice, usePhoneLayout } from '../game/layout'
import { setSoundOn, sfx, useSoundOn } from '../game/sound'
import { DocView } from './DocView'
import { TitleConfirm } from './TitleConfirm'
import { SpriteView } from './SpriteView'
import './NameEntry.css'
import { isNative } from '../game/native'
import { isEn, langSwitchVisible, setLang, tr } from '../game/lang'
import { EN_CHAPTERS } from '../data/en'
import { CHAPTERS as CHAPTER_DEFS, chapterOpen, chapterProgress, chapterShort, chapterTag, chapterTopic, totalPercent } from '../data/chapters'
import { reduceMotion, useCountUp } from './QuestClear'
import { mapName } from '../data/maps'
import type { GameState } from '../game/types'
import { getStreak } from '../game/streak'
import { getWeak } from '../game/weak'

type TitleOpt = 'continue' | 'new' | 'study'
const TITLE_LABEL: Record<TitleOpt, () => string> = {
  continue: () => tr('つづきから', 'Continue'),
  new: () => tr('はじめから', 'New Game'),
  study: () => tr('ふくしゅう', 'Review'),
}

/** つづきからの カードに 出す セーブの まとめ（今いる 章・場所・達成率） */
function saveSummary(g: GameState) {
  const ch = [...CHAPTER_DEFS].reverse().find((c) => chapterOpen(c, g)) ?? CHAPTER_DEFS[0]
  return { chapter: chapterTag(ch), place: mapName(g.mapId === 'world' ? (g.lastTown ?? 'celuno') : g.mapId), pct: totalPercent(g) }
}

export function Title({ save, onNew, onContinue, onStudy }: { save: GameState | null; onNew(): void; onContinue(): void; onStudy(): void }) {
  const hasSave = !!save
  const sum = save ? saveSummary(save) : null
  const opts: TitleOpt[] = hasSave ? ['continue', 'new', 'study'] : ['new', 'study']
  const [cursor, setCursor] = useState(0)
  /** 十字ボタン・キーで カーソルを 動かしたか（スマホは そのときだけ 選択中の 枠を 出す） */
  const [keyNav, setKeyNav] = useState(false)
  /** セーブが あるのに「はじめから」を 選んだ：上書きの 確認シート（0：つづきから 1：はじめから） */
  const [confirm, setConfirm] = useState<number | null>(null)
  /** プライバシーポリシーを 開いているか */
  const [privacy, setPrivacy] = useState(false)
  const phone = usePhoneLayout()
  const soundOn = useSoundOn()
  const logoRef = useRef<HTMLDivElement>(null)
  const menuRef = useRef<HTMLDivElement>(null)
  /** ふくしゅうの 連続日数と 苦手の 数（ふくしゅう ボタンに 出す） */
  const [streak] = useState(() => getStreak())
  const [weakN] = useState(() => getWeak().length)
  const todayMsg = streak.today
    ? tr('✓ 今日の 連続記録 のびた！', "✓ Today's streak is in!")
    : tr(`今日 遊べば ${streak.count + 1}日 連続に！`, `Play today for a ${streak.count + 1}-day streak!`)
  const pick = (i: number) => {
    // スマホは ここで 全画面に する（ボタンを 押したときにしか 切り替えられないため）
    enterFullscreen()
    if (opts[i] === 'continue') onContinue()
    else if (opts[i] === 'study') onStudy()
    else if (hasSave) setConfirm(0)
    else onNew()
  }
  /** 確認シートの 答え：'new' はじめから／'continue' つづきから／'cancel' とじる */
  const answer = (a: 'new' | 'continue' | 'cancel') => {
    setConfirm(null)
    if (a === 'new') onNew()
    else if (a === 'continue') onContinue()
  }
  useKeys((k) => {
    if (privacy) {
      if (k === 'ok' || k === 'cancel') setPrivacy(false)
      return
    }
    if (confirm !== null) {
      if (k === 'up' || k === 'down' || k === 'left' || k === 'right') {
        sfx('cursor')
        setKeyNav(true)
        setConfirm((c) => (c === 0 ? 1 : 0))
      } else if (k === 'ok') {
        sfx('select')
        answer(confirm === 1 ? 'new' : 'continue')
      } else if (k === 'cancel') {
        sfx('cancel')
        answer('cancel')
      }
      return
    }
    if (k === 'up' || k === 'down') {
      sfx('cursor')
      setKeyNav(true)
      setCursor((c) => (c + (k === 'up' ? opts.length - 1 : 1)) % opts.length)
    } else if (k === 'ok') {
      sfx('select')
      pick(cursor)
    }
  })
  return (
    <div className="title-screen title-main">
      <TitleScene logo={logoRef} menu={menuRef} />
      <div className="title-toggles">
        {langSwitchVisible() && (
          <button className="sound-toggle" onClick={() => setLang(isEn() ? 'ja' : 'en')} aria-label="Language / 言語">
            {isEn() ? '🌐 日本語' : '🌐 English'}
          </button>
        )}
        <button className="sound-toggle" onClick={() => setSoundOn(!soundOn)} aria-label={tr('音の ON/OFF', 'Sound on/off')}>
          {soundOn ? tr('🔊 おと ON', '🔊 Sound ON') : tr('🔇 おと OFF', '🔇 Sound OFF')}
        </button>
      </div>
      <div className={`logo ${isEn() ? 'en' : ''}`} ref={logoRef}>
        <div className="logo-main" data-text={tr('イコール・クエスト', 'EQUAL QUEST')}>
          {tr('イコール・クエスト', 'EQUAL QUEST')}
        </div>
        <div className="logo-sub">{tr('〜 表計算で世界を救うRPG 〜', '~ Save the World with Spreadsheets ~')}</div>
        <i className="logo-spark s1" />
        <i className="logo-spark s2" />
        <i className="logo-spark s3" />
      </div>
      <div className="title-bottom">
        <div className={`title-menu ${keyNav ? 'key-nav' : ''}`} ref={menuRef} role="menu">
          {opts.map((o, i) => (
            <button
              type="button"
              role="menuitem"
              key={o}
              className={`tm-btn ${i === 0 ? 'tm-primary' : 'tm-sub'} ${i === cursor ? 'on' : ''}`}
              style={{ animationDelay: `${120 + i * 70}ms` }}
              onPointerEnter={(e) => {
                if (e.pointerType === 'mouse') setCursor(i)
              }}
              onClick={() => {
                sfx('select')
                setKeyNav(false)
                setCursor(i)
                pick(i)
              }}
            >
              <span className="tm-label">
                <span className="tm-icon" aria-hidden="true">
                  {o === 'continue' ? '▶' : o === 'new' ? '✦' : '📖'}
                </span>
                {TITLE_LABEL[o]()}
              </span>
              {o === 'continue' && save && sum && (
                <span className="tm-save">
                  <span className="tm-save-row">
                    <span className="tm-lv">Lv {save.level}</span>
                    <span className="tm-name">{save.name}</span>
                    <span className="tm-place">{sum.place}</span>
                    {streak.count > 0 && <span className={`tm-today tm-today-row ${streak.today ? 'done' : 'live'}`}>{todayMsg}</span>}
                  </span>
                  <span className="tm-prog">
                    <span className="tm-ch">{sum.chapter}</span>
                    <span className="tm-bar">
                      <i style={{ width: `${Math.max(4, sum.pct)}%` }} />
                    </span>
                    <span className="tm-pct">{tr(`達成率 ${sum.pct}%`, `${sum.pct}% complete`)}</span>
                  </span>
                </span>
              )}
              {o === 'new' && !hasSave && <span className="tm-hint">{tr('表計算の 冒険を 始めよう', 'Begin your spreadsheet adventure')}</span>}
              {i === 0 && streak.count > 0 && (
                <span
                  className={`tm-streak ${streak.today ? 'done' : 'live'}`}
                  aria-label={tr(`${streak.count}日 連続で 遊んでいる`, `${streak.count}-day streak`)}
                >
                  <span className="tm-flame" aria-hidden="true">
                    🔥
                  </span>
                  <b>{streak.count}</b>
                  {tr('日', streak.count === 1 ? ' day' : ' days')}
                </span>
              )}
              {o === 'continue' && streak.count > 0 && (
                <span className={`tm-today tm-today-own ${streak.today ? 'done' : 'live'}`}>{todayMsg}</span>
              )}
              {o === 'study' && (
                <span className="tm-study">
                  {weakN > 0 ? (
                    <span className="tm-weak">{tr(`🎯 苦手 ${weakN}問`, `🎯 ${weakN} weak`)}</span>
                  ) : (
                    <span className="tm-today">{tr('章ごとに 5問で ふりかえり', '5-question recaps by chapter')}</span>
                  )}
                </span>
              )}
            </button>
          ))}
        </div>
        <div className={`title-help ${isTouchDevice ? 'touch' : 'keys'}`} aria-label={tr('操作の 案内', 'Controls')}>
          {isTouchDevice ? (
            <>
              <span className="th-item">
                <span className="th-ico" aria-hidden="true">
                  👆
                </span>
                {tr('タップで 移動・会話', 'Tap to move & talk')}
              </span>
              <span className="th-item">
                <span className="th-ico" aria-hidden="true">
                  ☰
                </span>
                {tr('右下で メニュー', 'Menu at bottom right')}
              </span>
            </>
          ) : (
            (
              [
                [['↑↓←→', 'WASD'], tr('移動', 'Move')],
                [['Shift'], tr('走る', 'Run')],
                [['Enter', 'Z'], tr('決定', 'OK')],
                [['Esc', 'X'], tr('メニュー', 'Menu')],
              ] as const
            ).map(([keys, label]) => (
              <span className="th-item" key={label}>
                {keys.map((k) => (
                  <kbd key={k}>{k}</kbd>
                ))}
                {label}
              </span>
            ))
          )}
        </div>
        {phone && isIosBrowser() && (
          <div className="title-ios">{tr('共有ボタン →「ホーム画面に追加」で、全画面で 遊べます', 'Tap Share → "Add to Home Screen" to play full screen')}</div>
        )}
      </div>
      {confirm !== null && save && sum && (
        <TitleConfirm
          save={save}
          sum={sum}
          cursor={confirm}
          keyNav={keyNav}
          onCursor={setConfirm}
          onCancel={() => answer('cancel')}
          onContinue={() => answer('continue')}
          onNew={() => answer('new')}
        />
      )}
      <div className="title-links">
        {/* Web 版だけ：関数の 解説ページ（検索から 来た 人にも、遊んでいる 人にも） */}
        {!isNative && <a href="/learn/">{tr('関数の解説', 'Function guide')}</a>}
        <button type="button" className="title-privacy" onClick={() => setPrivacy(true)}>
          {tr('プライバシーポリシー', 'Privacy Policy')}
        </button>
      </div>
      {privacy && <DocView src={tr('/privacy.html', '/privacy.html#en')} title={tr('プライバシーポリシー', 'Privacy Policy')} onClose={() => setPrivacy(false)} />}
    </div>
  )
}

/** 名前の 候補（チップと 🎲 で 使う） */
const NAME_IDEAS_JA = ['サトウ', 'スズキ', 'タカハシ', 'タナカ', 'ユウキ', 'ハルカ', 'ソラ', 'アオイ', 'レン', 'ミオ', 'カナタ', 'ヒカリ']
const NAME_IDEAS_EN = ['Sato', 'Alex', 'Sam', 'Riley', 'Jamie', 'Kai', 'Mia', 'Leo', 'Nova', 'Max', 'Ruby', 'Finn']
const pickNames = (n: number, not: string[] = []) => {
  const pool = (isEn() ? NAME_IDEAS_EN : NAME_IDEAS_JA).filter((x) => !not.includes(x))
  for (let i = pool.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1))
    ;[pool[i], pool[j]] = [pool[j], pool[i]]
  }
  return pool.slice(0, n)
}

/**
 * 主人公の 名前を 決める 画面。セルイムが 吹き出しで 話しかけ、
 * 入力欄（文字数・× で 消す）・名前の 候補チップ・🎲 おまかせ・大きな 立体ボタンで 決める
 */
export function NameEntry({ onDone }: { onDone(name: string): void }) {
  // 英語は 1文字が 小さいので 8文字まで
  const max = isEn() ? 8 : 6
  const [name, setName] = useState(() => tr('サトウ', 'Sato'))
  const [ideas, setIdeas] = useState(() => pickNames(3, [tr('サトウ', 'Sato')]))
  const inputRef = useRef<HTMLInputElement>(null)
  const fieldRef = useRef<HTMLLabelElement>(null)
  const still = () => window.matchMedia?.('(prefers-reduced-motion: reduce)').matches
  /** 🎲 や チップで 入れた ときに 入力欄を ぽんと 弾ませる（入力欄は 作り直さない＝フォーカスを 保つ） */
  const bounce = () => {
    if (!still()) fieldRef.current?.animate?.([{ transform: 'scale(1)' }, { transform: 'scale(1.05)' }, { transform: 'scale(1)' }], { duration: 260, easing: 'cubic-bezier(0.3, 1.6, 0.5, 1)' })
  }
  const shake = () => {
    if (!still()) fieldRef.current?.animate?.([0, -8, 8, -6, 6, 0].map((x) => ({ transform: `translateX(${x}px)` })), { duration: 320 })
  }
  const len = [...name].length
  const ok = name.trim().length > 0
  const put = (v: string) => {
    setName(v)
    bounce()
  }
  const dice = () => {
    sfx('cursor')
    const [v] = pickNames(1, [name, ...ideas])
    put(v ?? tr('サトウ', 'Sato'))
    setIdeas(pickNames(3, [v]))
  }
  return (
    <div className="title-screen name-screen">
      <TitleScene cast={false} />
      <form
        className="ne-card"
        onSubmit={(e) => {
          e.preventDefault()
          if (!ok) {
            sfx('cancel')
            shake()
            inputRef.current?.focus()
            return
          }
          sfx('select')
          onDone(name.trim().slice(0, max))
        }}
      >
        <div className="ne-guide">
          <div className="ne-hero" aria-hidden="true">
            <SpriteView creature="celime" />
          </div>
          <p className="ne-bubble">
            {tr('はじめまして！', 'Hi there!')}
            <br />
            {tr('ぼく、セルイム。', "I'm Cellime.")}
            <br />
            <b>{tr('きみの なまえは？', "What's your name?")}</b>
          </p>
        </div>
        <label className={`ne-field ${ok ? '' : 'empty'}`} ref={fieldRef}>
          <input
            ref={inputRef}
            autoFocus
            maxLength={max}
            value={name}
            enterKeyHint="done"
            autoComplete="off"
            spellCheck={false}
            aria-label={tr('主人公の なまえ', "Hero's name")}
            placeholder={tr('なまえ', 'Name')}
            onChange={(e) => setName(e.target.value)}
          />
          <span className={`ne-count ${len >= max ? 'full' : ''}`}>
            {len}/{max}
          </span>
          {name && (
            <button
              type="button"
              className="ne-clear"
              aria-label={tr('消す', 'Clear')}
              onClick={() => {
                sfx('cancel')
                setName('')
                inputRef.current?.focus()
              }}
            >
              ×
            </button>
          )}
        </label>
        <div className="ne-ideas">
          {ideas.map((v) => (
            <button
              type="button"
              key={v}
              className={`ne-chip ${v === name ? 'on' : ''}`}
              onClick={() => {
                sfx('cursor')
                put(v)
              }}
            >
              {v}
            </button>
          ))}
          <button type="button" className="ne-chip ne-dice" onClick={dice} aria-label={tr('おまかせで きめる', 'Random name')}>
            🎲 {tr('おまかせ', 'Random')}
          </button>
        </div>
        <p className={`ne-note ${ok ? '' : 'warn'}`}>
          {ok
            ? tr(`町の 人から「${name.trim()}」と よばれます`, `Townsfolk will call you "${name.trim()}"`)
            : tr(`なまえを いれてね（${max}文字まで）`, `Type a name (up to ${max} letters)`)}
        </p>
        <button className={`ne-go ${ok ? "" : "off"}`} aria-disabled={!ok}>
          {tr('この なまえで 冒険に でる', 'Start the adventure')}
          <span aria-hidden="true">→</span>
        </button>
      </form>
    </div>
  )
}

const CHAPTERS: Record<number, { title: string; body: (name: string) => ReactNode; next: [string, string]; label?: string }> = {
  1: {
    title: '第1章　完',
    body: (name) => (
      <>
        <p>計算の町カルキュレに、ふたたび 笑顔が もどった。</p>
        <p>
          {name}は 気づきはじめていた。
          <br />
          「スキルは、誰かの 困りごとを 解決するために あるんだ」と。
        </p>
      </>
    ),
    next: ['第2章　鏡の町サンショウ', 'コピーすると ずれる数式。「$」の 秘密とは――？（相対参照・絶対参照 編）'],
  },
  2: {
    title: '第2章　完',
    body: (name) => (
      <>
        <p>鏡の町サンショウの 表は、もう ずれない。</p>
        <p>
          ずれていいもの と、ずれては いけないもの。
          <br />
          {name}は それを 見分ける「目」を 手に入れた。
        </p>
      </>
    ),
    next: ['第3章　条件の港町イフポート', '「もし ○○なら」――条件で 答えを 変える 魔法とは？（IF関数 編）'],
  },
  3: {
    title: '第3章　完',
    body: (name) => (
      <>
        <p>イフポートの 港に、ふたたび 船が 行き交いはじめた。</p>
        <p>
          「もしも」を 先に 決めておけば、迷う 時間は 減らせる。
          <br />
          {name}の 手には、判断を 仕組みに 変える 力が 宿っていた。
        </p>
      </>
    ),
    next: ['第4章　検索の城下町ルックアップ', '巨大な 表から、たった1つの 答えを 探し出す 魔法とは？（VLOOKUP・XLOOKUP 編）'],
  },
  4: {
    title: '第4章　完',
    body: (name) => (
      <>
        <p>ルックアップ城の 大書庫に、ふたたび 静けさが もどった。</p>
        <p>
          探しものに 追われる 時間は、もう いらない。
          <br />
          {name}は「表に 聞けば、表が 答える」ことを 知った。
        </p>
      </>
    ),
    next: ['第5章　集計の王都ピボリア', '何千行の 記録を、条件ごとに 一瞬で まとめる 魔法とは――？（SUMIFS・COUNTIFS 編）'],
  },
  5: {
    title: '第5章　完',
    body: (name) => (
      <>
        <p>ピボリアの 王宮に、1冊の 帳簿が 戻った。</p>
        <p>
          バラバラの 記録も、見出しを 決めて まとめれば 意味を 語りだす。
          <br />
          {name}は「縦と 横で 世界を 見る」目を 手に入れた。
        </p>
      </>
    ),
    next: ['第6章　文字の宿場町テキストリア', '名前を つなぎ、コードを 切り分ける――文字を 自在に 操る 魔法とは？（文字列関数 編）'],
  },
  6: {
    title: '第6章　完',
    body: (name) => (
      <>
        <p>テキストリアの 印刷機が、ふたたび 正しい 文字を 刷りはじめた。</p>
        <p>
          つなげば 意味に なり、切りとれば 必要な 分だけ 取り出せる。
          <br />
          {name}は、文字を 自在に 組みかえる 力を 手に入れた。
        </p>
      </>
    ),
    next: ['第7章　暦の里コヨミノ', '何日後？ 何曜日？ 何年たった？――時を 数える 魔法とは？（日付の 計算 編）'],
  },
  7: {
    title: '第7章　完',
    body: (name) => (
      <>
        <p>コヨミノの 時計塔に、正しい 鐘の 音が 戻った。</p>
        <p>
          日付も ただの 数。足せば 未来が、引けば 残りの 時間が わかる。
          <br />
          {name}は、時を 味方に つける 力を 手に入れた。
        </p>
      </>
    ),
    next: ['最終章　魔王レフエラーの城', 'エラーを 恐れず、読み、直す――7つの 町の 力を すべて 結集せよ！（エラー対処と 総まとめ 編）'],
  },
  8: {
    title: '最終章　完',
    body: (name) => (
      <>
        <p>魔王レフエラーは 消え、セルシア大陸に「効率化」の 光が 戻った。</p>
        <p>
          セルを 選び、数式で 計算し、$ で 固定し、IF で 判断し、
          <br />
          XLOOKUP で 探し、SUMIFS で 集計し、文字と 日付を 操り、エラーを 読んで 直す。
        </p>
        <p>
          {name}が 旅で 手に入れたのは、魔法では なく――
          <br />
          明日からの 仕事で 使える、本物の 表計算の 力だ。
        </p>
      </>
    ),
    label: 'イコール・クエスト',
    next: ['THE END', 'ここまで 遊んでくれて ありがとう！ 町の 人や 石版に もう一度 挑戦して、復習することも できるよ。'],
  },
}

/** 章の 終わりの 英語版（次章予告の 題は EN_CHAPTERS と そろえる） */
const EN_ENDINGS: typeof CHAPTERS = {
  1: {
    title: 'End of Chapter 1',
    body: (name) => (
      <>
        <p>Smiles have returned to Calcule, Town of Calculation.</p>
        <p>
          {name} was beginning to realize something:
          <br />
          "Skills exist to solve someone's problems."
        </p>
      </>
    ),
    next: [EN_CHAPTERS[2].title, 'Formulas that shift when you copy them. What is the secret of "$"? (Relative & absolute references)'],
  },
  2: {
    title: 'End of Chapter 2',
    body: (name) => (
      <>
        <p>The tables of Refton, Town of Mirrors, no longer shift.</p>
        <p>
          What may shift, and what must never shift.
          <br />
          {name} gained the eye to tell them apart.
        </p>
      </>
    ),
    next: [EN_CHAPTERS[3].title, '"If this, then that." What is the magic that changes the answer by condition? (The IF function)'],
  },
  3: {
    title: 'End of Chapter 3',
    body: (name) => (
      <>
        <p>Ships once again come and go in the harbor of Ifport.</p>
        <p>
          Decide your "what ifs" ahead of time, and you spend less time hesitating.
          <br />
          {name} now held the power to turn decisions into systems.
        </p>
      </>
    ),
    next: [EN_CHAPTERS[4].title, 'What is the magic that finds the one answer in a giant table? (VLOOKUP & XLOOKUP)'],
  },
  4: {
    title: 'End of Chapter 4',
    body: (name) => (
      <>
        <p>Quiet has returned to the Great Library of Lookup Castle.</p>
        <p>
          No more hours lost to searching.
          <br />
          {name} learned that if you ask the table, the table answers.
        </p>
      </>
    ),
    next: [EN_CHAPTERS[5].title, 'What is the magic that sums up thousands of rows by condition in an instant? (SUMIFS & COUNTIFS)'],
  },
  5: {
    title: 'End of Chapter 5',
    body: (name) => (
      <>
        <p>A single ledger has returned to the palace of Pivoria.</p>
        <p>
          Even scattered records start to speak once you choose the headings and sum them up.
          <br />
          {name} gained the eye to see the world in rows and columns.
        </p>
      </>
    ),
    next: [EN_CHAPTERS[6].title, 'Join names, split codes. What is the magic that bends text at will? (Text functions)'],
  },
  6: {
    title: 'End of Chapter 6',
    body: (name) => (
      <>
        <p>The presses of Textria are printing the right letters once again.</p>
        <p>
          Join text and it gains meaning; cut it and you take only what you need.
          <br />
          {name} gained the power to rearrange text freely.
        </p>
      </>
    ),
    next: [EN_CHAPTERS[7].title, 'How many days later? What weekday? How many years? What is the magic that counts time? (Date math)'],
  },
  7: {
    title: 'End of Chapter 7',
    body: (name) => (
      <>
        <p>The clock tower of Calendra rings true once more.</p>
        <p>
          Dates are just numbers. Add to see the future; subtract to see the time left.
          <br />
          {name} gained the power to make time an ally.
        </p>
      </>
    ),
    next: ["Final Chapter: The Castle of Demon Lord Referror", 'Do not fear errors. Read them, and fix them. Bring together the power of all seven towns! (Fixing errors & final review)'],
  },
  8: {
    title: 'End of the Final Chapter',
    body: (name) => (
      <>
        <p>Demon Lord Referror is gone, and the light of efficiency has returned to the continent of Cellsia.</p>
        <p>
          Select cells, calculate with formulas, lock with $, decide with IF,
          <br />
          search with XLOOKUP, total with SUMIFS, work with text and dates, and read and fix errors.
        </p>
        <p>
          What {name} gained on this journey wasn't magic.
          <br />
          It was real spreadsheet skill, ready for work starting tomorrow.
        </p>
      </>
    ),
    label: 'Equal Quest',
    next: ['THE END', 'Thank you so much for playing! You can talk to the townspeople or try the tablets again to review.'],
  },
}

/** 章を クリアした ときの 紙ふぶき（決まった 並びで 散らす） */
const CC_CONFETTI = Array.from({ length: 34 }, (_, i) => ({
  left: `${(i * 29 + 3) % 100}%`,
  delay: `${0.2 + (i % 9) * 0.09}s`,
  dur: `${1.8 + (i % 5) * 0.3}s`,
  color: ['#ffd76a', '#34b578', '#5ab0ff', '#ff7a8a', '#c58bff'][i % 5],
  rot: `${(i * 47) % 360}deg`,
}))
const CC_RAYS = Array.from({ length: 12 }, (_, i) => i * 30)

/** 章クリアの 実績札（数え上がる） */
function CcStat({ ico, label, pair, delay }: { ico: string; label: string; pair: [number, number]; delay: number }) {
  const v = useCountUp(pair[0], 700 + delay * 1000)
  const full = pair[0] === pair[1]
  return (
    <div className={`cc-stat${full ? ' full' : ''}`} style={{ animationDelay: `${delay.toFixed(2)}s` }}>
      <span className="cc-stat-ico" aria-hidden="true">
        {ico}
      </span>
      <span className="cc-stat-val">
        {v}
        <small>/{pair[1]}</small>
      </span>
      <span className="cc-stat-lbl">{label}</span>
      {full && (
        <span className="cc-stat-ok" aria-label={tr('ぜんぶ', 'All')}>
          ✓
        </span>
      )}
    </div>
  )
}

/** 章を クリアした ときの 達成画面（物語の しめくくり・この章の 実績・学んだ 関数・次章予告） */
export function Ending({ chapter, gs, onDone }: { chapter: number; gs: GameState; onDone(): void }) {
  // 連打で読み飛ばさないよう、少し待ってから入力を受け付ける
  const [ready, setReady] = useState(false)
  useEffect(() => {
    const t = setTimeout(() => setReady(true), 1500)
    return () => clearTimeout(t)
  }, [])
  const done = () => {
    if (!ready) return
    sfx('select')
    onDone()
  }
  useKeys((k) => k === 'ok' && done())
  const ch = (isEn() ? EN_ENDINGS[chapter] : undefined) ?? CHAPTERS[chapter] ?? CHAPTERS[1]
  const def = CHAPTER_DEFS[chapter - 1] ?? CHAPTER_DEFS[0]
  const final = def.no === CHAPTER_DEFS.length
  const prog = chapterProgress(def, gs)
  const total = totalPercent(gs)
  const totalShown = useCountUp(total, 1500)
  const [bar, setBar] = useState(() => (reduceMotion() ? total : 0))
  useEffect(() => {
    if (reduceMotion()) return
    const t = setTimeout(() => setBar(total), 1500)
    return () => clearTimeout(t)
  }, [total])
  const learned = chapterTopic(def)
    .split(/\s*[・、,／/]\s*/)
    .map((t) => t.trim())
    .filter(Boolean)
  const stats: { ico: string; label: string; pair: [number, number] }[] = [
    { ico: '📜', label: tr('依頼', 'Requests'), pair: prog.quests },
    { ico: '🔓', label: tr('石版の謎', 'Tablets'), pair: prog.puzzles },
    { ico: '👑', label: tr('ボス', 'Bosses'), pair: prog.bosses },
    { ico: '🎁', label: tr('宝箱', 'Chests'), pair: prog.chests },
  ].filter((s) => s.pair[1] > 0)
  const tag = chapterTag(def)

  return (
    <div className="ending cc" role="dialog" aria-modal="true" aria-labelledby="cc-title">
      <div className="qc-confetti cc-confetti" aria-hidden="true">
        {CC_CONFETTI.map((c, i) => (
          <i key={i} style={{ left: c.left, background: c.color, animationDelay: c.delay, animationDuration: c.dur, rotate: c.rot }} />
        ))}
      </div>
      <div className="cc-card">
        <div className="cc-head">
          <div className="cc-medal" aria-hidden="true">
            <div className="qc-rays">
              {CC_RAYS.map((r) => (
                <i key={r} style={{ rotate: `${r}deg` }} />
              ))}
            </div>
            <div className="cc-badge">{final ? <span className="cc-badge-ico">🏆</span> : <span className="cc-badge-no">{def.no}</span>}</div>
          </div>
          <div className="cc-ribbon">{final ? tr('ぜんぶの 章を クリア！', 'Every chapter cleared!') : 'CHAPTER CLEAR'}</div>
          <h2 id="cc-title" className="cc-title">
            {tr(`${tag} クリア！`, `${tag} Complete!`)}
          </h2>
          <p className="cc-sub">{chapterShort(def)}</p>

          <div className="cc-story">{ch.body(gs.name)}</div>
        </div>
        <div className="cc-body">
          <div className="cc-sec" style={{ animationDelay: '0.6s' }}>
            {tr('この章の きろく', 'Chapter record')}
          </div>
          <div className={`cc-stats n${stats.length}`}>
            {stats.map((s, i) => (
              <CcStat key={s.label} {...s} delay={0.65 + i * 0.1} />
            ))}
          </div>

          <div className="cc-learn" style={{ animationDelay: '1.05s' }}>
            <div className="cc-learn-head">
              <span aria-hidden="true">📘</span> {tr('身につけた ワザ', 'Skills you learned')}
            </div>
            <div className="cc-chips">
              {learned.map((t) => (
                <span key={t} className="cc-chip">
                  {t}
                </span>
              ))}
            </div>
          </div>

          <div className="cc-total" style={{ animationDelay: '1.2s' }}>
            <div className="cc-total-head">
              <span>{tr('冒険の 達成率', 'Adventure progress')}</span>
              <b>{totalShown}%</b>
            </div>
            <div className="cc-total-bar">
              <div style={{ width: `${bar}%` }} />
            </div>
          </div>

          <div className={`cc-next${final ? ' end' : ''}`} style={{ animationDelay: '1.35s' }}>
            <div className="cc-next-lbl">{ch.label ?? tr('次章予告', 'Next Chapter')}</div>
            <strong>{ch.next[0]}</strong>
            <p>{ch.next[1]}</p>
          </div>

          <button className={`qc-go cc-go${ready ? ' ready' : ''}`} disabled={!ready} onClick={done} style={{ animationDelay: '1.45s' }}>
            {tr('ぼうけんを つづける', 'Continue the adventure')}
          </button>
        </div>
      </div>
    </div>
  )
}

/** 十字キーの 矢印（文字の ▶ は iPhone で 絵文字に なるので 図形で 描く） */
const Arrow = () => (
  <svg className="tp-arrow" viewBox="0 0 12 12" aria-hidden>
    <path d="M6 2.2 L10.4 9 H1.6 Z" />
  </svg>
)

/** 画面下の 操作ボタン（十字キーと A・B）。押すと キー入力として ゲームに 送る */
export function TouchPad() {
  const [held, setHeld] = useState<ReadonlySet<string>>(new Set())
  const press = (key: string, down: boolean) => {
    window.dispatchEvent(new KeyboardEvent(down ? 'keydown' : 'keyup', { key, bubbles: true }))
    setHeld((h) => {
      if (h.has(key) === down) return h
      const n = new Set(h)
      if (down) n.add(key)
      else n.delete(key)
      return n
    })
  }
  const btn = (key: string, cls: string, label: string, face: ReactNode) => (
    <button
      type="button"
      aria-label={label}
      className={`tp ${cls} ${held.has(key) ? 'on' : ''}`}
      onPointerDown={(e) => {
        e.preventDefault()
        press(key, true)
      }}
      onPointerUp={() => press(key, false)}
      onPointerLeave={() => press(key, false)}
      onPointerCancel={() => press(key, false)}
      onContextMenu={(e) => e.preventDefault()}
    >
      {face}
    </button>
  )
  return (
    <div className="touchpad">
      <div className="dpad">
        <svg className="dpad-body" viewBox="0 0 150 150" aria-hidden>
          <defs>
            <linearGradient id="dpad-grad" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0" stopColor="#363c4b" />
              <stop offset="1" stopColor="#1f232d" />
            </linearGradient>
          </defs>
          <path
            d="M60,0 H90 Q100,0 100,10 V50 H140 Q150,50 150,60 V90 Q150,100 140,100 H100 V140 Q100,150 90,150 H60 Q50,150 50,140 V100 H10 Q0,100 0,90 V60 Q0,50 10,50 H50 V10 Q50,0 60,0 Z"
            fill="url(#dpad-grad)"
            stroke="rgba(255,255,255,0.09)"
            strokeWidth="1.5"
          />
        </svg>
        <span className="dpad-center" aria-hidden />
        {btn('ArrowUp', 'u', tr('上', 'Up'), <Arrow />)}
        {btn('ArrowLeft', 'l', tr('左', 'Left'), <Arrow />)}
        {btn('ArrowRight', 'r', tr('右', 'Right'), <Arrow />)}
        {btn('ArrowDown', 'd', tr('下', 'Down'), <Arrow />)}
      </div>
      <div className="pad-mark" aria-hidden>
        ＝
      </div>
      <div className="ab">
        <div className="ab-btn b">
          {btn('Escape', 'round b', tr('メニュー', 'Menu'), 'B')}
          <span>{tr('メニュー', 'Menu')}</span>
        </div>
        <div className="ab-btn a">
          {btn('Enter', 'round a', tr('決定', 'OK'), 'A')}
          <span>{tr('決定', 'OK')}</span>
        </div>
      </div>
    </div>
  )
}
