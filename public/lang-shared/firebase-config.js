import { initializeApp } from 'https://www.gstatic.com/firebasejs/11.4.0/firebase-app.js';
import { getAuth, signInAnonymously, signInWithPopup, signInWithRedirect, GoogleAuthProvider, onAuthStateChanged, getRedirectResult, signOut }
  from 'https://www.gstatic.com/firebasejs/11.4.0/firebase-auth.js';
import { getFirestore, doc, getDoc, setDoc }
  from 'https://www.gstatic.com/firebasejs/11.4.0/firebase-firestore.js';
import { getAnalytics, logEvent }
  from 'https://www.gstatic.com/firebasejs/11.4.0/firebase-analytics.js';

const firebaseConfig = {
  apiKey: "AIzaSyCqvNReiOmiwhPly1MHEvTkaSJCV5X8-Y0",
  authDomain: "learn-and-play-5379.firebaseapp.com",
  projectId: "learn-and-play-5379",
  storageBucket: "learn-and-play-5379.firebasestorage.app",
  messagingSenderId: "649313346793",
  appId: "1:649313346793:web:2c2364aea5198015aafc78",
  measurementId: "G-LK4T7DB48S"
};

const app = initializeApp(firebaseConfig);
const auth = getAuth(app);
const db = getFirestore(app);
let analytics = null;
try { analytics = getAnalytics(app); } catch(e) { console.warn('Analytics not available:', e); }

function trackEvent(eventName, params) {
  if (analytics) logEvent(analytics, eventName, params);
}
const googleProvider = new GoogleAuthProvider();

let currentUser = null;
let onUserReady = null;
let userReadySettled = false;
const userListeners = new Set();

// NOTE: `currentUser` as a named export is a live binding, but callers that
// destructure the module namespace get a snapshot (null at import time).
// Always read the user through getCurrentUser()/isLoggedIn(), and use
// onUserChanged() to react to sign-in/sign-out after the first settle
// (e.g. anonymous first, Google login later).
function getCurrentUser() { return currentUser; }
function onUserChanged(cb) {
  userListeners.add(cb);
  return () => userListeners.delete(cb);
}
function notifyUserChanged(user) {
  for (const cb of userListeners) {
    try { cb(user); } catch (e) { console.error('User listener failed:', e); }
  }
}

const userReadyPromise = new Promise(resolve => { onUserReady = resolve; });

function settleUserReady(user) {
  const changed = currentUser !== user;
  currentUser = user;
  if (!userReadySettled) {
    userReadySettled = true;
    onUserReady(user);
  }
  if (changed) notifyUserChanged(user);
}

let lastLoginError = null;

function shortLoginError(e) {
  if (!e) return 'Login failed. Try again.';
  if (e.code === 'auth/network-request-failed') return 'Network error. Check your connection.';
  if (e.code === 'auth/internal-error') return 'Login failed. Try again.';
  return e.message || e.code || 'Login failed. Try again.';
}

const POPUP_FALLBACK_CODES = new Set([
  'auth/popup-blocked',
  'auth/operation-not-supported-in-this-environment',
  'auth/web-storage-unsupported',
  'auth/internal-error'
]);
const POPUP_CANCEL_CODES = new Set([
  'auth/popup-closed-by-user',
  'auth/cancelled-popup-request'
]);
const POPUP_TIMEOUT_MS = 20000;

function withTimeout(promise, ms) {
  return new Promise((resolve, reject) => {
    const timer = setTimeout(() => {
      const err = new Error('Login timed out');
      err.code = 'auth/timeout';
      reject(err);
    }, ms);
    promise.then(
      (v) => { clearTimeout(timer); resolve(v); },
      (e) => { clearTimeout(timer); reject(e); }
    );
  });
}

// Process redirect result BEFORE registering onAuthStateChanged, so that
// anonymous sign-in does not race with a returning Google redirect session.
async function initAuth() {
  try {
    const result = await getRedirectResult(auth);
    if (result && result.user) {
      settleUserReady(result.user);
    }
  } catch (e) {
    console.warn('Redirect result error:', e.code || e);
    if (e.code && e.code !== 'auth/no-auth-event') {
      lastLoginError = shortLoginError(e);
    }
  }

  onAuthStateChanged(auth, async (user) => {
    if (user) {
      settleUserReady(user);
    } else {
      settleUserReady(null);
      try {
        await signInAnonymously(auth);
      } catch (e) {
        console.error('Anonymous auth failed:', e);
        settleUserReady(null);
      }
    }
  });
}

initAuth();

// Always use signInWithPopup (not linkWithPopup) so a real Google user is
// created in Firebase. Falls back to signInWithRedirect when popup is
// blocked or times out.
async function loginWithGoogle() {
  lastLoginError = null;
  try {
    const result = await withTimeout(signInWithPopup(auth, googleProvider), POPUP_TIMEOUT_MS);
    settleUserReady(result.user);
    return result.user;
  } catch (e) {
    if (POPUP_CANCEL_CODES.has(e.code)) {
      return null;
    }
    if (POPUP_FALLBACK_CODES.has(e.code) || e.code === 'auth/timeout') {
      try {
        await signInWithRedirect(auth, googleProvider);
        return null;
      } catch (e2) {
        console.error('Google login redirect fallback failed:', e2);
        lastLoginError = shortLoginError(e2);
        return null;
      }
    }
    console.error('Google login failed:', e);
    lastLoginError = shortLoginError(e);
    return null;
  }
}

function getLastLoginError() {
  return lastLoginError;
}

function isLoggedIn() {
  return currentUser && !currentUser.isAnonymous;
}

async function logoutGoogle() {
  try {
    await signOut(auth);
    settleUserReady(null);
  } catch (e) {
    console.error('Logout failed:', e);
  }
}

async function loadCloudProgress(gameId) {
  if (!currentUser) return null;
  try {
    const snap = await getDoc(doc(db, 'users', currentUser.uid));
    if (snap.exists()) {
      const data = snap.data();
      return data.games?.[gameId] || null;
    }
  } catch (e) {
    console.error('Load cloud progress failed:', e);
  }
  return null;
}

async function saveCloudProgress(gameId, progressData) {
  if (!currentUser) return;
  try {
    await setDoc(doc(db, 'users', currentUser.uid), {
      games: { [gameId]: progressData },
      lastUpdated: new Date().toISOString()
    }, { merge: true });
  } catch (e) {
    console.error('Save cloud progress failed:', e);
  }
}

async function loadPremiumStatus() {
  if (!currentUser) return false;
  try {
    const snap = await getDoc(doc(db, 'users', currentUser.uid));
    if (snap.exists()) return snap.data().premium === true;
  } catch (e) {
    console.error('Load premium failed:', e);
  }
  return false;
}

export {
  auth, db, currentUser, getCurrentUser, onUserChanged, userReadyPromise,
  loginWithGoogle, getLastLoginError, isLoggedIn, logoutGoogle,
  loadCloudProgress, saveCloudProgress, loadPremiumStatus,
  trackEvent
};
