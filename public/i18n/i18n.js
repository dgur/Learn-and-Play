// Interface language (i18n) for the whole app.
//
// The user picks the language they speak (flag picker on the homepage);
// the whole interface follows that choice. Adding a UI language means:
//   1. a new ui-<code>.js with the same keys as ui-en.js,
//   2. an entry in UI_LANGUAGES below,
//   3. an entry in UI_STRINGS below.
// Missing keys fall back to English, so a partial translation never breaks.
import { UI_HE } from './ui-he.js';
import { UI_EN } from './ui-en.js';
import { UI_FR } from './ui-fr.js';
import { UI_RU } from './ui-ru.js';

export const UI_LANGUAGES = [
  { code: 'he', flag: '🇮🇱', name: 'עברית', dir: 'rtl' },
  { code: 'en', flag: '🇺🇸', name: 'English', dir: 'ltr' },
  { code: 'fr', flag: '🇫🇷', name: 'Français', dir: 'ltr' },
  { code: 'ru', flag: '🇷🇺', name: 'Русский', dir: 'ltr' },
];

const UI_STRINGS = { he: UI_HE, en: UI_EN, fr: UI_FR, ru: UI_RU };
export const FALLBACK_UI_LANG = 'en';
const STORAGE_KEY = 'lp_ui_lang';

export function isUiLanguage(code) {
  return UI_LANGUAGES.some((l) => l.code === code);
}

export function getUiLanguage() {
  try {
    const saved = localStorage.getItem(STORAGE_KEY);
    if (isUiLanguage(saved)) return saved;
  } catch { /* storage unavailable */ }
  const browser = (navigator.language || '').toLowerCase();
  const match = UI_LANGUAGES.find((l) => browser.startsWith(l.code));
  return match ? match.code : FALLBACK_UI_LANG;
}

export function setUiLanguage(code) {
  if (!isUiLanguage(code)) return;
  try { localStorage.setItem(STORAGE_KEY, code); } catch { /* ignore */ }
  location.reload();
}

export function uiLanguageInfo(code = getUiLanguage()) {
  return UI_LANGUAGES.find((l) => l.code === code) || UI_LANGUAGES[1];
}

// Strings for a UI language, with English filling any missing keys.
export function getUI(code = getUiLanguage()) {
  return { ...UI_STRINGS[FALLBACK_UI_LANG], ...(UI_STRINGS[code] || {}) };
}

export function applyUiDirection(code = getUiLanguage()) {
  const info = uiLanguageInfo(code);
  document.documentElement.lang = info.code;
  document.documentElement.dir = info.dir;
  return info;
}

// Flag picker HTML. Buttons call window.setUiLanguage, exposed below.
export function languagePickerHTML(current = getUiLanguage()) {
  const buttons = UI_LANGUAGES.map((l) =>
    `<button type="button" class="lang-btn${l.code === current ? ' active' : ''}" ` +
    `onclick="setUiLanguage('${l.code}')" aria-pressed="${l.code === current}">` +
    `<span class="lang-flag">${l.flag}</span> ${l.name}</button>`).join('');
  return `<div class="lang-picker" role="group" aria-label="Language">${buttons}</div>`;
}

if (typeof window !== 'undefined') {
  window.setUiLanguage = setUiLanguage;
}
