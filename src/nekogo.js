/**
 * Nyan-X ネコ語変換エンジン
 *
 * 日本語の投稿文を「ネコ語」（文末に「にゃん」を付ける言葉）へ変換する。
 *
 * ポイント:
 *  - 文末判定: 「。！？!?…」などの終端記号のほか、改行・投稿の末尾
 *    （「。」を付けない日本語のゆらぎ）も文末として扱う。
 *  - 「だにゃん」判定: 体言止め（名詞で終わる文）には「にゃん」ではなく
 *    「だにゃん」を付ける。「〜です」は「〜だにゃん」に言い換える。
 *  - 文末の絵文字・顔文字・「w」「笑」「草」などは"しっぽ"として扱い、
 *    その手前に「にゃん」を挿入する。
 *  - URL・ハッシュタグ・メンション・記号のみの文は変換しない。
 *  - 英語のみの文には " meow" を付ける（おまけ機能）。
 *
 * ブラウザ(コンテンツスクリプト)と Node(テスト)の両方から利用できる。
 */
(function (root) {
  'use strict';

  // すでにネコ語っぽい語尾（二重変換を防ぐ）
  const ALREADY_NYAN =
    /(にゃ|ニャ|nya)[ーぁあんっンnN〜~！!？?♪]*$/i;

  // 文の終端記号（閉じ括弧類が後続するケースも含めて分割時に保持する）
  const TERMINATOR = /([。．！？!?…‥]+[」』）\)】\]]*|\n+)/;

  // 文末の"しっぽ"（絵文字・顔文字・w・笑・草・記号）。この手前ににゃんを挿入する
  const TAIL =
    /((?:[\s　]*(?:[wｗ]+|笑+|草+|[♪♫☆★✨❕❗〜~]+|\(\s*[^)]{1,8}\s*\)|（\s*[^）]{1,8}\s*）|[\p{Extended_Pictographic}\u{FE0F}\u{200D}\u{20E3}]+))+[\s　]*|[\s　]+)$/u;

  // 変換をスキップする文（URL / ハッシュタグ / メンションのみ 等）
  const SKIP = /(https?:\/\/|^[\s　]*[#＃@＠])/;

  // 日本語（ひらがな・カタカナ・漢字）を含むか
  const HAS_JA = /[぀-ヿ㐀-鿿豈-﫿]/;
  // 変換対象になり得る文字（文字 or 数字）を含むか
  const HAS_WORD = /[\p{L}\p{N}]/u;
  // 英字を含むか
  const HAS_LATIN = /[A-Za-z]/;

  // ひらがなで終わる = 用言（動詞・形容詞）や助詞で終わる可能性が高い → 「にゃん」
  // それ以外（漢字・カタカナ・英数字・長音符で終わる = 体言止め）→ 「だにゃん」
  const ENDS_HIRAGANA = /[ぁ-ゖゝゞっ]$/;

  // 語尾ゆらぎモード用のバリエーション
  const NYAN_VARIANTS = ['にゃん', 'にゃ〜', 'にゃっ', 'ニャン'];

  const DEFAULT_OPTS = {
    variation: false, // 語尾ゆらぎ（にゃ〜、にゃっ 等をランダムに混ぜる）
    maxMode: false, // にゃんこMAX（文中の「な」→「にゃ」も変換）
    meowEnglish: true, // 英語のみの文に " meow" を付ける
  };

  // 文字列から決定的なハッシュを作る（再描画で語尾が変わらないように）
  function hash(str) {
    let h = 0;
    for (let i = 0; i < str.length; i++) {
      h = (h * 31 + str.charCodeAt(i)) | 0;
    }
    return Math.abs(h);
  }

  function pickNyan(sentence, opts) {
    if (!opts.variation) return 'にゃん';
    return NYAN_VARIANTS[hash(sentence) % NYAN_VARIANTS.length];
  }

  /**
   * 1文の"言語部分"（終端記号・しっぽを除いた部分）にネコ語尾を付ける。
   * 変換しなかった場合は null を返す。
   */
  function catifyCore(core, opts) {
    if (!core) return null;
    if (SKIP.test(core)) return null;
    if (!HAS_WORD.test(core)) return null;
    if (ALREADY_NYAN.test(core)) return null;

    // 日本語を含まない（英語などのみ）の文
    if (!HAS_JA.test(core)) {
      if (opts.meowEnglish && HAS_LATIN.test(core)) {
        return core + ' meow';
      }
      return null;
    }

    const nyan = pickNyan(core, opts);

    // 「〜です」→「〜だにゃん」（です は だ に言い換える方が猫らしい）
    if (/です$/.test(core)) {
      return core.slice(0, -2) + 'だ' + nyan;
    }

    // ひらがな終わり（用言・助詞・「〜だ」「〜か」など）→ そのまま「にゃん」
    // 例: 行く→行くにゃん / 楽しい→楽しいにゃん / 〜だ→〜だにゃん / 〜ですか→〜ですかにゃん
    if (ENDS_HIRAGANA.test(core) || /ん$/.test(core)) {
      return core + nyan;
    }

    // 体言止め（漢字・カタカナ・英数字・長音符などで終わる）→「だにゃん」
    // 例: いい天気→いい天気だにゃん / 最高のコーヒー→最高のコーヒーだにゃん
    return core + 'だ' + nyan;
  }

  /**
   * 1文（終端記号なし）を変換する。しっぽ（絵文字等）は保持し、その手前に挿入する。
   */
  function catifySentence(sentence, opts) {
    if (!sentence) return null;

    let tail = '';
    let core = sentence;
    const m = core.match(TAIL);
    if (m) {
      tail = m[0];
      core = core.slice(0, -tail.length);
    }

    let converted = catifyCore(core, opts);
    if (converted === null) return null;

    // にゃんこMAX: 文中の「な」→「にゃ」、「ナ」→「ニャ」
    if (opts.maxMode) {
      converted = converted
        .replace(/な(?!ゃ)/g, 'にゃ')
        .replace(/ナ(?!ャ)/g, 'ニャ');
    }

    return converted + tail;
  }

  /**
   * テキスト全体をネコ語に変換する。
   *
   * @param {string} text 変換するテキスト
   * @param {object} options
   *   - isLast: このテキストが投稿の最後の部分かどうか。
   *     true の場合、終端記号のない末尾（「。」を付けないゆらぎ）も文末として変換する。
   *   - variation / maxMode / meowEnglish: DEFAULT_OPTS 参照
   * @returns {{text: string, count: number}} 変換後テキストと変換した文の数
   */
  function convert(text, options) {
    const opts = Object.assign({ isLast: true }, DEFAULT_OPTS, options || {});
    if (!text) return { text: text, count: 0 };

    const parts = text.split(TERMINATOR);
    let out = '';
    let count = 0;

    for (let i = 0; i < parts.length; i++) {
      const part = parts[i];
      if (part === undefined) continue;

      const isDelimiter = i % 2 === 1;
      if (isDelimiter) {
        out += part;
        continue;
      }

      const hasTerminator = i + 1 < parts.length && parts[i + 1] !== undefined;
      // 終端記号がない末尾の断片は、投稿の最後（isLast）のときだけ文末とみなす
      const isSentenceEnd = hasTerminator || opts.isLast;

      if (!isSentenceEnd || !part) {
        out += part;
        continue;
      }

      const converted = catifySentence(part, opts);
      if (converted !== null) {
        out += converted;
        count++;
      } else {
        out += part;
      }
    }

    return { text: out, count: count };
  }

  const NekoGo = { convert, catifySentence, DEFAULT_OPTS };

  if (typeof module !== 'undefined' && module.exports) {
    module.exports = NekoGo;
  } else {
    root.NekoGo = NekoGo;
  }
})(typeof self !== 'undefined' ? self : this);
