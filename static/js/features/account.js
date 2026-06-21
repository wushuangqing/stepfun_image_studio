/**
 * 账户余额模块 — 调用 /api/account 获取 StepFun 账户信息
 */
import { apiGet } from '../api.js';
import { closeModal, openModal, bindModalDismiss } from '../core/modal.js';
import { createEl } from '../core/util.js';

const ENDPOINT = '/api/account';

export function initAccount() {
  document.getElementById('btn-account')?.addEventListener('click', openAccountModal);
  bindModalDismiss('accountModal');
  loadBalance();
}

async function loadBalance() {
  try {
    const data = await apiGet(ENDPOINT);
    const balance = Number(data.balance ?? 0);
    const el = document.getElementById('account-balance');
    el.textContent = formatMoney(balance);
    el.style.color = balance < 1 ? '#ef4444' : balance < 10 ? '#f59e0b' : '#4ade80';
    el.title = `可用余额 ¥${formatMoney(balance)}`;
  } catch {
    // 静默失败
  }
}

export function openAccountModal() {
  openModal('accountModal');
  const content = document.getElementById('accountContent');
  content.replaceChildren(
    createEl('div', { class: 'enhancing-spinner' }, [
      createEl('div', { class: 'spinner' }),
      '加载中...',
    ])
  );
  renderAccount(content);
}

async function renderAccount(content) {
  try {
    const data = await apiGet(ENDPOINT);
    content.replaceChildren(renderAccountInfo(data));
  } catch (e) {
    content.replaceChildren(
      createEl('p', {
        style: 'color:var(--danger);text-align:center;padding:20px',
      }, e.message),
    );
  }
}

function renderAccountInfo(data) {
  const balance = Number(data.balance ?? 0);
  const cashBalance = Number(data.total_cash_balance ?? 0);
  const voucherBalance = Number(data.total_voucher_balance ?? 0);
  const typeLabel = data.type === 'prepaid' ? '预付费' : data.type === 'postpaid' ? '后付费' : data.type || '—';
  const balanceClass = balance < 1 ? 'danger' : balance < 10 ? 'warning' : '';

  const fragment = document.createDocumentFragment();

  fragment.appendChild(
    createEl('div', { class: 'account-info' }, [
      row('账户类型', typeLabel),
      rowWithClass('可用余额', `¥${formatMoney(balance)}`, balanceClass),
      row('充值总额', `¥${formatMoney(cashBalance)}`),
      row('赠送余额', `¥${formatMoney(voucherBalance)}`),
    ])
  );

  fragment.appendChild(
    createEl('a', {
      class: 'account-link',
      href: 'https://platform.stepfun.com',
      target: '_blank',
      rel: 'noopener noreferrer',
    }, '前往 StepFun 开放平台充值')
  );

  return fragment;
}

function row(label, value) {
  return createEl('div', { class: 'account-row' }, [
    createEl('span', { class: 'label' }, label),
    createEl('span', { class: 'value' }, value),
  ]);
}

function rowWithClass(label, value, valueClass = '') {
  return createEl('div', { class: 'account-row' }, [
    createEl('span', { class: 'label' }, label),
    createEl('span', { class: `value ${valueClass}`.trim() }, value),
  ]);
}

function formatMoney(n) {
  if (n === null || n === undefined || Number.isNaN(n)) return '—';
  return Number(n).toFixed(2);
}
