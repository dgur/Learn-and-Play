// Adds French to the concept dictionary: word translations, category
// names, sentences, alphabet. Run once: node tools/add-french.mjs
import fs from 'node:fs';
import { CONCEPTS } from '../public/data/concepts.js';
import { CATEGORIES } from '../public/data/categories.js';
import { SENTENCES } from '../public/data/sentences.js';
import { ALPHABETS } from '../public/data/alphabets.js';

// One line per stage, 10 words, matching the English concept order.
const FR_WORDS = `
la mère|le père|le frère|la sœur|le bébé|la famille|le fils|la fille|le grand-père|la grand-mère
le chien|le chat|l'oiseau|le poisson|le cheval|la vache|le mouton|la poule|le lapin|la souris
rouge|bleu|vert|jaune|blanc|noir|orange|rose|violet|marron
un|deux|trois|quatre|cinq|six|sept|huit|neuf|dix
la tête|la main|l'œil|l'oreille|le nez|la bouche|la dent|les cheveux|la jambe|le doigt
le pain|l'eau|le lait|l'œuf|la pomme|la banane|le riz|la viande|le fromage|le sucre
le sel|le beurre|le gâteau|le biscuit|la soupe|la salade|le jus|le café|le thé|la glace
la maison|la porte|la fenêtre|la chambre|la cuisine|le lit|la table|la chaise|le sol|le mur
la chemise|le pantalon|les chaussures|le chapeau|la robe|le manteau|les chaussettes|le sac|les lunettes|la montre
le livre|le stylo|le crayon|le papier|l'école|le professeur|l'élève|la classe|la leçon|les devoirs
je|tu|il|elle|nous|ils|ce|mon|ton|notre
sur|sous|dans|à|vers|de|avec|pour|à propos de|sans
le soleil|la lune|l'étoile|le ciel|l'arbre|la fleur|la pluie|la neige|le vent|la mer
la rivière|la montagne|la forêt|le jardin|l'herbe|la pierre|le sable|le feu|le nuage|la terre
manger|boire|dormir|marcher|courir|sauter|s'asseoir|se lever|lire|écrire
parler|écouter|voir|penser|jouer|chanter|danser|dessiner|cuisiner|nettoyer
ouvrir|fermer|donner|prendre|acheter|vendre|aider|apprendre|enseigner|travailler
voler|nager|conduire|pleurer|rire|sourire|aimer|vouloir|savoir|sentir
grand|petit|long|court|haut|nouveau|vieux|bon|mauvais|heureux
triste|rapide|lent|chaud|froid|fort|faible|facile|difficile|beau
laid|propre|sale|plein|vide|riche|pauvre|épais|mince|jeune
le jour|la nuit|le matin|le soir|aujourd'hui|demain|hier|la semaine|le mois|l'année
dimanche|lundi|mardi|mercredi|jeudi|vendredi|samedi|l'heure|la minute|la seconde
la ville|la rue|le parc|le magasin|l'hôpital|le restaurant|l'aéroport|la plage|la bibliothèque|le musée
la voiture|le bus|le train|l'avion|le vélo|le bateau|la route|le pont|le billet|la carte
le temps|la tempête|l'arc-en-ciel|le glaçon|le brouillard|le tonnerre|l'éclair|le printemps|l'été|l'automne
l'hiver|doux|frais|sec|mouillé|ensoleillé|nuageux|pluvieux|neigeux|venteux
la tomate|la pomme de terre|la carotte|l'oignon|le concombre|le raisin|la fraise|la pastèque|le citron|la pêche
le lion|l'éléphant|le singe|l'ours|le serpent|la grenouille|la tortue|le papillon|la fourmi|l'abeille
en colère|effrayé|fatigué|affamé|assoiffé|surpris|excité|fier|jaloux|courageux
`.trim().split('\n');
FR_WORDS.push(...`
le visage|le cou|l'épaule|le bras|le dos|le ventre|le genou|le cœur|le sang|la peau
en haut|en bas|à gauche|à droite|dedans|dehors|près|loin|entre|derrière
quoi|qui|où|quand|pourquoi|comment|oui|non|s'il vous plaît|merci
bonjour|au revoir|pardon|l'ami|le nom|le garçon|la fille|l'homme|la femme|les gens
la lampe|le miroir|la clé|l'horloge|le téléphone|l'ordinateur|la télévision|la radio|l'appareil photo|l'image
l'assiette|la tasse|la cuillère|la fourchette|le couteau|la bouteille|le bol|la casserole|le réfrigérateur|le four
pousser|tirer|porter|jeter|attraper|casser|réparer|construire|couper|laver
porter|mettre|trouver|perdre|attendre|envoyer|appeler|répondre|demander|dire
le bois|le métal|le verre|le plastique|le coton|l'or|l'argent|le diamant|l'huile|le savon
le médecin|l'infirmière|le policier|le pompier|le chauffeur|le fermier|le pilote|le soldat|l'artiste|le chanteur
l'acteur|l'écrivain|le scientifique|l'ingénieur|l'avocat|le dentiste|le boulanger|le serveur|le roi|la reine
le ballon|le jeu|l'équipe|le gagnant|le but|la course|la natation|le football|le basket|le tennis
la musique|la chanson|le piano|la guitare|le tambour|la couleur|la peinture|l'histoire|le poème|le film
vingt|trente|quarante|cinquante|cent|mille|premier|dernier|la moitié|zéro
le cercle|le carré|le triangle|la ligne|le point|le côté|le coin|le nombre|la lettre|le mot
la chose|l'endroit|le temps|l'argent|le prix|le cadeau|la fête|l'anniversaire|le jour férié|les vacances
le pays|le drapeau|la langue|le monde|le roi|la guerre|la paix|les nouvelles|le gouvernement|la loi
internet|l'e-mail|le site web|le mot de passe|l'écran|le clavier|l'imprimante|le robot|la batterie|le bouton
le médicament|la douleur|la fièvre|la toux|le mal de tête|le pansement|en bonne santé|malade|l'exercice|le repos
la boîte|le panier|le seau|le sac|le morceau|la paire|le groupe|beaucoup|un peu|assez
doux|acide|épicé|frais|mou|fort|calme|brillant|sombre|lourd
léger|sûr|dangereux|important|possible|vrai|faux|pareil|différent|prêt
le pingouin|la baleine|le dauphin|le requin|la pieuvre|le perroquet|l'aigle|le loup|le cerf|le renard
la girafe|le zèbre|le chameau|l'hippopotame|le crocodile|le gorille|le hibou|l'araignée|l'escargot|le ver
la mangue|l'ananas|la cerise|la noix de coco|la poire|l'avocat|le maïs|le poivre|l'ail|la laitue
le champignon|le haricot|le petit pois|l'olive|la noix|le miel|la farine|le chocolat|la pizza|le sandwich
le petit-déjeuner|le déjeuner|le dîner|le goûter|la recette|le goût|l'odeur|affamé|délicieux|le menu
la chambre à coucher|la salle de bain|le salon|le toit|l'escalier|le balcon|la clôture|le garage|le tapis|le rideau
la serviette|la couverture|l'oreiller|la douche|l'évier|les toilettes|l'étagère|le tiroir|l'armoire|le canapé
le parapluie|la ceinture|l'écharpe|les gants|les bottes|l'uniforme|la poche|le bouton|la fermeture éclair|les bijoux
`.trim().split('\n'));
FR_WORDS.push(...`
la bague|le collier|la couronne|la brosse|le peigne|la brosse à dents|le dentifrice|le shampooing|les ciseaux|l'aiguille
l'examen|la question|la réponse|l'erreur|la note|le dictionnaire|la phrase|la page|le chapitre|la bibliothèque
la science|les mathématiques|l'histoire|la géographie|l'art|le sport|la récréation|le directeur|le tableau|la craie
le lac|l'île|le désert|la jungle|la vallée|la grotte|le volcan|l'océan|la cascade|le champ
la plante|la feuille|la branche|la racine|la graine|la terre|l'étang|le nid|la vague|le coucher de soleil
grimper|crier|chuchoter|se cacher|chercher|choisir|compter|mesurer|peindre|planter
creuser|remplir|verser|mélanger|goûter|toucher|sentir|entendre|se réveiller|s'endormir
se souvenir|oublier|comprendre|expliquer|promettre|croire|être d'accord|décider|essayer|réussir
échouer|commencer|finir|continuer|arrêter|revenir|arriver|partir|entrer|sortir
large|étroit|profond|peu profond|rond|droit|pointu|lisse|rugueux|plat
desserré|serré|mouillé|gelé|cru|mûr|pourri|entier|cassé|correct
faux|poli|impoli|gentil|cruel|honnête|intelligent|bête|sérieux|drôle
occupé|libre|seul|ensemble|tôt|tard|bruyant|silencieux|vivant|mort
le village|la ville|le marché|la banque|la poste|la pharmacie|le commissariat|la caserne de pompiers|le zoo|l'aire de jeux
le théâtre|le cinéma|l'hôtel|l'église|la mosquée|la synagogue|l'usine|le bureau|le supermarché|la boulangerie
l'hélicoptère|la moto|le camion|l'ambulance|le taxi|le métro|le navire|la fusée|la roue|le moteur
le siège|le rétroviseur|le carburant|la circulation|l'accident|le panneau|le passage piéton|le feu de circulation|le parking|la vitesse
le degré|la température|l'inondation|le tremblement de terre|la sécheresse|le lever du soleil|le coucher de soleil|l'ombre|la brise|l'humidité
timide|confiant|solitaire|joyeux|nerveux|calme|confus|curieux|reconnaissant|inquiet
la langue|la lèvre|le menton|le front|la joue|le coude|le poignet|la cheville|l'orteil|l'os
le muscle|le cerveau|le poumon|l'estomac|le foie|la larme|le souffle|la voix|le sourire|le rêve
au-dessus|en dessous|à travers|par|autour|vers|contre|le long de|parmi|sauf
toujours|jamais|parfois|souvent|d'habitude|déjà|encore|bientôt|soudainement|lentement
rapidement|avec soin|fortement|doucement|joyeusement|bien|mal|peut-être|vraiment|très
le voisin|l'étranger|l'invité|le couple|l'enfant|l'adulte|l'adolescent|l'oncle|la tante|le cousin
le mari|la femme|le mariage|l'anniversaire|l'enterrement|la cérémonie|l'invitation|la célébration|la surprise|la tradition
l'appareil photo|le chargeur|les écouteurs|le haut-parleur|la montre connectée|le wifi|l'application|le message|télécharger|rechercher
la vidéo|la photo|les réseaux sociaux|le nom d'utilisateur|le fichier|le dossier|mettre à jour|supprimer|partager|copier
l'injection|le comprimé|l'allergie|la blessure|le plâtre|le fauteuil roulant|l'ambulance|l'opération|la guérison|le symptôme
les vitamines|le régime|le poids|la taille|la force|l'énergie|le sommeil|l'hygiène|la crème solaire|les premiers secours
la valise|le sac à dos|le portefeuille|l'enveloppe|le timbre|le colis|la corde|la chaîne|le cadenas|le ruban adhésif
amer|salé|croquant|lisse|collant|sec|gras|savoureux|fade|juteux
minuscule|énorme|ordinaire|spécial|étrange|célèbre|secret|ancien|moderne|préféré
le clown|le magicien|le pirate|le chevalier|la princesse|le prince|le dragon|la fée|le géant|le monstre
la planète|l'espace|l'astronaute|le satellite|le télescope|la gravité|l'extraterrestre|la comète|la galaxie|l'univers
le football|le volley-ball|le baseball|le ski|le surf|la boxe|la lutte|la gymnastique|le tir à l'arc|le trophée
le violon|la flûte|la trompette|la harpe|l'orchestre|le concert|le rythme|la mélodie|les paroles|le microphone
le passeport|le touriste|le vol|les bagages|l'hôtel|la réservation|le souvenir|le guide|l'aventure|le voyage
recycler|la pollution|la nature|la forêt|protéger|l'environnement|les déchets|l'énergie|solaire|la planète
multiplier|diviser|additionner|soustraire|égal|plus|moins|double|pour cent|total
la peinture|l'argile|la colle|le papier|le crayon de couleur|le marqueur|la règle|la gomme|l'autocollant|le dessin
le respect|la liberté|la paix|la justice|l'espoir|la vérité|la sagesse|la patience|le courage|l'amitié
`.trim().split('\n'));

