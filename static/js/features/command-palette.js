/**
 * 命令面板：Ctrl/Cmd+K 打开，快速访问所有功能
 */
import { createEl } from '../core/util.js';
import { openSettingsModal } from './settings.js';
import { openAccountModal } from './account.js';
import { toggleTheme } from './theme.js';

let paletteEl = null;
let inputEl = null;
let listEl = null;
let activeIndex = 0;
let filteredCmds = [];

const commands = [
  { id: 't2i',          icon: '🌙', label: '切换到文生图',       section: '模式', action: () => switchMode('text2img') },
  { id: 'edit',         icon: '✏️', label: '切换到图片编辑',     section: '模式', action: () => switchMode('edit') },
  { id: 'settings',     icon: '⚙️', label: '打开设置',           section: '设置', action: () => openSettingsModal(false) },
  { id: 'account',      icon: '🪙', label: '查看账户余额',       section: '设置', action: () => openAccountModal() },
  { id: 'theme',        icon: '🎨', label: '切换深色/浅色主题',   section: '设置', action: () => toggleTheme() },
  { id: 'enhance-t2i',  icon: '✦',  label: '优化文生图提示词',    section: '操作', action: () => clickEnhance('t2i') },
  { id: 'enhance-ed',   icon: '✦',  label: '优化编辑提示词',      section: '操作', action: () => clickEnhance('ed') },
  { id: 'generate',     icon: '▶',  label: '生成图片 (Ctrl+Enter)', section: '操作', action: () => clickGenerate() },
  { id: 'refresh',      icon: '↻',  label: '刷新历史记录',        section: '操作', action: () => document.getElementById('btn-refresh-history')?.click() },
];

/** 初始化命令面板 */
export function initCommandPalette() {
  // 创建 DOM
  paletteEl = createEl('div', { class: 'cmd-palette-overlay', id: 'cmdPalette' });
  const dialog = createEl('div', { class: 'cmd-palette' });

  // 搜索输入框
  const inputWrap = createEl('div', { class: 'cmd-palette-input-wrap' });
  inputWrap.innerHTML = '<svg class="cmd-palette-search-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="11" cy="11" r="8"/><line x1="21" y1="21" x2="16.65" y2="16.65"/></svg>';
  inputEl = createEl('input', {
    class: 'cmd-palette-input',
    type: 'text',
    placeholder: '搜索命令…',
    autocomplete: 'off',
    spellcheck: 'false',
  });
  inputWrap.appendChild(inputEl);

  const shortcut = createEl('span', { class: 'cmd-palette-shortcut' }, 'ESC');
  inputWrap.appendChild(shortcut);
  dialog.appendChild(inputWrap);

  // 命令列表
  listEl = createEl('div', { class: 'cmd-palette-list' });
  dialog.appendChild(listEl);

  paletteEl.appendChild(dialog);
  document.body.appendChild(paletteEl);

  // 事件绑定
  inputEl.addEventListener('input', () => renderList(inputEl.value.trim()));
  inputEl.addEventListener('keydown', onInputKeydown);
  paletteEl.addEventListener('click', (e) => {
    if (e.target === paletteEl) close();
  });

  // 全局快捷键
  document.addEventListener('keydown', (e) => {
    if ((e.ctrlKey || e.metaKey) && e.key === 'k') {
      e.preventDefault();
      isOpen() ? close() : open();
    }
  });

  // 顶部栏按钮触发
  const triggerBtn = document.getElementById('btn-cmd-palette');
  if (triggerBtn) {
    triggerBtn.addEventListener('click', () => isOpen() ? close() : open());
  }
}

function isOpen() {
  return paletteEl?.classList.contains('active');
}

function open() {
  paletteEl.classList.add('active');
  inputEl.value = '';
  activeIndex = 0;
  renderList('');
  // 延迟聚焦，避免输入法问题
  requestAnimationFrame(() => inputEl.focus());
}

function close() {
  paletteEl.classList.remove('active');
  inputEl.value = '';
}

function renderList(query) {
  const q = query.toLowerCase();
  filteredCmds = commands.filter(cmd =>
    cmd.label.toLowerCase().includes(q) ||
    cmd.section.toLowerCase().includes(q) ||
    cmd.id.toLowerCase().includes(q)
  );

  if (activeIndex >= filteredCmds.length) activeIndex = Math.max(0, filteredCmds.length - 1);

  listEl.innerHTML = '';

  // 按 section 分组
  const groups = new Map();
  for (const cmd of filteredCmds) {
    if (!groups.has(cmd.section)) groups.set(cmd.section, []);
    groups.get(cmd.section).push(cmd);
  }

  let flatIndex = 0;
  for (const [section, cmds] of groups) {
    const groupEl = createEl('div', { class: 'cmd-palette-group' });
    groupEl.appendChild(createEl('div', { class: 'cmd-palette-group-title' }, section));

    for (const cmd of cmds) {
      const idx = flatIndex;
      const item = createEl('div', {
        class: 'cmd-palette-item' + (idx === activeIndex ? ' active' : ''),
        dataset: { index: String(idx) },
      });
      item.appendChild(createEl('span', { class: 'cmd-palette-item-icon' }, cmd.icon));
      item.appendChild(createEl('span', { class: 'cmd-palette-item-label' }, cmd.label));

      item.addEventListener('click', () => {
        close();
        cmd.action();
      });
      item.addEventListener('mouseenter', () => {
        activeIndex = idx;
        updateActive();
      });

      groupEl.appendChild(item);
      flatIndex++;
    }
    listEl.appendChild(groupEl);
  }

  if (filteredCmds.length === 0) {
    listEl.appendChild(createEl('div', { class: 'cmd-palette-empty' }, '没有匹配的命令'));
  }
}

function updateActive() {
  listEl.querySelectorAll('.cmd-palette-item').forEach((el, i) => {
    el.classList.toggle('active', i === activeIndex);
  });
  // 滚动到可见区域
  const activeEl = listEl.querySelector('.cmd-palette-item.active');
  if (activeEl) {
    activeEl.scrollIntoView({ block: 'nearest' });
  }
}

function onInputKeydown(e) {
  if (e.key === 'ArrowDown') {
    e.preventDefault();
    activeIndex = Math.min(activeIndex + 1, filteredCmds.length - 1);
    updateActive();
  } else if (e.key === 'ArrowUp') {
    e.preventDefault();
    activeIndex = Math.max(activeIndex - 1, 0);
    updateActive();
  } else if (e.key === 'Enter') {
    e.preventDefault();
    if (filteredCmds[activeIndex]) {
      close();
      filteredCmds[activeIndex].action();
    }
  } else if (e.key === 'Escape') {
    e.preventDefault();
    close();
  }
}

/** 辅助：切换模式 */
function switchMode(mode) {
  const btn = document.querySelector(`.mode-btn[data-mode="${mode}"]`);
  if (btn) btn.click();
  // 同时点击 sidebar tab（移动端兼容）
  const tab = document.querySelector(`.sidebar-tab[data-tab="${mode}"]`);
  if (tab) tab.click();
}

/** 辅助：触发优化按钮 */
function clickEnhance(mode) {
  const btn = document.getElementById(`btn-enhance-${mode}`);
  if (btn) btn.click();
}

/** 辅助：触发生成按钮 */
function clickGenerate() {
  const activePanel = document.querySelector('.sidebar-panel.active');
  if (!activePanel) return;
  const btn = activePanel.querySelector('.btn--generate');
  if (btn) btn.click();
}
