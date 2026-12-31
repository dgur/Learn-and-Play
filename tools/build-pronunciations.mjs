// Builds public/data/pronunciations.js: a pronunciation respelling of every
// concept word in each script a learner might read (Hebrew / Latin /
// Cyrillic), so beginners who cannot read the target language yet see e.g.
// דּוֹג under DOG. Generated data is committed; rerun only to refresh it.
//
// Phonetic sources (downloaded separately, not committed):
//   English: CMU Pronouncing Dictionary (cmudict.dict)
//   French:  ipa-dict fr_FR.txt (Wiktionary IPA)
//   Russian: Badestrand/russian-dictionary CSVs (accented forms)
//   Hebrew:  the niqqud already in concepts.js
// Usage: PRON_DIR=/tmp/pron node tools/build-pronunciations.mjs
import { readFileSync, writeFileSync } from 'node:fs';
import { CONCEPTS } from '../public/data/concepts.js';

const DIR = process.env.PRON_DIR || '/tmp/pron';
const ACUTE = '́';

// ---------- Hebrew-script renderer (items: {c: letters} | {v: vowelKey}) ----------
const HV = {
  a: ['ַ', 'אַ', 'ַה'], e: ['ֶ', 'אֶ', 'ֶה'], i: ['ִי', 'אִי', 'ִי'],
  o: ['וֹ', 'אוֹ', 'וֹ'], u: ['וּ', 'אוּ', 'וּ'], ey: ['ֵי', 'אֵי', 'ֵי'],
  ay: ['ַי', 'אַי', 'ַי'], aw: ['ַו', 'אַו', 'ַו'], oy: ['וֹי', 'אוֹי', 'וֹי'],
  yu: ['יוּ', 'יוּ', 'יוּ'],
  // Nasal vowels: regular נ mid-word, final ן only at word end.
  an: ['ַנ', 'אַנ', 'ַן'], en: ['ֶנ', 'אֶנ', 'ֶן'],
  on: ['וֹנ', 'אוֹנ', 'וֹן'],
};
const FINAL = { 'מ': 'ם', 'נ': 'ן', 'פ': 'ף', 'צ': 'ץ', 'כ': 'ך' };
function renderHebrew(items) {
  let out = '';
  items.forEach((it, i) => {
    if (it.c) {
      let letters = it.c;
      if (i === items.length - 1 && FINAL[letters]) letters = FINAL[letters];
      out += letters;
      const next = items[i + 1];
      if (next && next.c && !next.glide) out += 'ְ'; // shva between consonants
    } else {
      const [medial, initial, final] = HV[it.v];
      const prev = items[i - 1];
      if (prev && prev.c) out += i === items.length - 1 ? final : medial;
      else out += initial;
    }
  });
  return out;
}
const C = (c) => ({ c });
const GLIDE = { c: 'י', glide: true };
const V = (v) => ({ v });

