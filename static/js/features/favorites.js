/**
 * 提示词收藏模块 — localStorage 存储
 */

const STORAGE_KEY = 'stepfun_favorites';

function loadFavorites() {
  try {
    return JSON.parse(localStorage.getItem(STORAGE_KEY)) || [];
  } catch { return []; }
}

function saveFavorites(list) {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(list));
}

/** 添加收藏 */
export function addFavorite(prompt, category = '') {
  const list = loadFavorites();
  if (list.some(f => f.prompt === prompt)) return false;
  list.unshift({
    id: Date.now().toString(),
    prompt,
    category,
    created_at: new Date().toISOString(),
  });
  saveFavorites(list);
  return true;
}

/** 移除收藏 */
export function removeFavorite(id) {
  const list = loadFavorites().filter(f => f.id !== id);
  saveFavorites(list);
}

/** 获取所有收藏 */
export function getFavorites() {
  return loadFavorites();
}

/** 是否已收藏 */
export function isFavorite(prompt) {
  return loadFavorites().some(f => f.prompt === prompt);
}
