const KEY = 'trainer.theme.v1';
const THEMES = ['wood', 'marble'];

function load() {
  try {
    const saved = localStorage.getItem(KEY);
    return THEMES.includes(saved) ? saved : THEMES[0];
  } catch {
    return THEMES[0];
  }
}

/** Apply the remembered board theme, and wire up the buttons that change it. */
export function initTheme(buttons) {
  const apply = (theme) => {
    document.documentElement.dataset.theme = theme;
    for (const b of buttons) b.setAttribute('aria-pressed', b.dataset.pick === theme);
  };
  for (const b of buttons) {
    b.addEventListener('click', () => {
      apply(b.dataset.pick);
      try {
        localStorage.setItem(KEY, b.dataset.pick);
      } catch {
        // Not remembered, but it still applies until the page closes.
      }
    });
  }
  apply(load());
}
