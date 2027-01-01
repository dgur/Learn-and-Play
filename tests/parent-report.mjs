// Unit tests for Stage C parent-report aggregation.
import {
  emptyLearningState, recordAnswer, recordExposure, addMinutes,
} from '../public/lang-shared/learning-state.js';
import {
  periodStats, activeStreak, chartSeries, wordLists, weakWords,
  weakStages, isReportOpen, REPORT_REQUIRES_PREMIUM,
} from '../public/lang-shared/parent-report.js';

let failures = 0;
function check(cond, msg) {
  if (!cond) { failures++; console.error('FAIL:', msg); }
}
function eq(actual, expected, msg) {
  check(JSON.stringify(actual) === JSON.stringify(expected),
    `${msg} (got ${JSON.stringify(actual)}, want ${JSON.stringify(expected)})`);
}

const TODAY = '2027-01-01';
const s = emptyLearningState();
// Today: dog secure (fwd+rev correct), cat one mistake.
recordAnswer(s, 'dog', true, 'fwd', TODAY);
recordAnswer(s, 'dog', true, 'rev', TODAY);
recordAnswer(s, 'cat', false, 'fwd', TODAY);
recordExposure(s, 'bird', TODAY);
addMinutes(s, 12, TODAY);
// Yesterday and 6 days ago active; 8 days ago outside the week.
recordAnswer(s, 'cat', true, 'fwd', '2026-12-31');
recordAnswer(s, 'cat', false, 'rev', '2026-12-31');
addMinutes(s, 5, '2026-12-31');
recordAnswer(s, 'fish', true, 'fwd', '2026-12-26');
recordAnswer(s, 'fish', false, 'fwd', '2026-12-24');

const today = periodStats(s, 1, TODAY);
eq([today.minutes, today.newWords, today.reviews, today.correct, today.wrong],
  [12, 3, 3, 2, 1], 'today sums');
eq(today.accuracy, 67, 'today accuracy');
eq(today.activeDays, 1, 'today active days');

const week = periodStats(s, 7, TODAY);
eq([week.minutes, week.reviews, week.correct, week.wrong, week.activeDays],
  [17, 6, 4, 2, 3], 'week sums include 6-days-ago, exclude 8-days-ago');

const month = periodStats(s, 30, TODAY);
eq([month.reviews, month.correct, month.wrong, month.activeDays],
  [7, 4, 3, 4], 'month sums include all');

eq(periodStats(emptyLearningState(), 7, TODAY).accuracy, null, 'no answers -> accuracy null');
eq(periodStats(null, 7, TODAY).reviews, 0, 'garbage state tolerated');

eq(activeStreak(s, TODAY), 2, 'streak today+yesterday');
eq(activeStreak(s, '2027-01-02'), 2, 'streak survives before today session');
eq(activeStreak(s, '2027-01-05'), 0, 'streak broken after gap');
eq(activeStreak(emptyLearningState(), TODAY), 0, 'empty streak');

const chart = chartSeries(s, 7, TODAY);
eq(chart.length, 7, 'chart 7 days');
eq(chart[6].date, TODAY, 'chart ends today');
eq(chart[0].date, '2026-12-26', 'chart starts 6 days ago');
eq(chart[6].reviews, 3, 'chart today reviews');
eq(chart[1].reviews, 0, 'chart empty day zero-filled');

const lists = wordLists(s);
eq(lists.secure, ['dog'], 'secure = fwd+rev correct');
check(lists.needsReview.includes('cat') && lists.needsReview.includes('bird')
  && lists.needsReview.includes('fish'), 'non-secure learned need review');
eq(lists.learned.length, 4, 'learned count');

const weak = weakWords(s);
eq(weak.map((w) => w.id), ['cat', 'fish'], 'weak words by mistakes');
eq(weak[0].wrong, 2, 'weak word mistake count');
eq(weakWords(s, 1).length, 1, 'weak words limit');

const ids = Array.from({ length: 30 }, (_, i) => 'w' + i);
const s2 = emptyLearningState();
for (const id of ids.slice(0, 10)) { // stage 1 fully secure
  recordAnswer(s2, id, true, 'fwd', TODAY);
  recordAnswer(s2, id, true, 'rev', TODAY);
}
recordAnswer(s2, 'w10', true, 'fwd', TODAY); // stage 2 started, 0 secure
recordAnswer(s2, 'w20', true, 'fwd', TODAY); // stage 3 started
recordAnswer(s2, 'w20', true, 'rev', TODAY); // 1 secure
const stages = weakStages(s2, ids);
eq(stages.map((x) => x.stage), [2, 3], 'weak stages exclude fully secure and untouched');
eq(stages[0], { stage: 2, started: 1, secure: 0, total: 10 }, 'weak stage detail');

check(REPORT_REQUIRES_PREMIUM === false && isReportOpen(false),
  'report fully open for now (500-word decision)');

if (failures) {
  console.error(`\n${failures} parent-report check(s) failed`);
  process.exit(1);
}
console.log('All parent-report checks passed.');