const FR_CATEGORIES = ['Famille','Animaux','Couleurs','Nombres','Corps','Nourriture','Plus de nourriture','Maison','Vêtements','École','Pronoms','Prépositions','Nature','Plus de nature','Actions','Actions','Actions','Actions','Adjectifs','Adjectifs','Adjectifs','Temps','Jours','Lieux','Transport','Météo','Saisons','Légumes et fruits','Animaux sauvages','Sentiments','Corps 2','Directions','Questions','Gens','Maison 2','Cuisine','Actions','Actions','Matériaux','Métiers','Plus de métiers','Sport','Musique','Nombres 2','Formes','Divers','Monde','Technologie','Santé','Objets','Goûts','Adjectifs : fin','Animaux marins','Animaux de safari','Fruits 2','Légumes 2','Repas','Pièces','Maison 3','Accessoires','Soin du corps','École 2','Matières scolaires','Paysage','Plantes','Actions 7','Actions 8','Actions 9','Actions 10','Adjectifs 4','Adjectifs 5','Adjectifs 6','Adjectifs 7','Lieux 2','Lieux 3','Véhicules 2','Circulation','Météo 2','Sentiments 2','Corps 3','Corps 4','Prépositions','Adverbes de temps','Manière','Famille 2','Événements','Technologie 2','Médias','Santé 2','Santé 3','Objets','Goûts 2','Adjectifs 8','Personnages','Espace','Sport 2','Instruments','Voyages','Environnement','Mathématiques','Création','Valeurs'];

