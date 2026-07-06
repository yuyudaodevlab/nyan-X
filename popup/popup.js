/**
 * Nyan-X ポップアップ
 * 設定の読み書きと統計表示。
 */
'use strict';

const DEFAULT_SETTINGS = {
  enabled: true,
  variation: false,
  maxMode: false,
  meowEnglish: true,
  showOriginal: true,
};

const TOGGLES = {
  enabled: document.getElementById('enabledToggle'),
  variation: document.getElementById('variationToggle'),
  maxMode: document.getElementById('maxModeToggle'),
  meowEnglish: document.getElementById('meowEnglishToggle'),
  showOriginal: document.getElementById('showOriginalToggle'),
};

const totalCountEl = document.getElementById('totalCount');
const todayCountEl = document.getElementById('todayCount');
const statusText = document.getElementById('statusText');
const catFace = document.getElementById('catFace');

function todayKey() {
  const d = new Date();
  return d.getFullYear() + '-' + (d.getMonth() + 1) + '-' + d.getDate();
}

function renderStatus(enabled) {
  document.body.classList.toggle('retreated', !enabled);
  if (enabled) {
    catFace.textContent = '😺';
    statusText.textContent = 'ネコ語モード稼働中だにゃん';
  } else {
    catFace.textContent = '💤';
    statusText.textContent = '猫は撤退中…（原文表示）';
  }
}

function renderCounts(data) {
  totalCountEl.textContent = (data.totalCount || 0).toLocaleString('ja-JP');
  const today = data.todayDate === todayKey() ? data.todayCount || 0 : 0;
  todayCountEl.textContent = today.toLocaleString('ja-JP');
}

// 初期表示
chrome.storage.local.get(
  Object.assign({ totalCount: 0, todayCount: 0, todayDate: '' }, DEFAULT_SETTINGS),
  (data) => {
    for (const key of Object.keys(TOGGLES)) {
      TOGGLES[key].checked = !!data[key];
    }
    renderStatus(data.enabled);
    renderCounts(data);
  }
);

// トグル変更 → storage に保存（コンテンツスクリプトが検知して即反映）
for (const key of Object.keys(TOGGLES)) {
  TOGGLES[key].addEventListener('change', () => {
    chrome.storage.local.set({ [key]: TOGGLES[key].checked });
    if (key === 'enabled') renderStatus(TOGGLES[key].checked);
  });
}

// カウントリセット
document.getElementById('resetButton').addEventListener('click', () => {
  chrome.storage.local.set(
    { totalCount: 0, todayCount: 0, todayDate: todayKey() },
    () => renderCounts({ totalCount: 0, todayCount: 0, todayDate: todayKey() })
  );
});

// ポップアップを開いている間の変換もリアルタイムで反映
chrome.storage.onChanged.addListener((changes, area) => {
  if (area !== 'local') return;
  if (changes.totalCount || changes.todayCount) {
    chrome.storage.local.get(
      { totalCount: 0, todayCount: 0, todayDate: '' },
      renderCounts
    );
  }
});
