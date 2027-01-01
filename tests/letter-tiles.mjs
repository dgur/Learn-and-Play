// Unit tests for letter-tile word building (pure logic).
import assert from 'node:assert';
import {
  tileLetters, isTileWord, makeTiles, createTileRound,
  tapTile, deleteLast, hintTileId, nextLetter, isClean,
} from '../public/lang-shared/letter-tiles.js';
import { CONCEPTS } from '../public/data/concepts.js';

// Deterministic rng for shuffle/distractor checks.
function seeded(seed = 42) {
  let s = seed;
  return () => { s = (s * 1103515245 + 12345) % 2147483648; return s / 2147483648; };
}

// --- Eligibility / normalization ---
assert.deepEqual(tileLetters('dog', 'en'), ['d', 'o', 'g']);
assert.equal(tileLetters('ice cream', 'en'), null, 'phrases skipped');
assert.equal(tileLetters('I (me)', 'en'), null, 'parentheses skipped');
assert.equal(tileLetters('a', 'en'), null, 'one letter skipped');
assert.equal(tileLetters('police station', 'en'), null);
assert.equal(tileLetters('extraordinary', 'en'), null, 'over 10 letters skipped');
assert.deepEqual(tileLetters('אִמָּא', 'he'), ['א', 'מ', 'א'], 'niqqud stripped');
assert.deepEqual(tileLetters('שָׁלוֹם', 'he'), ['ש', 'ל', 'ו', 'ם'], 'final form kept');
assert.equal(tileLetters('בֵּית סֵפֶר', 'he'), null, 'Hebrew phrase skipped');
assert.deepEqual(tileLetters('la mère', 'fr'), ['m', 'è', 'r', 'e'], 'article stripped, accent kept');
assert.deepEqual(tileLetters("l'oiseau", 'fr'), [...'oiseau'], "l' stripped");
assert.equal(tileLetters('le grand-père', 'fr'), null, 'hyphenated skipped');
assert.deepEqual(tileLetters('мама', 'ru'), ['м', 'а', 'м', 'а']);
assert.equal(tileLetters('', 'en'), null);
assert.equal(tileLetters(null, 'en'), null);
assert.ok(isTileWord('chat', 'fr') && !isTileWord('le chat noir', 'fr'));

// Every stage keeps at least 5 tile words in every language, so the
// mode works from any stage menu.
for (const lang of ['en', 'he', 'ru', 'fr']) {
  for (let s = 0; s < Math.ceil(CONCEPTS.length / 10); s++) {
    const n = CONCEPTS.slice(s * 10, s * 10 + 10)
      .filter((c) => isTileWord(c.t[lang], lang)).length;
    assert.ok(n >= 5, `${lang} stage ${s + 1} has ${n} tile words`);
  }
}

// --- Tile generation ---
{
  const tiles = makeTiles('dog', 'en', seeded());
  assert.equal(tiles.length, 4, 'DOG + 1 distractor');
  const letters = tiles.map((t) => t.letter).sort().join('');
  assert.ok(letters.includes('D') && letters.includes('O') && letters.includes('G'));
  const distractor = tiles.map((t) => t.letter).filter((l) => !'DOG'.includes(l));
  assert.equal(distractor.length, 1);
  assert.notEqual(tiles.slice(0, 3).map((t) => t.letter).join(''), 'DOG',
    'not handed back pre-spelled');
}
{
  const tiles = makeTiles('mother', 'en', seeded());
  assert.equal(tiles.length, 8, 'longer word + 2 distractors');
}
{
  // Repeated letters are individual tiles.
  const tiles = makeTiles('мама', 'ru', seeded());
  assert.equal(tiles.filter((t) => t.letter === 'М').length, 2);
  assert.equal(tiles.filter((t) => t.letter === 'А').length, 2);
  assert.equal(tiles.length, 6);
}
assert.equal(makeTiles('ice cream', 'en'), null);

// --- Round play ---
{
  const round = createTileRound('dog', 'en', seeded());
  assert.equal(nextLetter(round), 'D');
  const wrong = round.tiles.find((t) => t.letter !== 'D');
  assert.deepEqual(tapTile(round, wrong.id), { correct: false, done: false });
  assert.equal(round.mistakes, 1);
  assert.equal(round.placed.length, 0, 'wrong tile stays in tray');
  assert.equal(isClean(round), false);

  const d = round.tiles.find((t) => t.letter === 'D');
  assert.deepEqual(tapTile(round, d.id), { correct: true, done: false });
  assert.equal(tapTile(round, d.id), null, 'used tile tap ignored');
  assert.equal(deleteLast(round), d.id);
  assert.equal(round.placed.length, 0);
  assert.equal(deleteLast(round), null, 'nothing to delete');

  for (const ch of ['D', 'O', 'G']) {
    const tile = round.tiles.find(
      (t) => t.letter === ch && !round.placed.includes(t.id));
    tapTile(round, tile.id);
  }
  assert.equal(round.done, true);
  assert.equal(nextLetter(round), null);
  assert.equal(tapTile(round, wrong.id), null, 'finished round ignores taps');
  assert.equal(deleteLast(round), null, 'finished round cannot delete');
}
{
  // Clean build, case-insensitive, repeated letters need both tiles.
  const round = createTileRound('Mama', 'en', seeded());
  for (const ch of ['M', 'A', 'M', 'A']) {
    const tile = round.tiles.find(
      (t) => t.letter === ch && !round.placed.includes(t.id));
    assert.ok(tile, `tile for ${ch}`);
    tapTile(round, tile.id);
  }
  assert.equal(round.done, true);
  assert.equal(isClean(round), true);
}
{
  // Hint points at the first letter, then the next needed letter,
  // and forfeits clean.
  const round = createTileRound('chat', 'fr', seeded());
  const first = hintTileId(round);
  assert.equal(round.tiles.find((t) => t.id === first).letter, 'C');
  assert.equal(isClean(round), false);
  tapTile(round, first);
  const second = hintTileId(round);
  assert.equal(round.tiles.find((t) => t.id === second).letter, 'H');
}
{
  // Hebrew round: RTL letters, final form as its own tile.
  const round = createTileRound('שָׁלוֹם', 'he', seeded());
  assert.deepEqual(round.letters, ['ש', 'ל', 'ו', 'ם']);
  for (const ch of round.letters) {
    const tile = round.tiles.find(
      (t) => t.letter === ch && !round.placed.includes(t.id));
    assert.equal(tapTile(round, tile.id).correct, true);
  }
  assert.equal(round.done, true);
  assert.equal(isClean(round), true);
}
assert.equal(createTileRound('thank you', 'en'), null);

console.log('letter-tiles: all checks passed');