const FR_SENTENCES = [
  'Papa et maman', 'Un chat noir', 'Un chien marron', 'Cinq pommes rouges',
  'Deux yeux bleus', 'Du pain et du fromage', 'Du lait froid', 'Une grande maison',
  'La porte est blanche', 'Une chemise rouge', 'Des chaussures neuves', 'Trois livres',
  'Une soupe chaude', 'Un lapin blanc', 'Une petite souris',
  'Le soleil est chaud', 'Les poissons nagent dans la mer', 'Un grand arbre',
  'Le bébé dort', 'Je mange du pain', "Je bois de l'eau", "L'oiseau peut voler",
  'Le chien est heureux', 'Une belle fleur', 'Je lis un livre', 'Une pluie froide',
  'Le chat est assis sur la chaise', 'Bonjour', 'La montagne est haute', 'Ouvre la porte',
  'La chambre est propre', 'Le sac est plein', "Aujourd'hui, c'est lundi",
  'Demain est un nouveau jour', 'La ville est grande', 'Nous allons au parc',
  'Le train est rapide', "J'ai un billet", 'Le temps est ensoleillé',
  "L'hiver est froid", 'Je mange une tomate rouge', 'Le lion est fort',
  'Le papillon est beau', "J'ai faim et soif", 'Le garçon est courageux',
  'Mon cœur est fort', 'Le chat est derrière la porte', 'Où est mon ami ?',
  'Merci, mon ami', 'La lampe est sur la table', 'Je vois une image',
  'La tasse est dans la cuisine', "Donne-moi une cuillère, s'il te plaît",
  'Je me lave les mains', 'Nous construisons une maison',
  'Je porte une chemise bleue', 'Je ne trouve pas ma clé', "L'or est jaune",
  'Le médecin aide les gens', 'Le fermier travaille dans le jardin',
  "L'écrivain écrit une histoire", 'Le roi et la reine',
  'Notre équipe est la gagnante', 'Je joue au football avec des amis',
  'Elle chante une chanson', 'Le piano est grand', 'Cent étoiles',
  'Je dessine un cercle', 'Joyeux anniversaire !', 'Nous sommes en vacances',
  'Notre drapeau est bleu et blanc', "Le robot est sur l'écran",
  "J'ai besoin de médicaments", "J'ai mal à la tête",
  'Il y a beaucoup d’étoiles dans le ciel',
];

