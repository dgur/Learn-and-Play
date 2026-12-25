// Validates the language data files: word/category counts and the
// sentence-quiz structure the game engine expects.
// Run: node tests/validate-lang-data.mjs
import { LANG as english } from '../public/lang-data/english.js';
import { LANG as hebrew } from '../public/lang-data/hebrew.js';
import { LANG as russian } from '../public/lang-data/russian.js';
import { getGameUI, buildGameHTML } from '../public/lang-shared/game-template.js';
import { UI_HE } from '../public/i18n/ui-he.js';
import { UI_EN } from '../public/i18n/ui-en.js';
import { getUI, languagePickerHTML, UI_LANGUAGES } from '../public/i18n/i18n.js';

const STAGE_SIZE = 10;
const STAGES_PER_PAGE = 10;
let failures = 0;

function check(cond, msg) {
  if (!cond) {
    failures++;
    console.error('FAIL:', msg);
  }
}

for (const [name, lang] of Object.entries({ english, hebrew, russian })) {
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
      check(Array.isArray(s.wrong) && s.wrong.length === 3,
        `${name} page ${page}: "${s.foreign}" must have exactly 3 wrong options`);
      const options = new Set([s.native, ...(s.wrong || []).map((w) => w.native)]);
      check(options.size === 4,
        `${name} page ${page}: "${s.foreign}" options must all be different`);
      (s.wrong || []).forEach((w) =>
        check(w.native && w.em, `${name} page ${page}: wrong option missing fields`));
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
check(getUI('fr').sentenceBtn === UI_EN.sentenceBtn,
  'unknown UI language falls back to English');
for (const l of UI_LANGUAGES) {
  check(languagePickerHTML(l.code).includes(l.flag), `picker shows ${l.code} flag`);
}
// The interface follows the chosen UI language, not the pair being learned:
// Hebrew interface inside the Hebrew game, English inside the English game.
check(buildGameHTML(hebrew, 'he').includes(UI_HE.reverseSentenceBtn),
  'Hebrew UI inside the Hebrew game');
check(buildGameHTML(english, 'en').includes(UI_EN.reverseSentenceBtn),
  'English UI inside the English game');
check(buildGameHTML(english, 'he').includes('lang-picker'),
  'language picker is rendered in the game');

if (failures) {
  console.error(`\n${failures} check(s) failed`);
  process.exit(1);
}
console.log('\nAll language data checks passed.');
