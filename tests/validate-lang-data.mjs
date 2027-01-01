// Validates the language data files: word/category counts and the
// sentence-quiz structure the game engine expects.
// Run: node tests/validate-lang-data.mjs
import { getGameUI, buildGameHTML } from '../public/lang-shared/game-template.js';
import { UI_HE } from '../public/i18n/ui-he.js';
import { UI_EN } from '../public/i18n/ui-en.js';
import { UI_FR } from '../public/i18n/ui-fr.js';
import { UI_RU } from '../public/i18n/ui-ru.js';
import { getUI, languagePickerHTML, UI_LANGUAGES } from '../public/i18n/i18n.js';
import { CONCEPTS } from '../public/data/concepts.js';
import { CATEGORIES } from '../public/data/categories.js';
import { SENTENCES } from '../public/data/sentences.js';
import { ALPHABETS } from '../public/data/alphabets.js';
import { LANGUAGES } from '../public/data/languages.js';
import { buildLang } from '../public/data/build-lang.js';
import { PRON } from '../public/data/pronunciations.js';
import { MATH_STRINGS, MUSIC_STRINGS, VIOLIN_STRINGS, NOTE_NAMES } from '../public/i18n/games-i18n.js';

const STAGE_SIZE = 10;
const STAGES_PER_PAGE = 10;
let failures = 0;

function check(cond, msg) {
  if (!cond) {
    failures++;
    console.error('FAIL:', msg);
  }
}

const legacyPairs = {
  'he->en': buildLang('he', 'en'),
  'en->he': buildLang('en', 'he'),
  'he->ru': buildLang('he', 'ru'),
};
for (const [name, lang] of Object.entries(legacyPairs)) {
  const ui = getGameUI(lang);
  for (const key of ['sentenceQuizStages', 'reverseSentenceQuizStages', 'reverseSentenceQuizTitle']) {
    check(!!ui[key], `${name}: missing UI string ${key}`);
  }
  const stages = Math.ceil(lang.words.length / STAGE_SIZE);
  check(lang.categories.length === stages,
    `${name}: ${lang.categories.length} categories for ${stages} stages`);
  lang.words.forEach((w, i) =>
    check(w.foreign && w.native && w.em, `${name}: word ${i} missing fields`));

  const pages = Object.keys(lang.sentences).map(Number).sort((a, b) => a - b);
  pages.forEach((page, i) =>
    check(page === i, `${name}: sentence pages must be contiguous from 0, got ${pages}`));
  for (const page of pages) {
    const list = lang.sentences[page];
    check(list.length >= 10,
      `${name} page ${page}: sentence quiz picks 10, only ${list.length} sentences`);
    const seen = new Set();
    for (const s of list) {
      check(s.foreign && s.native && s.em, `${name} page ${page}: sentence missing fields`);
      check(!seen.has(s.foreign), `${name} page ${page}: duplicate sentence "${s.foreign}"`);
      seen.add(s.foreign);
      const distractors = new Set(list.filter((x) => x.native !== s.native).map((x) => x.native));
      check(distractors.size >= 3,
        `${name} page ${page}: "${s.foreign}" needs 3 same-page distractors`);
    }
  }
  const totalPages = Math.ceil(stages / STAGES_PER_PAGE);
  console.log(`${name}: ${lang.words.length} words, ${stages} stages, ` +
    `sentence quizzes on pages ${pages[0]}-${pages[pages.length - 1]} ` +
    `(stages 1-${Math.min((pages[pages.length - 1] + 1) * STAGES_PER_PAGE, stages)}) ` +
    `of ${totalPages} pages, ${Object.values(lang.sentences).flat().length} sentences`);
}

// --- Interface languages ---
const heKeys = Object.keys(UI_HE).sort();
const enKeys = Object.keys(UI_EN).sort();
check(JSON.stringify(heKeys) === JSON.stringify(enKeys),
  `UI key mismatch: he-only ${heKeys.filter((k) => !enKeys.includes(k))}, ` +
  `en-only ${enKeys.filter((k) => !heKeys.includes(k))}`);