// French alphabet: letter, example word (fr/en/he/ru), letter name (fr/en/he/ru).
const FR_ALPHABET = [
  ['A', 'a', '🐝', ['abeille', 'bee', 'דְּבוֹרָה', 'пчела']],
  ['B', 'b', '🎈', ['ballon', 'balloon', 'בָּלוֹן', 'шарик']],
  ['C', 'c', '🐈', ['chat', 'cat', 'חָתוּל', 'кошка']],
  ['D', 'd', '🐕', ['chien', 'dog', 'כֶּלֶב', 'собака']],
  ['E', 'e', '🐘', ['éléphant', 'elephant', 'פִּיל', 'слон']],
  ['F', 'f', '🌸', ['fleur', 'flower', 'פֶּרַח', 'цветок']],
  ['G', 'g', '🦒', ['girafe', 'giraffe', 'גִּירָפָה', 'жираф']],
  ['H', 'h', '🦉', ['hibou', 'owl', 'יַנְשׁוּף', 'сова']],
  ['I', 'i', '🏝️', ['île', 'island', 'אִי', 'остров']],
  ['J', 'j', '🌻', ['jardin', 'garden', 'גִּנָּה', 'сад']],
  ['K', 'k', '🦘', ['kangourou', 'kangaroo', 'קֶנְגּוּרוּ', 'кенгуру']],
  ['L', 'l', '🦁', ['lion', 'lion', 'אַרְיֵה', 'лев']],
  ['M', 'm', '🏠', ['maison', 'house', 'בַּיִת', 'дом']],
  ['N', 'n', '☁️', ['nuage', 'cloud', 'עָנָן', 'облако']],
  ['O', 'o', '🐦', ['oiseau', 'bird', 'צִפּוֹר', 'птица']],
  ['P', 'p', '🍎', ['pomme', 'apple', 'תַּפּוּחַ', 'яблоко']],
  ['Q', 'q', '4️⃣', ['quatre', 'four', 'אַרְבָּעָה', 'четыре']],
  ['R', 'r', '🦊', ['renard', 'fox', 'שׁוּעָל', 'лиса']],
  ['S', 's', '☀️', ['soleil', 'sun', 'שֶׁמֶשׁ', 'солнце']],
  ['T', 't', '🐢', ['tortue', 'turtle', 'צָב', 'черепаха']],
  ['U', 'u', '1️⃣', ['un', 'one', 'אֶחָד', 'один']],
  ['V', 'v', '🐄', ['vache', 'cow', 'פָּרָה', 'корова']],
  ['W', 'w', '🚃', ['wagon', 'wagon', 'קָרוֹן', 'вагон']],
  ['X', 'x', '🎵', ['xylophone', 'xylophone', 'קְסִילוֹפוֹן', 'ксилофон']],
  ['Y', 'y', '👀', ['yeux', 'eyes', 'עֵינַיִם', 'глаза']],
  ['Z', 'z', '🦓', ['zèbre', 'zebra', 'זֶבְּרָה', 'зебра']],
];
const FR_LETTER_NAMES = {
  fr: ['a', 'bé', 'cé', 'dé', 'e', 'effe', 'gé', 'ache', 'i', 'ji', 'ka', 'elle', 'emme', 'enne', 'o', 'pé', 'qu', 'erre', 'esse', 'té', 'u', 'vé', 'double vé', 'ixe', 'i grec', 'zède'],
  en: ['a', 'be', 'ce', 'de', 'e', 'ef', 'ge', 'ache', 'i', 'ji', 'ka', 'el', 'em', 'en', 'o', 'pe', 'qu', 'er', 'es', 'te', 'u', 've', 'double ve', 'ix', 'y', 'zed'],
  he: ['אָה', 'בֵּה', 'סֵה', 'דֵה', 'אֶה', 'אֵף', 'זֵ׳ה', 'אָשׁ', 'אִי', 'זִ׳י', 'קָה', 'אֶל', 'אֶם', 'אֶן', 'אוֹ', 'פֵּה', 'קוּ', 'אֵר', 'אֶס', 'טֵה', 'אוּי', 'וֵה', 'דוּבְּל וֵה', 'אִיקְס', 'אִי גְּרֶק', 'זֶד'],
  ru: ['а', 'бэ', 'сэ', 'дэ', 'ё', 'эф', 'жэ', 'аш', 'и', 'жи', 'ка', 'эль', 'эм', 'эн', 'о', 'пэ', 'кю', 'эр', 'эс', 'тэ', 'ю', 'вэ', 'дубль-вэ', 'икс', 'игрек', 'зэд'],
};