// ---------- English (CMU phonemes) ----------
const cmu = new Map();
for (const line of readFileSync(`${DIR}/cmudict.dict`, 'utf8').split('\n')) {
  const [word, ...phones] = line.split(' ');
  if (word && phones.length && !cmu.has(word.replace(/\(\d+\)$/, ''))) {
    cmu.set(word.replace(/\(\d+\)$/, ''), phones);
  }
}
const EN_OVERRIDES = { smartwatch: 'S M AA1 R T W AA2 CH'.split(' ') };
const EN_C_HE = { B: 'בּ', D: 'ד', G: 'ג', P: 'פּ', T: 'ט', K: 'ק', F: 'פ', V: 'ו', S: 'ס', Z: 'ז', SH: 'שׁ', ZH: 'ז׳', CH: 'צ׳', JH: 'ג׳', TH: 'ת׳', DH: 'ד׳', M: 'מ', N: 'נ', L: 'ל', R: 'ר', W: 'ו', Y: 'י', HH: 'ה' };
const EN_V_HE = { AA: 'a', AE: 'a', AH: 'a', AO: 'o', AW: 'aw', AY: 'ay', EH: 'e', EY: 'ey', IH: 'i', IY: 'i', OW: 'o', OY: 'oy', UH: 'u', UW: 'u' };
const EN_C_RU = { B: 'б', D: 'д', G: 'г', P: 'п', T: 'т', K: 'к', F: 'ф', V: 'в', S: 'с', Z: 'з', SH: 'ш', ZH: 'ж', CH: 'ч', JH: 'дж', TH: 'с', DH: 'з', M: 'м', N: 'н', L: 'л', R: 'р', W: 'у', Y: 'й', HH: 'х' };
const EN_V_RU = { AA: 'а', AE: 'э', AO: 'о', AW: 'ау', AY: 'ай', EH: 'э', EY: 'эй', IH: 'и', IY: 'и', OW: 'оу', OY: 'ой', UH: 'у', UW: 'у' };
// Latin respelling of English for French readers (phrasebook style).
const EN_C_LAT = { B: 'b', D: 'd', P: 'p', T: 't', K: 'k', F: 'f', V: 'v', Z: 'z', SH: 'ch', ZH: 'j', CH: 'tch', JH: 'dj', TH: 's', DH: 'z', M: 'm', N: 'n', L: 'l', R: 'r', W: 'ou', Y: 'y', HH: 'h' };
const EN_V_LAT = { AA: 'a', AE: 'è', AO: 'o', AW: 'aou', AY: 'aï', EH: 'è', EY: 'é', IH: 'i', IY: 'i', OW: 'o', OY: 'oï', UH: 'ou', UW: 'ou' };

function enPhones(word) {
  const phones = EN_OVERRIDES[word] || cmu.get(word);
  if (!phones) throw new Error(`no CMU entry for "${word}"`);
  return phones.map((p) => {
    const m = p.match(/^([A-Z]+)([0-2])?$/);
    return { ph: m[1], stress: m[2] ? Number(m[2]) : null };
  });
}
function enToHebrew(word) {
  const items = [];
  const phones = enPhones(word);
  phones.forEach(({ ph }, i) => {
    if (ph === 'NG') {
      items.push(C('נ'));
      if (!['K', 'G'].includes(phones[i + 1]?.ph)) items.push(C('ג'));
    } else if (ph === 'ER') items.push(V('e'), C('ר'));
    else if (EN_C_HE[ph]) items.push(C(EN_C_HE[ph]));
    else items.push(V(EN_V_HE[ph]));
  });
  return renderHebrew(items);
}
function enToCyrillic(word) {
  let out = '';
  const phones = enPhones(word);
  phones.forEach(({ ph, stress }, i) => {
    if (ph === 'NG') out += ['K', 'G'].includes(phones[i + 1]?.ph) ? 'н' : 'нг';
    else if (ph === 'ER') out += i === phones.length - 1 ? 'э' : 'эр';
    else if (ph === 'W' && ['UH', 'UW'].includes(phones[i + 1]?.ph)) { /* merged into vowel */ }
    else if (EN_C_RU[ph]) out += EN_C_RU[ph];
    else if (ph === 'AH') out += (stress === 0 ? 'э' : 'а') + (stress === 1 ? ACUTE : '');
    else out += EN_V_RU[ph] + (stress === 1 ? ACUTE : '');
  });
  return out;
}
function enToLatin(word) {
  let out = '';
  const phones = enPhones(word);
  phones.forEach(({ ph, stress }, i) => {
    const next = phones[i + 1]?.ph;
    if (ph === 'NG') out += ['K', 'G'].includes(phones[i + 1]?.ph) ? 'n' : 'ng';
    else if (ph === 'ER') out += 'eur';
    else if (ph === 'G') out += ['EH', 'EY', 'IH', 'IY', 'AE'].includes(next) ? 'gu' : 'g';
    else if (ph === 'S') out += i > 0 && EN_V_LAT[phones[i - 1].ph] && EN_V_LAT[next] ? 'ss' : 's';
    else if (ph === 'W' && ['UH', 'UW'].includes(phones[i + 1]?.ph)) { /* merged into vowel */ }
    else if (EN_C_LAT[ph]) out += EN_C_LAT[ph];
    else if (ph === 'AH') out += stress === 0 ? 'e' : 'a';
    else out += EN_V_LAT[ph];
  });
  // Final consonants are usually silent in French spelling; add a mute e.
  if (/[ptdgszbk]$/.test(out)) out += out.endsWith('g') ? 'ue' : 'e';
  return out;
}

