// Letter-tile word building (writing ladder, step 2): the child builds
// the target word from shuffled letter tiles instead of choosing from
// four answers. Pure logic, no DOM, so it is unit-testable in Node.
//
// Eligibility rules (decided with the data in mind):
// - Hebrew niqqud (combining marks) is stripped: tiles are base letters,
//   final forms (ם ן ף ץ ך) stay as their own letters.
// - French articles (le/la/les/un/une/des/du, l') are stripped: the child
//   builds the word itself, not the article.
// - Phrases (spaces), slashes, parentheses and hyphenated words are
//   skipped, as are words shorter than 2 or longer than 10 letters.
//   Every stage still has at least 5 eligible words in every language.
// - Repeated letters are individual tiles, matched case-insensitively;
//   Latin/Cyrillic tiles display uppercase, Hebrew as written.

const DISTRACTOR_POOLS = {
  en: 'abcdefghijklmnopqrstuvwxyz',
  fr: 'abcdefghijklmnopqrstuvwxyz',
  he: 'אבגדהוזחטיכלמנסעפצקרשת',
  ru: 'абвгдежзийклмнопрстуфхцчшщъыьэюя',
};

export const MIN_TILE_LETTERS = 2;
export const MAX_TILE_LETTERS = 10;

// The letters the child must build, or null when the word does not tile.
export function tileLetters(word, langCode) {
  if (!word || typeof word !== 'string') return null;
  let w = word.normalize('NFC').replace(/\p{M}/gu, '').trim();
  if (langCode === 'fr') {
    w = w.replace(/^(le|la|les|un|une|des|du)\s+/i, '').replace(/^l['’]/i, '');
  }
  if (!/^\p{L}+$/u.test(w)) return null;
  const letters = [...w];
  if (letters.length < MIN_TILE_LETTERS || letters.length > MAX_TILE_LETTERS) return null;
  return letters;
}

export function isTileWord(word, langCode) {
  return tileLetters(word, langCode) !== null;
}

function displayLetter(ch) {
  return ch.toUpperCase();
}

function sameLetter(a, b) {
  return a.toLowerCase() === b.toLowerCase();
}

// Tiles for one word: its letters (one tile per instance, so repeats
// stay separate) plus 1 distractor for short words, 2 for longer ones.
// Distractors come from the target script and never duplicate a letter
// already in the word, so every needed letter has exactly its tiles.
export function makeTiles(word, langCode, rng = Math.random) {
  const letters = tileLetters(word, langCode);
  if (!letters) return null;
  const pool = [...(DISTRACTOR_POOLS[langCode] || DISTRACTOR_POOLS.en)]
    .filter((ch) => !letters.some((l) => sameLetter(l, ch)));
  const distractorCount = letters.length <= 3 ? 1 : 2;
  const tiles = letters.map((ch) => displayLetter(ch));
  for (let i = 0; i < distractorCount && pool.length; i++) {
    const idx = Math.floor(rng() * pool.length);
    tiles.push(displayLetter(pool.splice(idx, 1)[0]));
  }
  // Shuffle, but avoid handing back the word already spelled out.
  for (let attempt = 0; attempt < 10; attempt++) {
    for (let i = tiles.length - 1; i > 0; i--) {
      const j = Math.floor(rng() * (i + 1));
      [tiles[i], tiles[j]] = [tiles[j], tiles[i]];
    }
    if (tiles.slice(0, letters.length).join('') !== letters.map(displayLetter).join('')) break;
  }
  return tiles.map((letter, id) => ({ id, letter }));
}

// One round of building one word.
// placed: tile ids in tap order. A build is "clean" (counts as a
// correct production answer) only with no wrong taps and no hint.
export function createTileRound(word, langCode, rng = Math.random) {
  const letters = tileLetters(word, langCode);
  if (!letters) return null;
  return {
    letters: letters.map(displayLetter),
    tiles: makeTiles(word, langCode, rng),
    placed: [],
    mistakes: 0,
    hintUsed: false,
    done: false,
  };
}

export function nextLetter(round) {
  return round.done ? null : round.letters[round.placed.length];
}

export function isClean(round) {
  return round.mistakes === 0 && !round.hintUsed;
}

// Tap a tile. Correct letter: it is placed. Wrong letter: counted as a
// mistake, tile stays in the tray. Returns { correct, done } or null
// for a tap that does nothing (used tile / round finished).
export function tapTile(round, tileId) {
  if (round.done) return null;
  const tile = round.tiles.find((t) => t.id === tileId);
  if (!tile || round.placed.includes(tileId)) return null;
  if (sameLetter(tile.letter, nextLetter(round))) {
    round.placed.push(tileId);
    round.done = round.placed.length === round.letters.length;
    return { correct: true, done: round.done };
  }
  round.mistakes++;
  return { correct: false, done: false };
}

// Remove the last placed letter back to the tray.
export function deleteLast(round) {
  if (round.done || round.placed.length === 0) return null;
  return round.placed.pop();
}

// Hint: the id of an unused tile holding the next needed letter (the
// first letter when nothing is placed yet). Using it forfeits "clean".
export function hintTileId(round) {
  if (round.done) return null;
  round.hintUsed = true;
  const need = nextLetter(round);
  const tile = round.tiles.find(
    (t) => !round.placed.includes(t.id) && sameLetter(t.letter, need));
  return tile ? tile.id : null;
}
