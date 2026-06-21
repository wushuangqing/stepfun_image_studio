/**
 * 快捷键模块
 * - Ctrl/Cmd + Enter: 生成
 * - Ctrl/Cmd + E: 智能优化
 * - Ctrl/Cmd + D / S: 下载当前预览图
 * - Esc: 关闭弹窗 / 失焦
 */
import { revokeAllBlobUrls } from '../core/util.js';

export function initShortcuts() {
  document.addEventListener('keydown', (e) => {
    const isCmd = e.ctrlKey || e.metaKey;

    // Ctrl/Cmd + Enter: 触发当前 tab 的生成按钮
    if (isCmd && e.key === 'Enter') {
      e.preventDefault();
      const activePanel = document.querySelector('.sidebar-panel.active');
      if (!activePanel) return;
      const btn = activePanel.querySelector('.btn--generate');
      if (btn && !btn.disabled) btn.click();
      return;
    }

    // Ctrl/Cmd + E: 触发当前 tab 的内联优化按钮
    if (isCmd && e.key === 'e') {
      e.preventDefault();
      const activePanel = document.querySelector('.sidebar-panel.active');
      if (!activePanel) return;
      const enhanceBtn = activePanel.querySelector('.btn--inline-enhance');
      if (enhanceBtn && !enhanceBtn.disabled) enhanceBtn.click();
      return;
    }

    // Ctrl/Cmd + D: 下载当前预览图
    if (isCmd && e.key === 'd') {
      e.preventDefault();
      const img = document.querySelector('#preview-area img.preview-img');
      if (img?.src) {
        const a = document.createElement('a');
        a.href = img.src;
        const ts = new Date().toISOString().slice(0, 19).replace(/[T:]/g, '-');
        a.download = `stepfun-${ts}.png`;
        document.body.appendChild(a);
        a.click();
        a.remove();
      }
      return;
    }

    // Esc: 关闭最上层弹窗 / 失焦
    if (e.key === 'Escape') {
      const modals = document.querySelectorAll('.modal-overlay.active');
      if (modals.length > 0) {
        const topModal = modals[modals.length - 1];
        if (topModal.id === 'settingsOverlay' && !localStorage.getItem('stepfun_api_key')) return;
        revokeAllBlobUrls(topModal);
        topModal.remove();
        return;
      }
      // 没有弹窗时，清除 textarea 焦点
      if (document.activeElement?.tagName === 'TEXTAREA') {
        document.activeElement.blur();
      }
    }
  });
}
