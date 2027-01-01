// Per-word learning state + daily counters (Stage B).
// Pure logic, no DOM/storage, so it is unit-testable in Node.
//
// State shape (per language pair):
// {
//   words: { [conceptId]: {
//     seen, correct, wrong, streak, last,          // totals, both directions
//     fwd: { seen, correct, wrong, streak, last }, // foreign -> native
//     rev: { seen, correct, wrong, streak, last }, // native -> foreign
//   }},
//   days: { 'YYYY-MM-DD': { newWords, reviews, correct, wrong, minutes } }
// }
// Status is derived: one correct answer in the regular direction AND
// one correct answer in the reverse direction (each since the last
// mistake in that direction) = secure. A mistake resets that
// direction's streak, dropping the word back to learning until it is
// answered correctly in that direction again.

export function emptyLearningState() {
  return { words: {}, days: {} };
}

function emptyDir() {
  return { seen: 0, correct: 0, wrong: 0, streak: 0, last: '' };
}

function num(v) {
  const n = Number(v);
  return Number.isFinite(n) && n > 0 ? n : 0;
}

function normDir(d) {
  d = d && typeof d === 'object' ? d : {};
  return {
    seen: num(d.seen), correct: num(d.correct), wrong: num(d.wrong),
    streak: num(d.streak), last: typeof d.last === 'string' ? d.last : '',
  };
}

function normWord(w) {
  w = w && typeof w === 'object' ? w : {};
  const base = normDir(w);
  return { ...base, fwd: normDir(w.fwd), rev: normDir(w.rev) };
}

function normDay(d) {
  d = d && typeof d === 'object' ? d : {};
  return {
    newWords: num(d.newWords), reviews: num(d.reviews),
    correct: num(d.correct), wrong: num(d.wrong), minutes: num(d.minutes),
  };
}

// Tolerates null/garbage/older shapes; never throws, so existing
// progress on a kid's device can never break loading.
export function normalizeLearningState(raw) {
  const out = emptyLearningState();
  if (!raw || typeof raw !== 'object') return out;
  if (raw.words && typeof raw.words === 'object') {
    for (const [id, w] of Object.entries(raw.words)) out.words[id] = normWord(w);
  }
  if (raw.days && typeof raw.days === 'object') {
    for (const [date, d] of Object.entries(raw.days)) out.days[date] = normDay(d);
  }
  return out;
}

export function todayKey(date = new Date()) {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

function dayOf(state, date) {
  return (state.days[date] ||= normDay());
}

function wordOf(state, id) {
  return (state.words[id] ||= normWord());
}

// Learn-screen exposure. Only counts as a new word the first time.
export function recordExposure(state, id, date = todayKey()) {
  if (!id) return state;
  const w = wordOf(state, id);
  if (w.seen === 0) dayOf(state, date).newWords++;
  w.seen++;
  w.last = date;
  return state;
}

// One quiz answer. direction: 'fwd' (foreign->native) or 'rev'.
export function recordAnswer(state, id, isCorrect, direction = 'fwd', date = todayKey(), countDaily = true) {
  const day = dayOf(state, date);
  if (countDaily) {
    day.reviews++;
    if (isCorrect) day.correct++; else day.wrong++;
  }
  if (!id) return state;
  const w = wordOf(state, id);
  if (w.seen === 0) day.newWords++;
  const dir = direction === 'rev' ? w.rev : w.fwd;
  for (const bucket of [w, dir]) {
    bucket.seen++;
    if (isCorrect) { bucket.correct++; bucket.streak++; }
    else { bucket.wrong++; bucket.streak = 0; }
    bucket.last = date;
  }
  return state;
}

export function addMinutes(state, minutes, date = todayKey()) {
  if (minutes > 0) dayOf(state, date).minutes += minutes;
  return state;
}

export function wordStatus(w) {
  if (!w || !w.seen) return 'new';
  // Secure = correct once regular (fwd) and once reversed (rev), each
  // since the last mistake in that direction (per-direction streak >= 1).
  const fwdOk = !!(w.fwd && w.fwd.streak >= 1);
  const revOk = !!(w.rev && w.rev.streak >= 1);
  return fwdOk && revOk ? 'secure' : 'learning';
}

export function isSecure(state, id) {
  return wordStatus(state.words[id]) === 'secure';
}

// Secure count among the given word ids (e.g. one stage's 10 words).
export function secureCount(state, ids) {
  return ids.filter((id) => isSecure(state, id)).length;
}

export function summarize(state, totalWords = 0) {
  let learned = 0, secure = 0, needsReview = 0;
  for (const w of Object.values(state.words)) {
    if (!w.seen) continue;
    learned++;
    if (wordStatus(w) === 'secure') secure++;
    else needsReview++;
  }
  return { learned, secure, needsReview, total: totalWords };
}

function mergeDir(a, b) {
  return {
    seen: Math.max(a.seen, b.seen),
    correct: Math.max(a.correct, b.correct),
    wrong: Math.max(a.wrong, b.wrong),
    streak: Math.max(a.streak, b.streak),
    last: a.last > b.last ? a.last : b.last,
  };
}

// Merge two states taking the max of every counter, so syncing between
// devices never decreases a number or loses progress.
export function mergeLearningStates(a, b) {
  const left = normalizeLearningState(a);
  const right = normalizeLearningState(b);
  const out = emptyLearningState();
  for (const id of new Set([...Object.keys(left.words), ...Object.keys(right.words)])) {
    const x = normWord(left.words[id]);
    const y = normWord(right.words[id]);
    out.words[id] = {
      ...mergeDir(x, y),
      fwd: mergeDir(x.fwd, y.fwd),
      rev: mergeDir(x.rev, y.rev),
    };
  }
  for (const date of new Set([...Object.keys(left.days), ...Object.keys(right.days)])) {
    const x = normDay(left.days[date]);
    const y = normDay(right.days[date]);
    out.days[date] = {
      newWords: Math.max(x.newWords, y.newWords),
      reviews: Math.max(x.reviews, y.reviews),
      correct: Math.max(x.correct, y.correct),
      wrong: Math.max(x.wrong, y.wrong),
      minutes: Math.max(x.minutes, y.minutes),
    };
  }
  return out;
}
