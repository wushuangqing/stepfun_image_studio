/**
 * 通用弹窗管理（含 focus trap、遮罩点击关闭）
 */
import { trapFocus } from './util.js';

const activeModals = new Map();

const CLOSE_SVG = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/></svg>';

/** 为弹窗 header 注入关闭按钮（如果还没有） */
function ensureCloseButton(overlayId) {
  const overlay = document.getElementById(overlayId);
  if (!overlay) return;
  const header = overlay.querySelector('.modal-header');
  if (!header || header.querySelector('.modal-close-btn')) return;
  const btn = document.createElement('button');
  btn.className = 'modal-close-btn';
  btn.type = 'button';
  btn.setAttribute('aria-label', '关闭');
  btn.innerHTML = CLOSE_SVG;
  btn.addEventListener('click', () => closeModal(overlayId));
  header.appendChild(btn);
}

/**
 * 打开弹窗
 * @param {string} overlayId - overlay 元素 id
 * @param {Function} [onClose] - 关闭时的回调
 */
export function openModal(overlayId, onClose) {
  const overlay = document.getElementById(overlayId);
  if (!overlay) return;
  ensureCloseButton(overlayId);
  overlay.classList.add('active');
  overlay.setAttribute('aria-hidden', 'false');

  // focus trap
  const release = trapFocus(overlay);

  // 记录状态
  if (activeModals.has(overlayId)) {
    activeModals.get(overlayId).release();
  }
  activeModals.set(overlayId, {
    release,
    onClose,
    overlay,
  });
}

export function closeModal(overlayId) {
  const entry = activeModals.get(overlayId);
  if (!entry) {
    const overlay = document.getElementById(overlayId);
    if (overlay) {
      overlay.classList.remove('active');
      overlay.setAttribute('aria-hidden', 'true');
    }
    return;
  }
  entry.release();
  entry.overlay.classList.remove('active');
  entry.overlay.setAttribute('aria-hidden', 'true');
  if (entry.onClose) entry.onClose();
  activeModals.delete(overlayId);
}

const boundOverlays = new Set(); // 已绑定的 overlay ID

/** 绑定遮罩点击关闭 + ESC 关闭（每个 overlay 只绑定一次） */
export function bindModalDismiss(overlayId, onClose) {
  const overlay = document.getElementById(overlayId);
  if (!overlay) return;

  // 点击遮罩关闭（每次更新 onClose 回调）
  overlay.addEventListener('click', (e) => {
    if (e.target === overlay) {
      const entry = activeModals.get(overlayId);
      if (entry) entry.onClose = onClose;
      closeModal(overlayId);
    }
  });

  // ESC 关闭（只绑定一次，避免泄漏）
  if (!boundOverlays.has(overlayId)) {
    boundOverlays.add(overlayId);
    document.addEventListener('keydown', (e) => {
      if (e.key === 'Escape' && activeModals.has(overlayId)) {
        const entry = activeModals.get(overlayId);
        if (entry && entry.onClose) entry.onClose();
        closeModal(overlayId);
      }
    });
  }
}