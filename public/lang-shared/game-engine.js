import { buildGameHTML, getGameUI } from './game-template.js';
import { getUiLanguage, applyUiDirection } from '../i18n/i18n.js';
import {
  normalizeLearningState, recordExposure, recordAnswer, addMinutes,
  secureCount, summarize, mergeLearningStates,
} from './learning-state.js';
import {
  isTileWord, createTileRound, tapTile, deleteLast, hintTileId, isClean,
} from './letter-tiles.js';

export function initGame(LANG) {

const WORDS = LANG.words;
const CATS = LANG.categories;
const ALPHABET = LANG.alphabet;
const SENTENCES = LANG.sentences;
const uiLang = getUiLanguage();
const UI = getGameUI(LANG, uiLang);
const nativeDir = (LANG.nativeLang && LANG.nativeLang.dir) || 'rtl';
const foreignDir = LANG.dir || 'ltr';

const STAGE_SIZE = 10;
const TOTAL_STAGES = Math.ceil(WORDS.length / STAGE_SIZE);
const STAGES_PER_PAGE = 10;
const TOTAL_PAGES = Math.ceil(TOTAL_STAGES / STAGES_PER_PAGE);

const STAGE_COLORS = [
  'linear-gradient(135deg,#dbeafe,#bfdbfe)',
  'linear-gradient(135deg,#d1fae5,#a7f3d0)',
  'linear-gradient(135deg,#ede9fe,#ddd6fe)',
  'linear-gradient(135deg,#ffedd5,#fed7aa)',
  'linear-gradient(135deg,#ccfbf1,#99f6e4)',
  'linear-gradient(135deg,#fce7f3,#fbcfe8)',
  'linear-gradient(135deg,#fef9c3,#fef08a)',
  'linear-gradient(135deg,#e0e7ff,#c7d2fe)',
  'linear-gradient(135deg,#ffe4e6,#fecdd3)',
  'linear-gradient(135deg,#ecfccb,#d9f99d)'
];
const LETTER_COLORS = ['#ef4444','#3b82f6','#22c55e','#f97316','#8b5cf6','#ec4899'];
const LETTER_BGS = ['#fef2f2','#eff6ff','#f0fdf4','#fff7ed','#f5f3ff','#fdf2f8','#fefce8','#f0fdfa','#fef2f2','#eff6ff','#f0fdf4','#fff7ed','#f5f3ff','#fdf2f8','#fefce8','#f0fdfa','#fef2f2','#eff6ff','#f0fdf4','#fff7ed','#f5f3ff','#fdf2f8','#fefce8','#f0fdfa','#fef2f2','#eff6ff','#f0fdf4','#fff7ed','#f5f3ff','#fdf2f8','#fefce8','#f0fdfa','#fef2f2'];
const CHEERS = UI.cheers;

let FREE_STAGES = 50;
let isPremium = false;
let hasShownLoginPrompt = false;
let currentPage = 0;
let currentStage = 0;
let learnIndex = 0;
let quizIndex = 0;
let quizCorrect = 0;
let quizAnswered = false;
let stageWords = [];
let shuffledQuiz = [];
let isMixMode = false;
let isReverse = false;
let sentenceQuizData = [], sentenceIndex = 0, sentenceCorrect = 0, sentenceAnswered = false;
let sentenceReverse = false, sentencePage = 0;
let abcQuizLetters = [], abcQuizIndex = 0, abcQuizCorrect = 0, abcQuizAnswered = false;
let abcQuizCurrentSound = '';
// Pronunciation help: respelling under the foreign word everywhere it
// appears (learn, dictionary, word and sentence quizzes, alphabet),
// controlled by the single toggle on the language landing screen,
// on by default, persisted.
let pronHelpOn = true;
try { pronHelpOn = localStorage.getItem('lp_pron_help') !== '0'; } catch {}
function refreshPronToggle() {
  const label = `🗣️ ${UI.pronHelp}: ${pronHelpOn ? '✓' : '✗'}`;
  const el = document.getElementById('pronToggle');
  if (el) { el.textContent = label; el.setAttribute('aria-pressed', String(pronHelpOn)); }
  for (const id of ['wordPron', 'quizPron', 'sentencePron', 'tilesPron']) {
    const pron = document.getElementById(id);
    if (pron) pron.style.display = pronHelpOn && pron.textContent ? '' : 'none';
  }
}
// Small respelling line for answer cards, empty when the toggle is off.
function pronLine(pron) {
  return pronHelpOn && pron ? `<div class="card-pron">${pron}</div>` : '';
}
window.togglePronHelp = function() {
  pronHelpOn = !pronHelpOn;
  try { localStorage.setItem('lp_pron_help', pronHelpOn ? '1' : '0'); } catch {}
  refreshPronToggle();
  if (document.getElementById('dictionary')?.classList.contains('active')) {
    window.showDictionary();
  }
  if (document.getElementById('alphabet')?.classList.contains('active')) {
    document.getElementById('letterGrid').innerHTML = '';
    buildAlphabetGrid();
  }
};

// --- Inject HTML ---
const gameRoot = document.getElementById('game-root');
document.documentElement.style.setProperty('--native-dir', nativeDir);
document.documentElement.style.setProperty('--foreign-dir', foreignDir);
gameRoot.style.setProperty('--native-dir', nativeDir);
gameRoot.style.setProperty('--foreign-dir', foreignDir);
applyUiDirection(uiLang);
gameRoot.innerHTML = buildGameHTML(LANG, uiLang);

// --- Expose globals needed by inline onclick handlers ---
window.currentStage = currentStage;
Object.defineProperty(window, 'currentStage', {
  get: () => currentStage,
  set: (v) => { currentStage = v; }
});
Object.defineProperty(window, 'isReverse', {
  get: () => isReverse,
  set: (v) => { isReverse = v; }
});

// --- localStorage ---
const PROMO_KEY = LANG.storagePrefix + '_promo_stages';
const PROGRESS_KEY = LANG.storagePrefix + '_game_progress';

// Free limit stays at 50 stages = 500 words for now (Daniel's kids use
// the app). Promo codes can only raise the limit, never lower it.
const DEFAULT_FREE_STAGES = 50;
function loadPromoLevel() {
  try {
    return Math.max(DEFAULT_FREE_STAGES, parseInt(localStorage.getItem(PROMO_KEY)) || 0);
  } catch { return DEFAULT_FREE_STAGES; }
}
function savePromoLevel(n) {
  FREE_STAGES = Math.max(DEFAULT_FREE_STAGES, n);
  try { localStorage.setItem(PROMO_KEY, FREE_STAGES.toString()); } catch {}
}
// Single gate for every entry point into stage content.
function isStageFree(i) { return isPremium || i < FREE_STAGES; }
function isPageFree(page) { return isStageFree(page * STAGES_PER_PAGE); }
FREE_STAGES = loadPromoLevel();

function migrateProgress(progress) {
  let migrated = false;
  for (const key of Object.keys(progress)) {
    const v = progress[key];
    if (typeof v === 'number') {
      progress[key] = { fwd: v, rev: 0 };
      migrated = true;
    } else if (v && (v[LANG.storagePrefix] !== undefined) && v.fwd === undefined) {
      progress[key] = { fwd: v[LANG.storagePrefix] || 0, rev: v.heb || 0 };
      migrated = true;
    } else if (v && v.heb !== undefined && v.rev === undefined) {
      progress[key] = { fwd: v.fwd || 0, rev: v.heb || 0 };
      migrated = true;
    }
  }
  if (migrated) localStorage.setItem(PROGRESS_KEY, JSON.stringify(progress));
  return progress;
}

function loadProgress() {
  try {
    const raw = JSON.parse(localStorage.getItem(PROGRESS_KEY)) || {};
    return migrateProgress(raw);
  } catch { return {}; }
}
function saveProgress(data) {
  localStorage.setItem(PROGRESS_KEY, JSON.stringify(data));
}

// --- Learning state (Stage B): per-word state + daily counters ---
// Stored alongside (never instead of) the existing progress key, so
// progress saved before this feature loads untouched.
const LEARNING_KEY = LANG.storagePrefix + '_learning_state';
let learningState = loadLearningState();
let cloudSaveTimer = null;
function loadLearningState() {
  try { return normalizeLearningState(JSON.parse(localStorage.getItem(LEARNING_KEY))); }
  catch { return normalizeLearningState(null); }
}
function saveLearningState() {
  try { localStorage.setItem(LEARNING_KEY, JSON.stringify(learningState)); } catch {}
  // Debounced cloud save alongside stage progress.
  if (window._saveToCloud) {
    clearTimeout(cloudSaveTimer);
    cloudSaveTimer = setTimeout(() => window._saveToCloud(loadProgress()), 3000);
  }
}
function learnExposure(word) {
  if (!word) return;
  recordExposure(learningState, word.id);
  saveLearningState();
}
function learnAnswer(word, isCorrect, direction) {
  recordAnswer(learningState, word && word.id, isCorrect, direction);
  saveLearningState();
}
// Daily minutes: one tick per minute while the page is visible.
setInterval(() => {
  if (document.visibilityState === 'visible') {
    addMinutes(learningState, 1);
    saveLearningState();
  }
}, 60000);

function getStageTotal(progress, i) {
  const s = progress[i];
  if (!s) return 0;
  if (typeof s === 'number') return s;
  return (s.fwd || 0) + (s.rev || 0);
}

function isStageUnlocked(progress, i) {
  if (i <= 1) return true;
  return getStageTotal(progress, i - 1) >= 7;
}

// --- Promo / Lock ---
window.redeemPromo = function() {
  const input = document.getElementById('promoInput');
  const msg = document.getElementById('promoMsg');
  const code = input.value.trim();
  msg.style.display = '';
  if (code === 'free10!') {
    savePromoLevel(Math.max(FREE_STAGES, 10));
    msg.style.color = 'var(--success)';
    msg.textContent = UI.promo10;
    setTimeout(() => { goHome(); }, 1500);
  } else if (code === 'free20@') {
    savePromoLevel(Math.max(FREE_STAGES, 20));
    msg.style.color = 'var(--success)';
    msg.textContent = UI.promo20;
    setTimeout(() => { goHome(); }, 1500);
  } else if (code === 'freeall*') {
    savePromoLevel(100);
    isPremium = true;
    msg.style.color = 'var(--success)';
    msg.textContent = UI.promoAll;
    setTimeout(() => { goHome(); }, 1500);
  } else {
    msg.style.color = 'var(--danger)';
    msg.textContent = UI.promoInvalid;
    input.value = '';
  }
};

window.showLockMsg = function(stageNum) {
  const msg = UI.lockMsg.replace('{next}', stageNum + 1).replace('{prev}', stageNum);
  document.getElementById('lockMsgText').textContent = msg;
  document.getElementById('lockMsgOverlay').classList.add('visible');
  sayNative(msg);
};
window.closeLockMsg = function() {
  document.getElementById('lockMsgOverlay').classList.remove('visible');
};

window.showLoginOverlay = function() {
  document.getElementById('loginOverlay').classList.add('visible');
};
window.dismissLoginOverlay = function() {
  document.getElementById('loginOverlay').classList.remove('visible');
  const errEl = document.getElementById('loginOverlayError');
  if (errEl) { errEl.style.display = 'none'; errEl.textContent = ''; }
};
window.doOverlayLogin = async function() {
  if (!window._loginWithGoogle) return;
  const errEl = document.getElementById('loginOverlayError');
  const btn = document.querySelector('#loginOverlay .google-btn');
  if (errEl) { errEl.style.display = 'none'; errEl.textContent = ''; }
  if (btn) btn.textContent = UI.loginConnecting;
  const user = await window._loginWithGoogle();
  if (user) {
    window.dismissLoginOverlay();
    return;
  }
  // If no user and no error, a redirect to Google is in progress (page will navigate away).
  if (btn) btn.textContent = UI.loginGoogle;
  const detail = window._getLastLoginError ? window._getLastLoginError() : null;
  if (detail && errEl) {
    errEl.textContent = UI.loginFailed;
    errEl.style.display = '';
  }
};

// --- Audio ---
let audioCtx;
function getCtx() {
  if (!audioCtx) audioCtx = new (window.AudioContext || window.webkitAudioContext)();
  if (audioCtx.state === 'suspended') audioCtx.resume();
  return audioCtx;
}
function unlockAudio() {
  const c = getCtx();
  if (c && c.state === 'running') {
    window.removeEventListener('pointerdown', unlockAudio);
    window.removeEventListener('keydown', unlockAudio);
  }
}
window.addEventListener('pointerdown', unlockAudio, { passive: true });
window.addEventListener('keydown', unlockAudio, { passive: true });
document.addEventListener('visibilitychange', () => {
  if (document.visibilityState === 'visible' && audioCtx && audioCtx.state === 'suspended') {
    audioCtx.resume();
  }
});
function playClick() {
  const c = getCtx(), t = c.currentTime, o = c.createOscillator(), g = c.createGain();
  o.type = 'sine'; o.frequency.value = 600; g.gain.setValueAtTime(.15, t); g.gain.exponentialRampToValueAtTime(.001, t + .08);
  o.connect(g); g.connect(c.destination); o.start(t); o.stop(t + .08);
}
function playCorrect() {
  const c = getCtx(), t = c.currentTime;
  [523, 659].forEach((f, i) => { const o = c.createOscillator(), g = c.createGain(); o.type = 'sine'; o.frequency.value = f; g.gain.setValueAtTime(.2, t + i * .12); g.gain.exponentialRampToValueAtTime(.001, t + i * .12 + .15); o.connect(g); g.connect(c.destination); o.start(t + i * .12); o.stop(t + i * .12 + .15); });
}
function playWrong() {
  const c = getCtx(), t = c.currentTime, o = c.createOscillator(), g = c.createGain();
  o.type = 'square'; o.frequency.value = 200; g.gain.setValueAtTime(.12, t); g.gain.exponentialRampToValueAtTime(.001, t + .25);
  o.connect(g); g.connect(c.destination); o.start(t); o.stop(t + .25);
}

// --- TTS ---
window.sayWord = function(text) {
  if (!window.speechSynthesis) return;
  speechSynthesis.cancel();
  const u = new SpeechSynthesisUtterance(text || document.getElementById('wordForeign').textContent);
  u.lang = LANG.ttsLang; u.rate = 0.85;
  speechSynthesis.speak(u);
};
window.sayNative = function(text) {
  if (!window.speechSynthesis) return;
  speechSynthesis.cancel();
  const u = new SpeechSynthesisUtterance(text);
  u.lang = LANG.nativeLang.ttsLang; u.rate = 0.85;
  speechSynthesis.speak(u);
};
window.sayLetterSound = function(text) {
  if (!window.speechSynthesis) return;
  speechSynthesis.cancel();
  const u = new SpeechSynthesisUtterance(text);
  u.lang = LANG.alphabetTtsLang || LANG.ttsLang;
  u.rate = 0.85;
  speechSynthesis.speak(u);
};
const sayWord = window.sayWord;
const sayNative = window.sayNative;
const sayLetterSound = window.sayLetterSound;

// --- Confetti ---
function miniConfetti(x, y) {
  const c = document.getElementById('confetti'); c.width = innerWidth; c.height = innerHeight;
  const ctx = c.getContext('2d');
  const P = [], cols = ['#22c55e', '#4f6df5', '#eab308', '#ec4899'];
  for (let i = 0; i < 25; i++) P.push({ x: x || c.width / 2, y: y || c.height / 2, vx: (Math.random() - .5) * 10, vy: Math.random() * -10 - 2, s: Math.random() * 5 + 3, c: cols[Math.floor(Math.random() * cols.length)], l: 1 });
  let f = 0; (function d() { ctx.clearRect(0, 0, c.width, c.height); let a = false; P.forEach(p => { if (p.l <= 0) return; a = true; p.x += p.vx; p.y += p.vy; p.vy += .5; p.l -= .025; ctx.globalAlpha = p.l; ctx.fillStyle = p.c; ctx.fillRect(p.x, p.y, p.s, p.s * .6); }); ctx.globalAlpha = 1; if (a && f < 80) { f++; requestAnimationFrame(d); } else ctx.clearRect(0, 0, c.width, c.height); })();
}

function bigConfetti() {
  const c = document.getElementById('confetti'); c.width = innerWidth; c.height = innerHeight;
  const ctx = c.getContext('2d');
  const P = [], cols = ['#4f6df5', '#22c55e', '#f97316', '#ef4444', '#eab308', '#8b5cf6', '#ec4899'];
  for (let i = 0; i < 120; i++) P.push({ x: c.width / 2 + (Math.random() - .5) * 200, y: c.height / 2, vx: (Math.random() - .5) * 16, vy: Math.random() * -18 - 4, s: Math.random() * 8 + 4, c: cols[Math.floor(Math.random() * cols.length)], l: 1 });
  let f = 0; (function d() { ctx.clearRect(0, 0, c.width, c.height); let a = false; P.forEach(p => { if (p.l <= 0) return; a = true; p.x += p.vx; p.y += p.vy; p.vy += .4; p.l -= .012; ctx.globalAlpha = p.l; ctx.fillStyle = p.c; ctx.fillRect(p.x, p.y, p.s, p.s * .6); }); ctx.globalAlpha = 1; if (a && f < 200) { f++; requestAnimationFrame(d); } else ctx.clearRect(0, 0, c.width, c.height); })();
}

// --- Screen Navigation ---
let _showScreen = function(id) {
  document.querySelectorAll('.screen').forEach(s => s.classList.remove('active'));
  const el = document.getElementById(id);
  el.classList.add('active');
  el.scrollTop = 0;
  if (id === 'alphabet') buildAlphabetGrid();
};
window.showScreen = function(id) { _showScreen(id); };

function goHome() {
  _showScreen('home');
  renderStageGrid();
}
window.goHome = goHome;

window.goToNextPage = function() {
  if (currentPage < TOTAL_PAGES - 1) currentPage++;
  goHome();
};

// --- Alphabet ---
const ABC_PROGRESS_KEY = LANG.storagePrefix + '_abc_progress';
let isAbcReverse = false;

function loadAbcProgress() {
  try { return JSON.parse(localStorage.getItem(ABC_PROGRESS_KEY)) || { fwd: 0, rev: 0 }; }
  catch { return { fwd: 0, rev: 0 }; }
}
function saveAbcProgress(data) {
  localStorage.setItem(ABC_PROGRESS_KEY, JSON.stringify(data));
}

function showAbcMenu() {
  const p = loadAbcProgress();
  const fwd = p.fwd || 0, rev = p.rev || 0;
  const total = ALPHABET.length;
  document.getElementById('abcScoreFwd').textContent = fwd > 0 ? `(${fwd}/${total})` : '';
  document.getElementById('abcScoreRev').textContent = rev > 0 ? `(${rev}/${total})` : '';
  document.getElementById('abcTotalScore').textContent = `${fwd + rev}/${total * 2}`;
  _showScreen('abcChoice');
}
window.showAbcMenu = showAbcMenu;

window.showAbcLearn = function() {
  _showScreen('alphabet');
  buildAlphabetGrid();
};

function buildAlphabetGrid() {
  const grid = document.getElementById('letterGrid');
  if (grid.children.length > 0) return;
  ALPHABET.forEach((l, i) => {
    const color = LETTER_COLORS[i % LETTER_COLORS.length];
    const card = document.createElement('div');
    card.className = 'letter-card';
    card.style.background = LETTER_BGS[i] || LETTER_BGS[0];
    const exPron = WORDS.find(w => w.foreign === l.word)?.pron || '';
    card.innerHTML = `<div class="letter-big" style="color:${color}">${l.upper}</div><div class="letter-small">${l.lower}</div><div class="letter-native">${l.native}</div><div class="letter-emoji">${l.em}</div><div class="letter-word">${l.word}</div>${pronLine(exPron)}<div class="letter-native">${l.wordNative}</div>`;
    card.onclick = () => {
      document.querySelectorAll('.letter-card').forEach(c => c.classList.remove('active-letter'));
      card.classList.add('active-letter');
      playClick();
      sayLetterSound(l.sound);
      setTimeout(() => sayWord(l.word), 1000);
      setTimeout(() => sayNative(l.wordNative), 2200);
    };
    grid.appendChild(card);
  });
}

window.showAbcDictionary = function() {
  const list = document.getElementById('abcDictList');
  list.innerHTML = '';
  ALPHABET.forEach(l => {
    const row = document.createElement('div');
    row.className = 'dict-row';
    const exPron = WORDS.find(w => w.foreign === l.word)?.pron || '';
    row.innerHTML = `<div class="dict-emoji">${l.em}</div><div class="dict-words"><div class="dict-foreign" style="font-size:1.8rem">${l.upper} ${l.lower}</div>${pronHelpOn && exPron ? `<div class="dict-pron">${exPron}</div>` : ''}<div class="dict-native">${l.native} — ${l.word} (${l.wordNative})</div></div>`;
    const sp = document.createElement('button');
    sp.className = 'dict-speak';
    sp.textContent = '🔊';
    sp.onclick = () => { sayLetterSound(l.sound); setTimeout(() => sayWord(l.word), 1000); setTimeout(() => sayNative(l.wordNative), 2200); };
    row.appendChild(sp);
    list.appendChild(row);
  });
  _showScreen('abcDictionary');
};

window.startAbcQuiz = function(reverse) {
  isAbcReverse = !!reverse;
  abcQuizLetters = [...ALPHABET].sort(() => Math.random() - .5);
  abcQuizIndex = 0;
  abcQuizCorrect = 0;
  _showScreen('abcQuiz');
  showAbcQuestion();
};

function showAbcQuestion() {
  abcQuizAnswered = false;
  document.getElementById('abcCorrection').style.display = 'none';
  const letter = abcQuizLetters[abcQuizIndex];
  abcQuizCurrentSound = letter.sound;
  window.abcQuizCurrentSound = letter.sound;

  const questionEl = document.getElementById('abcQuizLetter');
  if (isAbcReverse) {
    questionEl.textContent = letter.native;
    questionEl.style.direction = LANG.nativeLang.dir;
    questionEl.style.fontSize = '2.5rem';
  } else {
    questionEl.textContent = letter.upper;
    questionEl.style.direction = foreignDir;
    questionEl.style.fontSize = '4rem';
  }

  document.getElementById('abcQuizCounter').textContent = `${abcQuizIndex + 1} / ${abcQuizLetters.length}`;
  document.getElementById('abcQuizProgress').style.width = `${((abcQuizIndex + 1) / abcQuizLetters.length) * 100}%`;
  document.getElementById('abcQuizScore').textContent = `✅ ${abcQuizCorrect} / ${abcQuizIndex}`;

  const abcKey = (l) => isAbcReverse ? l.upper : l.native;
  const others = pickDistinct(
    ALPHABET.filter(l => l.upper !== letter.upper), 3, abcKey, [abcKey(letter)]);
  const options = [letter, ...others].sort(() => Math.random() - .5);

  const container = document.getElementById('abcQuizOptions');
  container.innerHTML = '';
  options.forEach(opt => {
    const btn = document.createElement('button');
    btn.className = 'quiz-opt';
    if (isAbcReverse) {
      btn.textContent = opt.upper;
      btn.style.direction = foreignDir;
      btn.style.fontSize = '1.8rem';
    } else {
      btn.textContent = opt.native;
      btn.style.direction = LANG.nativeLang.dir;
    }
    btn.onclick = () => pickAbcAnswer(btn, opt.upper === letter.upper, letter);
    container.appendChild(btn);
  });
}

function pickAbcAnswer(btn, isCorrect, letter) {
  if (abcQuizAnswered) return;
  abcQuizAnswered = true;
  document.querySelectorAll('#abcQuizOptions .quiz-opt').forEach(b => b.classList.add('disabled'));

  const correctText = isAbcReverse ? letter.upper : letter.native;

  if (isCorrect) {
    btn.classList.add('correct');
    abcQuizCorrect++;
    playCorrect();
    const r = btn.getBoundingClientRect();
    miniConfetti(r.left + r.width / 2, r.top + r.height / 2);
  } else {
    btn.classList.add('wrong');
    playWrong();
    document.querySelectorAll('#abcQuizOptions .quiz-opt').forEach(b => {
      if (b.textContent === correctText) b.classList.add('show-correct');
    });
    const cor = document.getElementById('abcCorrection');
    cor.style.display = '';
    cor.innerHTML = `<span style="font-size:2rem;font-weight:900;color:var(--primary)">${letter.upper}</span> <span style="direction:${LANG.nativeLang.dir}">${letter.native}</span>`;
    sayLetterSound(letter.sound);
  }
  document.getElementById('abcQuizScore').textContent = `✅ ${abcQuizCorrect} / ${abcQuizIndex + 1}`;

  setTimeout(() => {
    if (abcQuizIndex < abcQuizLetters.length - 1) {
      abcQuizIndex++;
      showAbcQuestion();
    } else {
      showAbcResults();
    }
  }, isCorrect ? 1000 : 2500);
}

function showAbcResults() {
  const p = loadAbcProgress();
  const key = isAbcReverse ? 'rev' : 'fwd';
  if (abcQuizCorrect > (p[key] || 0)) {
    p[key] = abcQuizCorrect;
    saveAbcProgress(p);
  }

  const pct = abcQuizCorrect / abcQuizLetters.length;
  let stars, msg;
  if (pct === 1) { stars = '⭐⭐⭐'; msg = UI.resultPerfect; }
  else if (pct >= 0.8) { stars = '⭐⭐'; msg = UI.resultGreat; }
  else if (pct >= 0.5) { stars = '⭐'; msg = UI.resultOk; }
  else { stars = ''; msg = UI.resultRetry; }
  document.getElementById('abcResultStars').textContent = stars;
  document.getElementById('abcResultScore').textContent = `${abcQuizCorrect} / ${abcQuizLetters.length}`;
  document.getElementById('abcResultScore').style.color = pct >= 0.8 ? 'var(--success)' : pct >= 0.5 ? 'var(--primary)' : 'var(--danger)';
  document.getElementById('abcResultMsg').textContent = msg;
  _showScreen('abcResults');
  if (pct >= 0.8) bigConfetti();
}

// --- Stage Grid ---
window.changePage = function(dir) {
  currentPage = Math.max(0, Math.min(TOTAL_PAGES - 1, currentPage + dir));
  renderStageGrid();
};

function renderStageGrid() {
  const grid = document.getElementById('stageGrid');
  const progress = loadProgress();
  let totalPts = 0, completed = 0;
  for (let i = 0; i < TOTAL_STAGES; i++) {
    const t = getStageTotal(progress, i);
    if (t > 0) { totalPts += t; completed++; }
  }
  grid.innerHTML = '';
  const start = currentPage * STAGES_PER_PAGE;
  const end = Math.min(start + STAGES_PER_PAGE, TOTAL_STAGES);
  for (let i = start; i < end; i++) {
    const btn = document.createElement('button');
    btn.className = 'stage-btn';
    const total = getStageTotal(progress, i);
    if (total > 0) {
      btn.classList.add('completed');
      if (total === STAGE_SIZE * 2) btn.classList.add('perfect');
    }
    const cat = CATS[i] || '';
    const catParts = cat.match(/^(\S+)\s(.+)$/);
    const catHtml = catParts ? `<span class="stage-emoji">${catParts[1]}</span> ${catParts[2]}` : cat;
    const secure = secureCount(learningState,
      WORDS.slice(i * STAGE_SIZE, i * STAGE_SIZE + STAGE_SIZE).map(w => w.id));
    btn.innerHTML = `<span class="stage-num">${i + 1}</span><span class="stage-cat">${catHtml}</span>` +
      (total > 0 ? `<span class="stage-score">${total}/${STAGE_SIZE * 2}</span>` : '') +
      (secure > 0 ? `<span class="stage-score">✓ ${secure}/${STAGE_SIZE} ${UI.secureLabel}</span>` : '');
    if (!isStageFree(i)) {
      btn.classList.add('locked');
      const overlay = document.createElement('div');
      overlay.className = 'locked-overlay';
      overlay.textContent = '🔒';
      btn.appendChild(overlay);
      btn.onclick = () => _showScreen('paywall');
    } else {
      btn.onclick = () => startLearn(i);
    }
    if (total === 0) {
      const pageIdx = Math.floor(i / STAGES_PER_PAGE);
      btn.style.background = STAGE_COLORS[pageIdx] || STAGE_COLORS[0];
    }
    grid.appendChild(btn);
  }
  document.getElementById('prevPage').disabled = currentPage === 0;
  document.getElementById('nextPage').disabled = currentPage === TOTAL_PAGES - 1;
  document.getElementById('prevPageBottom').disabled = currentPage === 0;
  document.getElementById('nextPageBottom').disabled = currentPage === TOTAL_PAGES - 1;
  const dots = document.getElementById('pageDots');
  const dotsBottom = document.getElementById('pageDotsBottom');
  dots.innerHTML = '';
  dotsBottom.innerHTML = '';
  for (let p = 0; p < TOTAL_PAGES; p++) {
    const d = document.createElement('button');
    d.className = 'page-dot' + (p === currentPage ? ' active' : '');
    d.onclick = () => { currentPage = p; renderStageGrid(); };
    dots.appendChild(d);
    const d2 = d.cloneNode(true);
    d2.onclick = () => { currentPage = p; renderStageGrid(); };
    dotsBottom.appendChild(d2);
  }
  document.getElementById('totalScore').textContent = `⭐ ${totalPts} ${UI.pointsLabel}`;
  const unlockedWords = completed * STAGE_SIZE;
  document.getElementById('progressBadge').textContent = `📖 ${unlockedWords}/${WORDS.length} ${UI.wordsLabel}`;
  const sum = summarize(learningState, WORDS.length);
  const mw = document.getElementById('myWordsSummary');
  if (mw) {
    mw.style.display = sum.learned > 0 ? '' : 'none';
    mw.textContent = UI.myWords
      .replace('{learned}', sum.learned)
      .replace('{secure}', sum.secure)
      .replace('{review}', sum.needsReview);
  }
  const pageStart = currentPage * STAGES_PER_PAGE;
  const pageEnd = Math.min(pageStart + STAGES_PER_PAGE, TOTAL_STAGES);
  const mb = document.getElementById('mixBtn');
  mb.style.display = '';
  mb.textContent = UI.mixQuizStages.replace('{start}', pageStart + 1).replace('{end}', pageEnd);
  document.getElementById('abcBtn').style.display = currentPage === 0 ? '' : 'none';
  const sb = document.getElementById('sentenceBtn');
  const rsb = document.getElementById('reverseSentenceBtn');
  if (SENTENCES[currentPage]) {
    sb.style.display = '';
    sb.textContent = UI.sentenceQuizStages.replace('{start}', pageStart + 1).replace('{end}', pageEnd);
    rsb.style.display = '';
    rsb.textContent = UI.reverseSentenceQuizStages.replace('{start}', pageStart + 1).replace('{end}', pageEnd);
  } else { sb.style.display = 'none'; rsb.style.display = 'none'; }
  document.querySelectorAll('.ad-container').forEach(el => {
    el.style.display = isPremium ? 'none' : '';
  });
}

window.resetProgress = function() {
  if (confirm(UI.resetConfirm)) {
    localStorage.removeItem(PROGRESS_KEY);
    localStorage.removeItem(LEARNING_KEY);
    learningState = normalizeLearningState(null);
    goHome();
  }
};

window.startPageMixQuiz = function() {
  if (!isPageFree(currentPage)) { _showScreen('paywall'); return; }
  const pool = [];
  const start = currentPage * STAGES_PER_PAGE;
  const end = Math.min(start + STAGES_PER_PAGE, TOTAL_STAGES);
  for (let i = start; i < end; i++) {
    if (!isStageFree(i)) continue;
    pool.push(...WORDS.slice(i * STAGE_SIZE, i * STAGE_SIZE + STAGE_SIZE));
  }
  if (pool.length < 10) return;
  isMixMode = true; isReverse = Math.random() > 0.5;
  stageWords = pool.sort(() => Math.random() - .5).slice(0, 10);
  quizIndex = 0; quizCorrect = 0;
  shuffledQuiz = [...stageWords];
  _showScreen('quiz'); showQuizQuestion();
};

// --- Learn ---
function startLearn(stage) {
  if (!isStageFree(stage)) { _showScreen('paywall'); return; }
  currentStage = stage; isMixMode = false;
  stageWords = WORDS.slice(stage * STAGE_SIZE, stage * STAGE_SIZE + STAGE_SIZE);
  document.getElementById('stageMenuTitle').textContent = UI.stageLabel.replace('{n}', stage + 1);
  document.getElementById('stageMenuCat').textContent = CATS[stage] || '';
  const progress = loadProgress();
  const s = progress[stage] || { fwd: 0, rev: 0 };
  const fwd = s.fwd || 0, rev = s.rev || 0;
  document.getElementById('scoreFwd').textContent = fwd > 0 ? `(${fwd}/${STAGE_SIZE})` : '';
  document.getElementById('scoreRev').textContent = rev > 0 ? `(${rev}/${STAGE_SIZE})` : '';
  document.getElementById('stageTotalScore').textContent = `${fwd + rev}/${STAGE_SIZE * 2}`;
  _showScreen('choice');
  if (window._trackEvent) window._trackEvent('stage_open', { stage: stage + 1 });
}
window.startLearn = startLearn;

window.startLearnGo = function() {
  learnIndex = 0;
  _showScreen('learn');
  showLearnWord();
  if (window._trackEvent) window._trackEvent('learn_start', { stage: currentStage + 1 });
};

function showLearnWord() {
  const w = stageWords[learnIndex];
  learnExposure(w);
  document.getElementById('wordForeign').textContent = w.foreign;
  document.getElementById('wordPron').textContent = w.pron || '';
  refreshPronToggle();
  document.getElementById('wordNative').textContent = '';
  document.getElementById('wordNative').classList.remove('visible');
  const icon = document.getElementById('wordIcon');
  icon.textContent = '';
  icon.classList.remove('visible');
  document.getElementById('tapHint').style.display = '';
  document.getElementById('learnCounter').textContent = `${learnIndex + 1} / ${stageWords.length}`;
  document.getElementById('learnProgress').style.width = `${((learnIndex + 1) / stageWords.length) * 100}%`;
  document.getElementById('nextWordBtn').textContent = learnIndex < stageWords.length - 1 ? UI.nextWord : UI.finishWord;
  document.getElementById('prevWordBtn').style.display = learnIndex > 0 ? '' : 'none';
}

window.revealTranslation = function() {
  const w = stageWords[learnIndex];
  document.getElementById('wordNative').textContent = w.native;
  document.getElementById('wordIcon').textContent = w.em || '';
  document.getElementById('wordNative').classList.add('visible');
  document.getElementById('wordIcon').classList.add('visible');
  document.getElementById('tapHint').style.display = 'none';
  sayWord(w.foreign);
  setTimeout(() => sayNative(w.native), 1200);
};

window.prevWord = function() {
  if (learnIndex > 0) { playClick(); learnIndex--; showLearnWord(); }
};

window.nextWord = function() {
  playClick();
  if (learnIndex < stageWords.length - 1) { learnIndex++; showLearnWord(); }
  else { _showScreen('choice'); }
};

// --- Quiz ---
// Pick up to n items whose answer text is distinct from the correct
// answer and from each other, so no two cards ever show the same text.
function pickDistinct(pool, n, keyFn, excludeKeys) {
  const seen = new Set(excludeKeys);
  const out = [];
  for (const item of [...pool].sort(() => Math.random() - .5)) {
    const key = keyFn(item);
    if (seen.has(key)) continue;
    seen.add(key);
    out.push(item);
    if (out.length >= n) break;
  }
  return out;
}

function getSmartDistractors(w) {
  // Answer text depends on direction; dedupe on that, not only on the
  // foreign word (different words can share a translation).
  const answerKey = (x) => isReverse ? x.foreign : x.native;
  const exclude = [answerKey(w), w.foreign];
  const sameStage = stageWords.filter(x => x.foreign !== w.foreign);
  const stageIdx = WORDS.indexOf(stageWords[0]);
  const pageStart = Math.floor(stageIdx / (STAGE_SIZE * 10)) * STAGE_SIZE * 10;
  const pageEnd = Math.min(pageStart + STAGE_SIZE * 10, WORDS.length);
  const sameTopic = WORDS.slice(pageStart, pageEnd).filter(x => x.foreign !== w.foreign && !stageWords.includes(x));
  const result = pickDistinct(sameStage, 2, answerKey, exclude);
  result.push(...pickDistinct(sameTopic, 3 - result.length, answerKey,
    [...exclude, ...result.map(answerKey)]));
  if (result.length < 3) {
    result.push(...pickDistinct(WORDS, 3 - result.length, answerKey,
      [...exclude, ...result.map(answerKey)]));
  }
  return result;
}

window.startQuiz = function(reverse) {
  isReverse = !!reverse;
  quizIndex = 0; quizCorrect = 0;
  shuffledQuiz = [...stageWords].sort(() => Math.random() - 0.5);
  _showScreen('quiz');
  showQuizQuestion();
};

function showQuizQuestion() {
  quizAnswered = false;
  document.getElementById('correction').style.display = 'none';
  const w = shuffledQuiz[quizIndex];
  const qEl = document.getElementById('quizWord');
  qEl.textContent = isReverse ? w.native : w.foreign;
  qEl.style.direction = isReverse ? nativeDir : foreignDir;
  document.getElementById('quizPron').textContent = isReverse ? '' : (w.pron || '');
  refreshPronToggle();
  const emojiEl = document.getElementById('quizEmoji');
  if (isReverse && w.em) {
    emojiEl.textContent = w.em;
    emojiEl.style.display = '';
  } else {
    emojiEl.style.display = 'none';
  }
  document.getElementById('quizCounter').textContent = `${quizIndex + 1} / ${shuffledQuiz.length}`;
  document.getElementById('quizProgress').style.width = `${((quizIndex + 1) / shuffledQuiz.length) * 100}%`;
  document.getElementById('quizScore').textContent = `✅ ${quizCorrect} / ${quizIndex}`;

  const distractors = getSmartDistractors(w);
  const options = [w, ...distractors].sort(() => Math.random() - 0.5);
  const cardBgs = ['#eff6ff', '#f0fdf4', '#fff7ed', '#fdf2f8'];
  const container = document.getElementById('quizOptions');
  container.innerHTML = '';
  container.className = 'quiz-options visual-grid';

  options.forEach((opt, idx) => {
    const card = document.createElement('div');
    card.className = 'quiz-card';
    card.style.background = cardBgs[idx % cardBgs.length];
    const text = isReverse ? opt.foreign : opt.native;
    const dir = isReverse ? foreignDir : nativeDir;
    card.dir = dir;
    const emojiHtml = isReverse ? '' : `<div class="card-emoji">${opt.em || ''}</div>`;
    card.innerHTML = `${emojiHtml}<div class="card-text" style="direction:${dir}">${text}</div>${isReverse ? pronLine(opt.pron) : ''}`;
    const sp = document.createElement('button');
    sp.className = 'card-speak';
    sp.textContent = '🔊';
    sp.onclick = (e) => { e.stopPropagation(); isReverse ? sayWord(opt.foreign) : sayNative(opt.native); };
    card.appendChild(sp);
    card.onclick = () => pickAnswer(card, opt.foreign === w.foreign, w);
    container.appendChild(card);
  });
}

function pickAnswer(btn, isCorrect, word) {
  if (quizAnswered) return;
  quizAnswered = true;
  learnAnswer(word, isCorrect, isReverse ? 'rev' : 'fwd');
  document.querySelectorAll('.quiz-opt,.quiz-card').forEach(b => b.classList.add('disabled'));

  if (isCorrect) {
    btn.classList.add('correct');
    quizCorrect++;
    playCorrect();
    const r = btn.getBoundingClientRect();
    miniConfetti(r.left + r.width / 2, r.top + r.height / 2);
    const cheer = CHEERS[Math.floor(Math.random() * CHEERS.length)];

    setTimeout(() => {
      const quizScreen = document.getElementById('quiz');
      quizScreen.querySelectorAll('.counter,.progress-bar,.score-display,.quiz-word,.speak-btn,.quiz-options,.correction').forEach(el => el.classList.add('quiz-dim'));
      const overlay = document.createElement('div');
      overlay.className = 'spotlight-overlay';
      overlay.id = 'spotlightOverlay';
      overlay.style.background = 'rgba(0,0,0,.3)';
      document.body.appendChild(overlay);
      const spot = document.createElement('div');
      spot.className = 'spotlight-card';
      spot.id = 'spotlightCard';
      spot.innerHTML = `<div style="font-size:1.4rem;font-weight:800;color:var(--success);margin-bottom:8px">${cheer}</div><div class="card-emoji">${word.em || ''}</div><div class="card-foreign">${word.foreign}</div>${pronLine(word.pron)}<div class="card-native">${word.native}</div>`;
      document.body.appendChild(spot);
      bigConfetti();
      sayNative(cheer.replace('!', ''));
      setTimeout(() => sayWord(word.foreign), 1000);
      setTimeout(() => sayNative(word.native), 2200);
    }, 500);
  } else {
    btn.classList.add('wrong');
    playWrong();
    const correctText = isReverse ? word.foreign : word.native;
    document.querySelectorAll('.quiz-opt,.quiz-card').forEach(b => {
      const txt = b.querySelector('.card-text');
      if ((txt ? txt.textContent : b.textContent) === correctText) b.classList.add('show-correct');
    });

    setTimeout(() => {
      const quizScreen = document.getElementById('quiz');
      quizScreen.querySelectorAll('.counter,.progress-bar,.score-display,.quiz-word,.speak-btn,.quiz-options,.correction').forEach(el => el.classList.add('quiz-dim'));
      const overlay = document.createElement('div');
      overlay.className = 'spotlight-overlay';
      overlay.id = 'spotlightOverlay';
      document.body.appendChild(overlay);
      const spot = document.createElement('div');
      spot.className = 'spotlight-card';
      spot.id = 'spotlightCard';
      spot.innerHTML = `<div class="card-emoji">${word.em || ''}</div><div class="card-foreign">${word.foreign}</div>${pronLine(word.pron)}<div class="card-native">${word.native}</div>`;
      document.body.appendChild(spot);
      sayWord(word.foreign);
      setTimeout(() => sayNative(word.native), 1200);
    }, 600);
  }
  document.getElementById('quizScore').textContent = `✅ ${quizCorrect} / ${quizIndex + 1}`;

  setTimeout(() => {
    const spot = document.getElementById('spotlightCard');
    const overlay = document.getElementById('spotlightOverlay');
    if (spot) spot.remove();
    if (overlay) overlay.remove();
    document.querySelectorAll('.quiz-dim').forEach(el => el.classList.remove('quiz-dim'));
    if (quizIndex < shuffledQuiz.length - 1) { quizIndex++; showQuizQuestion(); }
    else { showResults(); }
  }, 4000);
}

function showResults() {
  if (!isMixMode) {
    const progress = loadProgress();
    const stageData = progress[currentStage] || { fwd: 0, rev: 0 };
    if (typeof stageData === 'number') {
      progress[currentStage] = { fwd: stageData, rev: 0 };
    }
    const key = isReverse ? 'rev' : 'fwd';
    const prev = (progress[currentStage] && progress[currentStage][key]) || 0;
    if (quizCorrect > prev) {
      if (!progress[currentStage]) progress[currentStage] = { fwd: 0, rev: 0 };
      progress[currentStage][key] = quizCorrect;
      saveProgress(progress);
      if (window._saveToCloud) window._saveToCloud(progress);
    }
  }

  const pct = quizCorrect / shuffledQuiz.length;
  let stars, msg;
  if (pct === 1) { stars = '⭐⭐⭐'; msg = UI.resultPerfect; }
  else if (pct >= 0.8) { stars = '⭐⭐'; msg = UI.resultGreat; }
  else if (pct >= 0.5) { stars = '⭐'; msg = UI.resultOk; }
  else { stars = ''; msg = UI.resultRetry; }

  document.getElementById('resultStars').textContent = stars;
  document.getElementById('resultScore').textContent = `${quizCorrect} / ${shuffledQuiz.length}`;
  document.getElementById('resultScore').style.color = pct >= 0.8 ? 'var(--success)' : pct >= 0.5 ? 'var(--primary)' : 'var(--danger)';
  document.getElementById('resultMsg').textContent = msg;
  const encourageEl = document.getElementById('nextPageEncourage');
  const stageBtnEl = document.getElementById('resultStageBtn');
  if (isMixMode && pct >= 0.8 && currentPage < TOTAL_PAGES - 1) {
    encourageEl.style.display = '';
    stageBtnEl.style.display = 'none';
  } else {
    encourageEl.style.display = 'none';
    stageBtnEl.style.display = '';
  }
  _showScreen('results');
  if (pct >= 0.8) bigConfetti();
  if (window._trackEvent) window._trackEvent('quiz_complete', { stage: currentStage + 1, score: quizCorrect, direction: isReverse ? 'rev' : 'fwd' });

  if (!hasShownLoginPrompt && window._isLoggedIn && !window._isLoggedIn()) {
    const progress = loadProgress();
    const completedCount = Object.keys(progress).length;
    if (completedCount >= 3) {
      hasShownLoginPrompt = true;
      setTimeout(() => window.showLoginOverlay(), 1500);
    }
  }
}

// --- Dictionary ---
window.showDictionary = function() {
  const list = document.getElementById('dictList');
  list.innerHTML = '';
  const cat = CATS[currentStage] || '';
  document.getElementById('dictTitle').textContent = UI.dictTitlePrefix.replace('{cat}', cat);
  stageWords.forEach(w => {
    const row = document.createElement('div');
    row.className = 'dict-row';
    const dictPron = pronHelpOn && w.pron ? `<div class="dict-pron">${w.pron}</div>` : '';
    row.innerHTML = `<div class="dict-emoji">${w.em || ''}</div><div class="dict-words"><div class="dict-foreign">${w.foreign}</div>${dictPron}<div class="dict-native">${w.native}</div></div>`;
    const sp = document.createElement('button');
    sp.className = 'dict-speak';
    sp.textContent = '🔊';
    sp.onclick = () => { sayWord(w.foreign); setTimeout(() => sayNative(w.native), 1200); };
    row.appendChild(sp);
    list.appendChild(row);
  });
  refreshPronToggle();
  _showScreen('dictionary');
};

// --- Sentence Quiz ---
window.startSentenceQuiz = function(reverse) {
  const page = typeof currentPage !== 'undefined' ? currentPage : 0;
  if (!SENTENCES[page]) return;
  if (!isPageFree(page)) { _showScreen('paywall'); return; }
  sentenceReverse = !!reverse;
  sentencePage = page;
  sentenceQuizData = [...SENTENCES[page]].sort(() => Math.random() - .5).slice(0, 10);
  sentenceIndex = 0;
  sentenceCorrect = 0;
  document.getElementById('sentenceQuizTitle').textContent =
    sentenceReverse ? UI.reverseSentenceQuizTitle : UI.sentenceQuizTitle;
  _showScreen('sentenceQuiz');
  showSentenceQuestion();
};

function showSentenceQuestion() {
  sentenceAnswered = false;
  document.getElementById('sentenceCorrection').style.display = 'none';
  const s = sentenceQuizData[sentenceIndex];
  const questionEl = document.getElementById('sentenceForeign');
  questionEl.textContent = sentenceReverse ? s.native : s.foreign;
  questionEl.style.direction = sentenceReverse ? nativeDir : foreignDir;
  document.getElementById('sentencePron').textContent = sentenceReverse ? '' : (s.pron || '');
  refreshPronToggle();
  // Reverse mode mirrors the reverse word quiz: the emoji hints in the
  // question only, never on the answer cards.
  const emojiEl = document.getElementById('sentenceEmoji');
  if (sentenceReverse && s.em) {
    emojiEl.textContent = s.em;
    emojiEl.style.display = '';
  } else {
    emojiEl.style.display = 'none';
  }
  document.getElementById('sentenceSpeakBtn').onclick = () =>
    sentenceReverse ? sayNative(s.native) : sayWord(s.foreign);
  document.getElementById('sentenceCounter').textContent = `${sentenceIndex + 1} / ${sentenceQuizData.length}`;
  document.getElementById('sentenceProgress').style.width = `${((sentenceIndex + 1) / sentenceQuizData.length) * 100}%`;
  document.getElementById('sentenceScore').textContent = `✅ ${sentenceCorrect} / ${sentenceIndex}`;

  const cardBgs = ['#eff6ff', '#f0fdf4', '#fff7ed', '#fdf2f8'];
  let options;
  if (sentenceReverse) {
    // Distractors are other sentences from the same page, in the foreign
    // language and without emojis, so the child must read them.
    const distractors = pickDistinct(
      SENTENCES[sentencePage].filter((x) => x.foreign !== s.foreign),
      3, (x) => x.foreign, [s.foreign])
      .map((x) => ({ text: x.foreign, em: '', pron: x.pron }));
    options = [{ text: s.foreign, em: '', pron: s.pron }, ...distractors].sort(() => Math.random() - .5);
  } else {
    // Distractors are other sentences from the same page.
    const distractors = pickDistinct(
      SENTENCES[sentencePage].filter((x) => x.native !== s.native),
      3, (x) => x.native, [s.native])
      .map((x) => ({ text: x.native, em: x.em }));
    options = [{ text: s.native, em: s.em }, ...distractors].sort(() => Math.random() - .5);
  }
  const optionsDir = sentenceReverse ? foreignDir : nativeDir;
  const container = document.getElementById('sentenceOptions');
  container.innerHTML = '';
  container.className = 'sentence-options';
  container.style.display = 'grid';
  container.style.gridTemplateColumns = '1fr 1fr';
  container.style.gap = '10px';
  options.forEach((opt, idx) => {
    const card = document.createElement('div');
    card.className = 'quiz-card';
    card.dir = optionsDir;
    card.style.background = cardBgs[idx % cardBgs.length];
    const emojiHtml = opt.em ? `<div class="card-emoji">${opt.em}</div>` : '';
    card.innerHTML = `${emojiHtml}<div class="card-text" style="font-size:1.4rem;direction:${optionsDir}">${opt.text}</div>${sentenceReverse ? pronLine(opt.pron) : ''}`;
    const sp = document.createElement('button');
    sp.className = 'card-speak';
    sp.textContent = '🔊';
    sp.onclick = (e) => { e.stopPropagation(); sentenceReverse ? sayWord(opt.text) : sayNative(opt.text); };
    card.appendChild(sp);
    card.onclick = () => pickSentenceAnswer(card, opt.text === (sentenceReverse ? s.foreign : s.native), s);
    container.appendChild(card);
  });
}

function pickSentenceAnswer(btn, isCorrect, sentence) {
  if (sentenceAnswered) return;
  sentenceAnswered = true;
  // Daily counters always; per-word state for concept words that appear
  // in the foreign sentence (token match, same idea as respelling).
  const tokens = new Set(sentence.foreign.toLowerCase()
    .split(/\s+/).map(t => t.replace(/^[.,!?;:"'()]+|[.,!?;:"'()]+$/g, '')));
  const matched = WORDS.filter(w => tokens.has(w.foreign.toLowerCase()));
  if (matched.length) {
    // One answer = one daily review, however many words matched.
    matched.forEach((w, i) => recordAnswer(
      learningState, w.id, isCorrect, sentenceReverse ? 'rev' : 'fwd',
      undefined, i === 0));
    saveLearningState();
  } else {
    learnAnswer(null, isCorrect, sentenceReverse ? 'rev' : 'fwd');
  }
  document.querySelectorAll('.quiz-card').forEach(b => b.classList.add('disabled'));

  if (isCorrect) {
    btn.classList.add('correct');
    sentenceCorrect++;
    playCorrect();
    const r = btn.getBoundingClientRect();
    miniConfetti(r.left + r.width / 2, r.top + r.height / 2);
    const cheer = CHEERS[Math.floor(Math.random() * CHEERS.length)];
    setTimeout(() => {
      const screen = document.getElementById('sentenceQuiz');
      screen.querySelectorAll('.counter,.progress-bar,.score-display,.quiz-emoji,.sentence-foreign,.speak-btn,.sentence-options,.sentence-correction').forEach(el => el.classList.add('quiz-dim'));
      const overlay = document.createElement('div');
      overlay.className = 'spotlight-overlay';
      overlay.id = 'spotlightOverlay';
      overlay.style.background = 'rgba(0,0,0,.3)';
      document.body.appendChild(overlay);
      const spot = document.createElement('div');
      spot.className = 'spotlight-card';
      spot.id = 'spotlightCard';
      spot.innerHTML = `<div style="font-size:1.4rem;font-weight:800;color:var(--success);margin-bottom:8px">${cheer}</div><div class="card-emoji">${sentence.em || ''}</div><div class="card-foreign">${sentence.foreign}</div>${pronLine(sentence.pron)}<div class="card-native">${sentence.native}</div>`;
      document.body.appendChild(spot);
      bigConfetti();
      sayNative(cheer.replace('!', ''));
      setTimeout(() => sayWord(sentence.foreign), 1000);
      setTimeout(() => sayNative(sentence.native), 2200);
    }, 500);
  } else {
    btn.classList.add('wrong');
    playWrong();
    document.querySelectorAll('.quiz-card').forEach(b => {
      const txt = b.querySelector('.card-text');
      if (txt && txt.textContent === (sentenceReverse ? sentence.foreign : sentence.native)) b.classList.add('show-correct');
    });
    setTimeout(() => {
      const screen = document.getElementById('sentenceQuiz');
      screen.querySelectorAll('.counter,.progress-bar,.score-display,.quiz-emoji,.sentence-foreign,.speak-btn,.sentence-options,.sentence-correction').forEach(el => el.classList.add('quiz-dim'));
      const overlay = document.createElement('div');
      overlay.className = 'spotlight-overlay';
      overlay.id = 'spotlightOverlay';
      document.body.appendChild(overlay);
      const spot = document.createElement('div');
      spot.className = 'spotlight-card';
      spot.id = 'spotlightCard';
      spot.innerHTML = `<div class="card-emoji">${sentence.em || ''}</div><div class="card-foreign">${sentence.foreign}</div>${pronLine(sentence.pron)}<div class="card-native">${sentence.native}</div>`;
      document.body.appendChild(spot);
      sayWord(sentence.foreign);
      setTimeout(() => sayNative(sentence.native), 1200);
    }, 600);
  }
  document.getElementById('sentenceScore').textContent = `✅ ${sentenceCorrect} / ${sentenceIndex + 1}`;

  setTimeout(() => {
    const spot = document.getElementById('spotlightCard');
    const overlay = document.getElementById('spotlightOverlay');
    if (spot) spot.remove();
    if (overlay) overlay.remove();
    document.querySelectorAll('.quiz-dim').forEach(el => el.classList.remove('quiz-dim'));
    if (sentenceIndex < sentenceQuizData.length - 1) { sentenceIndex++; showSentenceQuestion(); }
    else { showSentenceResults(); }
  }, 4000);
}

function showSentenceResults() {
  const pct = sentenceCorrect / sentenceQuizData.length;
  let stars, msg;
  if (pct === 1) { stars = '⭐⭐⭐'; msg = UI.resultPerfect; }
  else if (pct >= .8) { stars = '⭐⭐'; msg = UI.resultGreat; }
  else if (pct >= .5) { stars = '⭐'; msg = UI.resultOk; }
  else { stars = ''; msg = UI.resultRetry; }
  document.getElementById('sentenceResultStars').textContent = stars;
  document.getElementById('sentenceResultScore').textContent = `${sentenceCorrect} / ${sentenceQuizData.length}`;
  document.getElementById('sentenceResultScore').style.color = pct >= .8 ? 'var(--success)' : pct >= .5 ? 'var(--primary)' : 'var(--danger)';
  document.getElementById('sentenceResultMsg').textContent = msg;
  _showScreen('sentenceResults');
  if (pct >= .8) bigConfetti();
}

// --- Letter Tiles (build the word) ---
// Writing ladder step 2: picture + source word on top, empty slots,
// shuffled letter tiles below. Production direction, so results record
// as 'rev' in learning state; a build counts correct only when clean
// (no wrong taps, no hint).
let tilesWords = [], tilesIndex = 0, tilesClean = 0, tilesRound = null;

window.startLetterTiles = function() {
  if (!isStageFree(currentStage)) { _showScreen('paywall'); return; }
  tilesWords = stageWords
    .filter(w => isTileWord(w.foreign, LANG.code))
    .sort(() => Math.random() - .5);
  if (!tilesWords.length) return;
  tilesIndex = 0; tilesClean = 0;
  _showScreen('letterTiles');
  showTilesWord();
  if (window._trackEvent) window._trackEvent('letter_tiles_start', { stage: currentStage + 1 });
};

function showTilesWord() {
  const w = tilesWords[tilesIndex];
  tilesRound = createTileRound(w.foreign, LANG.code);
  document.getElementById('tilesCorrection').style.display = 'none';
  document.getElementById('tilesEmoji').textContent = w.em || '';
  const nativeEl = document.getElementById('tilesNative');
  nativeEl.textContent = w.native;
  nativeEl.style.direction = nativeDir;
  // Respelling of the target word in the learner's script, under the
  // source word; it helps say it without giving away the spelling.
  document.getElementById('tilesPron').textContent = w.pron || '';
  refreshPronToggle();
  document.getElementById('tilesSpeakBtn').onclick = () => sayNative(w.native);
  document.getElementById('tilesCounter').textContent = `${tilesIndex + 1} / ${tilesWords.length}`;
  document.getElementById('tilesProgress').style.width = `${((tilesIndex + 1) / tilesWords.length) * 100}%`;
  document.getElementById('tilesScore').textContent = `✅ ${tilesClean} / ${tilesIndex}`;
  renderTiles();
}

function renderTiles() {
  const slots = document.getElementById('tileSlots');
  slots.style.direction = foreignDir;
  slots.innerHTML = '';
  tilesRound.letters.forEach((_, i) => {
    const slot = document.createElement('div');
    const tileId = tilesRound.placed[i];
    slot.className = 'tile-slot' + (tileId !== undefined ? ' filled' : '') +
      (tilesRound.done ? ' done' : '');
    slot.textContent = tileId !== undefined
      ? tilesRound.tiles.find(t => t.id === tileId).letter : '';
    slots.appendChild(slot);
  });
  const tray = document.getElementById('tileTray');
  tray.style.direction = foreignDir;
  tray.innerHTML = '';
  tilesRound.tiles.forEach(tile => {
    const btn = document.createElement('button');
    btn.className = 'tile-btn' + (tilesRound.placed.includes(tile.id) ? ' used' : '');
    btn.dataset.tile = tile.id;
    btn.textContent = tile.letter;
    btn.onclick = () => tilesTap(tile.id);
    tray.appendChild(btn);
  });
}

function tilesTap(tileId) {
  const res = tapTile(tilesRound, tileId);
  if (!res) return;
  if (!res.correct) {
    playWrong();
    const btn = document.querySelector(`#tileTray .tile-btn[data-tile="${tileId}"]`);
    if (btn) {
      btn.classList.add('wrong');
      setTimeout(() => btn.classList.remove('wrong'), 400);
    }
    return;
  }
  playClick();
  renderTiles();
  if (res.done) finishTilesWord();
}

window.tilesDelete = function() {
  if (deleteLast(tilesRound) !== null) { playClick(); renderTiles(); }
};

window.tilesHint = function() {
  const tileId = hintTileId(tilesRound);
  if (tileId === null) return;
  playClick();
  if (tilesRound.placed.length === 0) {
    // First-letter hint: fill it in.
    tapTile(tilesRound, tileId);
    renderTiles();
    if (tilesRound.done) finishTilesWord();
  } else {
    const btn = document.querySelector(`#tileTray .tile-btn[data-tile="${tileId}"]`);
    if (btn) {
      btn.classList.add('hint');
      setTimeout(() => btn.classList.remove('hint'), 1200);
    }
  }
};

function finishTilesWord() {
  const w = tilesWords[tilesIndex];
  const clean = isClean(tilesRound);
  if (clean) tilesClean++;
  learnAnswer(w, clean, 'rev');
  renderTiles();
  playCorrect();
  bigConfetti();
  const cheer = CHEERS[Math.floor(Math.random() * CHEERS.length)];
  const cor = document.getElementById('tilesCorrection');
  cor.style.display = '';
  cor.innerHTML = `<div style="font-size:1.2rem;font-weight:800;color:var(--success)">${cheer}</div>` +
    `<div>${w.em || ''} <span style="direction:${foreignDir};font-weight:900;color:var(--primary)">${w.foreign}</span></div>` +
    pronLine(w.pron) +
    `<div style="direction:${nativeDir}">${w.native}</div>`;
  document.getElementById('tilesScore').textContent = `✅ ${tilesClean} / ${tilesIndex + 1}`;
  sayWord(w.foreign);
  setTimeout(() => sayNative(w.native), 1200);
  setTimeout(() => {
    if (!document.getElementById('letterTiles').classList.contains('active')) return;
    if (tilesIndex < tilesWords.length - 1) { tilesIndex++; showTilesWord(); }
    else showTilesResults();
  }, 2800);
}

function showTilesResults() {
  const pct = tilesClean / tilesWords.length;
  let stars, msg;
  if (pct === 1) { stars = '⭐⭐⭐'; msg = UI.resultPerfect; }
  else if (pct >= .8) { stars = '⭐⭐'; msg = UI.resultGreat; }
  else if (pct >= .5) { stars = '⭐'; msg = UI.resultOk; }
  else { stars = ''; msg = UI.resultRetry; }
  document.getElementById('tilesResultStars').textContent = stars;
  document.getElementById('tilesResultScore').textContent = `${tilesClean} / ${tilesWords.length}`;
  document.getElementById('tilesResultScore').style.color = pct >= .8 ? 'var(--success)' : pct >= .5 ? 'var(--primary)' : 'var(--danger)';
  document.getElementById('tilesResultMsg').textContent = msg;
  _showScreen('tilesResults');
  if (pct >= .8) bigConfetti();
  if (window._trackEvent) window._trackEvent('letter_tiles_complete', { stage: currentStage + 1, score: tilesClean });
}

// --- Touch ---
document.addEventListener('touchmove', e => {
  if (!e.target.closest('.screen[style*="overflow"],.stage-grid,.screen')) return;
}, { passive: true });

// --- Init ---
refreshPronToggle();
renderStageGrid();

// --- Firebase ---
(async function initFirebase() {
  try {
    const fb = await import('/lang-shared/firebase-config.js');
    const { userReadyPromise, onUserChanged, loginWithGoogle, getLastLoginError, isLoggedIn, logoutGoogle, loadCloudProgress, saveCloudProgress, loadPremiumStatus, trackEvent } = fb;
    window._trackEvent = trackEvent;
    window._isLoggedIn = isLoggedIn;
    window._loginWithGoogle = loginWithGoogle;
    window._getLastLoginError = getLastLoginError;
    window._logoutGoogle = logoutGoogle;

    // Cloud stages use the same shape as local progress:
    // { [stage]: { fwd, rev } } (legacy entries may be plain numbers).
    // Merge per direction, keeping the best score from either side.
    function normalizeStage(v) {
      if (typeof v === 'number') return { fwd: v, rev: 0 };
      if (v && typeof v === 'object') return { fwd: v.fwd || 0, rev: v.rev || v.heb || 0 };
      return { fwd: 0, rev: 0 };
    }
    async function syncProgress() {
      const cloudData = await loadCloudProgress(LANG.firebaseGameId);
      if (cloudData && cloudData.learning) {
        learningState = mergeLearningStates(learningState, cloudData.learning);
        try { localStorage.setItem(LEARNING_KEY, JSON.stringify(learningState)); } catch {}
      }
      if (cloudData && cloudData.stages) {
        const merged = { ...loadProgress() };
        for (const [k, v] of Object.entries(cloudData.stages)) {
          const cloud = normalizeStage(v);
          const local = normalizeStage(merged[k]);
          merged[k] = {
            fwd: Math.max(local.fwd, cloud.fwd),
            rev: Math.max(local.rev, cloud.rev),
          };
        }
        saveProgress(merged);
      }
    }

    window._saveToCloud = async function(data) {
      await saveCloudProgress(LANG.firebaseGameId, { stages: data, learning: learningState, updatedAt: new Date().toISOString() });
    };

    // Re-sync whenever the signed-in user changes, not only on first
    // settle: anonymous sign-in usually settles first, and a later Google
    // login (or logout) must refresh premium status and cloud progress.
    let syncingForUid = null;
    async function syncForUser(user) {
      const uid = user ? user.uid : null;
      if (uid === syncingForUid) return;
      syncingForUid = uid;
      if (!user) { isPremium = false; renderStageGrid(); return; }
      isPremium = await loadPremiumStatus();
      await syncProgress();
      renderStageGrid();
    }
    if (onUserChanged) onUserChanged(syncForUser);
    syncForUser(await userReadyPromise);

    window.handlePayment = async function(method) {
      if (window._isLoggedIn && !window._isLoggedIn()) {
        if (confirm(UI.paymentLoginConfirm)) {
          const user = await window._loginWithGoogle();
          if (!user) return;
        } else { return; }
      }
      alert(UI.paymentComingSoon);
    };

    window.shareApp = function() {
      const url = window.location.origin;
      if (navigator.share) {
        navigator.share({ title: LANG.shareTitle, text: LANG.shareText, url }).catch(() => {});
      } else {
        window.open('https://wa.me/?text=' + encodeURIComponent(LANG.shareText + '\n' + url), '_blank');
      }
    };

  } catch (e) { console.warn('Firebase init failed, running offline:', e); }
})();

// --- Service Worker cleanup ---
if ('serviceWorker' in navigator) {
  navigator.serviceWorker.getRegistrations().then(regs => regs.forEach(r => r.unregister()));
  caches.keys().then(keys => keys.forEach(k => caches.delete(k)));
}

} // end initGame