check(getUI('he').sentenceBtn.includes('מִבְחָן'), 'Hebrew UI strings load');
check(getUI('en').sentenceBtn.includes('Sentence'), 'English UI strings load');
check(getUI('fr').sentenceBtn === UI_FR.sentenceBtn, 'French UI strings load');
check(JSON.stringify(Object.keys(UI_FR).sort()) === JSON.stringify(enKeys),
  'French UI keys match English');
check(getUI('ru').sentenceBtn === UI_RU.sentenceBtn, 'Russian UI strings load');
check(JSON.stringify(Object.keys(UI_RU).sort()) === JSON.stringify(enKeys),
  `Russian UI keys match English: missing ${enKeys.filter((k) => !(k in UI_RU))}, ` +
  `extra ${Object.keys(UI_RU).filter((k) => !enKeys.includes(k))}`);
check(enKeys.every((k) => {
  const v = UI_RU[k];
  return Array.isArray(v) ? v.length > 0 && v.every(Boolean) : !!v;
}), 'every Russian UI string is non-empty (no silent English fallback)');
check(getUI('de').sentenceBtn === UI_EN.sentenceBtn,
  'unknown UI language falls back to English');
// No Hebrew UI text in non-Hebrew interfaces (the subtitle under the
// homepage title used to be the Hebrew brand name in English/French).
for (const [name, ui] of [['en', UI_EN], ['fr', UI_FR], ['ru', UI_RU]]) {
  const hebrewKeys = Object.entries(ui)
    .filter(([, v]) => (Array.isArray(v) ? v.join(' ') : String(v)).match(/[֐-׿]/))
    .map(([k]) => k);
  check(hebrewKeys.length === 0,
    `${name} UI contains Hebrew text in: ${hebrewKeys.join(', ')}`);
}
for (const l of UI_LANGUAGES) {
  check(languagePickerHTML(l.code).includes(l.flag), `picker shows ${l.code} flag`);
}
// The interface follows the chosen UI language, not the pair being learned:
// Hebrew interface inside the Hebrew game, English inside the English game.
check(buildGameHTML(buildLang('en', 'he'), 'he').includes(UI_HE.reverseSentenceBtn),
  'Hebrew UI inside the Hebrew game');
check(buildGameHTML(buildLang('he', 'en'), 'en').includes(UI_EN.reverseSentenceBtn),
  'English UI inside the English game');
check(buildGameHTML(buildLang('ru', 'en'), 'ru').includes(UI_RU.reverseSentenceBtn),
  'Russian UI inside a game for Russian speakers');
check(buildGameHTML(buildLang('ru', 'en'), 'ru').includes(UI_RU.pronHelpExplain),
  'Russian pronunciation-help explanation on the landing screen');
check(!buildGameHTML(buildLang('he', 'en'), 'he').includes('lang-picker'),
  'flag picker is not rendered in game screens (main screen only)');
check(buildGameHTML(buildLang('he', 'en'), 'he').includes('pronToggle'),
  'pronunciation toggle is on the language landing screen');

