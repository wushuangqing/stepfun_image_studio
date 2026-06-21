/**
 * Tab 切换逻辑（含 ARIA）
 * 支持 Topbar 模式切换器 + 侧边栏 Tab（移动端），两者保持同步
 */
import { setActivePrefix } from './preview.js';
import { refreshActiveHistory } from './history.js';

const prefixMap = { text2img: 't2i', edit: 'ed' };

export function initTabs() {
  const sidebarTabs = document.querySelectorAll('.sidebar-tab');
  const modeBtns = document.querySelectorAll('.mode-btn');
  const panels = document.querySelectorAll('.sidebar-panel');

  function switchMode(tabId) {
    // 切换侧边栏面板
    sidebarTabs.forEach((t) => {
      t.classList.toggle('active', t.dataset.tab === tabId);
      t.setAttribute('aria-selected', t.dataset.tab === tabId ? 'true' : 'false');
    });
    // 切换 Topbar 模式切换器
    modeBtns.forEach((b) => {
      b.classList.toggle('active', b.dataset.mode === tabId);
      b.setAttribute('aria-selected', b.dataset.mode === tabId ? 'true' : 'false');
    });
    // 切换面板可见性
    panels.forEach((p) => {
      const isTarget = p.id === 'panel-' + tabId;
      p.classList.toggle('active', isTarget);
      if (isTarget) p.removeAttribute('hidden');
      else p.setAttribute('hidden', '');
    });

    const prefix = prefixMap[tabId];
    if (prefix) {
      setActivePrefix(prefix);
      refreshActiveHistory();
    }
  }

  // 初始化 — 从 sidebar-tab 的 active 状态读取
  const initialActive = document.querySelector('.sidebar-tab.active');
  if (initialActive) {
    switchMode(initialActive.dataset.tab);
  }

  // 绑定 sidebar tabs（移动端）
  sidebarTabs.forEach((tab) => {
    tab.addEventListener('click', () => switchMode(tab.dataset.tab));
  });

  // 绑定 topbar mode switcher（桌面端）
  modeBtns.forEach((btn) => {
    btn.addEventListener('click', () => switchMode(btn.dataset.mode));
  });
}
