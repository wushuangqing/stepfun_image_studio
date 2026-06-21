/**
 * API Key & API 设置模块
 */
import { createEl } from '../core/util.js';
import { getApiKey, getBaseUrl } from '../api.js';
import { clearAllRecords } from '../core/db.js';

const STORAGE_KEY = 'stepfun_api_key';
const STORAGE_BASE_URL = 'stepfun_base_url';

const BASE_URL_OPTIONS = [
  { value: 'https://api.stepfun.com/step_plan/v1', label: '套餐计费（默认）', desc: '已开通套餐' },
  { value: 'https://api.stepfun.com/v1/', label: 'API 计费', desc: '按量付费' },
];

export function initSettings() {
  const btn = document.getElementById('btn-settings');
  if (btn) btn.addEventListener('click', () => openSettingsModal(false));
  if (!getApiKey()) setTimeout(() => openSettingsModal(true), 500);
  updateKeyDisplay();
}

export function openSettingsModal(required = false) {
  const old = document.getElementById('settingsOverlay');
  if (old) old.remove();

  const currentKey = getApiKey();
  const currentUrl = getBaseUrl();

  const overlay = createEl('div', { class: 'modal-overlay active', id: 'settingsOverlay' });
  const modal = createEl('div', { class: 'modal modal--settings' });

  // Header with close button
  const header = createEl('div', { class: 'modal-header' });
  header.appendChild(createEl('h3', {}, [createEl('span', { class: 'modal-icon' }, '🔑'), '设置']));
  if (!required) {
    const closeBtn = createEl('button', { class: 'modal-close-btn', type: 'button', 'aria-label': '关闭' });
    closeBtn.innerHTML = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/></svg>';
    closeBtn.addEventListener('click', () => overlay.remove());
    header.appendChild(closeBtn);
  }
  modal.appendChild(header);

  const body = createEl('div', { class: 'modal-body' });

  // API Key
  body.appendChild(createEl('p', { class: 'settings-desc' }, '输入 StepFun API Key 调用 AI 服务。'));
  body.appendChild(createEl('p', { class: 'settings-desc', style: 'font-size:10px;color:var(--text-3)' }, [
    '获取：',
    createEl('a', { href: 'https://platform.stepfun.com/interface-key', target: '_blank', rel: 'noopener', style: 'color:var(--accent)' }, 'StepFun 接口密钥'),
    ' → 复制',
  ]));

  const input = createEl('input', { class: 'settings-input', type: 'password', placeholder: 'sk-...', value: currentKey, id: 'settingsApiKey' });
  body.appendChild(input);

  const toggleRow = createEl('div', { style: 'display:flex;gap:6px;align-items:center;margin-top:6px' });
  const toggleBtn = createEl('button', { class: 'btn btn--ghost btn--sm', type: 'button' }, '👁 显示');
  toggleBtn.addEventListener('click', () => {
    const isPw = input.type === 'password';
    input.type = isPw ? 'text' : 'password';
    toggleBtn.textContent = isPw ? '🙈 隐藏' : '👁 显示';
  });
  toggleRow.appendChild(toggleBtn);
  body.appendChild(toggleRow);

  // BASE_URL
  body.appendChild(createEl('div', { style: 'margin-top:14px;padding-top:12px;border-top:1px solid var(--border)' }));
  body.appendChild(createEl('p', { class: 'settings-desc', style: 'margin-bottom:6px;font-size:11px' }, '接入方式：'));

  const urlGroup = createEl('div', { style: 'display:flex;flex-direction:column;gap:5px' });
  for (const opt of BASE_URL_OPTIONS) {
    const isActive = currentUrl === opt.value;
    const radioId = `url-${opt.value.replace(/[^a-z0-9]/g, '')}`;
    const row = createEl('label', {
      class: 'settings-url-option',
      style: `display:flex;align-items:center;gap:8px;padding:8px 10px;border-radius:6px;cursor:pointer;border:1px solid ${isActive ? 'var(--accent)' : 'var(--border)'};background:${isActive ? 'var(--accent-soft)' : 'var(--bg-raised)'};transition:all .15s`,
      for: radioId,
    });
    const radio = createEl('input', { type: 'radio', name: 'base_url', id: radioId, value: opt.value, style: 'accent-color:var(--accent)' });
    if (isActive) radio.checked = true;
    const textWrap = createEl('div', { style: 'flex:1;min-width:0' }, [
      createEl('div', { style: 'font-size:12px;font-weight:500;color:var(--text)' }, opt.label),
      createEl('div', { style: 'font-size:10px;color:var(--text-3);font-family:monospace;word-break:break-all' }, opt.value),
    ]);
    radio.addEventListener('change', () => {
      urlGroup.querySelectorAll('.settings-url-option').forEach(r => { r.style.borderColor = 'var(--border)'; r.style.background = 'var(--bg-raised)'; });
      row.style.borderColor = 'var(--accent)'; row.style.background = 'var(--accent-soft)';
    });
    row.appendChild(radio); row.appendChild(textWrap); urlGroup.appendChild(row);
  }
  body.appendChild(urlGroup);

  // Danger zone
  body.appendChild(createEl('div', { style: 'margin-top:14px;padding-top:12px;border-top:1px solid var(--border)' }));
  const dangerZone = createEl('div', { style: 'display:flex;align-items:center;justify-content:space-between;gap:10px' });
  dangerZone.appendChild(createEl('div', {}, [
    createEl('div', { style: 'font-size:11px;font-weight:600;color:var(--danger)' }, '⚠ 清除所有数据'),
    createEl('div', { style: 'font-size:9px;color:var(--text-3);margin-top:1px' }, 'API Key、设置、历史（不可恢复）'),
  ]));
  const resetBtn = createEl('button', { class: 'btn btn--sm', style: 'background:var(--danger);color:#fff;white-space:nowrap', type: 'button' }, '清除');
  resetBtn.addEventListener('click', () => confirmReset(overlay));
  dangerZone.appendChild(resetBtn);
  body.appendChild(dangerZone);

  modal.appendChild(body);

  // Footer
  const footer = createEl('div', { class: 'modal-footer' });
  if (!required) {
    const cancelBtn = createEl('button', { class: 'btn btn--ghost' }, '取消');
    cancelBtn.addEventListener('click', () => overlay.remove());
    footer.appendChild(cancelBtn);
  }
  const saveBtn = createEl('button', { class: 'btn btn--primary' }, '保存');
  saveBtn.addEventListener('click', () => {
    const key = input.value.trim();
    if (!key) { input.style.borderColor = 'var(--danger)'; input.focus(); return; }
    localStorage.setItem(STORAGE_KEY, key);
    const selectedRadio = urlGroup.querySelector('input[name="base_url"]:checked');
    if (selectedRadio) localStorage.setItem(STORAGE_BASE_URL, selectedRadio.value);
    overlay.remove();
    updateKeyDisplay();
    window.dispatchEvent(new CustomEvent('apikey-changed'));
  });
  input.addEventListener('keydown', (e) => { if (e.key === 'Enter') saveBtn.click(); });
  footer.appendChild(saveBtn);
  modal.appendChild(footer);

  overlay.appendChild(modal);
  overlay.addEventListener('click', (e) => { if (e.target === overlay && !required) overlay.remove(); });
  document.body.appendChild(overlay);
  input.focus();
}

