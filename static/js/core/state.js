/**
 * 全局状态管理（避免裸全局变量）
 */

export const state = {
  // 编辑图
  edit: {
    uploadedImagePath: null,   // 编辑图（可能是 URL 或 data URI）
  },

  // Gallery 弹窗
  gallery: {
    callback: null,            // 选择后的回调
    selected: null,            // 当前选中的 URL
    selectedBase64: null,      // 当前选中图片的 base64 数据
  },

  // Prompt 弹窗
  prompt: {
    callback: null,
    mode: null,
    category: null,
    originalPrompt: null,
    isRegenerating: false,
  },
};