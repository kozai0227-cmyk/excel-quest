// 文の 中の 関数名・数式・セル番地・エラー表示は 学ぶ 言葉なので、札に して 目立たせる（会話・ふくしゅう で 共通）
const FUNCS = new Set(
  'SUM AVERAGE COUNT COUNTA COUNTIF COUNTIFS SUMIF SUMIFS AVERAGEIF AVERAGEIFS MAX MIN MAXIFS MINIFS ROUND ROUNDUP ROUNDDOWN IF IFS AND OR NOT VLOOKUP XLOOKUP HLOOKUP INDEX MATCH IFERROR LEN LEFT RIGHT MID FIND TRIM SUBSTITUTE TEXT VALUE WEEKDAY MONTH DAY YEAR DATE DATEDIF EDATE EOMONTH TODAY DAYS CONCAT TEXTJOIN UNIQUE FILTER SORT TRUE FALSE'.split(' '),
)
const TERM = /(=?[A-Z][A-Z0-9]*(?:\.[A-Z]+)?\([^()]*\)|#(?:REF!|DIV\/0!|N\/A|NAME\?|VALUE!)|\b[A-Z]{2,}[A-Z0-9]*\b|(?<![A-Za-z0-9$])\$?[A-Z]{1,2}\$?[0-9]{1,4}(?::\$?[A-Z]{1,2}\$?[0-9]{1,4})?(?![A-Za-z0-9]))/g
const isTerm = (w: string) => !/^[A-Z]{2,}[A-Z0-9]*$/.test(w) || FUNCS.has(w)

/** 文を 分けて、学ぶ 言葉だけ <b className={cls}> で 包む */
export function withTerms(text: string, cls = 'dlg-term') {
  return text.split(TERM).map((part, i) =>
    i % 2 && isTerm(part) ? (
      <b key={i} className={cls}>
        {part}
      </b>
    ) : (
      part
    ),
  )
}

/**
 * 会話の 文で、閉じかっこ（」』））の すぐ 後ろに 見えない「つなぎ」（U+2060）を 入れる。
 * メッセージ窓は 分かち書きの すき間で 折り返すので、「表」に → 「表」／に の ように 行頭に 助詞だけが 来るのを 防ぐ
 */
export const glueJa = (s: string) => s.replace(/([」』）])(?=[^\s、。，．！？!?」』）)…―⁠])/g, '$1⁠')