// ---------- French (IPA) ----------
const frIpa = new Map();
for (const line of readFileSync(`${DIR}/fr_FR.txt`, 'utf8').split('\n')) {
  const [word, ipa] = line.split('\t');
  if (word && ipa && !frIpa.has(word)) frIpa.set(word, ipa.split(',')[0].replace(/\//g, '').trim());
}
const FR_OVERRIDES = {
  "s'asseoir": 'saswaʁ', "s'il": 'sil', internet: 'ɛ̃tɛʁnɛt', 'e-mail': 'imɛl',
  web: 'wɛb', bijoux: 'biʒu', "s'endormir": 'sɑ̃dɔʁmiʁ', jeux: 'ʒø',
  "d'habitude": 'dabityd', wifi: 'wifi', "d'utilisateur": 'dilyzatœʁ',
  volley: 'vɔlɛ', ball: 'bɔl', baseball: 'bɛsbol', "l'arc": 'laʁk',
  le: 'lə', la: 'la', les: 'le', "l'": 'l', un: 'œ̃', une: 'yn', des: 'de',
};
const FR_TOKENS = ['ɛ̃', 'ɑ̃', 'ɔ̃', 'œ̃', 'tʃ', 'dʒ', 'p', 'b', 't', 'd', 'k', 'g', 'f', 'v', 's', 'z', 'ʃ', 'ʒ', 'm', 'n', 'ɲ', 'ŋ', 'l', 'ʁ', 'j', 'ɥ', 'w', 'i', 'y', 'u', 'e', 'ø', 'o', 'ə', 'ɛ', 'œ', 'ɔ', 'a', 'ɑ'];
function frPhones(word) {
  const ipa = FR_OVERRIDES[word] || frIpa.get(word);
  if (!ipa) {
    const elision = word.match(/^([lds])'(.+)$/);
    if (elision) return [elision[1], ...frPhones(elision[2])];
    throw new Error(`no French IPA for "${word}"`);
  }
  const clean = ipa.replace(/[ˈˌ.ːʼʰ]/g, '');
  const tokens = [];
  for (let i = 0; i < clean.length;) {
    const tok = FR_TOKENS.find((t) => clean.startsWith(t, i));
    if (!tok) throw new Error(`unknown IPA symbol in "${word}": ${clean.slice(i)}`);
    tokens.push(tok);
    i += tok.length;
  }
  return tokens;
}
const FR_C_HE = { p: 'פּ', b: 'בּ', t: 'ט', d: 'ד', k: 'ק', g: 'ג', f: 'פ', v: 'ו', s: 'ס', z: 'ז', 'ʃ': 'שׁ', 'ʒ': 'ז׳', m: 'מ', n: 'נ', 'ɲ': 'ני', 'ŋ': 'נג', 'tʃ': 'צ׳', 'dʒ': 'ג׳', l: 'ל', 'ʁ': 'ר', j: 'י', 'ɥ': 'ו', w: 'ו' };
const FR_V_HE = { i: 'i', y: 'yu', u: 'u', e: 'e', 'ø': 'e', o: 'o', 'ə': 'e', 'ɛ': 'e', 'œ': 'e', 'ɔ': 'o', a: 'a', 'ɑ': 'a', 'ɛ̃': 'en', 'ɑ̃': 'an', 'ɔ̃': 'on', 'œ̃': 'en' };
function frToHebrew(word) {
  return renderHebrew(frPhones(word).map((t) => (FR_C_HE[t] ? C(FR_C_HE[t]) : V(FR_V_HE[t]))));
}
const FR_C_RU = { p: 'п', b: 'б', t: 'т', d: 'д', k: 'к', g: 'г', f: 'ф', v: 'в', s: 'с', z: 'з', 'ʃ': 'ш', 'ʒ': 'ж', m: 'м', n: 'н', 'ɲ': 'нь', 'ŋ': 'нг', 'tʃ': 'ч', 'dʒ': 'дж', l: 'л', 'ʁ': 'р', 'ɥ': 'ю', w: 'у' };
const FR_V_RU = { i: 'и', y: 'ю', u: 'у', e: 'е', 'ø': 'ё', o: 'о', 'ə': 'э', 'ɛ': 'э', 'œ': 'ё', 'ɔ': 'о', a: 'а', 'ɑ': 'а', 'ɛ̃': 'ен', 'ɑ̃': 'ан', 'ɔ̃': 'он', 'œ̃': 'ен' };
function frToCyrillic(word) {
  let out = '';
  const tokens = frPhones(word);
  tokens.forEach((t, i) => {
    if (t === 'j') out += i > 0 && FR_C_RU[tokens[i - 1]] ? 'ь' : 'й';
    else if (FR_C_RU[t]) out += FR_C_RU[t];
    else out += (i === 0 && t === 'e') ? 'э' : FR_V_RU[t];
  });
  return out;
}
// Latin respelling of French for English readers (phrasebook style).
const FR_C_LAT = { p: 'p', b: 'b', t: 't', d: 'd', k: 'k', g: 'g', f: 'f', v: 'v', s: 's', z: 'z', 'ʃ': 'sh', 'ʒ': 'zh', m: 'm', n: 'n', 'ɲ': 'ny', 'ŋ': 'ng', 'tʃ': 'ch', 'dʒ': 'j', l: 'l', 'ʁ': 'r', j: 'y', 'ɥ': 'w', w: 'w' };
const FR_V_LAT = { i: 'ee', y: 'ew', u: 'oo', e: 'ay', 'ø': 'uh', o: 'oh', 'ə': 'uh', 'ɛ': 'eh', 'œ': 'uh', 'ɔ': 'aw', a: 'ah', 'ɑ': 'ah', 'ɛ̃': 'an', 'ɑ̃': 'ahn', 'ɔ̃': 'awn', 'œ̃': 'uhn' };
function frToLatin(word) {
  return frPhones(word).map((t) => FR_C_LAT[t] || FR_V_LAT[t]).join('');
}

// ---------- Russian (accented spelling) ----------
const ruAccented = new Map();
for (const f of ['nouns', 'verbs', 'adjectives', 'others']) {
  for (const line of readFileSync(`${DIR}/ru-${f}.csv`, 'utf8').split('\n').slice(1)) {
    const [bare, accented] = line.split('\t');
    if (bare && accented && !ruAccented.has(bare)) ruAccented.set(bare, accented);
  }
}
const RU_OVERRIDES = {
  'волосы': "во'лосы", 'носки': "носки'", 'домашнее': "дома'шнее", 'наш': 'наш',
  'свидания': "свида'ния", 'люди': "лю'ди", 'рождения': "рожде'ния",
  'новости': "но'вости", 'электронная': "электро'нная", 'головная': "головна'я",
  'авокадо': "авока'до", 'перчатки': "перча'тки", 'сапоги': "сапоги'",
  'украшения': "украше'ния", 'зубная': "зубна'я", 'сломанный': "сло'манный",
  'пожарная': "пожа'рная", 'ноги': "ноги'", 'может': "мо'жет", 'умные': "у'мные",
  'вайфай': "вайфа'й", 'соцсети': "соцсе'ти", 'пользователя': "по'льзователя",
  'инвалидная': "инвали'дная", 'витамины': "витами'ны",
  'солнцезащитный': "солнцезащи'тный", 'первая': "пе'рвая", 'слова': "слова'",
  'окружающая': "окружа'ющая", 'маркер': "ма'ркер",
};
const RU_VOWELS = 'аеёиоуыэюя';
function ruLetters(word) {
  const accented = RU_OVERRIDES[word] || ruAccented.get(word) || ruAccented.get(word.replace(/ё/g, 'е'));
  if (!accented) throw new Error(`no Russian accented form for "${word}"`);
  const letters = [];
  for (const ch of accented) {
    if (ch === "'") { if (letters.length) letters[letters.length - 1].stressed = true; }
    else letters.push({ ch, stressed: ch === 'ё' });
  }
  if (!letters.some((l) => l.stressed)) {
    const vowels = letters.filter((l) => RU_VOWELS.includes(l.ch));
    if (vowels.length === 1) vowels[0].stressed = true;
  }
  return letters;
}
const RU_C_HE = { 'б': 'בּ', 'в': 'ו', 'г': 'ג', 'д': 'ד', 'ж': 'ז׳', 'з': 'ז', 'к': 'ק', 'л': 'ל', 'м': 'מ', 'н': 'נ', 'п': 'פּ', 'р': 'ר', 'с': 'ס', 'т': 'ט', 'ф': 'פ', 'х': 'ח', 'ц': 'צ', 'ч': 'צ׳', 'ш': 'שׁ', 'щ': 'שׁ' };
function ruToHebrew(word) {
  if (word === 'сегодня') return 'סִיבוֹדְנְיַה';
  if (word === 'его') return 'יִבוֹ';
  const items = [];
  const letters = ruLetters(word);
  letters.forEach(({ ch, stressed }, i) => {
    const prevIsConsonant = i > 0 && !RU_VOWELS.includes(letters[i - 1].ch) && letters[i - 1].ch !== 'й';
    if (RU_C_HE[ch]) items.push(C(RU_C_HE[ch]));
    else if (ch === 'й') items.push(C('י'));
    else if (ch === 'ь' || ch === 'ъ') { /* softness only */ }
    else if (ch === 'а') items.push(V('a'));
    else if (ch === 'о') items.push(V(stressed ? 'o' : 'a')); // vowel reduction
    else if (ch === 'у') items.push(V('u'));
    else if (ch === 'ы') items.push(V('i'));
    else if (ch === 'э') items.push(V('e'));
    else if (ch === 'и') items.push(V('i'));
    else if (ch === 'е') {
      const isFinal = i === letters.length - 1;
      if (stressed || isFinal || !prevIsConsonant) {
        items.push(GLIDE);
        items.push(V(stressed || isFinal ? 'e' : 'i'));
      } else items.push(V('i')); // unstressed е after consonant ~ i
    } else if (ch === 'ё') { items.push(GLIDE); items.push(V('o')); }
    else if (ch === 'ю') { items.push(GLIDE); items.push(V('u')); }
    else if (ch === 'я') {
      items.push(GLIDE);
      items.push(V(!stressed && prevIsConsonant && i !== letters.length - 1 ? 'i' : 'a'));
    }
  });
  return renderHebrew(items);
}
const RU_C_LAT = { 'б': 'b', 'в': 'v', 'г': 'g', 'д': 'd', 'ж': 'zh', 'з': 'z', 'к': 'k', 'л': 'l', 'м': 'm', 'н': 'n', 'п': 'p', 'р': 'r', 'с': 's', 'т': 't', 'ф': 'f', 'х': 'kh', 'ц': 'ts', 'ч': 'ch', 'ш': 'sh', 'щ': 'shch' };
function ruToLatin(word) {
  if (word === 'сегодня') return 'sivódnya';
  if (word === 'его') return 'yivó';
  let out = '';
  const letters = ruLetters(word);
  letters.forEach(({ ch, stressed }, i) => {
    const prevIsConsonant = i > 0 && !RU_VOWELS.includes(letters[i - 1].ch) && letters[i - 1].ch !== 'й';
    const mark = stressed ? ACUTE : '';
    if (RU_C_LAT[ch]) out += RU_C_LAT[ch];
    else if (ch === 'й') out += 'y';
    else if (ch === 'ь') out += "'";
    else if (ch === 'ъ') out += '"';
    else if (ch === 'а') out += 'a' + mark;
    else if (ch === 'о') out += (stressed ? 'o' : 'a') + mark;
    else if (ch === 'у') out += 'u' + mark;
    else if (ch === 'ы') out += 'y' + mark;
    else if (ch === 'э') out += 'e' + mark;
    else if (ch === 'и') out += 'i' + mark;
    else if (ch === 'е') out += (stressed || i === letters.length - 1 ? 'ye' : 'i') + mark;
    else if (ch === 'ё') out += 'yo' + mark;
    else if (ch === 'ю') out += 'yu' + mark;
    else if (ch === 'я') out += (!stressed && prevIsConsonant && i !== letters.length - 1 ? 'i' : 'ya') + mark;
  });
  return out;
}

// ---------- Hebrew (niqqud) ----------
const HE_C_LAT = { 'ג': 'g', 'ד': 'd', 'ז': 'z', 'ט': 't', 'ל': 'l', 'מ': 'm', 'ם': 'm', 'נ': 'n', 'ן': 'n', 'ס': 's', 'ק': 'k', 'ר': 'r', 'ת': 't' };
const HE_C_RU = { 'ג': 'г', 'ד': 'д', 'ז': 'з', 'ט': 'т', 'ל': 'л', 'מ': 'м', 'ם': 'м', 'נ': 'н', 'ן': 'н', 'ס': 'с', 'ק': 'к', 'ר': 'р', 'ת': 'т' };
const HE_VOWEL = { 'ַ': 'a', 'ָ': 'a', 'ֶ': 'e', 'ֵ': 'e', 'ִ': 'i', 'ֹ': 'o', 'ֻ': 'u', 'ֲ': 'a', 'ֱ': 'e', 'ֳ': 'o' };
function hebrewTo(word, script) {
  const lat = script === 'lat';
  const chars = [...word];
  let out = '';
  for (let i = 0; i < chars.length; i++) {
    const ch = chars[i];
    const marks = [];
    while (i + 1 < chars.length && /[\u05B0-\u05C7]/.test(chars[i + 1])) marks.push(chars[++i]);
    const dagesh = marks.includes('ּ');
    const vowelMark = marks.find((m) => HE_VOWEL[m]);
    const shva = marks.includes('ְ');
    const isLast = i === chars.length - 1;
    let consonant = '';
    if (HE_C_LAT[ch]) consonant = lat ? HE_C_LAT[ch] : HE_C_RU[ch];
    else if (ch === 'ב') consonant = dagesh ? (lat ? 'b' : 'б') : (lat ? 'v' : 'в');
    else if (ch === 'כ' || ch === 'ך') consonant = dagesh ? (lat ? 'k' : 'к') : (lat ? 'kh' : 'х');
    else if (ch === 'פ' || ch === 'ף') consonant = dagesh ? (lat ? 'p' : 'п') : (lat ? 'f' : 'ф');
    else if (ch === 'צ' || ch === 'ץ') consonant = lat ? 'ts' : 'ц';
    else if (ch === 'ח') consonant = lat ? 'kh' : 'х';
    else if (ch === 'ש') consonant = marks.includes('ׂ') ? (lat ? 's' : 'с') : (lat ? 'sh' : 'ш');
    else if (ch === 'ה') consonant = dagesh ? (lat ? 'h' : 'х') : (isLast && !vowelMark ? '' : (lat ? 'h' : 'х'));
    else if (ch === 'ע' || ch === 'א') consonant = '';
    else if (ch === 'ו') {
      if (marks.includes('ֹ')) { out += lat ? 'o' : 'о'; continue; }
      if (dagesh) { out += lat ? 'u' : 'у'; continue; }
      consonant = lat ? 'v' : 'в';
    } else if (ch === 'י') {
      // Mater lectionis after hiriq/tsere: silent.
      const prevMarks = [];
      let j = i - 1;
      while (j >= 0 && /[\u05B0-\u05C7]/.test(chars[j])) prevMarks.push(chars[j--]);
      if (!vowelMark && !shva && (prevMarks.includes('ִ') || prevMarks.includes('ֵ'))) continue;
      consonant = lat ? 'y' : 'й';
    }
    // Patach furtivum: final חַ / הַּ / עַ is pronounced a + consonant.
    if (isLast && vowelMark === 'ַ' && ['ח', 'ה', 'ע'].includes(ch) && out) {
      out += (lat ? 'a' : 'а') + consonant;
      continue;
    }
    out += consonant;
    if (vowelMark) {
      const v = HE_VOWEL[vowelMark];
      out += lat ? v : { a: 'а', e: 'э', i: 'и', o: 'о', u: 'у' }[v];
    } else if (shva && out === consonant && consonant) {
      out += lat ? 'e' : 'э'; // vocal shva at word start
    }
  }
  return out;
}

// ---------- Assemble ----------
function wordsOf(text, lang) {
  if (lang === 'fr') {
    // Keep elisions (l'école, s'asseoir) as one token; split the rest.
    return text.toLowerCase().split(/\s+/).filter(Boolean)
      .flatMap((t) => {
        const parts = t.split('-').filter(Boolean);
        // l'e-mail: keep the elision attached to the hyphenated word.
        return parts.length > 1 && parts[0].includes("'")
          ? [parts.join('-')] : parts;
      });
  }
  return text.toLowerCase().replace(/[^a-zа-яё\s'-]/gi, '').split(/[\s-]+/).filter(Boolean);
}
const convert = {
  en: { he: enToHebrew, ru: enToCyrillic, lat: enToLatin },
  fr: { he: frToHebrew, ru: frToCyrillic, lat: frToLatin },
  ru: { he: ruToHebrew, lat: ruToLatin },
  he: { lat: (w) => hebrewTo(w, 'lat'), ru: (w) => hebrewTo(w, 'ru') },
};
const pron = CONCEPTS.map((c) => {
  const entry = {};
  for (const [lang, scripts] of Object.entries(convert)) {
    entry[lang] = {};
    const tokens = lang === 'he'
      ? c.t.he.split(/[\s-]+/).filter(Boolean)
      : wordsOf(c.t[lang], lang);
    for (const [script, fn] of Object.entries(scripts)) {
      entry[lang][script] = tokens.map((t) => fn(t)).join(' ');
    }
  }
  return entry;
});

const header = `// Pronunciation respellings for every concept, aligned with CONCEPTS order.
// pron[i][target][script]: how the target word sounds, written in the
// learner's script (he = Hebrew with niqqud, lat = Latin, ru = Cyrillic).
// Latin respellings follow the other Latin language's reading habits:
// English words are respelled for French readers, French for English.
// Generated by tools/build-pronunciations.mjs from CMUdict, ipa-dict and
// Badestrand's Russian dictionary; do not edit by hand.
export const PRON = `;
writeFileSync(new URL('../public/data/pronunciations.js', import.meta.url),
  header + JSON.stringify(pron, null, 1) + ';\n');
console.log(`wrote ${pron.length} pronunciation entries`);
for (const id of ['mother', 'dog', 'cat', 'water', 'school', 'thank-you', 'book', 'fish', 'woman', 'street', 'milk']) {
  const i = CONCEPTS.findIndex((c) => c.id === id);
  console.log(id, JSON.stringify(CONCEPTS[i].t), JSON.stringify(pron[i]));
}
