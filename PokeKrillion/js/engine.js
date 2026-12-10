/* ==========================================================================
   PokéKrillion — moteur du jeu
   --------------------------------------------------------------------------
   Ce fichier contient :
     1. les paliers de rareté (TIERS) et leurs points
     2. les fonctions utilitaires (normalisation du texte, aléatoire à graine…)
     3. les noms français (via data/traductions.js) avec repli sur l'anglais
     4. la fabrication des « pools » de réponses et le calcul de rareté
     5. la liste de tous les modèles de questions (templates)
     6. la sélection des 7 questions d'une partie
     7. le jugement des réponses du joueur

   Les données viennent de data/pokedata.js (construit depuis PokéAPI)
   et de js/curated.js (questions « lore » écrites à la main).
   ========================================================================== */
(function () {
  "use strict";

  const DATA = window.POKEDATA;
  const FR = window.FR || {};   // tables de traduction (peuvent être incomplètes)


  /* ==========================================================================
     1. PALIERS DE RARETÉ
     ========================================================================== */

  const TIERS = [
    { pts: 0,   key: "none",     name: "Raté" },
    { pts: 10,  key: "plankton", name: "Plancton" },
    { pts: 30,  key: "schooler", name: "Banc de poissons" },
    { pts: 60,  key: "rare",     name: "Rare" },
    { pts: 85,  key: "deep",     name: "Perle rare" },
    { pts: 100, key: "krillion", name: "Un sur un Krillion" },
  ];

  // Un carré coloré par palier, pour le texte de partage
  const EMOJI = ["⬛", "🟦", "🟩", "🟪", "🟥", "🟨"];

  // Part cumulée des réponses prédites (de la plus évidente à la plus rare)
  // couverte par chaque palier : Plancton = 50 %, Banc = 75 %, Rare = 90 %, Perle rare = 97 %.
  const CUMULATIVE_SHARE = [0.5, 0.75, 0.9, 0.97];

  // Plus cet exposant est grand, plus les premières réponses « écrasent » les autres.
  const ZIPF_EXPONENT = 0.85;

  // Toute question qui a au moins une réponse valide est créée et jouable.
  // (Seules les questions sans aucune réponse possible, comme « faible face au type Normal », sont écartées.)

  // Étiquette utilisée dans « X est bien … mais ne correspond pas à cette question »
  const CAT_LABEL = {
    pokemon: "un Pokémon",
    move: "une attaque",
    item: "un objet",
    ability: "un talent",
  };


  /* ==========================================================================
     2. UTILITAIRES
     ========================================================================== */

  /* Normalise un texte pour comparer des réponses : minuscules, sans accents,
     sans ponctuation ni espaces. « Électrode » et « electrode » donnent la même clé.
     Les symboles ♀ et ♂ sont gardés (f / m) pour distinguer les deux Nidoran. */
  const norm = text => String(text)
    .toLowerCase()
    .replace(/♀/g, "f")
    .replace(/♂/g, "m")
    .replace(/œ/g, "oe")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")   // supprime les accents
    .replace(/&/g, "et")
    .replace(/[^a-z0-9]/g, "");

  /* Distance d'édition entre deux textes = nombre minimal de fautes de frappe :
     lettre en trop, lettre manquante, lettre remplacée, ou DEUX LETTRES INVERSÉES (« pikahcu »
     compte pour 1 faute). Sert à pardonner les fautes de frappe. */
  function editDistance(a, b) {
    const rows = a.length + 1, cols = b.length + 1;
    const d = Array.from({ length: rows }, (_, i) => [i, ...Array(cols - 1).fill(0)]);
    for (let j = 0; j < cols; j++) d[0][j] = j;
    for (let i = 1; i < rows; i++) {
      for (let j = 1; j < cols; j++) {
        const cost = a[i - 1] === b[j - 1] ? 0 : 1;
        d[i][j] = Math.min(
          d[i - 1][j] + 1,          // lettre en trop
          d[i][j - 1] + 1,          // lettre manquante
          d[i - 1][j - 1] + cost    // lettre remplacée
        );
        if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) {
          d[i][j] = Math.min(d[i][j], d[i - 2][j - 2] + 1);   // deux lettres inversées
        }
      }
    }
    return d[rows - 1][cols - 1];
  }

  // Nombre de lettres identiques au début de deux textes (sert à départager deux candidats)
  function commonPrefixLength(a, b) {
    let n = 0;
    while (n < a.length && n < b.length && a[n] === b[n]) n++;
    return n;
  }

  // Fautes tolérées selon la longueur du nom : 0 jusqu'à 4 lettres, 1 de 5 à 8, 2 à partir de 9
  const allowedTypos = length => (length >= 9 ? 2 : length >= 5 ? 1 : 0);

  /* Transforme un texte en nombre (graine pour le générateur aléatoire). */
  function hash(text) {
    let h = 1779033703 ^ text.length;
    for (let i = 0; i < text.length; i++) {
      h = Math.imul(h ^ text.charCodeAt(i), 3432918353);
      h = (h << 13) | (h >>> 19);
    }
    return h >>> 0;
  }

  /* Générateur pseudo-aléatoire à graine (mulberry32) :
     une même graine redonne toujours la même suite de nombres entre 0 et 1. */
  function rng(seed) {
    let state = typeof seed === "string" ? hash(seed) : seed;
    return function next() {
      state |= 0;
      state = (state + 0x6D2B79F5) | 0;
      let t = Math.imul(state ^ (state >>> 15), 1 | state);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  /* Mélange un tableau (Fisher-Yates) avec le générateur donné, sans modifier l'original. */
  function shuffle(array, random) {
    const copy = array.slice();
    for (let i = copy.length - 1; i > 0; i--) {
      const j = Math.floor(random() * (i + 1));
      [copy[i], copy[j]] = [copy[j], copy[i]];
    }
    return copy;
  }


  /* ==========================================================================
     3. NOMS FRANÇAIS (avec repli sur l'anglais quand la traduction manque)
     ========================================================================== */

  const frenchTable = name => FR[name] || {};

  const pokemonName = p => frenchTable("pokemon")[p.id] || p.n;

  /* Libellé affiché pour un Pokémon : « Salamèche (Charmander) ».
     Quand le nom français et le nom anglais sont identiques (ex. : Pikachu), on n'affiche qu'un nom. */
  const pokemonLabel = p => norm(pokemonName(p)) === norm(p.n)
    ? pokemonName(p)
    : `${pokemonName(p)} (${p.n})`;
  const itemName    = i => frenchTable("items")[i.n] || i.n;
  const moveName    = m => frenchTable("moves")[m.n] || m.n;
  const abilityName = a => frenchTable("abilities")[a.n] || a.n;
  const typeName    = t => frenchTable("types")[t] || t;
  const moveClassName = c => frenchTable("moveClasses")[c] || c;

  // nom anglais d'un Pokémon -> nom affiché (sert pour les questions « attaque que X peut apprendre »)
  const displayNameByEnglishName = new Map(DATA.pokemon.map(p => [p.n, pokemonName(p)]));

  /* Liste d'alias pour une réponse : le nom anglais reste accepté
     s'il est différent du nom affiché. */
  function aliasesWithEnglish(displayName, englishName, extraAliases = []) {
    const aliases = extraAliases.slice();
    if (norm(englishName) !== norm(displayName)) aliases.push(englishName);

    // « M. Glaquette » / « Mr. Mime » : le titre « M. », « Mr. » ou « Mme » est facultatif à la saisie
    const HONORIFIC = /^(m|mr|mme|dr)\.?\s+(?=\S)/i;
    [displayName, englishName].forEach(name => {
      if (HONORIFIC.test(name)) aliases.push(name.replace(HONORIFIC, ""));
    });
    return aliases;
  }


  /* ==========================================================================
     4. INDEX GLOBAL DES NOMS
     Sert à expliquer « c'est bien un Pokémon / une attaque… mais pas la bonne réponse ».
     ========================================================================== */

  const GLOBAL = new Map();   // clé normalisée -> { cat, ent }

  function addGlobal(category, displayName, englishName, entity, extraNames = []) {
    [displayName, englishName, ...extraNames].forEach(name => {
      const key = norm(name);
      if (key && !GLOBAL.has(key)) GLOBAL.set(key, { cat: category, ent: entity });
    });
  }

  DATA.pokemon.forEach(p =>
    addGlobal("pokemon", pokemonName(p), p.n, { n: pokemonLabel(p), id: p.id, t: p.t }));
  DATA.moves.forEach(m =>
    addGlobal("move", moveName(m), m.n, { n: moveName(m) }));
  DATA.items.forEach(i =>
    addGlobal("item", itemName(i), i.n, { n: itemName(i) }));
  DATA.abilities.forEach(a =>
    addGlobal("ability", abilityName(a), a.n, { n: abilityName(a) }));

  // Les baies sont aussi reconnues sans le mot « Baie » / « Berry » (« Sitrus » au lieu de « Baie Sitrus »)
  DATA.items.filter(i => i.k === "berry").forEach(i => {
    const entity = { n: itemName(i) };
    addGlobal("item", i.n.replace(/ Berry$/, ""), itemName(i).replace(/^Baie /, ""), entity);
  });

  // « Nidoran » tout court désigne un des deux Nidoran
  GLOBAL.set("nidoran", GLOBAL.get(norm("Nidoran♀")) || GLOBAL.get("nidoran"));


  /* ==========================================================================
     5. POOLS DE RÉPONSES ET CALCUL DE RARETÉ
     ========================================================================== */

  /* Construit le pool d'une question à partir d'une liste de réponses valides.
     Chaque réponse : { n: nom reconnu, label: texte affiché (facultatif), f: évidence (plus grand = plus évident), ref, aliases }
     Retourne { answers, idx } où idx permet de retrouver une réponse depuis ce que tape le joueur. */
  function makePool(entries) {
    // Dédoublonnage par nom normalisé (on garde la version la plus « évidente »)
    const unique = new Map();
    entries.forEach(entry => {
      const key = norm(entry.n);
      if (!unique.has(key) || unique.get(key).f < entry.f) unique.set(key, entry);
    });

    // Tri du plus évident au moins évident
    const sorted = [...unique.values()].sort((a, b) => b.f - a.f || a.n.localeCompare(b.n));

    // Loi de Zipf : la part de joueurs qui citeraient la n-ième réponse
    const weights = sorted.map((_, index) => 1 / Math.pow(index + 1, ZIPF_EXPONENT));
    const totalWeight = weights.reduce((sum, w) => sum + w, 0);

    let cumulativeShare = 0;
    const answers = sorted.map((entry, index) => {
      const share = weights[index] / totalWeight;

      // Palier = premier dont le seuil cumulé n'est pas encore dépassé
      let tier = 1;
      while (tier <= 4 && cumulativeShare >= CUMULATIVE_SHARE[tier - 1]) tier++;
      cumulativeShare += share;

      // n = texte affiché ; name = nom reconnu quand le joueur tape sa réponse
      return { key: entry.key, n: entry.label || entry.n, name: entry.n, tier, share, ref: entry.ref, aliases: entry.aliases };
    });

    return finishPool(answers);
  }

  /* Ajoute l'index de recherche (nom + alias normalisés -> réponse). */
  function finishPool(answers) {
    const idx = new Map();
    answers.forEach(answer => {
      idx.set(norm(answer.name || answer.n), answer);
      (answer.aliases || []).forEach(alias => {
        const key = norm(alias);
        if (!idx.has(key)) idx.set(key, answer);
      });
      // « Nidoran » seul est accepté pour le premier Nidoran rencontré
      if (/^nidoran/i.test(answer.n) && !idx.has("nidoran")) idx.set("nidoran", answer);
    });
    return { answers, idx };
  }

  /* Un réglage manuel de palier est valide s'il vaut 1, 2, 3, 4 ou 5. */
  const isTierOverride = value => Number.isInteger(value) && value >= 1 && value <= TIERS.length - 1;

  /* Pool « écrit à la main » (curated.js) : les paliers sont donnés directement.
     Format : { 10: "A,B|alias,C", 30: "D,E", … }  (« | » sépare nom et alias)
     overrides : réglages manuels { "c:Nom": 0 (retirer) | 1 à 5 (palier) }.
                 Une clé « c:Nom|alias » absente de la liste ajoute une nouvelle réponse. */
  function makeCuratedPool(tiersByPoints, overrides = {}) {
    const answers = [];
    Object.keys(tiersByPoints).forEach(points => {
      const tier = TIERS.findIndex(t => t.pts === Number(points));
      tiersByPoints[points].split(",").forEach(entry => {
        const names = entry.split("|").map(s => s.trim());
        answers.push({ key: "c:" + names[0], n: names[0], tier, share: null, aliases: names.slice(1) });
      });
    });

    const present = new Set(answers.map(a => a.key));
    Object.keys(overrides).forEach(key => {
      if (key.startsWith("c:") && isTierOverride(overrides[key]) && !present.has(key)) {
        const names = key.slice(2).split("|").map(s => s.trim());
        answers.push({ key, n: names[0], tier: 0, share: null, aliases: names.slice(1) });
      }
    });

    const kept = answers
      .filter(answer => overrides[answer.key] !== 0)
      .map(answer => isTierOverride(overrides[answer.key]) ? Object.assign(answer, { tier: overrides[answer.key] }) : answer);
    return finishPool(kept);
  }


  /* ==========================================================================
     6. MODÈLES DE QUESTIONS
     ========================================================================== */

  const P = DATA.pokemon;
  const pokemonById = id => P[id - 1];

  /* Convertit des Pokémon en réponses (nom français et nom anglais acceptés). */
  const pokemonEntries = list => list.map(p => ({
    key: "p:" + p.id,
    n: pokemonName(p),
    label: pokemonLabel(p),
    f: p.f,
    aliases: aliasesWithEnglish(pokemonName(p), p.n),
    ref: { kind: "pokemon", id: p.id, types: p.t },
  }));

  /* Réponses pour les questions qui portent sur le NOM (lettres, longueur…) :
     un élément est valide si son nom français OU son nom anglais respecte la condition.
     Seuls les noms qui respectent la condition sont acceptés à la saisie
     (ex. : « Squirtle » pour la lettre S, mais pas « Carapuce »),
     et le libellé affiché reste « Carapuce (Squirtle) ».
       frenchOf / englishOf : donnent les deux noms d'un élément
       baseEntry            : donne { f, ref } de l'élément
       nameTest             : condition sur un nom (texte) */
  function entriesMatchingNames(items, frenchOf, englishOf, baseEntry, nameTest, options = {}) {
    return items.flatMap(item => {
      const french = frenchOf(item);
      const english = englishOf(item);
      // Option « frenchOnly » : seul le nom FRANÇAIS compte (le nom anglais ne peut pas qualifier le Pokémon)
      const accepted = (options.frenchOnly ? [french] : [french, english])
        .filter(nameTest)
        .filter((name, i, all) => all.findIndex(other => norm(other) === norm(name)) === i);
      if (!accepted.length) return [];
      const label = norm(french) === norm(english) ? french : `${french} (${english})`;
      return [Object.assign({}, baseEntry(item), { n: accepted[0], label, aliases: accepted.slice(1) })];
    });
  }

  const pokemonEntriesMatching = (nameTest, options) => entriesMatchingNames(
    P, pokemonName, p => p.n,
    p => ({ key: "p:" + p.id, f: p.f, ref: { kind: "pokemon", id: p.id, types: p.t } }),
    nameTest, options);

  const hasMatchingName = (items, frenchOf, englishOf, nameTest) =>
    items.some(item => [frenchOf(item), englishOf(item)].some(nameTest));

  const moveEntry = m => ({
    key: "m:" + m.n,
    n: moveName(m),
    f: m.f,
    aliases: aliasesWithEnglish(moveName(m), m.n),
    ref: { kind: "move", type: m.t, cls: m.c },
  });

  const abilityEntry = a => ({
    key: "a:" + a.n,
    n: abilityName(a),
    f: a.f,
    aliases: aliasesWithEnglish(abilityName(a), a.n),
    ref: { kind: "ability" },
  });

  const moveEntriesMatching = nameTest => entriesMatchingNames(
    DATA.moves, moveName, m => m.n,
    m => ({ key: "m:" + m.n, f: m.f, ref: { kind: "move", type: m.t, cls: m.c } }),
    nameTest);

  const abilityEntriesMatching = nameTest => entriesMatchingNames(
    DATA.abilities, abilityName, a => a.n,
    a => ({ key: "a:" + a.n, f: a.f, ref: { kind: "ability" } }),
    nameTest);

  const itemEntriesMatching = nameTest => entriesMatchingNames(
    DATA.items, itemName, i => i.n,
    i => ({ key: "i:" + i.n, f: i.f, ref: { kind: "item", icon: i.i } }),
    nameTest);

  /* Les joueurs disent « Fraive » plutôt que « Baie Fraive » : on accepte le nom sans
     son préfixe/suffixe générique, en français comme en anglais. */
  const SHORT_FORMS = {
    ball:      [/ Ball$/],
    berry:     [/ Berry$/, /^Baie /],
    evolution: [/ Stone$/, /^Pierre /],
    plate:     [/ Plate$/, /^Plaque /],
    zcrystal:  [/ Z$/],
    mega:      [/ X$/],
  };

  function itemAliases(item) {
    const display = itemName(item);
    const aliases = aliasesWithEnglish(display, item.n);
    (SHORT_FORMS[item.k] || []).forEach(pattern => {
      [display, item.n].forEach(name => {
        if (pattern.test(name)) aliases.push(name.replace(pattern, ""));
      });
    });
    // On retire les alias vides, identiques au nom affiché, ou en double
    const seen = new Set([norm(display)]);
    return aliases.filter(alias => {
      const key = norm(alias);
      if (!key || seen.has(key)) return false;
      seen.add(key);
      return true;
    });
  }

  const itemEntries = (...kinds) => () => DATA.items
    .filter(i => kinds.includes(i.k))
    .map(i => ({ key: "i:" + i.n, n: itemName(i), f: i.f, aliases: itemAliases(i), ref: { kind: "item", icon: i.i } }));

  /* ---- Listes de référence ---- */
  const REGIONS = ["Kanto", "Johto", "Hoenn", "Sinnoh", "Unova", "Kalos", "Alola", "Galar", "Paldea"];
  const regionName = r => frenchTable("regions")[r] || r;

  const TYPES = ["Normal", "Fire", "Water", "Electric", "Grass", "Ice", "Fighting", "Poison", "Ground",
    "Flying", "Psychic", "Bug", "Rock", "Ghost", "Dragon", "Dark", "Steel", "Fairy"];

  const COLORS = ["Red", "Blue", "Yellow", "Green", "Black", "Brown", "Purple", "Gray", "White", "Pink"];

  const EGG_GROUPS = ["Monster", "Water 1", "Bug", "Flying", "Field", "Fairy", "Grass", "Human-Like",
    "Mineral", "Amorphous", "Dragon"];

  // clé interne de l'habitat (telle que dans pokedata.js) -> fin de phrase
  const HABITATS = {
    "cave": "dans une grotte",
    "forest": "dans une forêt",
    "grassland": "dans les prairies",
    "mountain": "dans les montagnes",
    "sea": "dans la mer",
  };
  const habitatKey = habitat => habitat.toLowerCase().replace(/[ ']/g, "-");

  const MOVE_CLASS_PHRASE = { physical: "physique", special: "spéciale", status: "de statut" };
  const ALPHABET = "ABCDEFGHIJKLMNOPQRSTUVWXYZ".split("");
  const firstLetter = name => norm(name).charAt(0).toUpperCase();

  /* ---- Enregistrement des modèles ---- */
  const TEMPLATES = [];

  /* family : famille de la question (une partie contient 7 familles différentes)
     id     : identifiant unique
     label  : petite étiquette affichée au-dessus de la question
     text   : énoncé
     items  : fonction qui renvoie la liste des réponses valides
     cat    : nature des réponses
     extra  : options (hint = indice affiché, explain = explication d'une mauvaise réponse) */
  function addTemplate(family, id, label, text, items, cat, extra) {
    TEMPLATES.push(Object.assign({ family, id, label, text, items, cat }, extra));
  }

  /* ---------- Types ---------- */
  TYPES.forEach(t => addTemplate("type", "type-" + t, "Type " + typeName(t),
    `Citez un Pokémon de type ${typeName(t)}`,
    () => pokemonEntries(P.filter(p => p.t.includes(t))), "pokemon"));

  /* ---------- Types : Pokémon de ce type ET d'aucun autre (type pur) ---------- */
  TYPES.forEach(t => addTemplate("type", "mono-" + t, "Type " + typeName(t) + " seul",
    `Citez un Pokémon UNIQUEMENT de type ${typeName(t)}`,
    () => pokemonEntries(P.filter(p => p.t.length === 1 && p.t[0] === t)), "pokemon",
    { hint: "Un seul type : les Pokémon à double type ne comptent pas." }));

  /* ---------- Régions ---------- */
  REGIONS.forEach((r, index) => addTemplate("region", "region-" + r, regionName(r),
    `Citez un Pokémon apparu pour la première fois dans la région de ${regionName(r)}`,
    () => pokemonEntries(P.filter(p => p.g === index + 1)), "pokemon"));

  /* ---------- Couleurs ---------- */
  COLORS.forEach(c => {
    const colorName = frenchTable("colors")[c] || c.toLowerCase();
    addTemplate("color", "color-" + c, colorName.charAt(0).toUpperCase() + colorName.slice(1),
      `Citez un Pokémon ayant la couleur ${colorName}`,
      () => pokemonEntries(P.filter(p => p.c === c)), "pokemon");
  });

  /* ---------- Habitats et groupes d'œufs ---------- */
  Object.entries(HABITATS).forEach(([key, phrase]) => addTemplate("habitat", "hab-" + key, "Habitat",
    `Citez un Pokémon qui vit ${phrase}`,
    () => pokemonEntries(P.filter(p => habitatKey(p.h) === key)), "pokemon"));

  EGG_GROUPS.forEach(e => addTemplate("habitat", "egg-" + e, "Groupe d'œufs",
    `Citez un Pokémon du groupe d'œufs ${frenchTable("eggGroups")[e] || e}`,
    () => pokemonEntries(P.filter(p => p.e.includes(e))), "pokemon"));

  /* ---------- Capacités apprises (une attaque -> les Pokémon qui peuvent l'apprendre) ---------- */
  Object.entries(DATA.learn).forEach(([move, pokemonIds]) => {
    const learners = new Set(pokemonIds);
    const moveData = DATA.moves.find(m => m.n === move) || {};
    const displayMove = moveData.n ? moveName(moveData) : (frenchTable("moves")[move] || move);

    addTemplate("learn", "learn-" + move, "Capacités",
      `Citez un Pokémon qui peut apprendre ${displayMove}`,
      () => pokemonEntries(P.filter(p => learners.has(p.id)))
        // Les Pokémon du même type que l'attaque viennent à l'esprit en premier : bonus d'évidence
        .map(entry => pokemonById(entry.ref.id).t.includes(moveData.t) ? Object.assign(entry, { f: entry.f + 22 }) : entry),
      "pokemon");
  });

  /* ---------- Attaques ---------- */
  TYPES.forEach(t => addTemplate("move", "mvtype-" + t, "Attaques",
    `Citez une attaque de type ${typeName(t)}`,
    () => DATA.moves.filter(m => m.t === t).map(moveEntry), "move"));

  ["physical", "special", "status"].forEach(c => addTemplate("move", "mvcls-" + c, "Attaques",
    `Citez une attaque ${MOVE_CLASS_PHRASE[c]}`,
    () => DATA.moves.filter(m => m.c === c).map(moveEntry), "move"));

  addTemplate("move", "mv-gen1", "Attaques", "Citez une attaque issue des jeux de la première génération",
    () => DATA.moves.filter(m => m.g === 1).map(moveEntry), "move");

  addTemplate("move", "mv-power", "Attaques", "Citez une attaque d'une puissance de 100 ou plus",
    () => DATA.moves.filter(m => m.p >= 100).map(moveEntry), "move");

  addTemplate("move", "mv-priority", "Attaques", "Citez une attaque qui passe généralement en premier (elle a de la priorité)",
    () => DATA.moves.filter(m => m.pr > 0).map(moveEntry), "move");

  REGIONS.forEach((r, index) => {
    if (index === 0) return;   // la génération 1 a déjà sa propre question
    addTemplate("move", "mv-gen" + (index + 1), "Attaques",
      `Citez une attaque introduite avec les jeux de la région de ${regionName(r)}`,
      () => DATA.moves.filter(m => m.g === index + 1).map(moveEntry), "move");
  });

  /* ---------- Attaques apprises par un Pokémon précis ---------- */
  Object.entries(DATA.learnby).forEach(([pokemonEnglishName, moveIndexes]) => {
    const displayPokemon = displayNameByEnglishName.get(pokemonEnglishName) || pokemonEnglishName;
    addTemplate("learnby", "learnby-" + pokemonEnglishName, "Capacités",
      `Citez une attaque que ${displayPokemon} peut apprendre`,
      () => moveIndexes.map(i => moveEntry(DATA.moves[i])), "move");
  });

  /* ---------- Objets ---------- */
  addTemplate("item", "item-ball", "Objets", "Citez une Poké Ball", itemEntries("ball"), "item");
  addTemplate("item", "item-berry", "Objets", "Citez une Baie", itemEntries("berry"), "item");
  addTemplate("item", "item-med", "Objets", "Citez un objet de soin", itemEntries("medicine"), "item");
  addTemplate("item", "item-held", "Objets", "Citez un objet tenu", itemEntries("held", "plate", "mega"), "item");
  addTemplate("item", "item-evo", "Objets", "Citez un objet qui fait évoluer un Pokémon", itemEntries("evolution"), "item");
  addTemplate("item", "item-mega", "Objets", "Citez une Méga-Gemme", itemEntries("mega"), "item");
  addTemplate("item", "item-plate", "Objets", "Citez une Plaque qui renforce un type", itemEntries("plate"), "item");
  addTemplate("item", "item-z", "Objets", "Citez un Cristal Z", itemEntries("zcrystal"), "item");

  /* ---------- Talents ---------- */
  addTemplate("ability", "ability", "Talents", "Citez un talent",
    () => DATA.abilities.map(abilityEntry), "ability");

  REGIONS.forEach((r, index) => {
    if (index < 2) return;   // les talents existent à partir de la génération 3
    addTemplate("ability", "ab-gen" + (index + 1), "Talents",
      `Citez un talent introduit avec les jeux de la région de ${regionName(r)}`,
      () => DATA.abilities.filter(a => a.g === index + 1).map(abilityEntry), "ability");
  });

  /* ---------- Catégories spéciales ---------- */
  addTemplate("special", "sp-legend", "Légendaires", "Citez un Pokémon légendaire",
    () => pokemonEntries(P.filter(p => p.L === 1)), "pokemon");
  addTemplate("special", "sp-mythic", "Fabuleux", "Citez un Pokémon fabuleux",
    () => pokemonEntries(P.filter(p => p.L === 2)), "pokemon");
  addTemplate("special", "sp-starter", "Starters", "Citez un Pokémon starter",
    () => pokemonEntries(P.filter(p => p.s)), "pokemon");
  addTemplate("special", "sp-dual", "Types", "Citez un Pokémon à double type",
    () => pokemonEntries(P.filter(p => p.t.length === 2)), "pokemon");
  addTemplate("special", "sp-baby", "Bébés", "Citez un bébé Pokémon",
    () => pokemonEntries(P.filter(p => p.b)), "pokemon");

  /* Groupes de Pokémon définis par une liste de noms anglais (ceux de pokedata.js) */
  const pokemonFromEnglishNames = names => {
    const wanted = new Set(names.map(norm));
    return () => pokemonEntries(P.filter(p => wanted.has(norm(p.n))));
  };

  addTemplate("special", "sp-pseudo", "Pseudo-légendaires", "Citez un Pokémon pseudo-légendaire",
    pokemonFromEnglishNames(["Dragonite", "Tyranitar", "Salamence", "Metagross", "Garchomp", "Hydreigon", "Goodra", "Kommo-o", "Dragapult", "Baxcalibur"]),
    "pokemon", { hint: "Le Pokémon à trois stades d'évolution et 600 BST." });

  addTemplate("special", "sp-fossil", "Fossiles", "Citez un Pokémon fossile",
    pokemonFromEnglishNames(["Omanyte", "Omastar", "Kabuto", "Kabutops", "Aerodactyl", "Lileep", "Cradily", "Anorith", "Armaldo", "Cranidos", "Rampardos", "Shieldon", "Bastiodon", "Tirtouga", "Carracosta", "Archen", "Archeops", "Tyrunt", "Tyrantrum", "Amaura", "Aurorus", "Dracozolt", "Arctozolt", "Dracovish", "Arctovish"]),
    "pokemon");

  addTemplate("special", "sp-ub", "Ultra-Chimères", "Citez une Ultra-Chimère",
    pokemonFromEnglishNames(["Nihilego", "Buzzwole", "Pheromosa", "Xurkitree", "Celesteela", "Kartana", "Guzzlord", "Poipole", "Naganadel", "Stakataka", "Blacephalon"]),
    "pokemon");

  addTemplate("special", "sp-paradox", "Paradoxe", "Citez un Pokémon Paradoxe",
    pokemonFromEnglishNames(["Great Tusk", "Scream Tail", "Brute Bonnet", "Flutter Mane", "Slither Wing", "Sandy Shocks", "Roaring Moon", "Walking Wake", "Gouging Fire", "Raging Bolt", "Iron Treads", "Iron Bundle", "Iron Hands", "Iron Jugulis", "Iron Moth", "Iron Thorns", "Iron Valiant", "Iron Leaves", "Iron Boulder", "Iron Crown"]),
    "pokemon");

  /* ---------- Évolution ---------- */
  /* Explication quand le joueur cite le Pokémon qui évolue au lieu du résultat de l'évolution */
  const explainEvolvesInto = flag => real =>
    (real.cat === "pokemon" && P.some(x => x[flag] && x.ef === real.ent.id))
      ? `${real.ent.n} est celui qui évolue. Citez plutôt ce en quoi il évolue.`
      : null;

  addTemplate("evo", "evo-stone", "Évolution", "Citez un Pokémon évolué qui nécessite une pierre d'évolution",
    () => pokemonEntries(P.filter(p => p.st)), "pokemon",
    { hint: "Donnez le Pokémon obtenu, pas celui qui utilise la pierre.", explain: explainEvolvesInto("st") });

  addTemplate("evo", "evo-trade", "Évolution", "Citez un Pokémon évolué qui évolue par échange",
    () => pokemonEntries(P.filter(p => p.tr)), "pokemon",
    { hint: "Donnez le Pokémon obtenu, pas celui qui est échangé.", explain: explainEvolvesInto("tr") });

  addTemplate("evo", "evo-none", "Évolution", "Citez un Pokémon qui n'évolue pas",
    () => pokemonEntries(P.filter(p => p.cs === 1)), "pokemon");

  addTemplate("evo", "evo-three", "Évolution", "Citez un Pokémon d'une lignée à trois stades d'évolution",
    () => pokemonEntries(P.filter(p => p.cs >= 3)), "pokemon",
    { hint: "N'importe quel stade compte." });

  addTemplate("evo", "evo-eevee", "Évolution", "Citez une évolution d'Évoli",
    () => pokemonEntries(P.filter(p => p.ef === 133)), "pokemon",
    { hint: "Évoli lui-même ne compte pas." });

  const isFinalStage = p => !P.some(x => x.ef === p.id);

  addTemplate("evo", "evo-final", "Évolution", "Citez la forme finale d'une lignée à trois stades d'évolution",
    () => pokemonEntries(P.filter(p => p.cs >= 3 && p.ef && isFinalStage(p))), "pokemon",
    { hint: "Le dernier Pokémon d'une lignée qui évolue deux fois." });

  addTemplate("evo", "evo-first", "Évolution", "Citez le premier stade d'une lignée à trois stades d'évolution",
    () => pokemonEntries(P.filter(p => p.cs >= 3 && !p.ef)), "pokemon",
    { hint: "Celui qu'on obtient au départ, avant toute évolution." });

  /* ---------- Doubles types (ex. : Eau/Vol) ---------- */
  TYPES.forEach((typeA, i) => TYPES.slice(i + 1).forEach(typeB => {
    const hasBothTypes = p => p.t.length === 2 && p.t.includes(typeA) && p.t.includes(typeB);
    if (P.filter(hasBothTypes).length >= 1) {
      addTemplate("combo", `combo-${typeA}-${typeB}`, "Double type",
        `Citez un Pokémon de type ${typeName(typeA)}/${typeName(typeB)}`,
        () => pokemonEntries(P.filter(hasBothTypes)), "pokemon",
        { hint: "L'ordre des types n'a pas d'importance." });
    }
  }));

  /* ---------- Faiblesses et immunités ---------- */
  TYPES.forEach(t => addTemplate("matchup", "weak-" + t, "Affinités",
    `Citez un Pokémon faible face aux attaques de type ${typeName(t)}`,
    () => pokemonEntries(P.filter(p => p.wk.includes(t))), "pokemon",
    { hint: "Faible = subit au moins le double des dégâts, d'après ses types." }));

  TYPES.forEach(t => {
    if (P.filter(p => p.im.includes(t)).length >= 1) {
      addTemplate("matchup", "immune-" + t, "Affinités",
        `Citez un Pokémon immunisé contre les attaques de type ${typeName(t)}`,
        () => pokemonEntries(P.filter(p => p.im.includes(t))), "pokemon",
        { hint: "Immunisé = ne subit aucun dégât, d'après ses types (les talents ne comptent pas)." });
    }
  });

  /* ---------- Taille et poids (ht en dm, wt en hg dans les données) ---------- */
  [
    ["heavy", "Citez un Pokémon qui pèse plus de 300 kg", p => p.wt >= 3000],
    ["light", "Citez un Pokémon qui pèse moins de 2 kg", p => p.wt < 20],
    ["tall",  "Citez un Pokémon qui mesure plus de 4 m", p => p.ht > 40],
    ["tiny",  "Citez un Pokémon qui mesure moins de 30 cm", p => p.ht <= 3],
    ["h100",  "Citez un Pokémon qui pèse plus de 100 kg", p => p.wt >= 1000],
    ["t2",    "Citez un Pokémon qui mesure plus de 2 m", p => p.ht > 20],
  ].forEach(([id, text, condition]) => addTemplate("size", "size-" + id, "Taille",
    text, () => pokemonEntries(P.filter(condition)), "pokemon"));

  /* ---------- Formes spéciales ---------- */
  addTemplate("forms", "form-mega", "Formes", "Citez un Pokémon capable de Méga-Évoluer",
    () => pokemonEntries(P.filter(p => p.me)), "pokemon");
  addTemplate("forms", "form-gmax", "Formes", "Citez un Pokémon capable de Gigamaxer",
    () => pokemonEntries(P.filter(p => p.gm)), "pokemon");

  [["alola", "d'Alola"], ["galar", "de Galar"], ["hisui", "de Hisui"]].forEach(([key, phrase]) =>
    addTemplate("forms", "form-" + key, "Formes", `Citez un Pokémon qui possède une forme ${phrase}`,
      () => pokemonEntries(P.filter(p => p.rf.includes(key))), "pokemon",
      { hint: "Donnez son nom habituel." }));

  /* ---------- Jeux de mots sur les noms (nom français OU anglais) ---------- */
  /* Pour chaque lettre : « commence par » et « se termine par », pour les Pokémon, les attaques,
     les talents et les objets. Le nom français OU anglais peut convenir. Une question n'est créée
     que si elle a au moins une réponse. */
  const HINT_BOTH_LANGUAGES = { hint: "Le nom français ou le nom anglais convient." };

  // Chaque catégorie : de quoi tester l'existence de réponses, et comment les fabriquer
  const NAME_CATEGORIES = [
    { key: "pokemon", noun: "un Pokémon", family: "wordplay", cat: "pokemon",
      startId: "letter-",      endId: "end-",
      exists: test => hasMatchingName(P, pokemonName, p => p.n, test),
      entries: pokemonEntriesMatching },
    { key: "move", noun: "une attaque", family: "wordplay", cat: "move",
      startId: "letter-mv-",   endId: "end-mv-",
      exists: test => hasMatchingName(DATA.moves, moveName, m => m.n, test),
      entries: moveEntriesMatching },
    { key: "ability", noun: "un talent", family: "ability", cat: "ability",
      startId: "letter-ab-",   endId: "end-ab-",
      exists: test => hasMatchingName(DATA.abilities, abilityName, a => a.n, test),
      entries: abilityEntriesMatching },
    { key: "item", noun: "un objet", family: "item", cat: "item",
      startId: "letter-item-", endId: "end-item-",
      exists: test => hasMatchingName(DATA.items, itemName, i => i.n, test),
      entries: itemEntriesMatching },
  ];

  ALPHABET.forEach(letter => {
    const startsWithLetter = name => firstLetter(name) === letter;
    const endsWithLetter = name => norm(name).endsWith(letter.toLowerCase());

    NAME_CATEGORIES.forEach(category => {
      if (category.exists(startsWithLetter)) {
        addTemplate(category.family, category.startId + letter, "Jeux de mots",
          `Citez ${category.noun} dont le nom commence par « ${letter} »`,
          () => category.entries(startsWithLetter), category.cat, HINT_BOTH_LANGUAGES);
      }
      if (category.exists(endsWithLetter)) {
        addTemplate(category.family, category.endId + letter, "Jeux de mots",
          `Citez ${category.noun} dont le nom se termine par « ${letter} »`,
          () => category.entries(endsWithLetter), category.cat, HINT_BOTH_LANGUAGES);
      }
    });
  });

  // Questions sur la forme du nom : le nom français OU anglais peut convenir
  [
    // frenchOnly : pour les questions de longueur, seul le nom FRANÇAIS compte : un Pokémon dont seul
    // le nom anglais est assez court / long n'est PAS une réponse valide
    ["double", "Citez un Pokémon dont le nom contient une lettre doublée", name => /(.)\1/.test(norm(name)), false],
    ["short",  "Citez un Pokémon dont le nom fait 5 lettres ou moins",     name => norm(name).length <= 5, true],
    ["long",   "Citez un Pokémon dont le nom fait 10 lettres ou plus",     name => norm(name).length >= 10, true],
  ].forEach(([id, text, nameTest, frenchOnly]) => addTemplate("wordplay", "word-" + id, "Jeux de mots",
    text, () => pokemonEntriesMatching(nameTest, { frenchOnly }), "pokemon",
    { hint: "Le nom français ou le nom anglais convient." }));

  /* ---------- Questions « lore » écrites à la main (js/curated.js) ---------- */
  window.CURATED.forEach(c => TEMPLATES.push({
    family: "lore", id: c.id, label: c.label, text: c.text,
    curated: c.tiers, cat: "lore",
  }));


  /* ==========================================================================
     7. CHOIX DES QUESTIONS D'UNE PARTIE
     ========================================================================== */

  const FAMILIES = [...new Set(TEMPLATES.map(t => t.family))];

  /* ---------- Réglages manuels (data/reglages.js, écrit par l'éditeur) ----------
     window.OVERRIDES = { "id-question": { "p:6": 3, "p:25": 0, … }, … }
       clé   : p:<n° Pokédex> · m:<attaque EN> · i:<objet EN> · a:<talent EN> · c:<réponse lore>
       0     : cette réponse n'est PAS valide pour cette question
       1 à 5 : cette réponse est valide et a ce palier (1 = Plancton … 5 = Un sur un Krillion)
     Sans réglage, c'est le calcul automatique qui s'applique. */
  const manualSettings = templateId => (window.OVERRIDES || {})[templateId] || {};

  // Tous les éléments possibles d'une catégorie (sert à ajouter une réponse que le calcul n'avait pas retenue)
  const universeCache = {};
  function universeEntries(category) {
    if (!universeCache[category]) {
      universeCache[category] =
        category === "pokemon" ? pokemonEntries(P)
        : category === "move" ? DATA.moves.map(moveEntry)
        : category === "ability" ? DATA.abilities.map(abilityEntry)
        : category === "item" ? itemEntries(...new Set(DATA.items.map(i => i.k)))()
        : [];
    }
    return universeCache[category];
  }

  /* Calcule le pool d'une question avec des réglages donnés.
     Les retraits et ajouts sont appliqués AVANT le calcul de rareté (les autres réponses
     remontent donc naturellement d'un rang), les paliers imposés APRÈS. */
  function computePool(template, overrides = {}) {
    if (template.curated) return makeCuratedPool(template.curated, overrides);

    const entries = template.items().filter(entry => overrides[entry.key] !== 0);
    const present = new Set(entries.map(entry => entry.key));
    const universe = new Map(universeEntries(template.cat).map(entry => [entry.key, entry]));
    Object.keys(overrides).forEach(key => {
      if (isTierOverride(overrides[key]) && !present.has(key) && universe.has(key)) {
        entries.push(universe.get(key));
        present.add(key);
      }
    });

    const pool = makePool(entries);
    pool.answers.forEach(answer => {
      if (isTierOverride(overrides[answer.key])) {
        answer.tier = overrides[answer.key];
        answer.share = null;   // l'estimation « 1 joueur sur N » ne correspond plus au palier choisi
      }
    });
    return pool;
  }

  const poolCache = new Map();

  /* Transforme un modèle en vraie question (avec son pool de réponses, calculé une seule fois). */
  function build(template) {
    if (!poolCache.has(template.id)) {
      poolCache.set(template.id, computePool(template, manualSettings(template.id)));
    }
    return Object.assign({}, template, { pool: poolCache.get(template.id) });
  }

  // Modèles jouables d'une famille (assez de réponses valides)
  const usableByFamily = {};
  function usableTemplates(family) {
    if (!usableByFamily[family]) {
      usableByFamily[family] = TEMPLATES
        .filter(t => t.family === family)
        .filter(t => build(t).pool.answers.length >= 1);   // toutes les questions sont jouables, tant qu'elles ont au moins une réponse
    }
    return usableByFamily[family];
  }

  /* `count` questions issues de `count` familles différentes, tirées au hasard avec la graine donnée. */
  function makeRound(seed, count = 7) {
    const random = rng(seed);
    const families = shuffle(FAMILIES.filter(f => usableTemplates(f).length), random).slice(0, count);
    return families.map(family => {
      const options = usableTemplates(family);
      return build(options[Math.floor(random() * options.length)]);
    });
  }


  /* ==========================================================================
     8. JUGEMENT DES RÉPONSES
     ========================================================================== */

  /* Résultat possible :
       { status: "empty" }                          rien de tapé
       { status: "ok", answer, fuzzy }              réponse valide (fuzzy = faute de frappe pardonnée)
       { status: "wrong", real }                    existe dans le jeu mais ne correspond pas à la question
       { status: "unknown" }                        inconnu au bataillon */
  function judge(question, rawText) {
    const key = norm(rawText);
    if (!key) return { status: "empty" };

    // 1. Réponse exacte
    const exactMatch = question.pool.idx.get(key);
    if (exactMatch) return { status: "ok", answer: exactMatch, fuzzy: false };

    // 2. Nom réel mais qui ne convient pas à cette question
    const real = GLOBAL.get(key);
    if (real) return { status: "wrong", real };

    // 3. Faute de frappe : on cherche les réponses valides très proches de ce qui est tapé.
    //    La tolérance dépend de la longueur du plus long des deux noms (« glaqette » est à 2 fautes
    //    de « mglaquette », mais à 1 seule de « glaquette », alias sans « M. »).
    const candidates = [];
    for (const [candidateKey, answer] of question.pool.idx) {
      const allowed = allowedTypos(Math.max(key.length, candidateKey.length));
      if (!allowed || Math.abs(candidateKey.length - key.length) > allowed) continue;
      const distance = editDistance(key, candidateKey);
      if (distance > allowed) continue;
      candidates.push({ answer, distance, prefix: commonPrefixLength(key, candidateKey) });
    }

    if (candidates.length) {
      // On garde la ou les réponses les plus proches...
      const bestDistance = Math.min(...candidates.map(c => c.distance));
      let finalists = candidates.filter(c => c.distance === bestDistance);
      // ...et si plusieurs réponses DIFFÉRENTES restent à égalité, celle qui commence comme la saisie gagne
      // (« pikchu » -> Pikachu plutôt que Pichu). Si l'égalité persiste, on refuse : trop ambigu.
      const distinct = new Set(finalists.map(c => c.answer));
      if (distinct.size > 1) {
        const bestPrefix = Math.max(...finalists.map(c => c.prefix));
        finalists = finalists.filter(c => c.prefix === bestPrefix);
      }
      if (new Set(finalists.map(c => c.answer)).size === 1) {
        return { status: "ok", answer: finalists[0].answer, fuzzy: true };
      }
    }

    return { status: "unknown" };
  }

  /* Quelques-unes des réponses les plus rares, pour la liste « Perles rares » des résultats. */
  function deepCuts(question, count, random = Math.random) {
    const rareAnswers = question.pool.answers.filter(a => a.tier >= 4);
    return shuffle(rareAnswers, random).slice(0, count).map(a => a.n);
  }


  /* ==========================================================================
     EXPORT
     ========================================================================== */
  window.Engine = {
    TIERS, EMOJI, CAT_LABEL,
    norm, rng, hash, shuffle,
    makeRound, judge, deepCuts,
    typeName, moveClassName,
    GLOBAL, FAMILIES,
    // pratiques pour les tests dans la console
    _templates: TEMPLATES, _build: build, _usable: usableTemplates,
    // utilisés par l'éditeur de réglages (editeur.html)
    templates: TEMPLATES,
    computePool: (templateId, overrides) => computePool(TEMPLATES.find(t => t.id === templateId), overrides),
    universe: templateId => universeEntries(TEMPLATES.find(t => t.id === templateId).cat),
  };
})();