function updateKeyDisplay() {
  const el = document.getElementById('settings-key-display');
  if (!el) return;
  const key = getApiKey();
  if (key) {
    el.textContent = key.slice(0, 3) + '***' + key.slice(-4);
    el.style.color = 'var(--success)';
  } else {
    el.textContent = '未设置';
    el.style.color = 'var(--danger)';
  }
}

function confirmReset(settingsOverlay) {
  const overlay = createEl('div', { class: 'modal-overlay active' });
  const modal = createEl('div', { class: 'modal', style: 'max-width:340px' });
  modal.appendChild(createEl('div', { class: 'modal-header' }, [createEl('h3', {}, [createEl('span', { class: 'modal-icon' }, '⚠️'), '确认清除'])]));
  modal.appendChild(createEl('div', { class: 'modal-body' }, [
    createEl('p', { style: 'color:var(--text-2);font-size:12px;line-height:1.6' }, '将清除以下所有数据：'),
    createEl('ul', { style: 'color:var(--text-2);font-size:11px;margin:6px 0 0 16px;line-height:1.8' }, [
      createEl('li', {}, 'API Key 和 API 地址设置'),
      createEl('li', {}, '主题偏好'),
      createEl('li', {}, '所有生成历史和图片'),
    ]),
    createEl('p', { style: 'color:var(--danger);font-size:11px;margin-top:8px;font-weight:600' }, '此操作不可撤销！'),
  ]));
  const footer = createEl('div', { class: 'modal-footer' });
  const cancelBtn = createEl('button', { class: 'btn btn--ghost' }, '取消');
  cancelBtn.addEventListener('click', () => overlay.remove());
  footer.appendChild(cancelBtn);
  const confirmBtn = createEl('button', { class: 'btn', style: 'background:var(--danger);color:#fff' }, '确认清除');
  confirmBtn.addEventListener('click', async () => {
    try {
      await clearAllRecords();
      localStorage.removeItem(STORAGE_KEY);
      localStorage.removeItem(STORAGE_BASE_URL);
      localStorage.removeItem('stepfun_theme');
      localStorage.removeItem('stepfun_favorites');
      overlay.remove(); settingsOverlay?.remove();
      window.location.reload();
    } catch (e) { overlay.remove(); alert('清除失败: ' + e.message); }
  });
  footer.appendChild(confirmBtn);
  modal.appendChild(footer);
  overlay.appendChild(modal);
  overlay.addEventListener('click', (e) => { if (e.target === overlay) overlay.remove(); });
  document.body.appendChild(overlay);
}
