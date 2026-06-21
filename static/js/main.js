/**
 * 应用入口：DOMContentLoaded 后初始化所有 feature
 */
import { initAccount } from './features/account.js';
import { initEdit } from './features/edit.js';
import { initGallery } from './features/gallery.js';
import { initStyleChips } from './features/style-chips.js';
import { initTabs } from './features/tabs.js';
import { initText2Img } from './features/text2img.js';
import { initTaskQueue } from './features/task-queue.js';
import { initSettings } from './features/settings.js';
import { initDataManager } from './features/data-manager.js';
import { initShortcuts } from './features/shortcuts.js';
import { initTheme, toggleTheme } from './features/theme.js';
import { initPromptLibrary } from './features/prompt-library.js';
import { initCommandPalette } from './features/command-palette.js';
import { loadHistory, refreshActiveHistory } from './features/history.js';
import { initPreview } from './features/preview.js';

function boot() {
  initTheme();      // 最先，避免闪白
  initSettings();   // 确保 API Key 状态
  initPreview();    // 预览区空状态引导
  initTabs();
  initStyleChips();
  initAccount();
  initGallery();
  initTaskQueue();
  initText2Img();
  initEdit();
  initDataManager();
  initPromptLibrary();
  initCommandPalette();
  initShortcuts();

  // 主题切换按钮
  const themeBtn = document.getElementById('btn-theme');
  if (themeBtn) themeBtn.addEventListener('click', toggleTheme);

  // 初始加载历史
  loadHistory('t2i');

  // 刷新按钮
  const btnRefresh = document.getElementById('btn-refresh-history');
  if (btnRefresh) {
    btnRefresh.addEventListener('click', refreshActiveHistory);
  }
}

if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', boot);
} else {
  boot();
}

// PWA Service Worker 注册
if ('serviceWorker' in navigator) {
  window.addEventListener('load', () => {
    navigator.serviceWorker.register('/static/sw.js').catch(() => {});
  });
}