// --- Apply ---
const words = FR_WORDS.flatMap((line) => line.split('|'));
if (FR_WORDS.length !== 102 || words.length !== CONCEPTS.length) {
  throw new Error(`expected 102 stages / ${CONCEPTS.length} words, got ${FR_WORDS.length} / ${words.length}`);
}
FR_WORDS.forEach((line, i) => {
  if (line.split('|').length !== 10) throw new Error(`stage ${i + 1} does not have 10 words`);
});
if (FR_CATEGORIES.length !== CATEGORIES.length) throw new Error('category count mismatch');
if (FR_SENTENCES.length !== SENTENCES.length) throw new Error('sentence count mismatch');

CONCEPTS.forEach((c, i) => { c.t.fr = words[i]; });
CATEGORIES.forEach((c, i) => { c.t.fr = FR_CATEGORIES[i]; });
SENTENCES.forEach((s, i) => { s.t.fr = FR_SENTENCES[i]; });
ALPHABETS.fr = FR_ALPHABET.map(([upper, lower, em, ex], i) => ({
  upper, lower, em,
  name: {
    fr: FR_LETTER_NAMES.fr[i], en: FR_LETTER_NAMES.en[i],
    he: FR_LETTER_NAMES.he[i], ru: FR_LETTER_NAMES.ru[i],
  },
  example: { fr: ex[0], en: ex[1], he: ex[2], ru: ex[3] },
}));
// Existing alphabets gain French letter names and example translations.
const NAME_FR = {
  en: ['a', 'bi', 'si', 'di', 'i', 'ef', 'dji', 'eitch', 'aï', 'djéï', 'kéï', 'el', 'em', 'en', 'o', 'pi', 'kiou', 'ar', 'es', 'ti', 'you', 'vi', 'double-you', 'ex', 'ouaï', 'zed'],
  he: ['alef', 'bet', 'guimel', 'dalet', 'hé', 'vav', 'zaïn', 'het', 'tet', 'yod', 'kaf', 'lamed', 'mem', 'noun', 'samekh', 'aïn', 'pé', 'tsadi', 'kof', 'rech', 'chine', 'tav'],
  ru: ['a', 'bé', 'vé', 'gué', 'dé', 'ié', 'io', 'jé', 'zé', 'i', 'i court', 'ka', 'el', 'em', 'en', 'o', 'pé', 'er', 'es', 'té', 'ou', 'ef', 'kha', 'tsé', 'tché', 'cha', 'chtcha', 'signe dur', 'y', 'signe mou', 'é', 'iou', 'ia'],
};
for (const [code, names] of Object.entries(NAME_FR)) {
  ALPHABETS[code].forEach((a, i) => {
    a.name.fr = names[i];
    const concept = CONCEPTS.find((c) => c.t[code].toLowerCase() === a.example[code].toLowerCase());
    a.example.fr = concept ? concept.t.fr : a.example.en;
  });
}

function write(path, header, exportName, value) {
  fs.writeFileSync(path, `${header}\nexport const ${exportName} = ${JSON.stringify(value, null, 1)};\n`);
  console.log('wrote', path);
}
write('public/data/concepts.js',
  '// Concept dictionary: one entry per word concept, in stage order\n' +
  '// (10 concepts per stage). t = translation per language code.\n' +
  '// Adding a language = adding a translation to every concept.',
  'CONCEPTS', CONCEPTS);
write('public/data/categories.js',
  '// Stage categories, in stage order. t = category name per language code.',
  'CATEGORIES', CATEGORIES);
write('public/data/sentences.js',
  '// Sentence concepts. page = stage page (0 = stages 1-10, 1 = 11-20, ...).\n' +
  '// Quiz distractors are other sentences from the same page, generated at runtime.',
  'SENTENCES', SENTENCES);
write('public/data/alphabets.js',
  '// Alphabet per target language: letter, its name in each language,\n' +
  '// and an example word translated into each language.',
  'ALPHABETS', ALPHABETS);
