// One-time migration: converts the three per-pair data files in
// public/lang-data/ into the generic concept dictionary in public/data/.
// Kept for reproducibility; the generated files are the source of truth now.
// Run: node tools/migrate-to-concepts.mjs
import fs from 'node:fs';
import { LANG as english } from '../public/lang-data/english.js';
import { LANG as hebrew } from '../public/lang-data/hebrew.js';
import { LANG as russian } from '../public/lang-data/russian.js';

const slug = (s) => s.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'word';

// --- Concepts: same order as the stages, one translation per language ---
const seen = new Map();
const concepts = english.words.map((w, i) => {
  const base = slug(w.foreign);
  const n = (seen.get(base) || 0) + 1;
  seen.set(base, n);
  return {
    id: n === 1 ? base : `${base}-${n}`,
    em: w.em,
    t: { en: w.foreign, he: w.native, ru: russian.words[i].foreign },
  };
});
// Cross-check the three files really are parallel.
concepts.forEach((c, i) => {
  if (hebrew.words[i].foreign !== c.t.he || hebrew.words[i].native !== c.t.en) {
    throw new Error(`concept ${i} (${c.id}) is not parallel in hebrew.js`);
  }
  if (russian.words[i].native !== c.t.he) {
    throw new Error(`concept ${i} (${c.id}) is not parallel in russian.js`);
  }
});

// --- Categories ---
const CATEGORY_RU = ['Семья','Животные','Цвета','Числа','Тело','Еда','Ещё еда','Дом','Одежда','Школа','Местоимения','Предлоги','Природа','Ещё природа','Действия','Действия','Действия','Действия','Прилагательные','Прилагательные','Прилагательные','Время','Дни','Места','Транспорт','Погода','Времена года','Овощи и фрукты','Дикие животные','Чувства','Тело 2','Направления','Вопросы','Люди','Дом 2','Кухня','Действия','Действия','Материалы','Профессии','Ещё профессии','Спорт','Музыка','Числа 2','Фигуры','Разное','Мир','Технологии','Здоровье','Вещи','Вкусы','Прилагательные: конец','Морские животные','Животные сафари','Фрукты 2','Овощи 2','Приёмы пищи','Комнаты','Дом 3','Аксессуары','Уход за собой','Школа 2','Школьные предметы','Пейзаж','Растения','Действия 7','Действия 8','Действия 9','Действия 10','Прилагательные 4','Прилагательные 5','Прилагательные 6','Прилагательные 7','Места 2','Места 3','Транспорт 2','Движение','Погода 2','Чувства 2','Тело 3','Тело 4','Предлоги','Наречия времени','Образ действия','Семья 2','События','Технологии 2','Медиа','Здоровье 2','Здоровье 3','Предметы','Вкусы 2','Прилагательные 8','Персонажи','Космос','Спорт 2','Музыкальные инструменты','Путешествия','Окружающая среда','Математика','Творчество','Ценности'];
const splitCategory = (s) => {
  const i = s.indexOf(' ');
  return { em: s.slice(0, i), name: s.slice(i + 1) };
};
const categories = english.categories.map((c, i) => ({
  em: splitCategory(c).em,
  t: {
    he: splitCategory(c).name,
    en: splitCategory(hebrew.categories[i]).name,
    ru: CATEGORY_RU[i],
  },
}));

// --- Sentences: parallel concepts, distractors are generated at runtime
// from other sentences on the same page, so stored wrong options are dropped.
const sentences = [];
for (const page of Object.keys(english.sentences).sort((a, b) => a - b)) {
  english.sentences[page].forEach((s, i) => {
    const he = hebrew.sentences[page][i];
    const ru = russian.sentences[page][i];
    if (he.foreign !== s.native || he.native !== s.foreign || ru.native !== s.native) {
      throw new Error(`sentence page ${page} #${i} is not parallel`);
    }
    sentences.push({
      page: Number(page),
      em: s.em,
      t: { en: s.foreign, he: s.native, ru: ru.foreign },
    });
  });
}

