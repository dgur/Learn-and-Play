// Registry of learnable languages. Adding a language means:
//   1. an entry here,
//   2. a translation column in concepts.js, categories.js, sentences.js,
//   3. an alphabet in alphabets.js,
//   4. optionally UI strings in public/i18n/ui-<code>.js (English fallback),
//   5. pronunciation respellings in pronunciations.js (script = the
//      writing system its speakers read: he / lat / ru).
export const LANGUAGES = [
  {
    code: 'he', flag: '🇮🇱', name: 'עברית', dir: 'rtl', script: 'he', ttsLang: 'he-IL',
    nameIn: { he: 'עברית', en: 'Hebrew', ru: 'иврит', fr: 'hébreu' },
  },
  {
    code: 'en', flag: '🇺🇸', name: 'English', dir: 'ltr', script: 'lat', ttsLang: 'en-US',
    nameIn: { he: 'אנגלית', en: 'English', ru: 'английский', fr: 'anglais' },
  },
  {
    code: 'fr', flag: '🇫🇷', name: 'Français', dir: 'ltr', script: 'lat', ttsLang: 'fr-FR',
    nameIn: { he: 'צרפתית', en: 'French', ru: 'французский', fr: 'français' },
  },
  {
    code: 'ru', flag: '🇷🇺', name: 'Русский', dir: 'ltr', script: 'ru', ttsLang: 'ru-RU',
    nameIn: { he: 'רוסית', en: 'Russian', ru: 'русский', fr: 'russe' },
  },
];

export function languageInfo(code) {
  return LANGUAGES.find((l) => l.code === code) || null;
}

// Name of a language written in another language, e.g. Russian in Hebrew.
export function languageName(code, inCode) {
  const info = languageInfo(code);
  if (!info) return code;
  return info.nameIn[inCode] || info.nameIn.en || info.name;
}
