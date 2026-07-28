import type { HistoryEntry } from './types';

const HISTORY_KEY = 'cidr-calculator-history';
const FAVORITES_KEY = 'cidr-calculator-favorites';
const THEME_KEY = 'cidr-calculator-theme';
const MAX_HISTORY = 20;

export function getHistory(): HistoryEntry[] {
  try {
    const data = localStorage.getItem(HISTORY_KEY);
    return data ? JSON.parse(data) : [];
  } catch {
    return [];
  }
}

export function addToHistory(input: string, cidr: string): void {
  const history = getHistory();
  const entry: HistoryEntry = {
    id: Date.now().toString(36) + Math.random().toString(36).slice(2, 6),
    input,
    cidr,
    timestamp: Date.now(),
  };

  const filtered = history.filter((h) => h.cidr !== cidr);
  filtered.unshift(entry);

  localStorage.setItem(HISTORY_KEY, JSON.stringify(filtered.slice(0, MAX_HISTORY)));
}

export function clearHistory(): void {
  localStorage.removeItem(HISTORY_KEY);
}

export function removeHistoryEntry(id: string): void {
  const history = getHistory().filter((h) => h.id !== id);
  localStorage.setItem(HISTORY_KEY, JSON.stringify(history));
}

export function toggleFavorite(id: string): void {
  const history = getHistory();
  const entry = history.find((h) => h.id === id);
  if (entry) {
    entry.favorite = !entry.favorite;
    localStorage.setItem(HISTORY_KEY, JSON.stringify(history));
  }
}

export function getFavorites(): HistoryEntry[] {
  return getHistory().filter((h) => h.favorite);
}

export function getTheme(): 'light' | 'dark' | 'system' {
  try {
    return (localStorage.getItem(THEME_KEY) as 'light' | 'dark' | 'system') || 'system';
  } catch {
    return 'system';
  }
}

export function setTheme(theme: 'light' | 'dark' | 'system'): void {
  localStorage.setItem(THEME_KEY, theme);
  applyTheme(theme);
}

export function applyTheme(theme: 'light' | 'dark' | 'system'): void {
  const root = document.documentElement;
  const isDark = theme === 'dark' || (theme === 'system' && window.matchMedia('(prefers-color-scheme: dark)').matches);

  root.classList.toggle('dark', isDark);
}

export function listenSystemTheme(): () => void {
  const mq = window.matchMedia('(prefers-color-scheme: dark)');
  const handler = () => {
    const theme = getTheme();
    if (theme === 'system') {
      applyTheme('system');
    }
  };
  mq.addEventListener('change', handler);
  return () => mq.removeEventListener('change', handler);
}
