// Unit tests for per-word learning state + daily counters (Stage B).
// Run: node tests/learning-state.mjs
import {
  emptyLearningState, normalizeLearningState, recordExposure, recordAnswer,
  addMinutes, wordStatus, secureCount, summarize, mergeLearningStates,
} from '../public/lang-shared/learning-state.js';

let failures = 0;
function check(cond, msg) {
  if (!cond) { failures++; console.error('FAIL:', msg); }
}
function eq(actual, expected, msg) {
  check(JSON.stringify(actual) === JSON.stringify(expected),
    `${msg}: got ${JSON.stringify(actual)}, want ${JSON.stringify(expected)}`);
}

const D1 = '2027-01-01', D2 = '2027-01-02';

// Exposure: new word counted once, seen keeps growing.
let s = emptyLearningState();
recordExposure(s, 'dog', D1);
recordExposure(s, 'dog', D1);
recordExposure(s, 'cat', D1);
eq(s.words.dog.seen, 2, 'exposure seen');
eq(s.days[D1].newWords, 2, 'newWords counted once per word');
eq(wordStatus(s.words.dog), 'learning', 'seen but untested = learning');
eq(wordStatus(s.words.nope), 'new', 'unseen = new');

// Status transitions: 1 correct regular + 1 correct reversed = secure.
// Repeated correct answers in one direction alone never secure a word,
// and a mistake drops it back until that direction is correct again.
s = emptyLearningState();
recordAnswer(s, 'dog', true, 'fwd', D1);
recordAnswer(s, 'dog', true, 'fwd', D1);
recordAnswer(s, 'dog', true, 'fwd', D1);
eq(wordStatus(s.words.dog), 'learning', 'fwd only, however often, not secure');
recordAnswer(s, 'dog', true, 'rev', D1);
eq(wordStatus(s.words.dog), 'secure', 'once fwd + once rev = secure');
eq(s.words.dog.fwd.correct, 3, 'direction fwd tracked');
eq(s.words.dog.rev.correct, 1, 'direction rev tracked');
recordAnswer(s, 'dog', false, 'fwd', D2);
eq(wordStatus(s.words.dog), 'learning', 'fwd mistake drops back to learning');
eq(s.words.dog.streak, 0, 'streak reset');
recordAnswer(s, 'dog', true, 'rev', D2);
eq(wordStatus(s.words.dog), 'learning', 'rev correct alone does not re-secure after fwd mistake');
recordAnswer(s, 'dog', true, 'fwd', D2);
eq(wordStatus(s.words.dog), 'secure', 'fwd correct again re-secures');
// Reverse-first order secures too.
recordAnswer(s, 'cat', true, 'rev', D1);
eq(wordStatus(s.words.cat), 'learning', 'rev only not secure');
recordAnswer(s, 'cat', true, 'fwd', D1);
eq(wordStatus(s.words.cat), 'secure', 'rev then fwd = secure');
eq(s.words.dog.last, D2, 'last date updated');
eq(s.days[D1], { newWords: 2, reviews: 6, correct: 6, wrong: 0, minutes: 0 }, 'day 1 counters');
eq(s.days[D2].wrong, 1, 'day 2 wrong counter');

// Daily minutes.
addMinutes(s, 5, D1); addMinutes(s, 2, D1);
eq(s.days[D1].minutes, 7, 'minutes accumulate');

// Answer without a word id still counts daily (sentence quiz fallback).
recordAnswer(s, null, true, 'fwd', D2);
eq(s.days[D2].reviews, 4, 'id-less answer counts daily');

// countDaily=false: per-word only (sentence with several matched words).
const before = { ...s.days[D2] };
recordAnswer(s, 'cat', true, 'fwd', D2, false);
eq(s.days[D2].reviews, before.reviews, 'countDaily=false skips daily review');
eq(s.words.cat.correct, 3, 'countDaily=false still records word');

// Summary + secure count.
s = emptyLearningState();
recordAnswer(s, 'a', true, 'fwd', D1);
recordAnswer(s, 'a', true, 'rev', D1);
recordExposure(s, 'b', D1);
recordAnswer(s, 'c', false, 'fwd', D1);
eq(summarize(s, 1020), { learned: 3, secure: 1, needsReview: 2, total: 1020 }, 'summary');
eq(secureCount(s, ['a', 'b', 'c', 'missing']), 1, 'secureCount');

// Merge: max per counter, never decreases, both sides' words kept.
const x = emptyLearningState();
recordAnswer(x, 'dog', true, 'fwd', D1);
recordAnswer(x, 'dog', true, 'fwd', D1);
recordExposure(x, 'cat', D1);
const y = emptyLearningState();
recordAnswer(y, 'dog', false, 'rev', D2);
recordAnswer(y, 'bird', true, 'fwd', D2);
addMinutes(y, 9, D1);
const m = mergeLearningStates(x, y);
eq(m.words.dog.correct, 2, 'merge keeps max correct');
eq(m.words.dog.wrong, 1, 'merge keeps wrong from other side');
eq(m.words.dog.last, D2, 'merge keeps latest date');
check(m.words.cat && m.words.bird, 'merge keeps words from both sides');
eq(m.days[D1].minutes, 9, 'merge minutes max');
eq(m.days[D1].reviews, 2, 'merge reviews max, not sum');
eq(mergeLearningStates(m, x), m, 'merge is idempotent / never decreases');
// Secure can be completed across devices: fwd correct on one, rev on other.
const p = emptyLearningState(); recordAnswer(p, 'dog', true, 'fwd', D1);
const q = emptyLearningState(); recordAnswer(q, 'dog', true, 'rev', D1);
eq(wordStatus(mergeLearningStates(p, q).words.dog), 'secure', 'merge completes fwd+rev secure');

// Old/garbage data loads without throwing or losing shape.
eq(normalizeLearningState(null), emptyLearningState(), 'null -> empty');
eq(normalizeLearningState('junk'), emptyLearningState(), 'garbage -> empty');
eq(normalizeLearningState({ words: { dog: { seen: '3', correct: -1 } }, days: [] }),
  { words: { dog: { seen: 3, correct: 0, wrong: 0, streak: 0, last: '',
      fwd: { seen: 0, correct: 0, wrong: 0, streak: 0, last: '' },
      rev: { seen: 0, correct: 0, wrong: 0, streak: 0, last: '' } } }, days: {} },
  'partial old shape normalized');

if (failures) {
  console.error(`\n${failures} learning-state check(s) failed`);
  process.exit(1);
}
console.log('All learning-state checks passed.');
