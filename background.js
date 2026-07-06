/**
 * Nyan-X サービスワーカー
 * 拡張機能アイコンのバッジに変換した投稿数を表示する。
 */
'use strict';

function formatBadge(n) {
  if (n <= 0) return '';
  if (n >= 10000) return Math.floor(n / 1000) + 'k';
  if (n >= 1000) return (n / 1000).toFixed(1) + 'k';
  return String(n);
}

function updateBadge(total) {
  chrome.action.setBadgeBackgroundColor({ color: '#f28cb1' });
  chrome.action.setBadgeTextColor({ color: '#3a2b28' });
  chrome.action.setBadgeText({ text: formatBadge(total) });
}

chrome.runtime.onMessage.addListener((message) => {
  if (message && message.type === 'nyanx:count') {
    updateBadge(message.total);
  }
});

// 起動時・インストール時に保存済みカウントを反映
function syncBadge() {
  chrome.storage.local.get({ totalCount: 0 }, (data) => {
    updateBadge(data.totalCount);
  });
}

chrome.runtime.onInstalled.addListener(syncBadge);
chrome.runtime.onStartup.addListener(syncBadge);

// カウントリセットなど storage 側の変更にも追従
chrome.storage.onChanged.addListener((changes, area) => {
  if (area === 'local' && changes.totalCount) {
    updateBadge(changes.totalCount.newValue || 0);
  }
});
