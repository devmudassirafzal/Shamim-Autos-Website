/**
 * Runs before the first paint, so a saved theme or a dismissed top bar never flashes.
 * Must stay a self-contained string: it is inlined in <head>.
 */
export const PREFERENCES_SCRIPT = `try{var d=document.documentElement;if(localStorage.getItem('sa-theme')==='light')d.classList.add('light');if(localStorage.getItem('sa-topbar')==='hidden')d.dataset.topbar='hidden'}catch(e){}`;

const THEME_EVENT = 'sa-theme-change';

const save = (key: string, value: string) => {
  try {
    localStorage.setItem(key, value);
  } catch {
    // Storage can be blocked in private mode. The choice then lasts until the page reloads.
  }
};

export const isLightTheme = () => document.documentElement.classList.contains('light');

export function toggleTheme() {
  const light = document.documentElement.classList.toggle('light');
  save('sa-theme', light ? 'light' : 'dark');
  window.dispatchEvent(new Event(THEME_EVENT));
}

export function onThemeChange(callback: () => void) {
  window.addEventListener(THEME_EVENT, callback);
  return () => window.removeEventListener(THEME_EVENT, callback);
}

export function hideTopBar() {
  document.documentElement.dataset.topbar = 'hidden';
  save('sa-topbar', 'hidden');
}
