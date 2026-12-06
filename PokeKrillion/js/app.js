/* ==========================================================================
   PokéKrillion — interface et déroulement de la partie
   --------------------------------------------------------------------------
   Le jeu ne propose plus qu'un seul mode : la plongée libre (ex-« practice »).
   À chaque partie, 7 questions sont tirées au hasard.

   Sommaire :
     1. Constantes et réglages
     2. Zones de l'océan et couleur de la mer
     3. Stockage local (meilleure profondeur, statistiques)
     4. Petites fonctions utilitaires
     5. Profondeur, fond d'écran et jauge
     6. Bulles, poissons de fond et confettis
     7. Notification (toast)
     8. Écran d'accueil
     9. Déroulement d'une partie (questions, chrono, réponses)
    10. Écran de résultats et partage
    11. Code de sauvegarde
    12. Branchement des boutons et démarrage
   ========================================================================== */
(function () {
  "use strict";

  const Engine = window.Engine;
  const { TIERS, EMOJI, CAT_LABEL } = Engine;

  const $ = id => document.getElementById(id);
  const PREFERS_REDUCED_MOTION = matchMedia("(prefers-reduced-motion: reduce)").matches;


  /* ==========================================================================
     1. CONSTANTES ET RÉGLAGES
     ========================================================================== */

  const TIME_LIMIT_SECONDS = 20;     // temps par question
  const METERS_PER_POINT = 10;       // chaque point de rareté = 10 m de profondeur en plus
  const MAX_DEPTH = 7000;            // profondeur maximale (7 questions × 100 points × 10 m)
  const QUESTIONS_PER_DIVE = 7;

  // Images : sprites et illustrations officielles hébergés par PokéAPI
  const SPRITES_URL = "https://raw.githubusercontent.com/PokeAPI/sprites/master/sprites/";
  const artworkUrl = id => `${SPRITES_URL}pokemon/other/official-artwork/${id}.png`;
  const thumbnailUrl = id => `${SPRITES_URL}pokemon/${id}.png`;
  const itemIconUrl = icon => `${SPRITES_URL}items/${icon}.png`;

  // Couleur de chaque palier de rareté (index = palier 0 à 5)
  const TIER_COLORS = ["#c9c1ab", "#8fb8d8", "#5bc79a", "#8c7ae6", "#ef5b8a", "#ffcb05"];

  // Phrase d'accroche affichée selon le palier obtenu
  const TIER_TAGLINES = [
    "Pas dans le Pokédex de cette question.",
    "La première idée de tout le monde.",
    "Un choix solide et courant.",
    "Maintenant, on plonge.",
    "Peu de gens y penseraient.",
    "Presque personne ne dit ça. Plongée légendaire !",
  ];

  // Circonférence du cercle du chronomètre (rayon 26 dans le SVG)
  const TIMER_RING_LENGTH = 2 * Math.PI * 26;


  /* ==========================================================================
     2. ZONES DE L'OCÉAN ET COULEUR DE LA MER
     ========================================================================== */

  // at    : profondeur (m) à partir de laquelle commence la zone
  // star  : Pokémon illustrant la zone (numéro de Pokédex)
  // fish  : Pokémon qui nagent en fond d'écran dans cette zone
  const ZONES = [
    { at: 0,    name: "Eaux ensoleillées",    star: 129, fish: [129, 118, 120, 54, 60] },
    { at: 1000, name: "Récif corallien",      star: 222, fish: [222, 90, 98, 116, 370] },
    { at: 2000, name: "Haute mer",            star: 131, fish: [131, 320, 226, 72, 130] },
    { at: 3000, name: "Zone crépusculaire",   star: 171, fish: [171, 170, 211, 319, 458] },
    { at: 4000, name: "Zone de minuit",       star: 593, fish: [593, 592, 224, 73, 87] },
    { at: 5000, name: "Les abysses",          star: 369, fish: [369, 367, 368, 691, 230] },
    { at: 6000, name: "Domaine de Kyogre",    star: 382, fish: [382, 321, 350, 693] },
  ];

  // Index de la zone correspondant à une profondeur
  const zoneIndexAt = meters => ZONES.reduce((found, zone, i) => (meters >= zone.at ? i : found), 0);

  // Couleur de la mer selon la profondeur (0 = surface, 1 = fond) : [position, [r, g, b]]
  const SEA_COLOR_STOPS = [
    [0,    [89, 201, 234]],
    [0.25, [45, 143, 208]],
    [0.5,  [29, 90, 168]],
    [0.75, [18, 58, 122]],
    [1,    [10, 29, 74]],
  ];

  const blendColors = (from, to, t) => from.map((value, i) => Math.round(value + (to[i] - value) * t));

  function seaColorAt(t) {
    for (let i = 1; i < SEA_COLOR_STOPS.length; i++) {
      if (t <= SEA_COLOR_STOPS[i][0]) {
        const [t0, color0] = SEA_COLOR_STOPS[i - 1];
        const [t1, color1] = SEA_COLOR_STOPS[i];
        return blendColors(color0, color1, (t - t0) / (t1 - t0));
      }
    }
    return SEA_COLOR_STOPS[SEA_COLOR_STOPS.length - 1][1];
  }


  /* ==========================================================================
     3. STOCKAGE LOCAL
     Tout est enregistré dans le navigateur, sous des clés préfixées « pk. ».
     ========================================================================== */

  const storage = {
    get(key, defaultValue) {
      try {
        const stored = JSON.parse(localStorage.getItem("pk." + key));
        return stored ?? defaultValue;
      } catch {
        return defaultValue;
      }
    },
    set(key, value) {
      try { localStorage.setItem("pk." + key, JSON.stringify(value)); } catch { /* stockage indisponible : on ignore */ }
    },
  };

  // Statistiques affichées sur l'écran d'accueil
  const stats = {
    get best()       { return storage.get("best", 0); },        // meilleure profondeur (m)
    get dives()      { return storage.get("dives", 0); },       // nombre de plongées terminées
    get krillions()  { return storage.get("krillions", 0); },   // réponses « Un sur un Krillion » trouvées
  };


  /* ==========================================================================
     4. UTILITAIRES
     ========================================================================== */

  // État de la partie en cours (null quand on est sur l'accueil)
  let game = null;

  // État de l'animation de profondeur
  let displayedDepth = 0;          // profondeur affichée (animée)
  let highestZoneSeen = 0;         // dernière zone annoncée par une notification
  let depthAnimationFrame = 0;
  let diveVelocity = 0;            // vitesse de descente (accélère les bulles)

  const formatNumber = n => Math.round(n).toLocaleString("fr-FR");

  // Échappe le HTML pour insérer du texte saisi par le joueur en toute sécurité
  const escapeHtml = text => String(text).replace(/[&<>"]/g, char =>
    ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[char]));

  // Affiche un seul des trois écrans : "home", "game" ou "results"
  function showScreen(name) {
    ["home", "game", "results"].forEach(id => $(id).classList.toggle("hidden", id !== name));
    scrollTo(0, 0);
  }

  // Crée une image qui disparaît d'elle-même si elle ne charge pas
  function createImage(src, alt = "") {
    const image = new Image();
    image.src = src;
    image.alt = alt;
    image.decoding = "async";
    image.onerror = () => image.remove();
    return image;
  }

  // Relance une animation CSS en retirant puis remettant sa classe
  function restartCssAnimation(element, ...classNames) {
    element.classList.remove(...classNames);
    void element.offsetWidth;   // force le navigateur à recalculer le style
    element.classList.add(...classNames);
  }

  // Compteur animé : fait défiler un nombre de 0 jusqu'à `target`
  function animateNumber(element, target, { prefix = "", duration = 900 } = {}) {
    if (PREFERS_REDUCED_MOTION || !target) {
      element.textContent = prefix + formatNumber(target);
      return;
    }
    const startTime = performance.now();
    const step = now => {
      const progress = Math.min((now - startTime) / duration, 1);
      const eased = 1 - Math.pow(1 - progress, 3);   // ralentit vers la fin
      element.textContent = prefix + formatNumber(target * eased);
      if (progress < 1) requestAnimationFrame(step);
    };
    requestAnimationFrame(step);
  }


  /* ==========================================================================
     5. PROFONDEUR, FOND D'ÉCRAN ET JAUGE
     ========================================================================== */

  /* Met à jour tout ce qui dépend de la profondeur affichée :
     couleur de la mer, compteur, zone, jauge latérale. */
  function renderDepth() {
    const depthRatio = Math.min(displayedDepth / MAX_DEPTH, 1);
    const rootStyle = document.documentElement.style;

    rootStyle.setProperty("--sea", `rgb(${seaColorAt(depthRatio)})`);
    rootStyle.setProperty("--depth", depthRatio.toFixed(4));
    rootStyle.setProperty("--scroll", (displayedDepth * 0.55).toFixed(1) + "px");

    $("depthNum").textContent = formatNumber(displayedDepth);
    $("zoneNow").textContent = displayedDepth < 40 ? "Surface" : ZONES[zoneIndexAt(displayedDepth)].name;
    $("depthPill").classList.toggle("diving", diveVelocity > 0.5);
    $("gFill").style.height = (depthRatio * 100) + "%";
    $("gMarker").style.top = (depthRatio * 100) + "%";
  }

  /* Anime la profondeur affichée jusqu'à `targetDepth` (accélération puis freinage). */
  function animateDepthTo(targetDepth, duration = 1900) {
    cancelAnimationFrame(depthAnimationFrame);
    const startDepth = displayedDepth;

    if (PREFERS_REDUCED_MOTION || duration === 0) {
      displayedDepth = targetDepth;
      diveVelocity = 0;
      renderDepth();
      onDepthReached();
      return;
    }

    const startTime = performance.now();
    const step = now => {
      const progress = Math.min((now - startTime) / duration, 1);
      const eased = progress < 0.5
        ? 4 * progress * progress * progress
        : 1 - Math.pow(-2 * progress + 2, 3) / 2;    // easeInOutCubic

      const previousDepth = displayedDepth;
      displayedDepth = startDepth + (targetDepth - startDepth) * eased;
      diveVelocity = displayedDepth - previousDepth;
      renderDepth();

      if (progress < 1) {
        depthAnimationFrame = requestAnimationFrame(step);
      } else {
        diveVelocity = 0;
        onDepthReached();
      }
    };
    depthAnimationFrame = requestAnimationFrame(step);
  }

  // Annonce l'entrée dans une nouvelle zone
  function onDepthReached() {
    const zoneIndex = zoneIndexAt(displayedDepth);
    if (zoneIndex > highestZoneSeen && game) {
      highestZoneSeen = zoneIndex;
      const zone = ZONES[zoneIndex];
      showToast(zone.star, `Nouvelle zone · ${formatNumber(zone.at)} m`, zone.name);
    }
  }

  // Graduations de la jauge latérale (une par zone)
  function buildGauge() {
    $("gTicks").innerHTML = ZONES
      .map(zone => `<i style="top:${zone.at / MAX_DEPTH * 100}%" data-l="${formatNumber(zone.at)} m"></i>`)
      .join("");
  }


  /* ==========================================================================
     6. BULLES, POISSONS DE FOND ET CONFETTIS
     ========================================================================== */

  /* ---------- Bulles : cercles qui montent, plus vite pendant la descente ---------- */
  const bubbleCanvas = $("bubbles");
  const bubbleContext = bubbleCanvas.getContext("2d");
  let canvasWidth = 0;
  let canvasHeight = 0;
  let bubbles = [];

  function resizeBubbleCanvas() {
    const pixelRatio = Math.min(devicePixelRatio || 1, 2);
    canvasWidth = innerWidth;
    canvasHeight = innerHeight;
    bubbleCanvas.width = canvasWidth * pixelRatio;
    bubbleCanvas.height = canvasHeight * pixelRatio;
    bubbleContext.setTransform(pixelRatio, 0, 0, pixelRatio, 0, 0);

    const bubbleCount = Math.round(canvasWidth * canvasHeight / 30000) + 14;
    bubbles = Array.from({ length: bubbleCount }, () => ({
      x: Math.random() * canvasWidth,
      y: Math.random() * canvasHeight,
      radius: Math.random() * 7 + 2,
      depthFactor: Math.random() * 0.8 + 0.2,   // 0.2 = lointaine et lente, 1 = proche et rapide
      wobblePhase: Math.random() * Math.PI * 2,
    }));
  }

  function drawBubbles(timestamp) {
    if (!document.hidden) {
      bubbleContext.clearRect(0, 0, canvasWidth, canvasHeight);
      const speed = 18 + Math.abs(diveVelocity) * 7;
      bubbleContext.lineWidth = 2;
      bubbleContext.strokeStyle = "#fff";

      for (const bubble of bubbles) {
        bubble.y -= bubble.depthFactor * speed * 0.016 * (1 + bubble.depthFactor);
        bubble.x += Math.sin(timestamp / 1800 + bubble.wobblePhase) * 0.35 * bubble.depthFactor;

        // Une bulle qui sort par le haut réapparaît en bas
        if (bubble.y < -12) {
          bubble.y = canvasHeight + 12;
          bubble.x = Math.random() * canvasWidth;
        }

        bubbleContext.globalAlpha = 0.18 + 0.3 * bubble.depthFactor;
        bubbleContext.beginPath();
        bubbleContext.arc(bubble.x, bubble.y, bubble.radius, 0, Math.PI * 2);
        bubbleContext.stroke();
      }
    }
    requestAnimationFrame(drawBubbles);
  }

  /* ---------- Poissons de fond : silhouettes de Pokémon qui traversent l'écran ---------- */
  const MAX_SWIMMERS = 4;

  function spawnSwimmer() {
    if (PREFERS_REDUCED_MOTION || document.hidden) return;
    const container = $("swimmers");
    if (container.children.length >= MAX_SWIMMERS) return;

    const zone = ZONES[zoneIndexAt(displayedDepth)];
    const pokemonId = zone.fish[Math.floor(Math.random() * zone.fish.length)];
    const depthRatio = Math.min(displayedDepth / MAX_DEPTH, 1);
    const swimsRightToLeft = Math.random() < 0.5;
    const size = 70 + Math.random() * 120;

    const swimmer = document.createElement("div");
    swimmer.className = "swimmer" + (swimsRightToLeft ? " rtl" : " flip");
    swimmer.style.setProperty("--y", (8 + Math.random() * 78) + "%");
    swimmer.style.setProperty("--sz", size + "px");
    swimmer.style.setProperty("--dur", (26 + Math.random() * 22) + "s");

    // Silhouettes sombres en eau claire, pâles en eau profonde
    const isDeepWater = depthRatio > 0.45;
    swimmer.style.setProperty("--op", isDeepWater ? ".1" : ".17");
    swimmer.style.setProperty("--flt", isDeepWater ? "brightness(0) invert(1)" : "brightness(0)");

    swimmer.appendChild(createImage(artworkUrl(pokemonId)));
    swimmer.addEventListener("animationend", () => swimmer.remove());
    container.appendChild(swimmer);
  }

  /* ---------- Confettis pour les belles réponses ---------- */
  const confettiCanvas = $("fx");
  const confettiContext = confettiCanvas.getContext("2d");
  let confetti = [];
  let confettiAnimationFrame = 0;

  function launchConfetti(tier) {
    if (PREFERS_REDUCED_MOTION) return;
    confettiCanvas.width = innerWidth;
    confettiCanvas.height = innerHeight;

    const card = $("qCard").getBoundingClientRect();
    const pieceCount = tier === 5 ? 140 : tier === 4 ? 80 : 40;
    const colors = tier === 5
      ? ["#ffcb05", "#ffe680", "#fff", "#ff9d00"]
      : [TIER_COLORS[tier], "#fff", "#ffe680"];

    for (let i = 0; i < pieceCount; i++) {
      const angle = Math.random() * Math.PI * 2;
      const speed = 3 + Math.random() * (tier === 5 ? 9 : 6);
      confetti.push({
        x: card.left + card.width / 2,
        y: card.top + 110,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed - 4,
        gravity: 0.22,
        size: 3 + Math.random() * 5,
        rotation: Math.random() * 6,
        color: colors[i % colors.length],
        life: 1,
      });
    }
    if (!confettiAnimationFrame) confettiAnimationFrame = requestAnimationFrame(drawConfetti);
  }

  function drawConfetti() {
    confettiContext.clearRect(0, 0, confettiCanvas.width, confettiCanvas.height);
    confetti = confetti.filter(piece => piece.life > 0);

    for (const piece of confetti) {
      piece.vy += piece.gravity;
      piece.x += piece.vx;
      piece.y += piece.vy;
      piece.vx *= 0.985;
      piece.rotation += 0.15;
      piece.life -= 0.014;

      confettiContext.save();
      confettiContext.globalAlpha = Math.max(piece.life, 0);
      confettiContext.translate(piece.x, piece.y);
      confettiContext.rotate(piece.rotation);
      confettiContext.fillStyle = piece.color;
      confettiContext.fillRect(-piece.size / 2, -piece.size / 4, piece.size, piece.size / 2);
      confettiContext.restore();
    }

    confettiAnimationFrame = confetti.length ? requestAnimationFrame(drawConfetti) : 0;
    if (!confettiAnimationFrame) confettiContext.clearRect(0, 0, confettiCanvas.width, confettiCanvas.height);
  }


  /* ==========================================================================
     7. NOTIFICATION (TOAST)
     ========================================================================== */

  let toastTimeout;

  function showToast(pokemonId, smallText, bigText) {
    const toast = $("toast");
    toast.innerHTML = "";

    const textBlock = document.createElement("div");
    textBlock.innerHTML = `<small>${escapeHtml(smallText)}</small><b>${escapeHtml(bigText)}</b>`;

    toast.appendChild(createImage(artworkUrl(pokemonId)));
    toast.appendChild(textBlock);
    toast.classList.remove("hidden");

    clearTimeout(toastTimeout);
    toastTimeout = setTimeout(() => toast.classList.add("hidden"), 3800);
  }


  /* ==========================================================================
     8. ÉCRAN D'ACCUEIL
     ========================================================================== */

  function renderHome() {
    // Statistiques
    const statCards = [
      ["Meilleure profondeur", stats.best ? formatNumber(stats.best) + " m" : "—"],
      ["Plongées", stats.dives],
      ["Krillions trouvés", stats.krillions],
    ];
    $("stats").innerHTML = statCards
      .map(([label, value]) => `<div class="stat"><b>${value}</b><span>${label}</span></div>`)
      .join("");

    // Légende des paliers (accueil + fenêtre d'aide)
    const legendHtml = TIERS.slice(1).map((tier, i) =>
      `<span class="tchip"><i style="background:${TIER_COLORS[i + 1]}"></i>${tier.name} <b>${tier.pts}</b></span>`
    ).join("");
    $("legend").innerHTML = legendHtml;
    $("legend2").innerHTML = legendHtml;

    showScreen("home");
    animateDepthTo(0, 900);
    highestZoneSeen = 0;
  }


  /* ==========================================================================
     9. DÉROULEMENT D'UNE PARTIE
     ========================================================================== */

  function startGame() {
    const seed = "plongee-" + Math.random().toString(36).slice(2);
    game = {
      seed,
      questions: Engine.makeRound(seed, QUESTIONS_PER_DIVE),
      index: 0,              // question en cours
      results: [],           // un résultat par question terminée
      totalPoints: 0,
      deadline: 0,           // instant (performance.now) où le chrono expire
      timerId: 0,
      locked: true,          // true entre une réponse validée et la question suivante
      lastSubmitAt: 0,
      tries: [],             // mauvaises tentatives de la question en cours
      skipped: false,
    };
    highestZoneSeen = 0;
    displayedDepth = 0;
    renderDepth();
    renderProgressBar();
    showScreen("game");
    showQuestion();
  }

  // Barre de progression : une pastille par question, colorée selon le palier obtenu
  function renderProgressBar() {
    $("progress").innerHTML = game.questions.map((_, i) => {
      const className = i === game.index ? "now" : game.results[i] ? "t" + game.results[i].tier : "";
      return `<i class="${className}"></i>`;
    }).join("");
  }

  /* ---------- Affichage d'une question ---------- */
  function showQuestion() {
    const question = game.questions[game.index];
    game.locked = false;
    game.tries = [];

    $("reveal").classList.add("hidden");
    $("ask").classList.remove("hidden");
    $("qChip").textContent = `${game.index + 1} / ${game.questions.length} · ${question.label}`;
    $("qText").textContent = question.text;

    const hint = $("qHint");
    hint.textContent = question.hint || "";
    hint.classList.toggle("hidden", !question.hint);

    const input = $("ans");
    input.value = "";
    input.disabled = false;
    input.classList.remove("bad", "shake");
    $("submit").disabled = false;
    $("skip").disabled = false;
    $("skip").textContent = "Passer";
    $("fb").className = "fb hidden";
    $("tries").innerHTML = "";

    restartCssAnimation($("qText"), "in");
    input.focus({ preventScroll: true });
    renderProgressBar();

    // Chronomètre
    game.deadline = performance.now() + TIME_LIMIT_SECONDS * 1000;
    clearInterval(game.timerId);
    game.timerId = setInterval(updateTimer, 100);
    updateTimer();
  }

  function updateTimer() {
    const msLeft = Math.max(0, game.deadline - performance.now());
    $("tNum").textContent = Math.ceil(msLeft / 1000);
    $("tRing").style.strokeDashoffset = TIMER_RING_LENGTH * (1 - msLeft / (TIME_LIMIT_SECONDS * 1000));
    $("timer").classList.toggle("low", msLeft < 6000);
    if (msLeft <= 0) submitAnswer("timeout");
  }

  /* ---------- Validation d'une réponse ----------
     how = "enter"   : le joueur valide ce qu'il a tapé.
                       Bonne réponse -> la question est verrouillée.
                       Mauvaise ou inconnue -> il peut réessayer tant qu'il reste du temps.
     how = "skip"    : le joueur abandonne.
     how = "timeout" : le temps est écoulé, on valide ce qui est tapé (ça peut encore être juste). */
  function submitAnswer(how = "enter") {
    if (!game || game.locked) return;

    const question = game.questions[game.index];
    const typedText = $("ans").value.trim();
    const lastTry = game.tries.length ? game.tries[game.tries.length - 1].raw : "";
    const secondsLeftMs = game.deadline - performance.now();
    game.skipped = how === "skip";

    // Abandon
    if (how === "skip") return finalizeQuestion(question, lastTry, null);

    // Champ vide
    if (!typedText) {
      if (how === "timeout") return finalizeQuestion(question, lastTry, null);
      return showNudge("Tapez d'abord quelque chose.");
    }

    // Réponse déjà essayée
    const key = Engine.norm(typedText);
    if (game.tries.some(attempt => attempt.key === key)) {
      if (how === "timeout") return finalizeQuestion(question, typedText, null);
      return showNudge("Vous avez déjà essayé celle-là.");
    }

    // Jugement
    const judgement = Engine.judge(question, typedText);
    if (judgement.status === "ok") return finalizeQuestion(question, typedText, judgement);

    game.tries.push({ raw: typedText, key, judgement });
    if (how === "timeout" || secondsLeftMs < 1200) return finalizeQuestion(question, typedText, judgement);
    showWrongAnswer(judgement, typedText);
  }

  // Petit message d'avertissement sous le champ de saisie
  function showNudge(message) {
    const feedback = $("fb");
    feedback.textContent = message;
    feedback.className = "fb warn";
    restartCssAnimation($("ans"), "shake");
    $("ans").focus();
  }

  // Mauvaise réponse : on explique et on laisse réessayer
  function showWrongAnswer(judgement, typedText) {
    const question = game.questions[game.index];
    const explanation = judgement.status === "wrong" && question.explain
      ? question.explain(judgement.real)
      : null;

    let message;
    if (explanation) {
      message = `${escapeHtml(explanation)} Réessayez !`;
    } else if (judgement.status === "wrong") {
      message = `<b>${escapeHtml(judgement.real.ent.n)}</b> est bien ${CAT_LABEL[judgement.real.cat] || "un nom du jeu"}, mais ne correspond pas à cette question. Réessayez !`;
    } else {
      message = `<b>${escapeHtml(typedText)}</b> n'est pas dans notre liste pour cette question. Réessayez !`;
    }

    const feedback = $("fb");
    feedback.innerHTML = message;
    feedback.className = "fb bad";

    $("tries").innerHTML = game.tries.map(attempt => `<span class="try">${escapeHtml(attempt.raw)}</span>`).join("");
    $("skip").textContent = "Abandonner";

    const input = $("ans");
    restartCssAnimation(input, "shake", "bad");
    input.value = "";
    input.focus();
    if (navigator.vibrate) navigator.vibrate(30);
  }

  /* ---------- Fin d'une question : calcul des points et révélation ---------- */
  function finalizeQuestion(question, typedText, judgement) {
    game.locked = true;
    clearInterval(game.timerId);
    game.lastSubmitAt = Date.now();

    if (!judgement) judgement = typedText ? Engine.judge(question, typedText) : { status: "empty" };

    const isCorrect = judgement.status === "ok";
    const tier = isCorrect ? judgement.answer.tier : 0;
    const points = TIERS[tier].pts;

    game.results.push({
      raw: typedText,
      tier,
      pts: points,
      tries: game.tries.length + (isCorrect ? 1 : 0),
      name: isCorrect ? judgement.answer.n : null,
      ref: isCorrect ? judgement.answer.ref : null,
    });
    game.totalPoints += points;

    $("ans").disabled = true;
    $("submit").disabled = true;
    $("skip").disabled = true;

    showReveal(question, typedText, judgement, tier, points);
    animateDepthTo(game.totalPoints * METERS_PER_POINT);
    renderProgressBar();
    if (tier >= 3) launchConfetti(tier);
  }

  /* ---------- Texte du Pokédex (en français, via PokéAPI) ---------- */
  const pokedexCache = {};

  async function loadPokedexEntry(pokemonId) {
    if (pokedexCache[pokemonId] !== undefined) return pokedexCache[pokemonId];
    try {
      const controller = new AbortController();
      const timeout = setTimeout(() => controller.abort(), 5000);
      const response = await fetch(`https://pokeapi.co/api/v2/pokemon-species/${pokemonId}`, { signal: controller.signal });
      clearTimeout(timeout);

      const species = await response.json();
      const frenchEntries = species.flavor_text_entries.filter(entry => entry.language.name === "fr");
      pokedexCache[pokemonId] = frenchEntries.length
        ? frenchEntries[frenchEntries.length - 1].flavor_text.replace(/[\f\n\r]+/g, " ")
        : null;
    } catch {
      pokedexCache[pokemonId] = null;
    }
    return pokedexCache[pokemonId];
  }

  /* ---------- Écran de révélation (après chaque question) ---------- */
  function typeTag(type) {
    return `<span class="tag" data-type="${type}">${escapeHtml(Engine.typeName(type))}</span>`;
  }

  function showReveal(question, typedText, judgement, tier, points) {
    // Quelle image afficher ?
    let ref = null;
    if (judgement.status === "ok") {
      ref = judgement.answer.ref;
    } else if (judgement.status === "wrong" && judgement.real.ent) {
      ref = { kind: judgement.real.cat === "pokemon" ? "pokemon" : "", id: judgement.real.ent.id };
    }

    const artBox = $("rvArt");
    artBox.innerHTML = "";
    artBox.style.setProperty("--rv", TIER_COLORS[tier]);

    if (ref && ref.kind === "pokemon" && ref.id) {
      artBox.appendChild(createImage(artworkUrl(ref.id), judgement.answer ? judgement.answer.n : ""));
    } else if (ref && ref.kind === "item" && ref.icon) {
      const icon = createImage(itemIconUrl(ref.icon));
      icon.style.imageRendering = "pixelated";
      icon.style.padding = "22px";
      artBox.appendChild(icon);
    }
    if (!artBox.firstChild) {
      // Pas d'image : on affiche l'initiale (ou une croix si raté)
      const initial = tier ? escapeHtml((judgement.answer ? judgement.answer.n : "?")[0]) : "×";
      artBox.innerHTML = `<span class="mono-g">${initial}</span>`;
    }

    // Textes
    let name = "";
    let typedNote = "";
    let line = "";
    let tags = "";

    if (judgement.status === "ok") {
      name = judgement.answer.n;
      if (typedText && judgement.fuzzy) typedNote = `« ${typedText} » → compté comme ${name}`;

      line = TIER_TAGLINES[tier];
      if (judgement.answer.share) {
        const oneIn = Math.max(2, Math.round(1 / judgement.answer.share));
        line += ` <span class="muted">Nous estimons qu'environ 1 joueur sur ${formatNumber(oneIn)} répondrait ça.</span>`;
      }
      if (game.tries.length) line += ` <span class="muted">(Trouvé à la tentative ${game.tries.length + 1}.)</span>`;

      if (ref && ref.types) tags = ref.types.map(typeTag).join("");
      if (ref && ref.kind === "move") {
        tags = typeTag(ref.type) + `<span class="tag">${escapeHtml(Engine.moveClassName(ref.cls))}</span>`;
      }

    } else if (judgement.status === "wrong") {
      name = judgement.real.ent.n;
      const explanation = question.explain && question.explain(judgement.real);
      line = explanation
        ? escapeHtml(explanation)
        : `${escapeHtml(name)} est bien ${CAT_LABEL[judgement.real.cat] || "un nom du jeu"}, mais ne correspond pas à cette question.`;
      if (judgement.real.ent.t) tags = judgement.real.ent.t.map(typeTag).join("");

    } else {
      name = typedText || "Aucune réponse";
      if (game.tries.length > 1) {
        line = `Pas de chance après ${game.tries.length} tentatives. Mieux vaut plonger profond que viser large.`;
      } else if (typedText) {
        line = "Ce n'est pas dans notre liste pour cette question. (Les fautes de frappe d'une lettre ou deux sont pardonnées.)";
      } else if (game.skipped) {
        line = "Passé : la mer garde parfois ses secrets.";
      } else {
        line = "Temps écoulé : la mer est patiente, mais pas le chrono.";
      }
    }

    $("rvName").textContent = name;
    $("rvTyped").textContent = typedNote;

    const badge = $("rvBadge");
    badge.textContent = TIERS[tier].name;
    badge.className = "badge t" + tier;

    $("rvLine").innerHTML = line;
    $("rvTags").innerHTML = tags;

    // Jauge de rareté : un segment par palier atteint
    $("rvMeter").innerHTML = [1, 2, 3, 4, 5].map(t =>
      `<i class="${tier >= t ? "on" : ""} ${tier === t ? "cur" : ""}" style="--c:${TIER_COLORS[t]}"></i>`
    ).join("");

    animateNumber($("rvPts"), points * METERS_PER_POINT, { prefix: "+" });

    const isLastQuestion = game.index === game.questions.length - 1;
    $("next").firstChild.textContent = isLastQuestion ? "Voir ma profondeur " : "Question suivante ";

    $("ask").classList.add("hidden");
    $("reveal").classList.remove("hidden");

    // Entrée du Pokédex (affichée dès qu'elle est chargée, si on est toujours sur cette question)
    const pokedexLine = $("rvDex");
    pokedexLine.classList.add("hidden");
    if (judgement.status === "ok" && ref && ref.kind === "pokemon" && ref.id) {
      const questionIndex = game.index;
      loadPokedexEntry(ref.id).then(text => {
        const stillOnSameReveal = game && game.index === questionIndex && !$("reveal").classList.contains("hidden");
        if (text && stillOnSameReveal) {
          pokedexLine.textContent = "« " + text + " »";
          pokedexLine.classList.remove("hidden");
        }
      });
    }
  }

  // Passe à la question suivante, ou aux résultats après la dernière
  function advance() {
    if (!game || !game.locked || $("reveal").classList.contains("hidden")) return;
    game.index++;
    if (game.index >= game.questions.length) showResults();
    else showQuestion();
  }


  /* ==========================================================================
     10. ÉCRAN DE RÉSULTATS ET PARTAGE
     ========================================================================== */

  function showResults() {
    const depth = game.totalPoints * METERS_PER_POINT;
    const zone = ZONES[zoneIndexAt(depth)];

    // Mise à jour des statistiques enregistrées
    if (depth > stats.best) storage.set("best", depth);
    storage.set("dives", stats.dives + 1);
    storage.set("krillions", stats.krillions + game.results.filter(r => r.tier === 5).length);

    $("resMode").textContent = "Plongée terminée";
    $("resZone").textContent = zone.name;
    $("resCreature").innerHTML = "";
    $("resCreature").appendChild(createImage(artworkUrl(zone.star)));

    // Grille de carrés colorés (un par question)
    $("resGrid").innerHTML = game.results
      .map((result, i) => `<span class="sq t${result.tier}" style="--i:${i}"></span>`)
      .join("");

    // Détail question par question
    const random = Engine.rng(game.seed + "cuts");
    $("resList").innerHTML = game.results.map((result, i) => {
      const question = game.questions[i];
      const tier = result.tier;
      const ref = result.ref;

      let thumbnail;
      if (ref && ref.kind === "pokemon") thumbnail = `<img src="${thumbnailUrl(ref.id)}" alt="">`;
      else if (ref && ref.kind === "item") thumbnail = `<img src="${itemIconUrl(ref.icon)}" alt="">`;
      else thumbnail = tier ? escapeHtml((result.name || "?")[0]) : "×";

      // Pour les réponses pas assez rares : quelques exemples de perles rares
      const missedGems = tier < 4
        ? `<div class="miss">${Engine.deepCuts(question, 3, random).map(escapeHtml).join(", ")}</div>`
        : "";

      const attemptNote = result.tries > 1 && result.tier
        ? `<em class="tries-n">tentative ${result.tries}</em>`
        : "";

      return `<li style="--i:${i}">
        <div class="th" style="--c:${TIER_COLORS[tier]}">${thumbnail}</div>
        <div>
          <div class="q">${escapeHtml(question.text)}</div>
          <div class="a">${escapeHtml(result.name || result.raw || "—")}${attemptNote}</div>
          ${missedGems}
        </div>
        <div class="pts">+${formatNumber(result.pts * METERS_PER_POINT)}<span style="--c:${TIER_COLORS[tier]}">${TIERS[tier].name}</span></div>
      </li>`;
    }).join("");

    $("shareMsg").textContent = "";
    showScreen("results");

    // Compteur de profondeur animé
    const depthElement = $("resDepth");
    depthElement.textContent = "0";
    animateNumber(depthElement, depth, { duration: PREFERS_REDUCED_MOTION ? 1 : 1600 });
  }

  // Copie un résumé à partager dans le presse-papiers
  async function shareResult() {
    const depth = game.totalPoints * METERS_PER_POINT;
    const text = [
      "PokéKrillion 🔴🌊",
      `${formatNumber(depth)} m · ${ZONES[zoneIndexAt(depth)].name}`,
      game.results.map(result => EMOJI[result.tier]).join(""),
    ].join("\n");

    try {
      await navigator.clipboard.writeText(text);
      $("shareMsg").textContent = "Copié dans le presse-papiers !";
    } catch {
      $("shareMsg").textContent = text;   // à défaut, on affiche le texte pour le copier à la main
    }
  }


  /* ==========================================================================
     11. CODE DE SAUVEGARDE
     Permet de retrouver sa progression sur un autre appareil ou une autre adresse.
     Format : "PK2-" + JSON encodé en base64  ({ b: meilleure profondeur, n: plongées, k: krillions }).
     Les anciens codes "PK1-" sont aussi acceptés : seule la meilleure profondeur est reprise.
     ========================================================================== */

  const SAVE_PREFIX = "PK2-";
  const LEGACY_SAVE_PREFIX = "PK1-";

  const exportSaveCode = () => SAVE_PREFIX + btoa(JSON.stringify({
    b: stats.best,
    n: stats.dives,
    k: stats.krillions,
  }));

  const isValidNumber = value => Number.isFinite(value) && value >= 0;

  /* Retourne true si la sauvegarde a apporté du nouveau, false sinon, null si le code est invalide. */
  function importSaveCode(rawCode) {
    const code = String(rawCode).trim();
    let data;
    try {
      data = JSON.parse(atob(code.replace(LEGACY_SAVE_PREFIX, "").replace(SAVE_PREFIX, "")));
    } catch {
      return null;
    }
    if (!data || typeof data !== "object") return null;

    // On ne garde que des valeurs plausibles, et toujours la meilleure des deux (sauvegarde / actuelle)
    const importedBest = isValidNumber(data.b) ? Math.min(data.b, MAX_DEPTH) : 0;
    const importedDives = isValidNumber(data.n) ? Math.floor(data.n) : 0;
    const importedKrillions = isValidNumber(data.k) ? Math.floor(data.k) : 0;

    const newBest = Math.max(stats.best, importedBest);
    const newDives = Math.max(stats.dives, importedDives);
    const newKrillions = Math.max(stats.krillions, importedKrillions);

    const changed = newBest !== stats.best || newDives !== stats.dives || newKrillions !== stats.krillions;
    storage.set("best", newBest);
    storage.set("dives", newDives);
    storage.set("krillions", newKrillions);
    return changed;
  }


  /* ==========================================================================
     12. BRANCHEMENT DES BOUTONS ET DÉMARRAGE
     ========================================================================== */

  const modal = $("modal");
  const openModal = () => modal.classList.remove("hidden");
  const closeModal = () => modal.classList.add("hidden");

  function goHome(event) {
    if (event && event.preventDefault) event.preventDefault();
    if (game) clearInterval(game.timerId);
    game = null;
    renderHome();
  }

  // Boutons principaux
  $("practiceBtn").onclick = startGame;
  $("againBtn").onclick = startGame;
  $("homeBtn").onclick = goHome;
  $("brand").onclick = goHome;
  $("shareBtn").onclick = shareResult;

  // Saisie des réponses
  $("form").addEventListener("submit", event => { event.preventDefault(); submitAnswer("enter"); });
  $("skip").onclick = () => submitAnswer("skip");
  $("ans").addEventListener("input", () => $("ans").classList.remove("bad"));
  $("next").onclick = advance;

  // Clavier : Échap ferme l'aide, Entrée passe à la question suivante depuis l'écran de révélation
  document.addEventListener("keydown", event => {
    if (event.key === "Escape") closeModal();

    const canAdvance = game && game.locked
      && Date.now() - game.lastSubmitAt > 350    // évite de sauter la révélation par un Entrée trop rapide
      && !$("reveal").classList.contains("hidden")
      && !$("game").classList.contains("hidden");

    if (event.key === "Enter" && !event.repeat && canAdvance) {
      event.preventDefault();
      advance();
    }
  });

  // Fenêtre d'aide
  $("helpBtn").onclick = openModal;
  $("closeModal").onclick = closeModal;
  modal.addEventListener("click", event => { if (event.target === modal) closeModal(); });

  // Code de sauvegarde
  $("copyCode").onclick = async () => {
    const code = exportSaveCode();
    $("codeBox").value = code;
    try {
      await navigator.clipboard.writeText(code);
      $("codeMsg").textContent = "Code copié. Collez-le dans « Restaurer » sur votre autre appareil ou adresse.";
    } catch {
      $("codeBox").select();
      $("codeMsg").textContent = "Copiez le code depuis la zone ci-dessus.";
    }
  };

  $("loadCode").onclick = () => {
    const result = importSaveCode($("codeBox").value);
    if (result === null) {
      $("codeMsg").textContent = "Ce code de sauvegarde n'a pas l'air valide.";
      return;
    }
    $("codeMsg").textContent = result
      ? "Progression restaurée."
      : "Rien de nouveau à ajouter : vous avez déjà cette progression.";
    if (!game) renderHome();
  };

  addEventListener("resize", resizeBubbleCanvas);

  // Démarrage
  buildGauge();
  resizeBubbleCanvas();
  renderDepth();
  renderHome();
  if (!PREFERS_REDUCED_MOTION) {
    requestAnimationFrame(drawBubbles);
    setInterval(spawnSwimmer, 5500);
    setTimeout(spawnSwimmer, 600);
  }

  // Accès pratique depuis la console du navigateur, pour tester
  window.__pk = {
    startGame,
    get game() { return game; },
    // Force une manche avec des questions précises (ids de modèles de questions)
    forceRound(templateIds) {
      game.questions = templateIds.map(id => Engine._build(Engine._templates.find(t => t.id === id)));
      game.index = 0;
      game.results = [];
      game.totalPoints = 0;
      showQuestion();
    },
  };
})();
