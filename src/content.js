/**
 * Nyan-X コンテンツスクリプト
 *
 * X（Twitter）のタイムライン上の投稿本文（[data-testid="tweetText"]）を
 * 監視し、テキストノードをネコ語に変換する。
 *
 *  - リンク（URL・ハッシュタグ・メンション）内のテキストは変換しない
 *  - 絵文字(<img>)を挟んで分割されたテキストにも対応
 *  - 変換前のテキストを保持し、猫撤退モードで即座に原文へ復元できる
 *  - 変換した投稿数を chrome.storage に記録（累計 / 今日）
 */
(function () {
  'use strict';

  const TWEET_TEXT_SELECTOR = '[data-testid="tweetText"]';
  const DONE_ATTR = 'data-nyanx-done';

  const DEFAULT_SETTINGS = {
    enabled: true, // false = 猫撤退モード
    variation: false, // 語尾ゆらぎ
    maxMode: false, // にゃんこMAX（な→にゃ）
    meowEnglish: true, // 英語投稿に meow
    showOriginal: true, // ホバーで原文表示
  };

  let settings = Object.assign({}, DEFAULT_SETTINGS);

  // 復元用: 変換した要素と元のテキストノード値
  /** @type {Array<{el: Element, nodes: Array<{node: Text, original: string}>}>} */
  let records = [];

  // 統計用: 一度カウントした投稿要素（設定変更による再変換で二重カウントしない）
  const counted = new WeakSet();

  // ---- カウント（storageへの書き込みはまとめて行う） ----
  let pendingCount = 0;
  let flushTimer = null;

  function todayKey() {
    const d = new Date();
    return d.getFullYear() + '-' + (d.getMonth() + 1) + '-' + d.getDate();
  }

  function flushCount() {
    flushTimer = null;
    if (pendingCount === 0) return;
    const add = pendingCount;
    pendingCount = 0;
    chrome.storage.local.get(
      { totalCount: 0, todayCount: 0, todayDate: '' },
      (data) => {
        const key = todayKey();
        const todayCount = (data.todayDate === key ? data.todayCount : 0) + add;
        chrome.storage.local.set({
          totalCount: data.totalCount + add,
          todayCount: todayCount,
          todayDate: key,
        });
        try {
          chrome.runtime.sendMessage({
            type: 'nyanx:count',
            total: data.totalCount + add,
          });
        } catch (e) {
          /* service worker が寝ていても無視 */
        }
      }
    );
  }

  function addCount(n) {
    pendingCount += n;
    if (!flushTimer) flushTimer = setTimeout(flushCount, 800);
  }

  // ---- 変換処理 ----

  // 要素内の変換対象テキストノードを集める（リンク内は除外）
  function collectTextNodes(el) {
    const walker = document.createTreeWalker(el, NodeFilter.SHOW_TEXT, {
      acceptNode(node) {
        if (!node.nodeValue || !node.nodeValue.trim()) {
          return NodeFilter.FILTER_REJECT;
        }
        // URL・ハッシュタグ・メンションなどリンク内は変換しない
        if (node.parentElement && node.parentElement.closest('a')) {
          return NodeFilter.FILTER_REJECT;
        }
        return NodeFilter.FILTER_ACCEPT;
      },
    });
    const nodes = [];
    let n;
    while ((n = walker.nextNode())) nodes.push(n);
    return nodes;
  }

  function processTweetText(el) {
    if (el.hasAttribute(DONE_ATTR)) return;
    el.setAttribute(DONE_ATTR, '1');

    const nodes = collectTextNodes(el);
    if (nodes.length === 0) return;

    const record = { el: el, nodes: [] };
    let converted = 0;
    const originalFull = el.textContent;

    for (let i = 0; i < nodes.length; i++) {
      const node = nodes[i];
      const original = node.nodeValue;
      // 最後のテキストノードだけは、終端記号がなくても文末として扱う
      // （「。」を付けない投稿への対応）
      const result = NekoGo.convert(original, {
        isLast: i === nodes.length - 1,
        variation: settings.variation,
        maxMode: settings.maxMode,
        meowEnglish: settings.meowEnglish,
      });
      if (result.count > 0) {
        record.nodes.push({ node: node, original: original });
        node.nodeValue = result.text;
        converted += result.count;
      }
    }

    if (converted > 0) {
      records.push(record);
      if (settings.showOriginal) {
        el.title = '原文: ' + originalFull;
      }
      if (!counted.has(el)) {
        counted.add(el);
        addCount(1); // 投稿単位でカウント
      }
    }
  }

  function scan(root) {
    if (!settings.enabled) return;
    const scope = root && root.querySelectorAll ? root : document;
    scope.querySelectorAll(TWEET_TEXT_SELECTOR).forEach(processTweetText);
    if (
      scope !== document &&
      scope.matches &&
      scope.matches(TWEET_TEXT_SELECTOR)
    ) {
      processTweetText(scope);
    }
  }

  function restoreAll() {
    for (const record of records) {
      for (const { node, original } of record.nodes) {
        // ノードがすでにDOMから消えていても代入自体は安全
        node.nodeValue = original;
      }
      record.el.removeAttribute(DONE_ATTR);
      record.el.removeAttribute('title');
    }
    records = [];
    // 変換対象がなかった要素の done フラグも消して再スキャン可能にする
    document
      .querySelectorAll('[' + DONE_ATTR + ']')
      .forEach((el) => el.removeAttribute(DONE_ATTR));
  }

  // ---- DOM監視 ----
  const observer = new MutationObserver((mutations) => {
    if (!settings.enabled) return;
    for (const mutation of mutations) {
      for (const node of mutation.addedNodes) {
        if (node.nodeType === Node.ELEMENT_NODE) scan(node);
      }
    }
  });

  // ---- 設定の読み込みと反映 ----
  chrome.storage.local.get(DEFAULT_SETTINGS, (loaded) => {
    settings = Object.assign({}, DEFAULT_SETTINGS, loaded);
    if (settings.enabled) scan(document);
    observer.observe(document.body, { childList: true, subtree: true });
  });

  chrome.storage.onChanged.addListener((changes, area) => {
    if (area !== 'local') return;
    let settingChanged = false;
    for (const key of Object.keys(DEFAULT_SETTINGS)) {
      if (changes[key]) {
        settings[key] = changes[key].newValue;
        settingChanged = true;
      }
    }
    if (!settingChanged) return;

    // 一旦すべて原文に戻し、有効なら現在の設定で変換し直す
    restoreAll();
    if (settings.enabled) scan(document);
  });
})();
