(() => {
  const CLUBS = window.CL_CLUBS || [];

  const STORAGE_KEYS = {
    best: "cl_shirt_quiz_best_v1",
    solved: "cl_shirt_quiz_solved_v1",
    sound: "cl_shirt_quiz_sound_v1",
  };

  // State
  const state = {
    mode: "quiz10", // 'quiz10' | 'all' | 'survival'
    poolMode: "all", // 'all' | 'popular' (>=3 seasons)
    queue: [],
    index: 0,
    score: 0,
    streak: 0,
    bestStreak: 0,
    lives: 3,
    answered: false,
    missed: [],
    currentClub: null,
    currentChoices: [],
    soundOn: true,
    bestScores: {},
    solvedIds: new Set(),
  };

  // DOM refs
  const els = {
    subtitleInfo: document.getElementById("subtitle-info"),
    collectionCount: document.getElementById("collection-count"),
    btnCollection: document.getElementById("btn-collection"),
    btnSound: document.getElementById("btn-sound"),
    soundIcon: document.getElementById("sound-icon"),
    segBtns: Array.from(document.querySelectorAll(".seg-btn")),
    btnPool: document.getElementById("btn-pool"),
    poolLabel: document.getElementById("pool-label"),
    hudProgressLabel: document.getElementById("hud-progress-label"),
    hudProgress: document.getElementById("hud-progress"),
    hudScore: document.getElementById("hud-score"),
    hudThirdLabel: document.getElementById("hud-third-label"),
    hudThird: document.getElementById("hud-third"),
    hudBest: document.getElementById("hud-best"),
    progressFill: document.getElementById("progress-fill"),
    gameScreen: document.getElementById("game-screen"),
    shirtImg: document.getElementById("shirt-img"),
    shirtLoader: document.getElementById("shirt-loader"),
    shirtPrompt: document.getElementById("shirt-prompt"),
    choicesGrid: document.getElementById("choices-grid"),
    feedbackBar: document.getElementById("feedback-bar"),
    feedbackBadge: document.getElementById("feedback-badge"),
    feedbackTitle: document.getElementById("feedback-title"),
    feedbackMeta: document.getElementById("feedback-meta"),
    btnNext: document.getElementById("btn-next"),
    resultScreen: document.getElementById("result-screen"),
    resultTrophy: document.getElementById("result-trophy"),
    resultHeading: document.getElementById("result-heading"),
    resultSub: document.getElementById("result-sub"),
    resScore: document.getElementById("res-score"),
    resAccuracy: document.getElementById("res-accuracy"),
    resStreak: document.getElementById("res-streak"),
    missedSection: document.getElementById("missed-section"),
    missedList: document.getElementById("missed-list"),
    btnPlayAgain: document.getElementById("btn-play-again"),
    btnOpenCollectionEnd: document.getElementById("btn-open-collection-end"),
    modal: document.getElementById("collection-modal"),
    modalBackdrop: document.getElementById("modal-backdrop"),
    btnCloseModal: document.getElementById("btn-close-modal"),
    modalSub: document.getElementById("modal-sub"),
    collectionSearch: document.getElementById("collection-search"),
    collectionGrid: document.getElementById("collection-grid"),
  };

  // Web Audio gentle sound effects
  let audioCtx = null;
  function playTone(type) {
    if (!state.soundOn) return;
    try {
      const Ctx = window.AudioContext || window.webkitAudioContext;
      if (!Ctx) return;
      if (!audioCtx) audioCtx = new Ctx();
      if (audioCtx.state === "suspended") audioCtx.resume();

      const now = audioCtx.currentTime;
      const playNote = (freq, start, dur, gainVal, wave = "sine") => {
        const osc = audioCtx.createOscillator();
        const gain = audioCtx.createGain();
        osc.type = wave;
        osc.frequency.setValueAtTime(freq, now + start);
        gain.gain.setValueAtTime(0.0001, now + start);
        gain.gain.exponentialRampToValueAtTime(gainVal, now + start + 0.015);
        gain.gain.exponentialRampToValueAtTime(0.0001, now + start + dur);
        osc.connect(gain);
        gain.connect(audioCtx.destination);
        osc.start(now + start);
        osc.stop(now + start + dur + 0.02);
      };

      if (type === "correct") {
        playNote(523.25, 0, 0.14, 0.14, "triangle");
        playNote(659.25, 0.08, 0.18, 0.14, "triangle");
        playNote(783.99, 0.16, 0.24, 0.12, "triangle");
      } else if (type === "wrong") {
        playNote(240, 0, 0.18, 0.13, "sawtooth");
        playNote(185, 0.12, 0.24, 0.11, "sawtooth");
      } else if (type === "finish") {
        playNote(523.25, 0, 0.14, 0.12, "triangle");
        playNote(659.25, 0.1, 0.14, 0.12, "triangle");
        playNote(783.99, 0.2, 0.14, 0.12, "triangle");
        playNote(1046.5, 0.3, 0.35, 0.14, "triangle");
      }
    } catch {
      // ignore audio errors
    }
  }

  function loadStorage() {
    try {
      const bestRaw = localStorage.getItem(STORAGE_KEYS.best);
      if (bestRaw) state.bestScores = JSON.parse(bestRaw) || {};
      const solvedRaw = localStorage.getItem(STORAGE_KEYS.solved);
      if (solvedRaw) state.solvedIds = new Set(JSON.parse(solvedRaw) || []);
      const soundRaw = localStorage.getItem(STORAGE_KEYS.sound);
      if (soundRaw !== null) state.soundOn = soundRaw === "true";
    } catch {
      // ignore storage errors
    }
    updateSoundUI();
    updateCollectionBadge();
  }

  function saveStorage() {
    try {
      localStorage.setItem(STORAGE_KEYS.best, JSON.stringify(state.bestScores));
      localStorage.setItem(STORAGE_KEYS.solved, JSON.stringify([...state.solvedIds]));
      localStorage.setItem(STORAGE_KEYS.sound, String(state.soundOn));
    } catch {
      // ignore
    }
  }

  function updateSoundUI() {
    els.soundIcon.textContent = state.soundOn ? "🔊" : "🔇";
    els.btnSound.setAttribute("aria-pressed", String(state.soundOn));
  }

  function updateCollectionBadge() {
    els.collectionCount.textContent = `${state.solvedIds.size}/${CLUBS.length}`;
  }

  function getActivePool() {
    if (state.poolMode === "popular") {
      const pop = CLUBS.filter((c) => c.seasons.length >= 3);
      return pop.length >= 10 ? pop : CLUBS;
    }
    return CLUBS;
  }

  function getBestKey() {
    return `${state.mode}_${state.poolMode}`;
  }

  function shuffle(arr) {
    const a = arr.slice();
    for (let i = a.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [a[i], a[j]] = [a[j], a[i]];
    }
    return a;
  }

  // Pick 3 smart distractors from the active pool
  function pickChoices(correctClub, pool) {
    const others = pool.filter((c) => c.id !== correctClub.id);
    // Prefer 1 distractor from same country or similar primary color if available, rest random
    const sameColorOrCountry = shuffle(
      others.filter(
        (c) =>
          (c.colorGroup && correctClub.colorGroup && c.colorGroup === correctClub.colorGroup) ||
          c.country === correctClub.country
      )
    );
    const distractors = [];
    const usedIds = new Set([correctClub.id]);

    for (const cand of sameColorOrCountry) {
      if (distractors.length >= 2) break;
      if (!usedIds.has(cand.id)) {
        distractors.push(cand);
        usedIds.add(cand.id);
      }
    }

    for (const cand of shuffle(others)) {
      if (distractors.length >= 3) break;
      if (!usedIds.has(cand.id)) {
        distractors.push(cand);
        usedIds.add(cand.id);
      }
    }

    return shuffle([correctClub, ...distractors]);
  }

  // Preload next image for instant transitions
  function preloadUpcoming() {
    const next = state.queue[state.index + 1];
    if (next && next.shirt) {
      const img = new Image();
      img.src = next.shirt;
    }
  }

  function startGame() {
    const pool = getActivePool();
    const shuffled = shuffle(pool);

    state.queue = state.mode === "quiz10" ? shuffled.slice(0, Math.min(10, shuffled.length)) : shuffled;
    state.index = 0;
    state.score = 0;
    state.streak = 0;
    state.bestStreak = 0;
    state.lives = 3;
    state.answered = false;
    state.missed = [];

    els.resultScreen.classList.add("hidden");
    els.gameScreen.classList.remove("hidden");

    updatePoolButton();
    renderQuestion();
  }

  function updatePoolButton() {
    const popCount = CLUBS.filter((c) => c.seasons.length >= 3).length;
    if (state.poolMode === "popular") {
      els.poolLabel.textContent = `Topclubs (${popCount})`;
      els.btnPool.classList.add("filtered");
    } else {
      els.poolLabel.textContent = `Alle clubs (${CLUBS.length})`;
      els.btnPool.classList.remove("filtered");
    }
  }

  function updateHUD() {
    const total = state.queue.length;
    if (state.mode === "survival") {
      els.hudProgressLabel.textContent = "Ronde";
      els.hudProgress.textContent = `${state.index + 1}`;
      els.hudThirdLabel.textContent = "Levens";
      els.hudThird.textContent = "❤️".repeat(Math.max(0, state.lives)) + "🖤".repeat(Math.max(0, 3 - state.lives));
    } else {
      els.hudProgressLabel.textContent = "Vraag";
      els.hudProgress.textContent = `${Math.min(state.index + 1, total)} / ${total}`;
      els.hudThirdLabel.textContent = "Reeks";
      els.hudThird.textContent = `🔥 ${state.streak}`;
    }

    els.hudScore.textContent = String(state.score);
    const best = state.bestScores[getBestKey()] || 0;
    els.hudBest.textContent = String(Math.max(best, state.score));

    const pct =
      state.mode === "survival"
        ? Math.min(100, ((state.index + (state.answered ? 1 : 0)) / Math.max(1, CLUBS.length)) * 100)
        : ((state.index + (state.answered ? 1 : 0)) / Math.max(1, total)) * 100;
    els.progressFill.style.width = `${pct}%`;
  }

  function formatSeasons(seasons) {
    if (!seasons || !seasons.length) return "";
    const count = seasons.length;
    if (count === 1) return `1× in de Champions League (${seasons[0].replace("-", "/")})`;
    const first = seasons[0].replace("-", "/");
    const last = seasons[seasons.length - 1].replace("-", "/");
    return `${count}× in de Champions League (${first} – ${last})`;
  }

  function renderQuestion() {
    if (state.index >= state.queue.length) {
      finishGame();
      return;
    }

    state.answered = false;
    const club = state.queue[state.index];
    state.currentClub = club;
    state.currentChoices = pickChoices(club, getActivePool());

    els.feedbackBar.classList.add("hidden");
    els.feedbackBar.classList.remove("is-correct", "is-wrong");
    els.shirtPrompt.textContent = "Welke club hoort bij dit shirt?";

    // Load shirt image smoothly
    els.shirtImg.classList.remove("pop");
    els.shirtImg.classList.add("loading");
    els.shirtLoader.classList.add("visible");

    const imgSrc = club.shirt;
    els.shirtImg.onload = () => {
      els.shirtLoader.classList.remove("visible");
      els.shirtImg.classList.remove("loading");
      void els.shirtImg.offsetWidth;
      els.shirtImg.classList.add("pop");
    };
    els.shirtImg.onerror = () => {
      els.shirtLoader.classList.remove("visible");
      els.shirtImg.classList.remove("loading");
    };
    els.shirtImg.src = imgSrc;
    els.shirtImg.alt = "Voetbalshirt om te raden";

    // Render 4 club buttons
    els.choicesGrid.innerHTML = "";
    state.currentChoices.forEach((choice, idx) => {
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = "choice-btn";
      btn.dataset.clubId = choice.id;
      btn.innerHTML = `
        <span class="choice-key" aria-hidden="true">${idx + 1}</span>
        <span class="choice-name"></span>
        <span class="choice-icon" aria-hidden="true"></span>
      `;
      btn.querySelector(".choice-name").textContent = choice.name;
      btn.addEventListener("click", () => handleChoice(choice, btn));
      els.choicesGrid.appendChild(btn);
    });

    updateHUD();
    preloadUpcoming();
  }

  function handleChoice(chosen, clickedBtn) {
    if (state.answered) return;
    state.answered = true;

    const correct = state.currentClub;
    const isCorrect = chosen.id === correct.id;
    const buttons = Array.from(els.choicesGrid.querySelectorAll(".choice-btn"));

    buttons.forEach((btn) => {
      btn.disabled = true;
      const isRightBtn = btn.dataset.clubId === correct.id;
      if (isRightBtn) {
        btn.classList.add("correct");
        btn.querySelector(".choice-icon").textContent = "✓";
      } else if (btn === clickedBtn && !isCorrect) {
        btn.classList.add("wrong");
        btn.querySelector(".choice-icon").textContent = "✕";
      } else {
        btn.classList.add("dimmed");
      }
    });

    if (isCorrect) {
      state.score += 1;
      state.streak += 1;
      if (state.streak > state.bestStreak) state.bestStreak = state.streak;
      state.solvedIds.add(correct.id);
      updateCollectionBadge();
      playTone("correct");
      els.feedbackBar.classList.add("is-correct");
      els.feedbackTitle.textContent = `Goed! ${correct.name}`;
      els.shirtPrompt.textContent = `${correct.name} (${correct.countryName})`;
    } else {
      state.streak = 0;
      state.missed.push(correct);
      if (state.mode === "survival") {
        state.lives -= 1;
      }
      playTone("wrong");
      els.feedbackBar.classList.add("is-wrong");
      els.feedbackTitle.textContent = `Helaas — dit is ${correct.name}`;
      els.shirtPrompt.textContent = `Juiste club: ${correct.name} (${correct.countryName})`;
    }

    // Update best score
    const bestKey = getBestKey();
    if (state.score > (state.bestScores[bestKey] || 0)) {
      state.bestScores[bestKey] = state.score;
    }
    saveStorage();

    // Club badge + metadata
    if (correct.badge) {
      els.feedbackBadge.src = correct.badge;
      els.feedbackBadge.alt = `Logo ${correct.name}`;
      els.feedbackBadge.classList.remove("hidden");
    } else {
      els.feedbackBadge.classList.add("hidden");
    }
    els.feedbackMeta.textContent = `${correct.countryName} · ${formatSeasons(correct.seasons)}`;

    const isGameOver =
      (state.mode === "survival" && state.lives <= 0) || state.index + 1 >= state.queue.length;
    els.btnNext.innerHTML = isGameOver
      ? `Bekijk resultaat <span class="arrow" aria-hidden="true">→</span>`
      : `Volgende <span class="arrow" aria-hidden="true">→</span>`;

    els.feedbackBar.classList.remove("hidden");
    updateHUD();
  }

  function nextQuestion() {
    if (!state.answered) return;
    if ((state.mode === "survival" && state.lives <= 0) || state.index + 1 >= state.queue.length) {
      finishGame();
      return;
    }
    state.index += 1;
    renderQuestion();
  }

  function finishGame() {
    playTone("finish");
    els.gameScreen.classList.add("hidden");
    els.resultScreen.classList.remove("hidden");

    const played = state.mode === "survival" ? state.index + 1 : state.queue.length;
    const pct = played > 0 ? Math.round((state.score / played) * 100) : 0;

    let trophy = "⚽";
    let heading = "Goed geprobeerd!";
    if (pct >= 90) {
      trophy = "🏆";
      heading = "Champions League-kampioen!";
    } else if (pct >= 70) {
      trophy = "🥇";
      heading = "Sterke shirtkennis!";
    } else if (pct >= 50) {
      trophy = "🥈";
      heading = "Lekker bezig!";
    }

    els.resultTrophy.textContent = trophy;
    els.resultHeading.textContent = heading;
    els.resultSub.textContent =
      state.mode === "survival"
        ? `Je overleefde ${state.score} goed geraden shirts in 3 Levens.`
        : `Je raadde ${state.score} van de ${played} Champions League-shirts goed.`;

    els.resScore.textContent = state.mode === "survival" ? `${state.score}` : `${state.score}/${played}`;
    els.resAccuracy.textContent = `${pct}%`;
    els.resStreak.textContent = `${state.bestStreak}`;

    if (state.missed.length > 0) {
      els.missedSection.classList.remove("hidden");
      els.missedList.innerHTML = "";
      state.missed.forEach((club) => {
        const div = document.createElement("div");
        div.className = "missed-item";
        div.innerHTML = `
          <img src="${club.shirt}" alt="${club.name}" loading="lazy" />
          <div>
            <div class="missed-item-name">${club.name}</div>
            <div class="missed-item-country"><span class="country-tag">${club.country}</span> ${club.countryName} · ${club.seasons.length}× CL</div>
          </div>
        `;
        els.missedList.appendChild(div);
      });
    } else {
      els.missedSection.classList.add("hidden");
    }
  }

  // Collection modal
  function openCollection() {
    els.modalSub.textContent = `${state.solvedIds.size} van de ${CLUBS.length} clubs goed geraden (CL 2016/17 – 2026/27)`;
    els.collectionSearch.value = "";
    renderCollection("");
    els.modal.classList.remove("hidden");
    els.collectionSearch.focus();
  }

  function closeCollection() {
    els.modal.classList.add("hidden");
  }

  function renderCollection(query) {
    const q = query.trim().toLowerCase();
    const list = CLUBS.filter(
      (c) =>
        !q ||
        c.name.toLowerCase().includes(q) ||
        c.countryName.toLowerCase().includes(q) ||
        c.country.toLowerCase().includes(q)
    ).sort((a, b) => b.seasons.length - a.seasons.length || a.name.localeCompare(b.name, "nl"));

    els.collectionGrid.innerHTML = "";
    const frag = document.createDocumentFragment();
    list.forEach((club) => {
      const solved = state.solvedIds.has(club.id);
      const tile = document.createElement("div");
      tile.className = `club-tile${solved ? " solved" : ""}`;
      tile.innerHTML = `
        ${solved ? '<span class="club-tile-check" title="Goed geraden">✓</span>' : ""}
        <img src="${club.shirt}" alt="Shirt ${club.name}" loading="lazy" />
        <div class="club-tile-name">${club.name}</div>
        <div class="club-tile-meta"><span class="country-tag">${club.country}</span> ${club.countryName} · ${club.seasons.length}× CL</div>
      `;
      frag.appendChild(tile);
    });
    els.collectionGrid.appendChild(frag);
  }

  // Event listeners
  els.segBtns.forEach((btn) => {
    btn.addEventListener("click", () => {
      const newMode = btn.dataset.mode;
      if (newMode === state.mode && els.resultScreen.classList.contains("hidden")) return;
      state.mode = newMode;
      els.segBtns.forEach((b) => {
        const active = b.dataset.mode === newMode;
        b.classList.toggle("active", active);
        b.setAttribute("aria-selected", String(active));
      });
      startGame();
    });
  });

  els.btnPool.addEventListener("click", () => {
    state.poolMode = state.poolMode === "all" ? "popular" : "all";
    startGame();
  });

  els.btnNext.addEventListener("click", nextQuestion);
  els.btnPlayAgain.addEventListener("click", startGame);
  els.btnSound.addEventListener("click", () => {
    state.soundOn = !state.soundOn;
    updateSoundUI();
    saveStorage();
  });

  els.btnCollection.addEventListener("click", openCollection);
  els.btnOpenCollectionEnd.addEventListener("click", openCollection);
  els.btnCloseModal.addEventListener("click", closeCollection);
  els.modalBackdrop.addEventListener("click", closeCollection);
  els.collectionSearch.addEventListener("input", (e) => renderCollection(e.target.value));

  // Keyboard shortcuts (1-4 to pick, Enter/Space for next, Esc to close modal)
  window.addEventListener("keydown", (e) => {
    if (!els.modal.classList.contains("hidden")) {
      if (e.key === "Escape") closeCollection();
      return;
    }
    if (!els.resultScreen.classList.contains("hidden")) {
      if (e.key === "Enter") startGame();
      return;
    }
    if (!state.answered && ["1", "2", "3", "4"].includes(e.key)) {
      const idx = Number(e.key) - 1;
      const buttons = els.choicesGrid.querySelectorAll(".choice-btn");
      if (buttons[idx]) buttons[idx].click();
    } else if (state.answered && (e.key === "Enter" || e.key === " ")) {
      e.preventDefault();
      nextQuestion();
    }
  });

  // Service worker registration for PWA support
  if ("serviceWorker" in navigator) {
    window.addEventListener("load", () => {
      navigator.serviceWorker.register("./sw.js").catch(() => {});
    });
  }

  // Init
  loadStorage();
  els.subtitleInfo.textContent = `${CLUBS.length} Champions League-clubs (2016–2027)`;
  if (CLUBS.length >= 4) {
    startGame();
  } else {
    els.shirtPrompt.textContent = "Clubgegevens worden geladen...";
  }
})();
