// Parent report aggregation (Stage C). Pure logic over the Stage B
// learning state, no DOM/storage, so it is unit-testable in Node.
//
import { normalizeLearningState, wordStatus, todayKey } from './learning-state.js';

// The report is fully open for now, same as the 500-word free limit.
// When the free limit drops to 200, gate the report behind premium by
// flipping this one helper (the report page checks it in one place).
export const REPORT_REQUIRES_PREMIUM = false; // TODO(premium): gate with 200-word limit
export function isReportOpen(isPremium = false) {
  return !REPORT_REQUIRES_PREMIUM || isPremium;
}

function shiftKey(key, deltaDays) {
  const [y, m, d] = key.split('-').map(Number);
  const date = new Date(y, m - 1, d + deltaDays);
  return todayKey(date);
}

// Sum of daily counters over the last `days` days including today
// (days=1 -> today, 7 -> this week, 30 -> this month).
export function periodStats(rawState, days, today = todayKey()) {
  const state = normalizeLearningState(rawState);
  const out = { minutes: 0, newWords: 0, reviews: 0, correct: 0, wrong: 0, activeDays: 0 };
  for (let i = 0; i < days; i++) {
    const day = state.days[shiftKey(today, -i)];
    if (!day) continue;
    out.minutes += day.minutes;
    out.newWords += day.newWords;
    out.reviews += day.reviews;
    out.correct += day.correct;
    out.wrong += day.wrong;
    if (day.reviews > 0 || day.minutes > 0 || day.newWords > 0) out.activeDays++;
  }
  const answered = out.correct + out.wrong;
  out.accuracy = answered ? Math.round((out.correct / answered) * 100) : null;
  return out;
}

// Consecutive active days ending today (or yesterday, so the streak
// does not look broken before today's first session).
export function activeStreak(rawState, today = todayKey()) {
  const state = normalizeLearningState(rawState);
  const active = (key) => {
    const d = state.days[key];
    return !!d && (d.reviews > 0 || d.minutes > 0 || d.newWords > 0);
  };
  let start = active(today) ? 0 : 1;
  if (!active(shiftKey(today, -start))) return 0;
  let streak = 0;
  while (active(shiftKey(today, -(start + streak)))) streak++;
  return streak;
}

// Daily series for the bar chart, oldest first.
export function chartSeries(rawState, days, today = todayKey()) {
  const state = normalizeLearningState(rawState);
  const out = [];
  for (let i = days - 1; i >= 0; i--) {
    const key = shiftKey(today, -i);
    const d = state.days[key] || { newWords: 0, reviews: 0, correct: 0, wrong: 0, minutes: 0 };
    out.push({ date: key, ...d });
  }
  return out;
}

// Word ids grouped by status. Secure = one correct regular + one
// correct reverse (Stage B rule, via wordStatus).
export function wordLists(rawState) {
  const state = normalizeLearningState(rawState);
  const learned = [], secure = [], needsReview = [];
  for (const [id, w] of Object.entries(state.words)) {
    if (!w.seen) continue;
    learned.push(id);
    if (wordStatus(w) === 'secure') secure.push(id);
    else needsReview.push(id);
  }
  return { learned, secure, needsReview };
}

// Words with the most mistakes first (ties: lower accuracy, then id
// for a stable order).
export function weakWords(rawState, limit = 10) {
  const state = normalizeLearningState(rawState);
  return Object.entries(state.words)
    .filter(([, w]) => w.wrong > 0)
    .map(([id, w]) => ({ id, wrong: w.wrong, correct: w.correct, seen: w.seen, last: w.last }))
    .sort((a, b) => b.wrong - a.wrong || a.correct - b.correct || a.id.localeCompare(b.id))
    .slice(0, limit);
}

// Stages (10 words each, in concept order) where the child has started
// but few words are secure yet. `orderedIds` is the concept id list.
export function weakStages(rawState, orderedIds, stageSize = 10, limit = 5) {
  const state = normalizeLearningState(rawState);
  const out = [];
  for (let s = 0; s * stageSize < orderedIds.length; s++) {
    const ids = orderedIds.slice(s * stageSize, (s + 1) * stageSize);
    let started = 0, secure = 0;
    for (const id of ids) {
      const w = state.words[id];
      if (w && w.seen) {
        started++;
        if (wordStatus(w) === 'secure') secure++;
      }
    }
    if (started > 0 && secure < ids.length) {
      out.push({ stage: s + 1, started, secure, total: ids.length });
    }
  }
  return out
    .sort((a, b) => (a.secure / a.total) - (b.secure / b.total) || b.started - a.started || a.stage - b.stage)
    .slice(0, limit);
}
