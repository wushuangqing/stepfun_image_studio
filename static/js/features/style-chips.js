/**
 * 风格 chip 选择器
 */
export function initStyleChips() {
  document.querySelectorAll('.style-chips').forEach((chips) => {
    chips.addEventListener('click', (e) => {
      const chip = e.target.closest('.chip');
      if (!chip || !chips.contains(chip)) return;
      chips.querySelectorAll('.chip').forEach((c) => {
        c.classList.remove('active');
        c.setAttribute('aria-pressed', 'false');
      });
      chip.classList.add('active');
      chip.setAttribute('aria-pressed', 'true');
    });
  });
}