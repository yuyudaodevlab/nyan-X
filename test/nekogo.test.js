/**
 * ネコ語変換エンジンのテスト
 *   node test/nekogo.test.js
 */
'use strict';

const assert = require('assert');
const NekoGo = require('../src/nekogo.js');

let passed = 0;
let failed = 0;

function eq(input, expected, options, label) {
  const result = NekoGo.convert(input, options);
  try {
    assert.strictEqual(result.text, expected);
    passed++;
  } catch (e) {
    failed++;
    console.error(`✗ ${label || input}`);
    console.error(`    入力:   ${JSON.stringify(input)}`);
    console.error(`    期待:   ${JSON.stringify(expected)}`);
    console.error(`    実際:   ${JSON.stringify(result.text)}`);
  }
}

// ---- 基本: 用言・助詞で終わる文には「にゃん」 ----
eq('今日は公園に行く。', '今日は公園に行くにゃん。');
eq('とても楽しい。', 'とても楽しいにゃん。');
eq('ごはんを食べた。', 'ごはんを食べたにゃん。');
eq('これはすごいと思う', 'これはすごいと思うにゃん', null, '句点なしの末尾も変換');

// ---- 「だにゃん」判定 ----
eq('今日はいい天気。', '今日はいい天気だにゃん。', null, '体言止め → だにゃん');
eq('明日は満月', '明日は満月だにゃん', null, '句点なしの体言止め');
eq('最高のコーヒー', '最高のコーヒーだにゃん', null, '長音符終わりの体言止め');
eq('今日は晴れです。', '今日は晴れだにゃん。', null, 'です → だにゃん');
eq('それは猫だ。', 'それは猫だにゃん。', null, '「だ」終わり → だにゃん');

// ---- 疑問文 ----
eq('これは何ですか？', 'これは何ですかにゃん？');
eq('行くの？', '行くのにゃん？');

// ---- 複数文 ----
eq(
  '朝起きた。散歩した。楽しかった',
  '朝起きたにゃん。散歩したにゃん。楽しかったにゃん'
);

// ---- 改行区切り（。を付けないゆらぎ） ----
eq('おはよう\n今日もがんばる', 'おはようにゃん\n今日もがんばるにゃん');

// ---- 途中の断片は isLast=false なら変換しない ----
eq('これは途中の', 'これは途中の', { isLast: false }, '非末尾断片は変換しない');
eq('終わった。まだ続く', '終わったにゃん。まだ続く', { isLast: false });

// ---- 文末のしっぽ（絵文字・w・笑など）の手前に挿入 ----
eq('うれしい😊', 'うれしいにゃん😊');
eq('まじうけるw', 'まじうけるにゃんw');
eq('やらかした笑', 'やらかしたにゃん笑');
eq('優勝した🎉🎉🎉', '優勝したにゃん🎉🎉🎉');

// ---- 二重変換の防止 ----
eq('もう眠いにゃん', 'もう眠いにゃん', null, 'すでにネコ語');
eq('おはようニャ〜', 'おはようニャ〜', null, 'カタカナのネコ語');

// ---- スキップ対象 ----
eq('https://example.com/news', 'https://example.com/news', null, 'URL');
eq('#拡散希望', '#拡散希望', null, 'ハッシュタグのみ');
eq('@friend', '@friend', null, 'メンションのみ');
eq('！！！', '！！！', null, '記号のみ');
eq('', '', null, '空文字');

// ---- 英語 ----
eq('Good morning everyone', 'Good morning everyone meow');
eq('Good morning', 'Good morning', { meowEnglish: false }, 'meow オフ');

// ---- にゃんこMAX ----
eq('なんでみんな元気なの', 'にゃんでみんにゃ元気にゃのにゃん', {
  maxMode: true,
});

// ---- 語尾ゆらぎ: にゃ系で終わることだけ確認（決定的だが値は固定しない） ----
{
  const r = NekoGo.convert('今日も平和', { variation: true });
  if (/(にゃん|にゃ〜|にゃっ|ニャン)$/.test(r.text)) {
    passed++;
  } else {
    failed++;
    console.error(`✗ 語尾ゆらぎ: ${r.text}`);
  }
}

// ---- count が正しいか ----
{
  const r = NekoGo.convert('朝。昼。夜');
  assert.strictEqual(r.count, 3);
  passed++;
}

console.log(`\n${passed} passed, ${failed} failed`);
process.exit(failed > 0 ? 1 : 0);