// --- Alphabets ---
const byEn = new Map(concepts.map((c) => [c.t.en.toLowerCase(), c]));
const byHe = new Map(concepts.map((c) => [c.t.he, c]));
const byRu = new Map(concepts.map((c) => [c.t.ru.toLowerCase(), c]));
const EXAMPLE_FIXES = {
  'x-ray': { en: 'X-ray', he: 'צִילוּם רֶנְטְגֶן', ru: 'рентген' },
  'זֶבְּרָה': { en: 'zebra', he: 'זֶבְּרָה', ru: 'зебра' },
  'גְּלִידָה': { en: 'ice cream', he: 'גְּלִידָה', ru: 'мороженое' },
  'וֶרֶד': { en: 'rose', he: 'וֶרֶד', ru: 'роза' },
  'טַיָּס': { en: 'pilot', he: 'טַיָּס', ru: 'пилот' },
  'נַעַל': { en: 'shoe', he: 'נַעַל', ru: 'обувь' },
  'סוּס': { en: 'horse', he: 'סוּס', ru: 'лошадь' },
  'קוֹף': { en: 'monkey', he: 'קוֹף', ru: 'обезьяна' },
  'ежевика': { en: 'blackberry', he: 'פֶּטֶל שָׁחוֹר', ru: 'Ежевика' },
  'ёж': { en: 'hedgehog', he: 'קִפּוֹד', ru: 'Ёж' },
  'игра': { en: 'game', he: 'מִשְׂחָק', ru: 'Игра' },
  'йогурт': { en: 'yogurt', he: 'יוֹגוּרְט', ru: 'Йогурт' },
  'облако': { en: 'cloud', he: 'עָנָן', ru: 'Облако' },
  'тигр': { en: 'tiger', he: 'טִיגְרִיס', ru: 'Тигр' },
  'утка': { en: 'duck', he: 'בַּרְוָז', ru: 'Утка' },
  'фрукт': { en: 'fruit', he: 'פְּרִי', ru: 'Фрукт' },
  'часы': { en: 'clock', he: 'שָׁעוֹן', ru: 'Часы' },
  'шляпа': { en: 'hat', he: 'כּוֹבַע', ru: 'Шляпа' },
  'щётка': { en: 'brush', he: 'מִבְרֶשֶׁת', ru: 'Щётка' },
  'подъезд': { en: 'entrance', he: 'כְּנִיסָה', ru: 'Подъезд' },
  'мышь': { en: 'mouse', he: 'עַכְבָּר', ru: 'Мышь' },
  'пальто': { en: 'coat', he: 'מְעִיל', ru: 'Пальто' },
  'экран': { en: 'screen', he: 'מָסָךְ', ru: 'Экран' },
  'юла': { en: 'spinning top', he: 'סְבִיבוֹן', ru: 'Юла' },
};
function example(word, lang) {
  const key = lang === 'he' ? word : word.toLowerCase();
  const fix = EXAMPLE_FIXES[key];
  if (fix) return fix;
  const concept = (lang === 'en' ? byEn : lang === 'he' ? byHe : byRu).get(key);
  if (!concept) throw new Error(`alphabet example not found: ${word} (${lang})`);
  return { ...concept.t, [lang]: word };
}

const EN_LETTER_RU = ['эй','би','си','ди','и','эф','джи','эйч','ай','джей','кей','эл','эм','эн','оу','пи','кью','ар','эс','ти','ю','ви','дабл-ю','экс','уай','зед'];
const HE_LETTER_HE = ['אָלֶף','בֵּית','גִּימֶל','דָּלֶת','הֵא','וָו','זַיִן','חֵית','טֵית','יוֹד','כַּף','לָמֶד','מֵם','נוּן','סָמֶךְ','עַיִן','פֵּא','צַדִי','קוֹף','רֵישׁ','שִׁין','תָּו'];
const HE_LETTER_RU = ['алеф','бет','гимель','далет','хе','вав','зайн','хет','тет','йод','каф','ламед','мем','нун','самех','айн','пе','цади','коф','реш','шин','тав'];
const RU_LETTER_RU = ['а','бэ','вэ','гэ','дэ','е','ё','жэ','зэ','и','и краткое','ка','эль','эм','эн','о','пэ','эр','эс','тэ','у','эф','ха','це','че','ша','ща','твёрдый знак','ы','мягкий знак','э','ю','я'];
const RU_LETTER_EN = ['a','be','ve','ghe','de','ye','yo','zhe','ze','i','short i','ka','el','em','en','o','pe','er','es','te','u','ef','kha','tse','che','sha','shcha','hard sign','y','soft sign','e','yu','ya'];

const alphabets = {
  en: english.alphabet.map((a, i) => ({
    upper: a.upper, lower: a.lower, em: a.em,
    name: { he: a.native, en: a.upper, ru: EN_LETTER_RU[i] },
    example: example(a.word, 'en'),
  })),
  he: hebrew.alphabet.map((a, i) => ({
    upper: a.upper, lower: a.lower, em: a.em,
    name: { en: a.native, he: HE_LETTER_HE[i], ru: HE_LETTER_RU[i] },
    example: example(a.word, 'he'),
  })),
  ru: russian.alphabet.map((a, i) => ({
    upper: a.upper, lower: a.lower, em: a.em,
    name: { he: a.native, ru: RU_LETTER_RU[i], en: RU_LETTER_EN[i] },
    example: example(a.word, 'ru'),
  })),
};

function write(path, header, exportName, value) {
  fs.writeFileSync(path,
    `${header}\nexport const ${exportName} = ${JSON.stringify(value, null, 1)};\n`);
  console.log('wrote', path, Array.isArray(value) ? value.length : Object.keys(value));
}

write('public/data/concepts.js',
  '// Concept dictionary: one entry per word concept, in stage order\n' +
  '// (10 concepts per stage). t = translation per language code.\n' +
  '// Adding a language = adding a translation to every concept.',
  'CONCEPTS', concepts);
write('public/data/categories.js',
  '// Stage categories, in stage order. t = category name per language code.',
  'CATEGORIES', categories);
write('public/data/sentences.js',
  '// Sentence concepts. page = stage page (0 = stages 1-10, 1 = 11-20, ...).\n' +
  '// Quiz distractors are other sentences from the same page, generated at runtime.',
  'SENTENCES', sentences);
write('public/data/alphabets.js',
  '// Alphabet per target language: letter, its name in each language,\n' +
  '// and an example word translated into each language.',
  'ALPHABETS', alphabets);
