(() => {
  const CLUBS = window.CL_CLUBS || [];
  const BLITZ_DURATION_MS = 60_000;

  const STORAGE_KEYS = {
    leaderboard: "cl_shirt_quiz_leaderboard_v1",
    players: "cl_shirt_quiz_players_v1",
    solved: "cl_shirt_quiz_solved_v1",
    sound: "cl_shirt_quiz_sound_v1",
  };

  const MODE_LABELS = {
    blitz60: "60 Seconden",
    quiz10: "10 Vragen",
    survival: "3 Levens",
    all: "Alle Clubs",
  };

  const state = {
    playerName: "",
    recentPlayers: [],
    mode: "blitz60", // 'blitz60' | 'quiz10' | 'survival' | 'all'
    poolMode: "all", // 'all' | 'popular'
    queue: [],
    index: 0,
    answeredCount: 0,
    score: 0,
    streak: 0,
    bestStreak: 0,
    lives: 3,
    answered: false,
    gameFinished: false,
    missed: [],
    currentClub: null,
    currentChoices: [],
    soundOn: true,
    leaderboard: { blitz60: [], quiz10: [], survival: [], all: [] },
    boardModalMode: "blitz60",
    lastEntryId: null,
    solvedIds: new Set(),
    // 60s timer state
    timeLeftMs: BLITZ_DURATION_MS,
    timerInterval: null,
    lastTickAt: 0,
    timerPaused: false,
    autoNextTimeout: null,
  };

  const els = {
    subtitleInfo: document.getElementById("subtitle-info"),
    btnPlayer: document.getElementById("btn-player"),
    playerNamePill: document.getElementById("player-name-pill"),
    btnScoreboard: document.getElementById("btn-scoreboard"),
    collectionCount: document.getElementById("collection-count"),
    btnCollection: document.getElementById("btn-collection"),
    btnSound: document.getElementById("btn-sound"),
    soundIcon: document.getElementById("sound-icon"),

    // Start screen
    startScreen: document.getElementById("start-screen"),
    startDesc: document.getElementById("start-desc"),
    startForm: document.getElementById("start-form"),
    playerNameInput: document.getElementById("player-name-input"),
    nameError: document.getElementById("name-error"),
    recentPlayers: document.getElementById("recent-players"),
    startModeCards: Array.from(document.querySelectorAll("[data-start-mode]")),
    startPoolBtns: Array.from(document.querySelectorAll("[data-start-pool]")),
    startPoolAll: document.getElementById("start-pool-all"),
    startPoolPop: document.getElementById("start-pool-pop"),
    startTopPreview: document.getElementById("start-top-preview"),
    previewTitle: document.getElementById("preview-title"),
    previewList: document.getElementById("preview-list"),
    btnStartOpenBoard: document.getElementById("btn-start-open-board"),

    // Play screen
    playWrapper: document.getElementById("play-wrapper"),
    segBtns: Array.from(document.querySelectorAll(".controls-bar .seg-btn")),
    btnPool: document.getElementById("btn-pool"),
    poolLabel: document.getElementById("pool-label"),
    hudFirstBox: document.getElementById("hud-first-box"),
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

    // Result screen
    resultScreen: document.getElementById("result-screen"),
    resultTrophy: document.getElementById("result-trophy"),
    resultRankPill: document.getElementById("result-rank-pill"),
    resultHeading: document.getElementById("result-heading"),
    resultSub: document.getElementById("result-sub"),
    resScore: document.getElementById("res-score"),
    resAccuracy: document.getElementById("res-accuracy"),
    resStreak: document.getElementById("res-streak"),
    resultBoardTitle: document.getElementById("result-board-title"),
    resultBoardList: document.getElementById("result-board-list"),
    btnResultOpenBoard: document.getElementById("btn-result-open-board"),
    missedSection: document.getElementById("missed-section"),
    missedList: document.getElementById("missed-list"),
    btnPlayAgain: document.getElementById("btn-play-again"),
    btnChangePlayerEnd: document.getElementById("btn-change-player-end"),
    btnOpenCollectionEnd: document.getElementById("btn-open-collection-end"),

    // Scoreboard modal
    scoreboardModal: document.getElementById("scoreboard-modal"),
    scoreboardBackdrop: document.getElementById("scoreboard-backdrop"),
    btnCloseScoreboard: document.getElementById("btn-close-scoreboard"),
    boardModeTabs: Array.from(document.querySelectorAll("[data-board-mode]")),
    scoreboardBody: document.getElementById("scoreboard-body"),
    btnClearBoard: document.getElementById("btn-clear-board"),

    // Collection modal
    modal: document.getElementById("collection-modal"),
    modalBackdrop: document.getElementById("modal-backdrop"),
    btnCloseModal: document.getElementById("btn-close-modal"),
    modalSub: document.getElementById("modal-sub"),
    collectionSearch: document.getElementById("collection-search"),
    collectionGrid: document.getElementById("collection-grid"),
  };

  function escapeHtml(str) {
    return String(str)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&#39;");
  }

  // Web Audio sound effects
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
        playNote(523.25, 0, 0.12, 0.13, "triangle");
        playNote(659.25, 0.07, 0.15, 0.13, "triangle");
        playNote(783.99, 0.14, 0.2, 0.11, "triangle");
      } else if (type === "wrong") {
        playNote(240, 0, 0.16, 0.12, "sawtooth");
        playNote(185, 0.1, 0.22, 0.1, "sawtooth");
      } else if (type === "tick") {
        playNote(880, 0, 0.05, 0.06, "sine");
      } else if (type === "finish") {
        playNote(523.25, 0, 0.13, 0.12, "triangle");
        playNote(659.25, 0.1, 0.13, 0.12, "triangle");
        playNote(783.99, 0.2, 0.13, 0.12, "triangle");
        playNote(1046.5, 0.3, 0.34, 0.14, "triangle");
      }
    } catch {
      // ignore audio errors
    }
  }

  function loadStorage() {
    try {
      const lbRaw = localStorage.getItem(STORAGE_KEYS.leaderboard);
      if (lbRaw) {
        const parsed = JSON.parse(lbRaw);
        if (parsed && typeof parsed === "object") {
          for (const key of Object.keys(state.leaderboard)) {
            if (Array.isArray(parsed[key])) state.leaderboard[key] = parsed[key];
          }
        }
      }
      const playersRaw = localStorage.getItem(STORAGE_KEYS.players);
      if (playersRaw) {
        const list = JSON.parse(playersRaw);
        if (Array.isArray(list)) state.recentPlayers = list.filter((p) => typeof p === "string" && p.trim());
      }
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
      localStorage.setItem(STORAGE_KEYS.leaderboard, JSON.stringify(state.leaderboard));
      localStorage.setItem(STORAGE_KEYS.players, JSON.stringify(state.recentPlayers));
      localStorage.setItem(STORAGE_KEYS.solved, JSON.stringify([...state.solvedIds]));
      localStorage.setItem(STORAGE_KEYS.sound, String(state.soundOn));
    } catch {
      // ignore
    }
  }

  function rememberPlayer(name) {
    const clean = name.trim();
    if (!clean) return;
    state.recentPlayers = [
      clean,
      ...state.recentPlayers.filter((p) => p.toLowerCase() !== clean.toLowerCase()),
    ].slice(0, 6);
    saveStorage();
  }

  function sortBoard(entries) {
    return entries.slice().sort((a, b) => {
      if (b.score !== a.score) return b.score - a.score;
      if (b.accuracy !== a.accuracy) return b.accuracy - a.accuracy;
      if ((b.bestStreak || 0) !== (a.bestStreak || 0)) return (b.bestStreak || 0) - (a.bestStreak || 0);
      return (b.ts || 0) - (a.ts || 0);
    });
  }

  function recordScore(entry) {
    const mode = state.mode;
    const list = state.leaderboard[mode] || [];
    list.push(entry);
    const sorted = sortBoard(list).slice(0, 25);
    state.leaderboard[mode] = sorted;
    saveStorage();
    return sorted.findIndex((e) => e.id === entry.id) + 1;
  }

  function getModeTopScore(mode) {
    const list = state.leaderboard[mode] || [];
    return list.length > 0 ? list[0].score : 0;
  }

  function formatDateShort(ts) {
    if (!ts) return "";
    try {
      return new Intl.DateTimeFormat("nl-NL", {
        day: "numeric",
        month: "short",
        hour: "2-digit",
        minute: "2-digit",
      }).format(new Date(ts));
    } catch {
      return "";
    }
  }

  function formatScoreText(entry, mode) {
    if (mode === "blitz60") return `${entry.score} shirts`;
    if (mode === "survival") return `${entry.score} goed`;
    return `${entry.score}/${entry.total}`;
  }

  function buildBoardRow(entry, rank, mode, highlightId) {
    const medal = rank === 1 ? "🥇" : rank === 2 ? "🥈" : rank === 3 ? "🥉" : `#${rank}`;
    const poolTag = entry.poolMode === "popular" ? "Topclubs" : "Alle clubs";
    const li = document.createElement("li");
    li.className = `board-row${highlightId && entry.id === highlightId ? " highlight" : ""}`;
    li.innerHTML = `
      <span class="board-rank">${medal}</span>
      <div class="board-player">
        <span class="board-name">${escapeHtml(entry.name)}</span>
        <span class="board-sub">${entry.accuracy}% · reeks ${entry.bestStreak || 0} · ${poolTag}${entry.ts ? " · " + escapeHtml(formatDateShort(entry.ts)) : ""}</span>
      </div>
      <span class="board-score">${escapeHtml(formatScoreText(entry, mode))}</span>
    `;
    return li;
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

  function shuffle(arr) {
    const a = arr.slice();
    for (let i = a.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [a[i], a[j]] = [a[j], a[i]];
    }
    return a;
  }

  function pickChoices(correctClub, pool) {
    const others = pool.filter((c) => c.id !== correctClub.id);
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

  function preloadUpcoming() {
    for (let offset = 1; offset <= 2; offset++) {
      const next = state.queue[state.index + offset];
      if (next && next.shirt) {
        const img = new Image();
        img.src = next.shirt;
      }
    }
  }

  // Timer management (60s blitz mode)
  function clearTimers() {
    if (state.timerInterval) {
      clearInterval(state.timerInterval);
      state.timerInterval = null;
    }
    if (state.autoNextTimeout) {
      clearTimeout(state.autoNextTimeout);
      state.autoNextTimeout = null;
    }
    state.timerPaused = false;
  }

  function startBlitzTimer() {
    clearTimers();
    state.timeLeftMs = BLITZ_DURATION_MS;
    state.lastTickAt = performance.now();
    state.timerPaused = false;
    let lastUrgentSec = 11;

    updateTimerUI();
    state.timerInterval = setInterval(() => {
      if (state.timerPaused || state.gameFinished) return;
      const now = performance.now();
      const delta = now - state.lastTickAt;
      state.lastTickAt = now;
      state.timeLeftMs = Math.max(0, state.timeLeftMs - delta);

      const secLeft = Math.ceil(state.timeLeftMs / 1000);
      if (secLeft <= 5 && secLeft > 0 && secLeft < lastUrgentSec) {
        lastUrgentSec = secLeft;
        playTone("tick");
      }

      updateTimerUI();
      if (state.timeLeftMs <= 0) {
        clearTimers();
        finishGame();
      }
    }, 100);
  }

  function pauseBlitzTimer() {
    if (state.mode !== "blitz60" || !state.timerInterval || state.timerPaused) return;
    const now = performance.now();
    state.timeLeftMs = Math.max(0, state.timeLeftMs - (now - state.lastTickAt));
    state.timerPaused = true;
  }

  function resumeBlitzTimer() {
    if (state.mode !== "blitz60" || !state.timerInterval || !state.timerPaused || state.gameFinished) return;
    state.lastTickAt = performance.now();
    state.timerPaused = false;
  }

  function updateTimerUI() {
    if (state.mode !== "blitz60") return;
    const secs = Math.ceil(state.timeLeftMs / 1000);
    els.hudProgress.textContent = `${secs}s`;
    const isUrgent = secs <= 10;
    els.hudFirstBox.classList.toggle("urgent", isUrgent);
    els.progressFill.classList.add("timer-bar");
    els.progressFill.classList.toggle("urgent", isUrgent);
    const pct = Math.max(0, Math.min(100, (state.timeLeftMs / BLITZ_DURATION_MS) * 100));
    els.progressFill.style.width = `${pct}%`;
  }

  // Start screen rendering
  function syncStartControls() {
    els.startModeCards.forEach((card) => {
      const active = card.dataset.startMode === state.mode;
      card.classList.toggle("active", active);
      card.setAttribute("aria-checked", String(active));
    });
    els.startPoolBtns.forEach((btn) => {
      btn.classList.toggle("active", btn.dataset.startPool === state.poolMode);
    });
    renderStartTopPreview();
  }

  function renderRecentPlayers() {
    if (!state.recentPlayers.length) {
      els.recentPlayers.classList.add("hidden");
      return;
    }
    els.recentPlayers.classList.remove("hidden");
    els.recentPlayers.innerHTML = "";
    state.recentPlayers.forEach((name) => {
      const chip = document.createElement("button");
      chip.type = "button";
      chip.className = "player-chip";
      chip.textContent = name;
      chip.addEventListener("click", () => {
        els.playerNameInput.value = name;
        els.playerNameInput.classList.remove("invalid");
        els.nameError.classList.add("hidden");
        els.playerNameInput.focus();
      });
      els.recentPlayers.appendChild(chip);
    });
  }

  function renderStartTopPreview() {
    const entries = (state.leaderboard[state.mode] || []).slice(0, 3);
    if (!entries.length) {
      els.startTopPreview.classList.add("hidden");
      return;
    }
    els.startTopPreview.classList.remove("hidden");
    els.previewTitle.textContent = `🏆 Top ${entries.length} — ${MODE_LABELS[state.mode]}`;
    els.previewList.innerHTML = "";
    entries.forEach((entry, idx) => {
      els.previewList.appendChild(buildBoardRow(entry, idx + 1, state.mode, null));
    });
  }

  function showStartScreen() {
    clearTimers();
    els.playWrapper.classList.add("hidden");
    els.startScreen.classList.remove("hidden");
    els.btnPlayer.classList.add("hidden");

    if (state.playerName) {
      els.playerNameInput.value = state.playerName;
    } else if (state.recentPlayers.length) {
      els.playerNameInput.value = state.recentPlayers[0];
    }
    els.playerNameInput.classList.remove("invalid");
    els.nameError.classList.add("hidden");

    renderRecentPlayers();
    syncStartControls();
    els.playerNameInput.focus();
  }

  function syncInGameControls() {
    els.segBtns.forEach((b) => {
      const active = b.dataset.mode === state.mode;
      b.classList.toggle("active", active);
      b.setAttribute("aria-selected", String(active));
    });
    updatePoolButton();
  }

  function updatePoolButton() {
    const popCount = CLUBS.filter((c) => c.seasons.length >= 3).length;
    els.startPoolAll.textContent = `Alle clubs (${CLUBS.length})`;
    els.startPoolPop.textContent = `Topclubs (${popCount})`;
    if (state.poolMode === "popular") {
      els.poolLabel.textContent = `Topclubs (${popCount})`;
      els.btnPool.classList.add("filtered");
    } else {
      els.poolLabel.textContent = `Alle clubs (${CLUBS.length})`;
      els.btnPool.classList.remove("filtered");
    }
  }

  function startGame() {
    clearTimers();
    const pool = getActivePool();
    const shuffled = shuffle(pool);

    state.queue = state.mode === "quiz10" ? shuffled.slice(0, Math.min(10, shuffled.length)) : shuffled;
    state.index = 0;
    state.answeredCount = 0;
    state.score = 0;
    state.streak = 0;
    state.bestStreak = 0;
    state.lives = 3;
    state.answered = false;
    state.gameFinished = false;
    state.missed = [];
    state.lastEntryId = null;

    els.startScreen.classList.add("hidden");
    els.playWrapper.classList.remove("hidden");
    els.resultScreen.classList.add("hidden");
    els.gameScreen.classList.remove("hidden");
    els.btnPlayer.classList.remove("hidden");
    els.playerNamePill.textContent = state.playerName;

    els.hudFirstBox.classList.remove("urgent");
    els.progressFill.classList.remove("timer-bar", "urgent");

    syncInGameControls();
    renderQuestion();

    if (state.mode === "blitz60") {
      startBlitzTimer();
    }
  }

  function updateHUD() {
    const total = state.queue.length;
    if (state.mode === "blitz60") {
      els.hudProgressLabel.textContent = "Tijd";
      els.hudThirdLabel.textContent = "Reeks";
      els.hudThird.textContent = `🔥 ${state.streak}`;
      updateTimerUI();
    } else if (state.mode === "survival") {
      els.hudFirstBox.classList.remove("urgent");
      els.hudProgressLabel.textContent = "Ronde";
      els.hudProgress.textContent = `${state.index + 1}`;
      els.hudThirdLabel.textContent = "Levens";
      els.hudThird.textContent = "❤️".repeat(Math.max(0, state.lives)) + "🖤".repeat(Math.max(0, 3 - state.lives));
      const pct = Math.min(100, ((state.index + (state.answered ? 1 : 0)) / Math.max(1, CLUBS.length)) * 100);
      els.progressFill.style.width = `${pct}%`;
    } else {
      els.hudFirstBox.classList.remove("urgent");
      els.hudProgressLabel.textContent = "Vraag";
      els.hudProgress.textContent = `${Math.min(state.index + 1, total)} / ${total}`;
      els.hudThirdLabel.textContent = "Reeks";
      els.hudThird.textContent = `🔥 ${state.streak}`;
      const pct = ((state.index + (state.answered ? 1 : 0)) / Math.max(1, total)) * 100;
      els.progressFill.style.width = `${pct}%`;
    }

    els.hudScore.textContent = String(state.score);
    const best = getModeTopScore(state.mode);
    els.hudBest.textContent = String(Math.max(best, state.score));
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
    if (state.gameFinished) return;

    // In 60s mode, refill queue seamlessly if player gets through every club
    if (state.index >= state.queue.length) {
      if (state.mode === "blitz60") {
        state.queue = state.queue.concat(shuffle(getActivePool()));
      } else {
        finishGame();
        return;
      }
    }

    state.answered = false;
    const club = state.queue[state.index];
    state.currentClub = club;
    state.currentChoices = pickChoices(club, getActivePool());

    els.feedbackBar.classList.add("hidden");
    els.feedbackBar.classList.remove("is-correct", "is-wrong");
    els.shirtPrompt.textContent = "Welke club hoort bij dit shirt?";

    els.shirtImg.classList.remove("pop");
    els.shirtImg.classList.add("loading");
    els.shirtLoader.classList.add("visible");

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
    els.shirtImg.src = club.shirt;
    els.shirtImg.alt = "Voetbalshirt om te raden";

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
    if (state.answered || state.gameFinished) return;
    state.answered = true;
    state.answeredCount += 1;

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

    saveStorage();

    if (correct.badge) {
      els.feedbackBadge.src = correct.badge;
      els.feedbackBadge.alt = `Logo ${correct.name}`;
      els.feedbackBadge.classList.remove("hidden");
    } else {
      els.feedbackBadge.classList.add("hidden");
    }
    els.feedbackMeta.textContent = `${correct.countryName} · ${formatSeasons(correct.seasons)}`;

    const isGameOver =
      state.mode !== "blitz60" &&
      ((state.mode === "survival" && state.lives <= 0) || state.index + 1 >= state.queue.length);

    els.btnNext.innerHTML = isGameOver
      ? `Bekijk resultaat <span class="arrow" aria-hidden="true">→</span>`
      : `Volgende <span class="arrow" aria-hidden="true">→</span>`;

    els.feedbackBar.classList.remove("hidden");
    updateHUD();

    // Auto-advance rapidly in 60-second blitz mode so players don't lose time clicking Next
    if (state.mode === "blitz60" && !state.gameFinished) {
      const delay = isCorrect ? 550 : 800;
      state.autoNextTimeout = setTimeout(() => {
        state.autoNextTimeout = null;
        if (!state.gameFinished && state.answered) {
          nextQuestion();
        }
      }, delay);
    }
  }

  function nextQuestion() {
    if (!state.answered || state.gameFinished) return;
    if (state.autoNextTimeout) {
      clearTimeout(state.autoNextTimeout);
      state.autoNextTimeout = null;
    }
    if (
      state.mode !== "blitz60" &&
      ((state.mode === "survival" && state.lives <= 0) || state.index + 1 >= state.queue.length)
    ) {
      finishGame();
      return;
    }
    state.index += 1;
    renderQuestion();
  }

  function finishGame() {
    if (state.gameFinished) return;
    state.gameFinished = true;
    clearTimers();

    playTone("finish");
    els.gameScreen.classList.add("hidden");
    els.resultScreen.classList.remove("hidden");
    els.hudFirstBox.classList.remove("urgent");

    const played =
      state.mode === "blitz60"
        ? state.answeredCount
        : state.mode === "survival"
          ? state.answeredCount
          : state.queue.length;
    const pct = played > 0 ? Math.round((state.score / played) * 100) : 0;

    // Save to scoreboard
    const entryId = `${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
    state.lastEntryId = entryId;
    const rank = recordScore({
      id: entryId,
      name: state.playerName || "Speler",
      score: state.score,
      total: played,
      accuracy: pct,
      bestStreak: state.bestStreak,
      poolMode: state.poolMode,
      ts: Date.now(),
    });

    if (rank === 1 && state.score > 0) {
      els.resultRankPill.textContent = `👑 Nieuwe #1 op het scorebord (${MODE_LABELS[state.mode]})!`;
      els.resultRankPill.classList.remove("hidden");
    } else if (rank > 0 && rank <= 10 && state.score > 0) {
      els.resultRankPill.textContent = `🏅 Plek #${rank} op het scorebord (${MODE_LABELS[state.mode]})`;
      els.resultRankPill.classList.remove("hidden");
    } else {
      els.resultRankPill.classList.add("hidden");
    }

    let trophy = "⚽";
    let heading = `Goed geprobeerd, ${state.playerName}!`;
    if (state.mode === "blitz60") {
      if (state.score >= 25) {
        trophy = "🏆";
        heading = `Ongelooflijk tempo, ${state.playerName}!`;
      } else if (state.score >= 15) {
        trophy = "🥇";
        heading = `Razendsnel, ${state.playerName}!`;
      } else if (state.score >= 8) {
        trophy = "🥈";
        heading = `Lekker bezig, ${state.playerName}!`;
      }
      els.resultSub.textContent = `Tijd is om! Je raadde ${state.score} shirts goed in 60 seconden (${played} geprobeerd).`;
      els.resScore.textContent = `${state.score}`;
    } else {
      if (pct >= 90) {
        trophy = "🏆";
        heading = `Champions League-kampioen, ${state.playerName}!`;
      } else if (pct >= 70) {
        trophy = "🥇";
        heading = `Sterke shirtkennis, ${state.playerName}!`;
      } else if (pct >= 50) {
        trophy = "🥈";
        heading = `Lekker bezig, ${state.playerName}!`;
      }
      els.resultSub.textContent =
        state.mode === "survival"
          ? `Je overleefde ${state.score} goed geraden shirts in 3 Levens.`
          : `Je raadde ${state.score} van de ${played} Champions League-shirts goed.`;
      els.resScore.textContent = state.mode === "survival" ? `${state.score}` : `${state.score}/${played}`;
    }

    els.resultTrophy.textContent = trophy;
    els.resultHeading.textContent = heading;
    els.resAccuracy.textContent = `${pct}%`;
    els.resStreak.textContent = `${state.bestStreak}`;

    // Embedded Top 5 leaderboard for current mode
    const topEntries = (state.leaderboard[state.mode] || []).slice(0, 5);
    els.resultBoardTitle.textContent = `🏆 Scorebord — ${MODE_LABELS[state.mode]}`;
    els.resultBoardList.innerHTML = "";
    topEntries.forEach((entry, idx) => {
      els.resultBoardList.appendChild(buildBoardRow(entry, idx + 1, state.mode, entryId));
    });

    if (state.missed.length > 0) {
      els.missedSection.classList.remove("hidden");
      els.missedList.innerHTML = "";
      state.missed.forEach((club) => {
        const div = document.createElement("div");
        div.className = "missed-item";
        div.innerHTML = `
          <img src="${club.shirt}" alt="${escapeHtml(club.name)}" loading="lazy" />
          <div>
            <div class="missed-item-name">${escapeHtml(club.name)}</div>
            <div class="missed-item-country"><span class="country-tag">${escapeHtml(club.country)}</span> ${escapeHtml(club.countryName)} · ${club.seasons.length}× CL</div>
          </div>
        `;
        els.missedList.appendChild(div);
      });
    } else {
      els.missedSection.classList.add("hidden");
    }

    updateHUD();
  }

  // Scoreboard modal
  function openScoreboard(modeToShow) {
    pauseBlitzTimer();
    state.boardModalMode = modeToShow || state.mode;
    renderScoreboardModal();
    els.scoreboardModal.classList.remove("hidden");
  }

  function closeScoreboard() {
    els.scoreboardModal.classList.add("hidden");
    resumeBlitzTimer();
  }

  function renderScoreboardModal() {
    const mode = state.boardModalMode;
    els.boardModeTabs.forEach((tab) => {
      tab.classList.toggle("active", tab.dataset.boardMode === mode);
    });

    const entries = state.leaderboard[mode] || [];
    els.scoreboardBody.innerHTML = "";
    if (!entries.length) {
      const empty = document.createElement("div");
      empty.className = "board-empty";
      empty.textContent = `Nog geen scores voor ${MODE_LABELS[mode]}. Speel een potje om als eerste op het scorebord te komen!`;
      els.scoreboardBody.appendChild(empty);
      els.btnClearBoard.classList.add("hidden");
      return;
    }

    els.btnClearBoard.classList.remove("hidden");
    const ol = document.createElement("ol");
    ol.className = "mini-board";
    entries.forEach((entry, idx) => {
      ol.appendChild(buildBoardRow(entry, idx + 1, mode, mode === state.mode ? state.lastEntryId : null));
    });
    els.scoreboardBody.appendChild(ol);
  }

  // Collection modal
  function openCollection() {
    pauseBlitzTimer();
    els.modalSub.textContent = `${state.solvedIds.size} van de ${CLUBS.length} clubs goed geraden (CL 2016/17 – 2026/27)`;
    els.collectionSearch.value = "";
    renderCollection("");
    els.modal.classList.remove("hidden");
    els.collectionSearch.focus();
  }

  function closeCollection() {
    els.modal.classList.add("hidden");
    resumeBlitzTimer();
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
        <img src="${club.shirt}" alt="Shirt ${escapeHtml(club.name)}" loading="lazy" />
        <div class="club-tile-name">${escapeHtml(club.name)}</div>
        <div class="club-tile-meta"><span class="country-tag">${escapeHtml(club.country)}</span> ${escapeHtml(club.countryName)} · ${club.seasons.length}× CL</div>
      `;
      frag.appendChild(tile);
    });
    els.collectionGrid.appendChild(frag);
  }

  // Event listeners — Start screen
  els.startModeCards.forEach((card) => {
    card.addEventListener("click", () => {
      state.mode = card.dataset.startMode;
      syncStartControls();
    });
  });

  els.startPoolBtns.forEach((btn) => {
    btn.addEventListener("click", () => {
      state.poolMode = btn.dataset.startPool;
      syncStartControls();
    });
  });

  els.playerNameInput.addEventListener("input", () => {
    if (els.playerNameInput.value.trim()) {
      els.playerNameInput.classList.remove("invalid");
      els.nameError.classList.add("hidden");
    }
  });

  els.startForm.addEventListener("submit", (e) => {
    e.preventDefault();
    const name = els.playerNameInput.value.trim();
    if (!name) {
      els.playerNameInput.classList.add("invalid");
      els.nameError.classList.remove("hidden");
      els.playerNameInput.focus();
      return;
    }
    state.playerName = name;
    rememberPlayer(name);
    startGame();
  });

  els.btnStartOpenBoard.addEventListener("click", () => openScoreboard(state.mode));
  els.btnPlayer.addEventListener("click", showStartScreen);
  els.btnChangePlayerEnd.addEventListener("click", showStartScreen);

  // Event listeners — In-game controls
  els.segBtns.forEach((btn) => {
    btn.addEventListener("click", () => {
      const newMode = btn.dataset.mode;
      if (newMode === state.mode && els.resultScreen.classList.contains("hidden") && state.mode !== "blitz60") return;
      state.mode = newMode;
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

  // Scoreboard modal events
  els.btnScoreboard.addEventListener("click", () => openScoreboard(state.mode));
  els.btnResultOpenBoard.addEventListener("click", () => openScoreboard(state.mode));
  els.btnCloseScoreboard.addEventListener("click", closeScoreboard);
  els.scoreboardBackdrop.addEventListener("click", closeScoreboard);
  els.boardModeTabs.forEach((tab) => {
    tab.addEventListener("click", () => {
      state.boardModalMode = tab.dataset.boardMode;
      renderScoreboardModal();
    });
  });
  els.btnClearBoard.addEventListener("click", () => {
    const mode = state.boardModalMode;
    if (window.confirm(`Weet je zeker dat je het scorebord voor "${MODE_LABELS[mode]}" wilt wissen?`)) {
      state.leaderboard[mode] = [];
      saveStorage();
      renderScoreboardModal();
      renderStartTopPreview();
      updateHUD();
    }
  });

  // Collection modal events
  els.btnCollection.addEventListener("click", openCollection);
  els.btnOpenCollectionEnd.addEventListener("click", openCollection);
  els.btnCloseModal.addEventListener("click", closeCollection);
  els.modalBackdrop.addEventListener("click", closeCollection);
  els.collectionSearch.addEventListener("input", (e) => renderCollection(e.target.value));

  // Keyboard shortcuts
  window.addEventListener("keydown", (e) => {
    if (!els.scoreboardModal.classList.contains("hidden")) {
      if (e.key === "Escape") closeScoreboard();
      return;
    }
    if (!els.modal.classList.contains("hidden")) {
      if (e.key === "Escape") closeCollection();
      return;
    }
    if (!els.startScreen.classList.contains("hidden")) {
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

  if ("serviceWorker" in navigator) {
    window.addEventListener("load", () => {
      navigator.serviceWorker.register("./sw.js").catch(() => {});
    });
  }

  // Init
  const hubHomeBtn = document.getElementById("btn-hub-home");
  if (hubHomeBtn && window.self !== window.top) {
    hubHomeBtn.classList.add("hidden");
  }
  loadStorage();
  els.subtitleInfo.textContent = `${CLUBS.length} Champions League-clubs (2016–2027)`;
  els.startDesc.textContent = `Herken het shirt van alle ${CLUBS.length} Champions League-clubs uit de afgelopen 10 jaar. Vul je naam in om te starten en scoor een plek op het scorebord!`;
  updatePoolButton();
  showStartScreen();
})();