// --- Generic concept dictionary ---
const codes = LANGUAGES.map((l) => l.code);
check(CONCEPTS.length === 1020, `expected 1020 concepts, got ${CONCEPTS.length}`);
check(new Set(CONCEPTS.map((c) => c.id)).size === CONCEPTS.length, 'concept ids are unique');
for (const c of CONCEPTS) {
  for (const code of codes) check(!!c.t[code], `concept ${c.id} missing ${code}`);
  check(!!c.em, `concept ${c.id} missing emoji`);
}
check(CATEGORIES.length === 102, `expected 102 categories, got ${CATEGORIES.length}`);
for (const [i, c] of CATEGORIES.entries()) {
  for (const code of codes) check(!!c.t[code], `category ${i + 1} missing ${code}`);
}
for (const s of SENTENCES) {
  for (const code of codes) check(!!s.t[code], `sentence page ${s.page} missing ${code}`);
}
for (const code of codes) {
  check((ALPHABETS[code] || []).length >= 22, `alphabet for ${code} exists`);
  for (const a of ALPHABETS[code] || []) {
    for (const c of codes) {
      check(!!a.name[c], `letter ${a.upper} (${code}) missing name in ${c}`);
      check(!!a.example[c], `letter ${a.upper} (${code}) missing example in ${c}`);
    }
  }
}
// Legacy pairs keep their storage prefix and cloud game id, so progress
// saved before the generic model is preserved.
for (const [from, to, prefix, gameId] of [
  ['he', 'en', 'eng', 'english'],
  ['en', 'he', 'heb', 'hebrew'],
  ['he', 'ru', 'rus', 'russian'],
]) {
  const built = buildLang(from, to);
  check(built.storagePrefix === prefix, `${from}->${to} keeps progress prefix ${prefix}`);
  check(built.firebaseGameId === gameId, `${from}->${to} keeps cloud game id ${gameId}`);
}
check(CONCEPTS[0].t.en === 'mother' && CONCEPTS[0].t.fr === 'la mère',
  'first concept spot check');
check(SENTENCES.length === 75, `expected 75 sentences, got ${SENTENCES.length}`);
// New pairs that never had a data file work from the same dictionary.
for (const [from, to] of [['en', 'ru'], ['ru', 'en'], ['ru', 'he'], ['he', 'fr'], ['en', 'fr'], ['fr', 'en'], ['fr', 'he'], ['ru', 'fr'], ['fr', 'ru']]) {
  const built = buildLang(from, to);
  check(built && built.words.length === 1020 && built.words.every((w) => w.foreign && w.native),
    `new pair ${from}->${to} builds 1020 words`);
  check(Object.keys(built.sentences).length === 5, `new pair ${from}->${to} has sentence pages`);
  check(built.alphabet.length >= 22, `new pair ${from}->${to} has an alphabet`);
}

// --- Standalone games: Hebrew/English/Russian string parity ---
for (const [name, table] of Object.entries({ math: MATH_STRINGS, music: MUSIC_STRINGS, violin: VIOLIN_STRINGS })) {
  check(JSON.stringify(Object.keys(table.he).sort()) === JSON.stringify(Object.keys(table.en).sort()),
    `${name}: Hebrew/English string keys match`);
  check(JSON.stringify(Object.keys(table.ru).sort()) === JSON.stringify(Object.keys(table.en).sort()),
    `${name}: Russian string keys match English`);
}
check(NOTE_NAMES.he.C === 'דו' && NOTE_NAMES.en.C === 'C' && NOTE_NAMES.ru.C === 'до',
  'note names differ by language');

// --- Pronunciation help: every pair gets a respelling in the native script ---
check(PRON.length === CONCEPTS.length, 'pronunciation entries align with concepts');
for (const from of codes) {
  for (const to of codes) {
    if (from === to) continue;
    const built = buildLang(from, to);
    check(built.words.every((w) => w.pron),
      `pair ${from}->${to}: every word has pronunciation help`);
  }
}
const dogIdx = CONCEPTS.findIndex((c) => c.id === 'dog');
check(buildLang('he', 'en').words[dogIdx].pron === 'דוֹג', 'dog respelled in Hebrew');
check(buildLang('en', 'he').words[dogIdx].pron === 'kelev', 'kelev respelled in Latin');
check(buildLang('fr', 'en').words[dogIdx].pron === 'dogue', 'dog respelled for French readers');
check(buildLang('ru', 'en').words[dogIdx].pron === 'до́г', 'dog respelled in Cyrillic');
check(buildLang('he', 'ru').words[dogIdx].pron === 'סַבַּקַה', 'sobaka respelled in Hebrew');
check(buildLang('en', 'fr').words[dogIdx].pron === 'luh shyan', 'le chien respelled for English readers');

if (failures) {
  console.error(`\n${failures} check(s) failed`);
  process.exit(1);
}
console.log('\nAll language data checks passed.');
