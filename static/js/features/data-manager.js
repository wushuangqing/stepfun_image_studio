/**
 * 数据管理 — 初始化历史操作区 + 清空历史（带二次确认）
 */
import { clearAllRecords, getRecordCount } from '../core/db.js';
import { createEl, showError, showSuccess } from '../core/util.js';
import { refreshActiveHistory } from './history.js';

export function initDataManager() {
  const actions = document.querySelector('.history-actions');
  if (!actions) return;

  // 批量管理按钮
  const batchBtn = createEl('button', {
    class: 'btn btn--ghost btn--sm',
    id: 'btn-batch-toggle',
    title: '批量管理',
  }, '☑ 批量');
  batchBtn.addEventListener('click', () => {
    window.dispatchEvent(new CustomEvent('toggle-batch-mode'));
  });
  actions.appendChild(batchBtn);

  // 清空按钮
  const clearBtn = createEl('button', {
    class: 'btn btn--ghost btn--sm',
    title: '清空所有历史',
  }, '🗑 清空');
  clearBtn.addEventListener('click', confirmClearAll);
  actions.appendChild(clearBtn);
}

async function confirmClearAll() {
  const count = await getRecordCount();
  if (count === 0) {
    showError('没有历史记录');
    return;
  }

  const overlay = createEl('div', { class: 'modal-overlay active' });
  const modal = createEl('div', { class: 'modal modal--settings', style: 'max-width:380px' });

  modal.appendChild(
    createEl('div', { class: 'modal-header' }, [
      createEl('h3', {}, [
        createEl('span', { class: 'modal-icon' }, '⚠️'),
        '确认清空',
      ]),
    ])
  );

  modal.appendChild(
    createEl('div', { class: 'modal-body' }, [
      createEl('p', { style: 'color:var(--text-2);line-height:1.6;font-size:13px' },
        `确定要清空全部 ${count} 条历史记录吗？此操作不可撤销。`),
    ])
  );

  const footer = createEl('div', { class: 'modal-footer' });

  const cancelBtn = createEl('button', { class: 'btn btn--ghost' }, '取消');
  cancelBtn.addEventListener('click', () => overlay.remove());
  footer.appendChild(cancelBtn);

  const confirmBtn = createEl('button', { class: 'btn btn--primary', style: 'background:var(--danger)' }, '确认清空');
  confirmBtn.addEventListener('click', async () => {
    try {
      await clearAllRecords();
      overlay.remove();
      showSuccess('已清空所有历史');
      refreshActiveHistory();
    } catch (e) {
      showError(`清空失败: ${e.message}`);
    }
  });
  footer.appendChild(confirmBtn);

  modal.appendChild(footer);
  overlay.appendChild(modal);
  overlay.addEventListener('click', (e) => { if (e.target === overlay) overlay.remove(); });
  document.body.appendChild(overlay);
}
