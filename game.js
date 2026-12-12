(() => {
  "use strict";

  // =========================================================
  // 1. ANALYTICS HOOK
  // =========================================================
  function track(eventName, props = {}) {
    const payload = {
      event: eventName,
      teamTag: CONFIG.TEAM_TAG,
      ts: new Date().toISOString(),
      ...props
    };
    if (typeof window.jammieTrack === "function") {
      try {
        window.jammieTrack(eventName, payload);
      } catch (_) {}
    } else if (typeof window.plausible === "function") {
      try {
        window.plausible(eventName, { props: payload });
      } catch (_) {}
    } else if (typeof window.gtag === "function") {
      try {
        window.gtag("event", eventName, payload);
      } catch (_) {}
    }
    if (window.console && console.debug) {
      console.debug("[track]", eventName, payload);
    }
  }
  window.track = track;

  function getGameUrl() {
    if (CONFIG.GAME_URL && CONFIG.GAME_URL.trim()) {
      return CONFIG.GAME_URL.trim();
    }
    return `${window.location.origin}${window.location.pathname}`;
  }

  function getWaitlistUrl() {
    const base = CONFIG.WAITLIST_URL || "https://jammie.ai";
    const sep = base.includes("?") ? "&" : "?";
    return `${base}${sep}ref=${encodeURIComponent(CONFIG.TEAM_TAG || "unsorted")}`;
  }

  // =========================================================
  // 2. SOUND ENGINE (Web Audio API, unlocks on first tap)
  // =========================================================
  const sound = {
    ctx: null,
    muted: false,
    unlock() {
      if (!this.ctx) {
        const AC = window.AudioContext || window.webkitAudioContext;
        if (AC) this.ctx = new AC();
      }
      if (this.ctx && this.ctx.state === "suspended") {
        this.ctx.resume().catch(() => {});
      }
    },
    toggle() {
      this.muted = !this.muted;
      updateMuteButtons();
    },
    playPop() {
      if (this.muted || !this.ctx) return;
      const t = this.ctx.currentTime;
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = "sine";
      osc.frequency.setValueAtTime(540, t);
      osc.frequency.exponentialRampToValueAtTime(195, t + 0.09);
      gain.gain.setValueAtTime(0.18, t);
      gain.gain.exponentialRampToValueAtTime(0.001, t + 0.1);
      osc.connect(gain).connect(this.ctx.destination);
      osc.start(t);
      osc.stop(t + 0.11);
    },
    playShoot(isJam) {
      if (this.muted || !this.ctx) return;
      const t = this.ctx.currentTime;
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = isJam ? "triangle" : "sine";
      osc.frequency.setValueAtTime(isJam ? 340 : 620, t);
      osc.frequency.exponentialRampToValueAtTime(isJam ? 140 : 280, t + 0.07);
      gain.gain.setValueAtTime(0.1, t);
      gain.gain.exponentialRampToValueAtTime(0.001, t + 0.075);
      osc.connect(gain).connect(this.ctx.destination);
      osc.start(t);
      osc.stop(t + 0.08);
    },
    playBoing() {
      if (this.muted || !this.ctx) return;
      const t = this.ctx.currentTime;
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = "triangle";
      osc.frequency.setValueAtTime(210, t);
      osc.frequency.exponentialRampToValueAtTime(480, t + 0.11);
      osc.frequency.exponentialRampToValueAtTime(250, t + 0.24);
      gain.gain.setValueAtTime(0.16, t);
      gain.gain.exponentialRampToValueAtTime(0.001, t + 0.25);
      osc.connect(gain).connect(this.ctx.destination);
      osc.start(t);
      osc.stop(t + 0.26);
    },
    playCoin() {
      if (this.muted || !this.ctx) return;
      const t = this.ctx.currentTime;
      [660, 880, 1180].forEach((freq, i) => {
        const osc = this.ctx.createOscillator();
        const gain = this.ctx.createGain();
        osc.type = "sine";
        osc.frequency.setValueAtTime(freq, t + i * 0.07);
        gain.gain.setValueAtTime(0.14, t + i * 0.07);
        gain.gain.exponentialRampToValueAtTime(0.001, t + i * 0.07 + 0.18);
        osc.connect(gain).connect(this.ctx.destination);
        osc.start(t + i * 0.07);
        osc.stop(t + i * 0.07 + 0.19);
      });
    },
    playSplat() {
      if (this.muted || !this.ctx) return;
      const t = this.ctx.currentTime;
      const bufSize = Math.floor(this.ctx.sampleRate * 0.14);
      const buf = this.ctx.createBuffer(1, bufSize, this.ctx.sampleRate);
      const data = buf.getChannelData(0);
      for (let i = 0; i < bufSize; i++) {
        data[i] = (Math.random() * 2 - 1) * (1 - i / bufSize);
      }
      const noise = this.ctx.createBufferSource();
      noise.buffer = buf;
      const filter = this.ctx.createBiquadFilter();
      filter.type = "lowpass";
      filter.frequency.setValueAtTime(950, t);
      filter.frequency.exponentialRampToValueAtTime(240, t + 0.13);
      const gain = this.ctx.createGain();
      gain.gain.setValueAtTime(0.24, t);
      gain.gain.exponentialRampToValueAtTime(0.001, t + 0.14);
      noise.connect(filter).connect(gain).connect(this.ctx.destination);
      noise.start(t);

      const osc = this.ctx.createOscillator();
      const g2 = this.ctx.createGain();
      osc.type = "sine";
      osc.frequency.setValueAtTime(220, t);
      osc.frequency.exponentialRampToValueAtTime(75, t + 0.12);
      g2.gain.setValueAtTime(0.16, t);
      g2.gain.exponentialRampToValueAtTime(0.001, t + 0.13);
      osc.connect(g2).connect(this.ctx.destination);
      osc.start(t);
      osc.stop(t + 0.14);
    }
  };

  // =========================================================
  // 3. MASCOT LOADER (Leave out if external sprite won't load)
  // =========================================================
  async function loadMascotSprite() {
    const host = document.getElementById("mascotSpriteHost");
    const slot = document.getElementById("mascotSlot");
    if (!host || !slot || !CONFIG.MASCOT_SPRITE_URL) return;
    try {
      const resp = await fetch(CONFIG.MASCOT_SPRITE_URL, { mode: "cors" });
      if (!resp.ok) return;
      const svgText = await resp.text();
      if (!svgText.includes("<symbol")) return;
      host.innerHTML = svgText;
      host.hidden = false;
      slot.hidden = false;
    } catch (_) {
      slot.hidden = true;
    }
  }

  // =========================================================
  // 4. DOM REFS & SCREEN SWITCHING
  // =========================================================
  const ALL_TOPICS = ["Brief", "Customer", "Competitors", "Voice", "Memory", "AI"];

  const screenQuestions = document.getElementById("screenQuestions");
  const screenGame = document.getElementById("screenGame");
  const screenShare = document.getElementById("screenShare");

  const qDots = document.getElementById("qDots");
  const qLead = document.getElementById("qLead");
  const qTopicTag = document.getElementById("qTopicTag");
  const qPrompt = document.getElementById("qPrompt");
  const qCard = document.getElementById("qCard");
  const qActionsBinary = document.getElementById("qActionsBinary");
  const qActionsPick = document.getElementById("qActionsPick");
  const qPickLabel = document.getElementById("qPickLabel");
  const btnUnsorted = document.getElementById("btnUnsorted");
  const btnSorted = document.getElementById("btnSorted");
  const btnPickA = document.getElementById("btnPickA");
  const btnPickB = document.getElementById("btnPickB");
  const btnMuteIntro = document.getElementById("btnMuteIntro");

  const gameCanvas = document.getElementById("gameCanvas");
  const ctx = gameCanvas.getContext("2d");
  const hudRound = document.getElementById("hudRound");
  const hudCoinBadge = document.getElementById("hudCoinBadge");
  const btnMuteGame = document.getElementById("btnMuteGame");
  const btnShop = document.getElementById("btnShop");
  const btnFire = document.getElementById("btnFire");

  const cardPreviewCanvas = document.getElementById("cardPreviewCanvas");
  const brandNameInput = document.getElementById("brandNameInput");
  const btnShareCard = document.getElementById("btnShareCard");
  const btnDownloadCard = document.getElementById("btnDownloadCard");
  const shareStatus = document.getElementById("shareStatus");
  const fixesList = document.getElementById("fixesList");
  const askChips = document.getElementById("askChips");
  const askForm = document.getElementById("askForm");
  const askInput = document.getElementById("askInput");
  const btnAsk = document.getElementById("btnAsk");
  const askAnswer = document.getElementById("askAnswer");
  const askBadge = document.getElementById("askBadge");
  const btnWaitlist = document.getElementById("btnWaitlist");
  const btnPlayAgain = document.getElementById("btnPlayAgain");

  function showScreen(target) {
    [screenQuestions, screenGame, screenShare].forEach((s) => s.classList.remove("active"));
    target.classList.add("active");
  }

  function updateMuteButtons() {
    btnMuteIntro.textContent = sound.muted ? "sound off" : "sound on";
    btnMuteGame.textContent = sound.muted ? "🔇" : "🔊";
  }

  btnMuteIntro.addEventListener("click", () => {
    sound.unlock();
    sound.toggle();
  });
  btnMuteGame.addEventListener("click", () => {
    sound.unlock();
    sound.toggle();
  });

  // =========================================================
  // 5. QUESTIONS ENGINE (Strictly locks to 3 unsorted : 2 sorted)
  // =========================================================
  const qState = {
    step: 0,
    startedTracked: false,
    arrivedFromShare: false,
    usedTopics: new Set(),
    unsorted: [],
    sorted: [],
    history: [],
    lastAnswer: null,
    currentQuestion: null,
    pickOptions: [],
    isLoading: false,
    requestToken: 0
  };

  function detectShareArrival() {
    const params = new URLSearchParams(window.location.search);
    const fromShare = params.has("from") || params.has("card") || params.has("shared");
    qState.arrivedFromShare = fromShare;
    qLead.textContent = fromShare ? CONFIG.COPY.introFromShare : CONFIG.COPY.introNormal;
    if (fromShare) {
      track("arrived from a share", { card: params.get("card") || "" });
    }
  }

  function pickRandom(arr) {
    return arr[Math.floor(Math.random() * arr.length)];
  }

  function getUnusedTopics() {
    return ALL_TOPICS.filter((t) => !qState.usedTopics.has(t));
  }

  function renderDots() {
    qDots.innerHTML = "";
    for (let i = 0; i < 5; i++) {
      const dot = document.createElement("span");
      dot.className = "q-dot";
      if (i < qState.step) dot.classList.add("is-done");
      else if (i === qState.step) dot.classList.add("is-current");
      qDots.appendChild(dot);
    }
  }

  function retriggerCardAnim() {
    if (!qCard) return;
    qCard.style.animation = "none";
    void qCard.offsetWidth;
    qCard.style.animation = "";
  }

  function setQuestionLoading(loading, topicLabel = "ai") {
    qState.isLoading = loading;
    [btnUnsorted, btnSorted, btnPickA, btnPickB].forEach((b) => {
      if (b) b.disabled = loading;
    });
    if (qCard) qCard.classList.toggle("is-loading", loading);
    if (loading) {
      qTopicTag.textContent = topicLabel;
      qPrompt.textContent = "reading your answer...";
    }
  }

  async function fetchAiAdaptive(payload) {
    if (!CONFIG.AI_ENDPOINT) return null;
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 6500);
    try {
      const resp = await fetch(CONFIG.AI_ENDPOINT, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
        signal: controller.signal
      });
      clearTimeout(timer);
      if (!resp.ok) return null;
      return await resp.json();
    } catch (_) {
      clearTimeout(timer);
      return null;
    }
  }

  async function loadNextQuestion() {
    renderDots();
    retriggerCardAnim();

    if (qState.step >= 5) {
      startGameLoop();
      return;
    }

    const unused = getUnusedTopics();
    const token = ++qState.requestToken;

    // Question 1 is ALWAYS the same basic question from Set 1 (instant load)
    if (qState.step === 0) {
      qActionsBinary.hidden = false;
      qActionsPick.hidden = true;
      const chosen = pickRandom(CONFIG.QUESTIONS.set1);
      qState.currentQuestion = chosen;
      qTopicTag.textContent = chosen.topic.toLowerCase();
      qPrompt.textContent = chosen.text;
      return;
    }

    // Questions 2-5: generated via Gemini API based on Q1 answer (+ history), with 3:2 lock & static fallback
    if (qState.sorted.length >= 2 && qState.unsorted.length < 3) {
      const shuffled = [...unused].sort(() => Math.random() - 0.5).slice(0, 2);
      qActionsBinary.hidden = true;
      qActionsPick.hidden = false;
      qPickLabel.textContent = "tap the one that stings more";
      setQuestionLoading(true, "pick one · ai");

      const aiData = await fetchAiAdaptive({
        mode: "next_pick",
        kind: "hurts",
        topics: shuffled,
        history: qState.history
      });
      if (token !== qState.requestToken) return;

      const aiOpts = aiData && Array.isArray(aiData.options) && aiData.options.length >= 2 ? aiData.options : null;
      qState.pickOptions = shuffled.map((topic, i) => ({
        topic,
        text: aiOpts && typeof aiOpts[i] === "string" && aiOpts[i].trim() ? aiOpts[i].trim() : CONFIG.QUESTIONS.setB[topic],
        countsAs: "unsorted"
      }));
      setQuestionLoading(false);
      qTopicTag.textContent = aiOpts ? "pick one · ai" : "pick one";
      qPrompt.textContent = CONFIG.COPY.promptHurtsMore;
      btnPickA.textContent = qState.pickOptions[0].text;
      btnPickB.textContent = qState.pickOptions[1].text;
      return;
    }

    if (qState.unsorted.length >= 3 && qState.sorted.length < 2) {
      const shuffled = [...unused].sort(() => Math.random() - 0.5).slice(0, 2);
      qActionsBinary.hidden = true;
      qActionsPick.hidden = false;
      qPickLabel.textContent = "tap the one you’ve got down";
      setQuestionLoading(true, "pick one · ai");

      const aiData = await fetchAiAdaptive({
        mode: "next_pick",
        kind: "nailed",
        topics: shuffled,
        history: qState.history
      });
      if (token !== qState.requestToken) return;

      const aiOpts = aiData && Array.isArray(aiData.options) && aiData.options.length >= 2 ? aiData.options : null;
      qState.pickOptions = shuffled.map((topic, i) => ({
        topic,
        text: aiOpts && typeof aiOpts[i] === "string" && aiOpts[i].trim() ? aiOpts[i].trim() : CONFIG.QUESTIONS.nailed[topic],
        countsAs: "sorted"
      }));
      setQuestionLoading(false);
      qTopicTag.textContent = aiOpts ? "pick one · ai" : "pick one";
      qPrompt.textContent = CONFIG.COPY.promptNailed;
      btnPickA.textContent = qState.pickOptions[0].text;
      btnPickB.textContent = qState.pickOptions[1].text;
      return;
    }

    qActionsBinary.hidden = false;
    qActionsPick.hidden = true;

    const topic = pickRandom(unused);
    const tone = qState.lastAnswer === "unsorted" ? "mild" : "sharp";
    const fallbackBank = tone === "mild" ? CONFIG.QUESTIONS.setA : CONFIG.QUESTIONS.setB;
    setQuestionLoading(true, `${topic.toLowerCase()} · ai`);

    const aiData = await fetchAiAdaptive({
      mode: "next_question",
      topic,
      tone,
      history: qState.history
    });
    if (token !== qState.requestToken) return;

    const aiText = aiData && typeof aiData.text === "string" && aiData.text.trim() ? aiData.text.trim() : null;
    const chosen = { topic, text: aiText || fallbackBank[topic] };

    setQuestionLoading(false);
    qState.currentQuestion = chosen;
    qTopicTag.textContent = aiText ? `${topic.toLowerCase()} · ai` : topic.toLowerCase();
    qPrompt.textContent = chosen.text;
  }

  function handleFirstTap() {
    sound.unlock();
    if (!qState.startedTracked) {
      qState.startedTracked = true;
      track("started", { fromShare: qState.arrivedFromShare });
    }
  }

  function answerBinary(type) {
    if (qState.isLoading || !qState.currentQuestion) return;
    handleFirstTap();
    sound.playPop();
    const { topic, text } = qState.currentQuestion;
    qState.usedTopics.add(topic);
    qState.lastAnswer = type;
    qState.history.push({
      step: qState.step + 1,
      topic,
      text,
      answer: type === "unsorted" ? CONFIG.COPY.btnUnsorted : CONFIG.COPY.btnSorted
    });
    if (type === "unsorted") qState.unsorted.push(topic);
    else qState.sorted.push(topic);
    qState.step += 1;
    loadNextQuestion();
  }

  function answerPick(idx) {
    if (qState.isLoading || !qState.pickOptions[idx]) return;
    handleFirstTap();
    sound.playPop();
    const opt = qState.pickOptions[idx];
    qState.usedTopics.add(opt.topic);
    qState.history.push({
      step: qState.step + 1,
      topic: opt.topic,
      text: opt.text,
      answer: opt.countsAs === "unsorted" ? CONFIG.COPY.btnUnsorted : CONFIG.COPY.btnSorted
    });
    if (opt.countsAs === "unsorted") qState.unsorted.push(opt.topic);
    else qState.sorted.push(opt.topic);
    qState.step += 1;
    loadNextQuestion();
  }

  btnUnsorted.addEventListener("click", () => answerBinary("unsorted"));
  btnSorted.addEventListener("click", () => answerBinary("sorted"));
  btnPickA.addEventListener("click", () => answerPick(0));
  btnPickB.addEventListener("click", () => answerPick(1));

  // =========================================================
  // 6. CANVAS GAME ENGINE (360x640, Round 1 -> Coin & Shop -> Round 2)
  // =========================================================
  let crumplerImg = null;
  (function preloadCrumplerSvg() {
    const svgBlob = new Blob([CONFIG.CRUMPLER_SVG], { type: "image/svg+xml;charset=utf-8" });
    const url = URL.createObjectURL(svgBlob);
    const img = new Image();
    img.onload = () => {
      crumplerImg = img;
      URL.revokeObjectURL(url);
    };
    img.src = url;
  })();

  let bgWebImg = null;
  let bgMobileImg = null;
  (function preloadBackgroundSvgs() {
    if (!CONFIG.BG_IMAGES) return;
    if (CONFIG.BG_IMAGES.web) {
      const wImg = new Image();
      wImg.onload = () => { bgWebImg = wImg; };
      wImg.src = CONFIG.BG_IMAGES.web;
    }
    if (CONFIG.BG_IMAGES.mobile) {
      const mImg = new Image();
      mImg.onload = () => { bgMobileImg = mImg; };
      mImg.src = CONFIG.BG_IMAGES.mobile;
    }
  })();

  const GUN_PIVOT_X = CONFIG.GAME.playerX + 10; // 60
  const GUN_PIVOT_Y = CONFIG.GAME.playerY - 10; // 570

  const gState = {
    rafId: null,
    lastTime: 0,
    phase: "idle", // 'round1' | 'coin' | 'trade' | 'round2' | 'done' | 'stopped'
    phaseTime: 0,
    aimAngleDeg: 48,
    targetAimDeg: 48,
    isDragging: false,
    keys: { up: false, down: false },
    shotCooldownLeft: 0,
    recoil: 0,
    muzzleFlash: 0,
    shake: 0,
    hasCoin: false,
    hasJamGun: false,
    shots: [],
    blueBalls: [],
    crumplers: [],
    particles: [],
    splats: [],
    floatingTexts: [],
    shelfCards: [],
    slayedOrder: [],
    clutterCleared: 0,
    coinAnim: null,
    aimLockTarget: null,
    cardInsight: ""
  };

  function setupCanvasDPR() {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    gameCanvas.width = CONFIG.GAME.width * dpr;
    gameCanvas.height = CONFIG.GAME.height * dpr;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }

  function computePathPos(progress, startYFrac, waveAmp, waveFreq) {
    const x = 392 + (-36 - 392) * progress;
    const startY = 85 + startYFrac * 185;
    const endY = 395 + startYFrac * 130;
    const baseY = startY + (endY - startY) * progress;
    const wave = Math.sin(progress * Math.PI * waveFreq) * waveAmp;
    return { x, y: baseY + wave };
  }

  function spawnRound1Balls() {
    gState.blueBalls = [];
    const sorted = qState.sorted;
    for (let i = 0; i < 6; i++) {
      const topicIdx = i < 3 ? 0 : 1;
      const isLead = i === 0 || i === 3;
      gState.blueBalls.push({
        id: i,
        topic: sorted[topicIdx],
        label: isLead ? sorted[topicIdx].toLowerCase() : "",
        delay: i * CONFIG.GAME.round1Interval,
        elapsed: 0,
        active: false,
        alive: true,
        startYFrac: ((i * 0.29) % 1),
        waveAmp: 16 + (i % 3) * 6,
        waveFreq: 2.5 + (i % 2) * 0.8,
        x: 400,
        y: 120
      });
    }
  }

  function spawnRound2Crumplers() {
    gState.crumplers = [];
    qState.unsorted.forEach((topic, i) => {
      gState.crumplers.push({
        id: i,
        topic,
        label: topic.toLowerCase(),
        delay: i * CONFIG.GAME.round2Interval,
        elapsed: 0,
        active: false,
        alive: true,
        puff: 0,
        startYFrac: 0.15 + i * 0.34,
        waveAmp: 18 + i * 5,
        waveFreq: 2.2 + i * 0.5,
        x: 410,
        y: 140
      });
    });
  }

  function startGameLoop() {
    setupCanvasDPR();
    showScreen(screenGame);

    gState.phase = "round1";
    gState.phaseTime = 0;
    gState.aimAngleDeg = 48;
    gState.targetAimDeg = 48;
    gState.shotCooldownLeft = 0;
    gState.recoil = 0;
    gState.muzzleFlash = 0;
    gState.shake = 0;
    gState.hasCoin = false;
    gState.hasJamGun = false;
    gState.shots = [];
    gState.particles = [];
    gState.splats = [];
    gState.floatingTexts = [];
    gState.shelfCards = [];
    gState.slayedOrder = [];
    gState.clutterCleared = 0;
    gState.coinAnim = null;
    gState.aimLockTarget = null;
    gState.cardInsight = "";

    prefetchCardInsight();

    hudRound.textContent = CONFIG.COPY.round1Title;
    hudRound.classList.remove("is-glow");
    hudCoinBadge.hidden = true;
    btnShop.hidden = true;
    btnFire.hidden = false;

    spawnRound1Balls();

    if (gState.rafId) cancelAnimationFrame(gState.rafId);
    gState.lastTime = performance.now();
    gState.rafId = requestAnimationFrame(tick);
  }

  function getCanvasCoords(clientX, clientY) {
    const rect = gameCanvas.getBoundingClientRect();
    const x = ((clientX - rect.left) / rect.width) * CONFIG.GAME.width;
    const y = ((clientY - rect.top) / rect.height) * CONFIG.GAME.height;
    return { x, y };
  }

  function updateAimFromPoint(px, py, instant = false) {
    const dx = px - GUN_PIVOT_X;
    const dy = GUN_PIVOT_Y - py;
    let deg;
    if (dx <= 0 && dy <= 0) {
      deg = 45;
    } else if (dx <= 0) {
      deg = CONFIG.GAME.maxAngleDeg;
    } else if (dy <= 0) {
      deg = CONFIG.GAME.minAngleDeg;
    } else {
      deg = (Math.atan2(dy, dx) * 180) / Math.PI;
    }
    deg = Math.max(CONFIG.GAME.minAngleDeg, Math.min(CONFIG.GAME.maxAngleDeg, deg));
    gState.targetAimDeg = deg;
    if (instant) {
      gState.aimAngleDeg = deg;
    }
  }

  function fireShot() {
    sound.unlock();
    if (gState.phase === "done" || gState.phase === "stopped" || gState.shotCooldownLeft > 0) return;

    const rad = (gState.aimAngleDeg * Math.PI) / 180;
    const muzzleDist = 30;
    const sx = GUN_PIVOT_X + Math.cos(rad) * muzzleDist;
    const sy = GUN_PIVOT_Y - Math.sin(rad) * muzzleDist;

    gState.shots.push({
      x: sx,
      y: sy,
      vx: Math.cos(rad) * CONFIG.GAME.shotSpeed,
      vy: -Math.sin(rad) * CONFIG.GAME.shotSpeed,
      isJam: gState.hasJamGun,
      bounced: false
    });
    gState.shotCooldownLeft = CONFIG.GAME.shotCooldown;
    gState.recoil = 1;
    gState.muzzleFlash = 1;
    sound.playShoot(gState.hasJamGun);
  }

  function buyJamGun() {
    sound.unlock();
    if (!gState.hasCoin || gState.hasJamGun) return;
    gState.hasCoin = false;
    gState.hasJamGun = true;
    hudCoinBadge.hidden = true;
    btnShop.hidden = true;
    gState.shake = 0.35;
    sound.playCoin();
    spawnBurst(GUN_PIVOT_X + 12, GUN_PIVOT_Y - 8, CONFIG.COLORS.jamRed, 16);
    gState.floatingTexts.push({
      x: GUN_PIVOT_X + 64,
      y: GUN_PIVOT_Y - 48,
      text: "jam gun!",
      color: CONFIG.COLORS.jamRed,
      life: 1.1
    });
    if (gState.phase === "trade") {
      gState.phase = "round2";
      gState.phaseTime = 0;
    }
  }

  // Unified mouse + touch aiming & firing
  gameCanvas.addEventListener("pointerdown", (e) => {
    sound.unlock();
    const pt = getCanvasCoords(e.clientX, e.clientY);
    // Allow tapping the glowing jam gun trade banner directly during 'trade'
    if (gState.phase === "trade" && pt.y >= 170 && pt.y <= 395 && pt.x >= 40 && pt.x <= 320) {
      buyJamGun();
      return;
    }
    updateAimFromPoint(pt.x, pt.y, true);

    if (e.pointerType === "mouse") {
      // Desktop mouse: click aims & shoots immediately
      fireShot();
    } else {
      // Touch/pen: drag to aim, release to fire
      gState.isDragging = true;
      gameCanvas.setPointerCapture(e.pointerId);
    }
  });

  gameCanvas.addEventListener("pointermove", (e) => {
    const pt = getCanvasCoords(e.clientX, e.clientY);
    if (e.pointerType === "mouse") {
      // Hover-aim on desktop!
      updateAimFromPoint(pt.x, pt.y, false);
    } else if (gState.isDragging) {
      updateAimFromPoint(pt.x, pt.y, true);
    }
  });

  gameCanvas.addEventListener("pointerup", (e) => {
    if (e.pointerType !== "mouse" && gState.isDragging) {
      gState.isDragging = false;
      fireShot();
    }
  });

  gameCanvas.addEventListener("pointercancel", () => {
    gState.isDragging = false;
  });

  btnFire.addEventListener("click", (e) => {
    e.stopPropagation();
    fireShot();
  });

  btnShop.addEventListener("click", (e) => {
    e.stopPropagation();
    buyJamGun();
  });

  // Desktop keyboard controls during gameplay
  document.addEventListener("keydown", (e) => {
    if (!screenGame.classList.contains("active")) return;
    if (e.key === "ArrowUp" || e.key === "ArrowLeft" || e.key === "w" || e.key === "W") {
      gState.keys.up = true;
    } else if (e.key === "ArrowDown" || e.key === "ArrowRight" || e.key === "s" || e.key === "S") {
      gState.keys.down = true;
    } else if (e.key === " " || e.key === "Enter") {
      e.preventDefault();
      fireShot();
    } else if ((e.key === "b" || e.key === "B") && !btnShop.hidden) {
      buyJamGun();
    }
  });

  document.addEventListener("keyup", (e) => {
    if (e.key === "ArrowUp" || e.key === "ArrowLeft" || e.key === "w" || e.key === "W") {
      gState.keys.up = false;
    } else if (e.key === "ArrowDown" || e.key === "ArrowRight" || e.key === "s" || e.key === "S") {
      gState.keys.down = false;
    }
  });

  function spawnBurst(x, y, color, count = 12) {
    for (let i = 0; i < count; i++) {
      const a = (Math.PI * 2 * i) / count + Math.random() * 0.4;
      const spd = 65 + Math.random() * 145;
      gState.particles.push({
        x,
        y,
        vx: Math.cos(a) * spd,
        vy: Math.sin(a) * spd,
        r: 3 + Math.random() * 4.5,
        color,
        life: 0.45 + Math.random() * 0.25,
        maxLife: 0.7
      });
    }
  }

  function enterCoinPhase() {
    gState.phase = "coin";
    gState.phaseTime = 0;
    gState.hasCoin = true;
    gState.shake = 0.3;
    sound.playCoin();
    gState.coinAnim = { x: 180, y: 250, spin: 0 };
  }

  function enterTradePhase() {
    gState.phase = "trade";
    gState.phaseTime = 0;
    gState.coinAnim = null;
    hudRound.textContent = CONFIG.COPY.round2Title;
    hudRound.classList.add("is-glow");
    hudCoinBadge.hidden = false;
    btnShop.hidden = false;
    spawnRound2Crumplers();
    sound.playCoin();
  }

  function enterRound2() {
    gState.phase = "round2";
    gState.phaseTime = 0;
    gState.coinAnim = null;
    hudRound.textContent = CONFIG.COPY.round2Title;
    hudRound.classList.add("is-glow");
    hudCoinBadge.hidden = false;
    btnShop.hidden = gState.hasJamGun;
  }

  // Check if aim ray intersects any active target for crisp reticle lock feedback
  function findAimLockTarget() {
    const rad = (gState.aimAngleDeg * Math.PI) / 180;
    const ox = GUN_PIVOT_X + Math.cos(rad) * 28;
    const oy = GUN_PIVOT_Y - Math.sin(rad) * 28;
    const dx = Math.cos(rad);
    const dy = -Math.sin(rad);

    const targets =
      gState.phase === "round1"
        ? gState.blueBalls.filter((b) => b.alive && b.active).map((b) => ({
            x: b.x,
            y: b.y,
            r: CONFIG.GAME.blueRadius + CONFIG.GAME.hitForgiveness
          }))
        : gState.phase === "round2"
        ? gState.crumplers.filter((m) => m.alive && m.active).map((m) => ({
            x: m.x,
            y: m.y,
            r: CONFIG.GAME.crumplerWidth * 0.5 + CONFIG.GAME.hitForgiveness
          }))
        : [];

    let best = null;
    let bestT = Infinity;
    for (const tgt of targets) {
      const fx = tgt.x - ox;
      const fy = tgt.y - oy;
      const proj = fx * dx + fy * dy;
      if (proj < 0) continue;
      const perpSq = fx * fx + fy * fy - proj * proj;
      if (perpSq <= tgt.r * tgt.r && proj < bestT) {
        bestT = proj;
        best = { x: tgt.x, y: tgt.y, dist: proj, r: tgt.r };
      }
    }
    return best;
  }

  function tick(now) {
    const dt = Math.min((now - gState.lastTime) / 1000, 0.05);
    gState.lastTime = now;
    gState.phaseTime += dt;

    if (gState.shotCooldownLeft > 0) gState.shotCooldownLeft -= dt;
    if (gState.recoil > 0) gState.recoil = Math.max(0, gState.recoil - dt * 8);
    if (gState.muzzleFlash > 0) gState.muzzleFlash = Math.max(0, gState.muzzleFlash - dt * 12);
    if (gState.shake > 0) gState.shake = Math.max(0, gState.shake - dt * 2.5);

    // Keyboard aim adjustments
    if (gState.keys.up) {
      gState.targetAimDeg = Math.min(CONFIG.GAME.maxAngleDeg, gState.targetAimDeg + 78 * dt);
    }
    if (gState.keys.down) {
      gState.targetAimDeg = Math.max(CONFIG.GAME.minAngleDeg, gState.targetAimDeg - 78 * dt);
    }

    // Smooth responsive aim interpolation
    const aimDiff = gState.targetAimDeg - gState.aimAngleDeg;
    gState.aimAngleDeg += aimDiff * Math.min(1, dt * 28);

    updateGame(dt);
    gState.aimLockTarget = findAimLockTarget();
    drawGame();

    if (gState.phase !== "stopped") {
      gState.rafId = requestAnimationFrame(tick);
    }
  }

  function updateGame(dt) {
    for (let i = gState.shots.length - 1; i >= 0; i--) {
      const s = gState.shots[i];
      s.x += s.vx * dt;
      s.y += s.vy * dt;
      if (s.bounced) s.vy += 650 * dt;
      if (s.x < -30 || s.x > 400 || s.y < -30 || s.y > 680) {
        gState.shots.splice(i, 1);
      }
    }

    for (let i = gState.particles.length - 1; i >= 0; i--) {
      const p = gState.particles[i];
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.vy += 220 * dt;
      p.life -= dt;
      if (p.life <= 0) gState.particles.splice(i, 1);
    }

    for (let i = gState.splats.length - 1; i >= 0; i--) {
      gState.splats[i].life -= dt;
      if (gState.splats[i].life <= 0) gState.splats.splice(i, 1);
    }

    for (let i = gState.floatingTexts.length - 1; i >= 0; i--) {
      const ft = gState.floatingTexts[i];
      ft.y -= 28 * dt;
      ft.life -= dt;
      if (ft.life <= 0) gState.floatingTexts.splice(i, 1);
    }

    for (const card of gState.shelfCards) {
      if (card.t < 1) {
        card.t = Math.min(1, card.t + dt * 1.9);
      }
    }

    if (gState.phase === "round1") {
      let aliveCount = 0;
      for (const b of gState.blueBalls) {
        if (!b.alive) continue;
        aliveCount++;
        if (gState.phaseTime < b.delay) continue;
        b.active = true;
        b.elapsed += dt;
        let prog = b.elapsed / CONFIG.GAME.pathDuration;
        if (prog >= 1) {
          b.elapsed = 0;
          prog = 0;
        }
        const pos = computePathPos(prog, b.startYFrac, b.waveAmp, b.waveFreq);
        b.x = pos.x;
        b.y = pos.y;

        const hitR = CONFIG.GAME.blueRadius + CONFIG.GAME.hitForgiveness;
        for (let si = gState.shots.length - 1; si >= 0; si--) {
          const s = gState.shots[si];
          const dx = s.x - b.x;
          const dy = s.y - b.y;
          if (dx * dx + dy * dy <= hitR * hitR) {
            b.alive = false;
            gState.shots.splice(si, 1);
            sound.playPop();
            spawnBurst(b.x, b.y, CONFIG.COLORS.blueberry, 14);
            break;
          }
        }
      }
      if (aliveCount === 0) {
        enterCoinPhase();
      }
    }

    if (gState.phase === "coin" && gState.coinAnim) {
      gState.coinAnim.spin += dt * 5.2;
      if (gState.phaseTime >= 1.5) {
        enterTradePhase();
      }
    }

    if (gState.phase === "trade") {
      // Let the first big monster start peeking in at the top right during the trade spotlight
      const firstMonster = gState.crumplers[0];
      if (firstMonster && firstMonster.alive) {
        firstMonster.active = true;
        firstMonster.elapsed += dt * 0.65;
        const prog = Math.min(0.22, firstMonster.elapsed / CONFIG.GAME.pathDuration);
        const pos = computePathPos(prog, firstMonster.startYFrac, firstMonster.waveAmp, firstMonster.waveFreq);
        firstMonster.x = pos.x;
        firstMonster.y = pos.y;
      }
      if (gState.phaseTime >= 2.3) {
        enterRound2();
      }
    }

    if (gState.phase === "round2") {
      let aliveCount = 0;
      for (const m of gState.crumplers) {
        if (!m.alive) continue;
        aliveCount++;
        if (m.puff > 0) m.puff = Math.max(0, m.puff - dt * 3.5);
        if (gState.phaseTime < m.delay) continue;
        m.active = true;
        m.elapsed += dt;
        let prog = m.elapsed / CONFIG.GAME.pathDuration;
        if (prog >= 1) {
          m.elapsed = 0;
          prog = 0;
        }
        const pos = computePathPos(prog, m.startYFrac, m.waveAmp, m.waveFreq);
        m.x = pos.x;
        m.y = pos.y;

        const hitR = CONFIG.GAME.crumplerWidth * 0.5 + CONFIG.GAME.hitForgiveness;
        for (let si = gState.shots.length - 1; si >= 0; si--) {
          const s = gState.shots[si];
          if (s.bounced) continue;
          const dx = s.x - m.x;
          const dy = s.y - m.y;
          if (dx * dx + dy * dy <= hitR * hitR) {
            if (!s.isJam) {
              s.bounced = true;
              s.vx = -s.vx * 0.45 + (Math.random() - 0.5) * 140;
              s.vy = -180;
              m.puff = 1;
              sound.playBoing();
              gState.floatingTexts.push({
                x: m.x,
                y: m.y - 44,
                text: "boing!",
                color: CONFIG.COLORS.blackcurrant,
                life: 0.75
              });
            } else {
              m.alive = false;
              gState.shots.splice(si, 1);
              gState.shake = 0.45;
              sound.playSplat();
              spawnBurst(m.x, m.y, CONFIG.COLORS.jamRed, 22);
              gState.splats.push({ x: m.x, y: m.y, r: 34, life: 0.9, maxLife: 0.9 });
              const slotIdx = gState.slayedOrder.length;
              gState.slayedOrder.push(m.topic);
              gState.clutterCleared = Math.min(3, gState.slayedOrder.length);
              // Dust poof where the cleared messy clutter item sat
              const clutterCoords = [
                { x: 108, y: 228 },
                { x: 256, y: 298 },
                { x: 110, y: 380 }
              ];
              const cc = clutterCoords[slotIdx];
              if (cc) spawnBurst(cc.x, cc.y, CONFIG.COLORS.sand, 10);
              gState.shelfCards.push({
                topic: m.label,
                startX: m.x,
                startY: m.y,
                targetX: 96 + slotIdx * 84,
                targetY: 118,
                t: 0
              });
            }
            break;
          }
        }
      }

      if (aliveCount === 0 && gState.phase === "round2") {
        gState.phase = "done";
        gState.phaseTime = 0;
        btnShop.hidden = true;
        hudRound.classList.remove("is-glow");
        hudRound.textContent = CONFIG.COPY.cleanEndLine;
        setTimeout(() => {
          gState.phase = "stopped";
          if (gState.rafId) cancelAnimationFrame(gState.rafId);
          openShareScreen();
        }, CONFIG.GAME.round2EndDelayMs);
      }
    }
  }

  // =========================================================
  // 7. CANVAS DRAWING
  // =========================================================
  function drawBackground() {
    const W = CONFIG.GAME.width;
    const H = CONFIG.GAME.height;
    const isDesktop = window.innerWidth >= 560;

    // Fallback base matching the SVG background color while image decodes
    ctx.fillStyle = "#FDF3E3";
    ctx.fillRect(0, 0, W, H);

    // Draw ONLY the bg/ SVG image at full opacity (1.0)
    const activeBg = isDesktop ? (bgWebImg || bgMobileImg) : (bgMobileImg || bgWebImg);
    if (activeBg) {
      ctx.save();
      ctx.globalAlpha = 1;
      if (activeBg === bgMobileImg) {
        // 1080x1920 matches 360x640 (9:16) 1:1
        ctx.drawImage(activeBg, 0, 0, W, H);
      } else {
        // 1920x1080 web SVG: fill top/bottom from the SVG's own dot pattern area, then draw centered brand block
        const dh = W; // 1080x1080 square crop scaled to 360x360
        const dy = (H - dh) * 0.5;
        ctx.drawImage(activeBg, 0, 0, 420, 420, 0, 0, W, dy + 2);
        ctx.drawImage(activeBg, 0, 660, 420, 420, 0, dy + dh - 2, W, H - (dy + dh) + 2);
        ctx.drawImage(activeBg, 420, 0, 1080, 1080, 0, dy, W, dh);
      }
      ctx.restore();
    }

    // Transient jam splats when monsters are hit
    for (const sp of gState.splats) {
      ctx.save();
      ctx.globalAlpha = 0.45 * (sp.life / sp.maxLife);
      ctx.fillStyle = CONFIG.COLORS.jamRed;
      for (let i = 0; i < 6; i++) {
        const a = (i * Math.PI) / 3;
        ctx.beginPath();
        ctx.arc(sp.x + Math.cos(a) * 14, sp.y + Math.sin(a) * 14, 12, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    }
  }

  function drawPlayerAndAim() {
    const px = CONFIG.GAME.playerX;
    const py = CONFIG.GAME.playerY;
    const rad = (gState.aimAngleDeg * Math.PI) / 180;
    const locked = Boolean(gState.aimLockTarget);

    // Dotted aim line (160 px long, 5-85 deg above flat) + reticle tip
    ctx.save();
    const startX = GUN_PIVOT_X + Math.cos(rad) * 28;
    const startY = GUN_PIVOT_Y - Math.sin(rad) * 28;
    const endX = startX + Math.cos(rad) * CONFIG.GAME.aimLength;
    const endY = startY - Math.sin(rad) * CONFIG.GAME.aimLength;

    ctx.strokeStyle = locked
      ? CONFIG.COLORS.jamRed
      : gState.hasJamGun
      ? "rgba(215, 25, 47, 0.65)"
      : "rgba(30, 20, 18, 0.45)";
    ctx.lineWidth = locked ? 3 : 2.5;
    ctx.setLineDash([5, 7]);
    ctx.lineDashOffset = -(gState.phaseTime * 28) % 12;
    ctx.beginPath();
    ctx.moveTo(startX, startY);
    ctx.lineTo(endX, endY);
    ctx.stroke();

    // Tip reticle
    ctx.setLineDash([]);
    ctx.beginPath();
    ctx.arc(endX, endY, locked ? 7 : 4.5, 0, Math.PI * 2);
    ctx.fillStyle = locked ? CONFIG.COLORS.jamRed : "rgba(30,20,18,0.28)";
    ctx.fill();
    if (locked) {
      ctx.strokeStyle = "#FFFFFF";
      ctx.lineWidth = 1.5;
      ctx.stroke();
    }
    ctx.restore();

    // Small original founder in dark hoodie at bottom left (x 50, y 580)
    const bob = Math.sin(gState.phaseTime * 3.2) * 1.2;
    ctx.save();
    ctx.translate(px, py + bob);

    // Shadow
    ctx.fillStyle = "rgba(30,20,18,0.16)";
    ctx.beginPath();
    ctx.ellipse(0, 30 - bob, 20, 5, 0, 0, Math.PI * 2);
    ctx.fill();

    // Hoodie torso
    ctx.fillStyle = "#2A2322";
    ctx.strokeStyle = CONFIG.COLORS.burntToast;
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.roundRect(-18, -14, 34, 42, 12);
    ctx.fill();
    ctx.stroke();

    // Hoodie pocket detail
    ctx.strokeStyle = "rgba(255,244,226,0.22)";
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.roundRect(-11, 8, 20, 12, 4);
    ctx.stroke();

    // Head + hood rim
    ctx.fillStyle = "#3A3130";
    ctx.strokeStyle = CONFIG.COLORS.burntToast;
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.arc(-1, -24, 15, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // Face
    ctx.fillStyle = "#E7CBA8";
    ctx.beginPath();
    ctx.arc(2, -23, 10, 0, Math.PI * 2);
    ctx.fill();

    // Eye tracking aim angle
    ctx.fillStyle = CONFIG.COLORS.burntToast;
    ctx.beginPath();
    ctx.arc(4.5 + Math.cos(rad) * 2.2, -23 - Math.sin(rad) * 2.2, 2.2, 0, Math.PI * 2);
    ctx.fill();

    // Gun rotated to aim angle with recoil kickback
    ctx.translate(10 - Math.cos(rad) * gState.recoil * 4, -10 + Math.sin(rad) * gState.recoil * 4);
    ctx.rotate(-rad);

    if (!gState.hasJamGun) {
      ctx.fillStyle = "#7D8491";
      ctx.strokeStyle = CONFIG.COLORS.burntToast;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.roundRect(0, -6, 26, 11, 4);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = "#525863";
      ctx.fillRect(2, 3, 7, 10);
      ctx.strokeRect(2, 3, 7, 10);
    } else {
      ctx.fillStyle = CONFIG.COLORS.jamRed;
      ctx.strokeStyle = CONFIG.COLORS.burntToast;
      ctx.lineWidth = 2.2;
      ctx.beginPath();
      ctx.roundRect(-2, -8, 32, 15, 5);
      ctx.fill();
      ctx.stroke();

      // Glass jam jar tank
      ctx.fillStyle = "#FFFFFF";
      ctx.beginPath();
      ctx.roundRect(4, -20, 14, 13, 3);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = CONFIG.COLORS.jamRed;
      ctx.fillRect(6, -15, 10, 7);
      ctx.fillStyle = CONFIG.COLORS.marmalade;
      ctx.fillRect(3, -23, 16, 4);
      ctx.strokeRect(3, -23, 16, 4);
    }

    // Muzzle flash
    if (gState.muzzleFlash > 0) {
      ctx.fillStyle = gState.hasJamGun ? CONFIG.COLORS.jamRed : CONFIG.COLORS.marmalade;
      ctx.globalAlpha = gState.muzzleFlash;
      ctx.beginPath();
      ctx.arc(32, -1, 7 * gState.muzzleFlash, 0, Math.PI * 2);
      ctx.fill();
    }

    ctx.restore();
  }

  function drawBlueBalls() {
    for (const b of gState.blueBalls) {
      if (!b.alive || !b.active) continue;
      const r = CONFIG.GAME.blueRadius;
      const isLocked =
        gState.aimLockTarget &&
        Math.hypot(gState.aimLockTarget.x - b.x, gState.aimLockTarget.y - b.y) < 4;

      ctx.save();
      ctx.translate(b.x, b.y);

      if (isLocked) {
        ctx.strokeStyle = CONFIG.COLORS.jamRed;
        ctx.lineWidth = 2;
        ctx.setLineDash([4, 4]);
        ctx.beginPath();
        ctx.arc(0, 0, r + 6, 0, Math.PI * 2);
        ctx.stroke();
        ctx.setLineDash([]);
      }

      const grad = ctx.createRadialGradient(-r * 0.3, -r * 0.35, 3, 0, 0, r);
      grad.addColorStop(0, "#75A8FF");
      grad.addColorStop(0.55, CONFIG.COLORS.blueberry);
      grad.addColorStop(1, "#1C499B");

      ctx.fillStyle = grad;
      ctx.strokeStyle = CONFIG.COLORS.burntToast;
      ctx.lineWidth = 2.2;
      ctx.beginPath();
      ctx.arc(0, 0, r, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = "rgba(255,255,255,0.85)";
      ctx.beginPath();
      ctx.ellipse(-r * 0.34, -r * 0.34, 5.5, 3.2, -0.6, 0, Math.PI * 2);
      ctx.fill();

      if (b.label) {
        ctx.fillStyle = "#FFFFFF";
        ctx.strokeStyle = CONFIG.COLORS.burntToast;
        ctx.lineWidth = 2;
        ctx.font = "800 13px 'Hanken Grotesk', sans-serif";
        ctx.textAlign = "center";
        ctx.textBaseline = "middle";
        const tw = ctx.measureText(b.label).width + 14;
        ctx.beginPath();
        ctx.roundRect(-tw / 2, -r - 22, tw, 18, 9);
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = CONFIG.COLORS.burntToast;
        ctx.fillText(b.label, 0, -r - 13);
      }

      ctx.restore();
    }
  }

  function drawCoinTransition() {
    if (!gState.coinAnim) return;
    const { x, y, spin } = gState.coinAnim;
    const scaleX = Math.max(0.22, Math.abs(Math.cos(spin)));
    const r = CONFIG.GAME.coinRadius;

    ctx.save();
    ctx.fillStyle = CONFIG.COLORS.burntToast;
    ctx.font = "800 28px 'Sofia Sans Extra Condensed', sans-serif";
    ctx.textAlign = "center";
    ctx.fillText(CONFIG.COPY.coinText, x, y - r - 28);
    ctx.restore();

    for (let i = 0; i < 6; i++) {
      const a = spin * 0.7 + (i * Math.PI) / 3;
      const sx = x + Math.cos(a) * (r + 18);
      const sy = y + Math.sin(a) * (r + 18);
      ctx.fillStyle = i % 2 === 0 ? CONFIG.COLORS.marmalade : CONFIG.COLORS.jamRed;
      ctx.beginPath();
      ctx.arc(sx, sy, 3.5, 0, Math.PI * 2);
      ctx.fill();
    }

    ctx.save();
    ctx.translate(x, y);
    ctx.scale(scaleX, 1);

    ctx.fillStyle = "#B85F08";
    ctx.strokeStyle = CONFIG.COLORS.burntToast;
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(0, 0, r, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = CONFIG.COLORS.marmalade;
    ctx.beginPath();
    ctx.arc(0, 0, r - 6, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = CONFIG.COLORS.cream;
    ctx.font = "900 48px 'Sofia Sans Extra Condensed', sans-serif";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText("J", 0, 3);
    ctx.restore();
  }

  function drawTradeTransition() {
    const t = gState.phaseTime;
    const cx = 180;
    const cy = 285;
    const flash = 0.5 + 0.5 * Math.sin(t * 14);
    const rock = Math.sin(t * 8.5) * 0.14;
    const pulse = 1 + 0.06 * Math.sin(t * 9);

    // Dim backdrop subtly so glowing Jammie gun stands out while monsters peek in
    ctx.save();
    ctx.fillStyle = "rgba(255, 244, 226, 0.72)";
    ctx.fillRect(0, 0, CONFIG.GAME.width, CONFIG.GAME.height);
    ctx.restore();

    // Spotlight radial glow
    ctx.save();
    const glow = ctx.createRadialGradient(cx + 38, cy, 12, cx + 38, cy, 155);
    glow.addColorStop(0, `rgba(242, 140, 27, ${0.35 + flash * 0.25})`);
    glow.addColorStop(0.55, `rgba(215, 25, 47, ${0.18 + flash * 0.14})`);
    glow.addColorStop(1, "rgba(255, 244, 226, 0)");
    ctx.fillStyle = glow;
    ctx.beginPath();
    ctx.arc(cx + 38, cy, 155, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();

    // Rotating starburst rays behind the glowing jam gun
    ctx.save();
    ctx.translate(cx + 44, cy);
    ctx.rotate(t * 1.1);
    ctx.fillStyle = `rgba(242, 140, 27, ${0.16 + flash * 0.14})`;
    for (let i = 0; i < 8; i++) {
      ctx.rotate(Math.PI / 4);
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.lineTo(-14, -108);
      ctx.lineTo(14, -108);
      ctx.closePath();
      ctx.fill();
    }
    ctx.restore();

    // Trade card banner
    ctx.save();
    ctx.fillStyle = "#FFFFFF";
    ctx.strokeStyle = CONFIG.COLORS.burntToast;
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.roundRect(24, 178, 312, 212, 24);
    ctx.fill();
    ctx.stroke();

    // Headline: "trade 1 coin for the jam gun"
    ctx.fillStyle = CONFIG.COLORS.jamRed;
    ctx.font = "900 28px 'Sofia Sans Extra Condensed', sans-serif";
    ctx.textAlign = "center";
    ctx.fillText(CONFIG.COPY.tradeTitle, cx, 214);

    // Left side: 1 jammie coin
    const coinX = 92;
    const coinY = 286;
    const coinScale = 1 + 0.06 * Math.sin(t * 10);
    ctx.save();
    ctx.translate(coinX, coinY);
    ctx.scale(coinScale, coinScale);
    ctx.fillStyle = "#B85F08";
    ctx.strokeStyle = CONFIG.COLORS.burntToast;
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.arc(0, 0, 25, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = CONFIG.COLORS.marmalade;
    ctx.beginPath();
    ctx.arc(0, 0, 20, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = CONFIG.COLORS.cream;
    ctx.font = "900 26px 'Sofia Sans Extra Condensed', sans-serif";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText("J", 0, 2);
    ctx.restore();

    // Animated trade arrow (1 coin -> jam gun)
    const arrowOffset = Math.sin(t * 10) * 4;
    ctx.fillStyle = CONFIG.COLORS.burntToast;
    ctx.font = "900 28px 'Sofia Sans Extra Condensed', sans-serif";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText("→", 148 + arrowOffset, coinY);

    // Right side: rocking, flashing, glowing Jam Gun
    ctx.save();
    ctx.translate(232, 294);
    ctx.rotate(rock);
    ctx.scale(2.2 * pulse, 2.2 * pulse);

    // Outer glow aura
    ctx.shadowColor = flash > 0.5 ? CONFIG.COLORS.marmalade : CONFIG.COLORS.jamRed;
    ctx.shadowBlur = 18 + flash * 14;

    // Gun body
    ctx.fillStyle = flash > 0.68 ? "#FF3D52" : CONFIG.COLORS.jamRed;
    ctx.strokeStyle = CONFIG.COLORS.burntToast;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.roundRect(-18, -8, 34, 15, 5);
    ctx.fill();
    ctx.stroke();

    // Handle
    ctx.shadowBlur = 0;
    ctx.fillStyle = CONFIG.COLORS.burntToast;
    ctx.beginPath();
    ctx.roundRect(-13, 6, 8, 12, 3);
    ctx.fill();

    // Glass jam jar tank
    ctx.fillStyle = "#FFFFFF";
    ctx.beginPath();
    ctx.roundRect(-8, -20, 14, 13, 3);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = CONFIG.COLORS.jamRed;
    ctx.fillRect(-6, -15, 10, 7);
    ctx.fillStyle = CONFIG.COLORS.marmalade;
    ctx.fillRect(-9, -23, 16, 4);
    ctx.strokeRect(-9, -23, 16, 4);

    // Flashing highlight glint across gun
    if (flash > 0.45) {
      ctx.fillStyle = `rgba(255, 255, 255, ${(flash - 0.45) * 0.9})`;
      ctx.beginPath();
      ctx.roundRect(-14, -5, 24, 4, 2);
      ctx.fill();
    }
    ctx.restore();

    // Subtitle explaining why it's a smart trade
    ctx.fillStyle = CONFIG.COLORS.burntToast;
    ctx.font = "700 13px 'Hanken Grotesk', sans-serif";
    ctx.textAlign = "center";
    ctx.textBaseline = "alphabetic";
    ctx.fillText(CONFIG.COPY.tradeSub, cx, 368);
    ctx.restore();
  }

  function drawCrumplers() {
    for (const m of gState.crumplers) {
      if (!m.alive || !m.active) continue;
      const size = CONFIG.GAME.crumplerWidth;
      const puffScale = 1 + m.puff * 0.24;
      const wobble = Math.sin(gState.phaseTime * 7 + m.id * 2) * 0.08;
      const ringPulse = 1 + Math.sin(gState.phaseTime * 6 + m.id) * 0.06;

      ctx.save();
      ctx.translate(m.x, m.y);

      ctx.save();
      ctx.scale(ringPulse * puffScale, ringPulse * puffScale);
      ctx.strokeStyle = CONFIG.COLORS.jamRed;
      ctx.lineWidth = 2.5;
      ctx.setLineDash([6, 6]);
      ctx.beginPath();
      ctx.arc(0, 0, size * 0.48, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();

      ctx.save();
      ctx.rotate(wobble);
      ctx.scale(puffScale, puffScale);
      if (crumplerImg) {
        ctx.drawImage(crumplerImg, -size / 2, -size / 2, size, size);
      } else {
        ctx.fillStyle = CONFIG.COLORS.blackcurrant;
        ctx.beginPath();
        ctx.arc(0, 0, size * 0.4, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.fillStyle = CONFIG.COLORS.burntToast;
      ctx.font = "800 10px 'Hanken Grotesk', sans-serif";
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText(m.label, 0, size * 0.35);
      ctx.restore();

      ctx.restore();
    }
  }

  function drawShotsAndParticles() {
    for (const s of gState.shots) {
      ctx.save();
      ctx.translate(s.x, s.y);
      if (s.isJam) {
        ctx.fillStyle = CONFIG.COLORS.jamRed;
        ctx.strokeStyle = CONFIG.COLORS.burntToast;
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.arc(0, 0, 7, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = "rgba(255,255,255,0.6)";
        ctx.beginPath();
        ctx.arc(-2, -2, 2, 0, Math.PI * 2);
        ctx.fill();
      } else {
        ctx.fillStyle = CONFIG.COLORS.burntToast;
        ctx.beginPath();
        ctx.arc(0, 0, 4.5, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    }

    for (const p of gState.particles) {
      ctx.save();
      ctx.globalAlpha = Math.max(0, p.life / p.maxLife);
      ctx.fillStyle = p.color;
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    for (const ft of gState.floatingTexts) {
      ctx.save();
      ctx.globalAlpha = Math.min(1, ft.life * 1.6);
      ctx.fillStyle = ft.color;
      ctx.font = "800 22px 'Sofia Sans Extra Condensed', sans-serif";
      ctx.textAlign = "center";
      ctx.fillText(ft.text, ft.x, ft.y);
      ctx.restore();
    }
  }

  function drawGame() {
    ctx.save();
    if (gState.shake > 0) {
      const mag = gState.shake * 5;
      ctx.translate((Math.random() - 0.5) * mag, (Math.random() - 0.5) * mag);
    }
    drawBackground();
    if (gState.phase === "round1") drawBlueBalls();
    if (gState.phase === "coin") drawCoinTransition();
    if (gState.phase === "trade") {
      drawCrumplers();
      drawTradeTransition();
    }
    if (gState.phase === "round2") drawCrumplers();
    drawPlayerAndAim();
    drawShotsAndParticles();
    ctx.restore();
  }

  // =========================================================
  // 8. SHARE CARD (1080x1920), FIXES & WAITLIST
  // =========================================================
  let cachedCardBlob = null;

  async function prefetchCardInsight() {
    const aiData = await fetchAiAdaptive({
      mode: "card_insight",
      brandName: (brandNameInput.value || "").trim(),
      slayed: qState.unsorted,
      sorted: qState.sorted,
      history: qState.history
    });
    if (aiData && typeof aiData.insight === "string" && aiData.insight.trim()) {
      gState.cardInsight = aiData.insight.trim();
      if (screenShare.classList.contains("active")) {
        renderShareCardCanvas();
      }
    }
  }

  function getFallbackCardInsight(firstMonster) {
    const base =
      (CONFIG.CARD_INSIGHTS && CONFIG.CARD_INSIGHTS[firstMonster]) ||
      "your brand has strong instincts, but scattered systems slow every launch.";
    const nailedOne = (qState.sorted[0] || "").toLowerCase();
    return nailedOne
      ? `you nailed ${nailedOne}, yet ${base}`
      : base;
  }

  function openShareScreen() {
    track("finished", {
      firstMonster: gState.slayedOrder[0],
      sorted: qState.sorted,
      slayed: gState.slayedOrder
    });

    btnWaitlist.href = getWaitlistUrl();
    shareStatus.textContent = "";
    askAnswer.hidden = true;
    askAnswer.textContent = "";
    askInput.value = "";
    renderFixesList();
    renderAskChips();
    showScreen(screenShare);
    renderShareCardCanvas();
    if (document.fonts && document.fonts.ready) {
      document.fonts.ready.then(() => renderShareCardCanvas()).catch(() => {});
    }
  }

  function renderFixesList() {
    fixesList.innerHTML = "";
    gState.slayedOrder.forEach((topic) => {
      const li = document.createElement("li");
      li.innerHTML = `<strong>${topic.toLowerCase()}:</strong> ${CONFIG.FIX_LINES[topic]}`;
      fixesList.appendChild(li);
    });
  }

  function renderAskChips() {
    askChips.innerHTML = "";
    const first = (gState.slayedOrder[0] || "brief").toLowerCase();
    const second = (gState.slayedOrder[1] || "voice").toLowerCase();
    const suggestions = [
      `how does jammie fix ${first}?`,
      `what should i fix first?`,
      `how does ${second} work with jammie?`
    ];
    suggestions.forEach((q) => {
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = "ask-chip";
      btn.textContent = q;
      btn.addEventListener("click", () => {
        askInput.value = q;
        submitAiQuestion(q);
      });
      askChips.appendChild(btn);
    });
  }

  function buildLocalFallbackAnswer(questionText) {
    const q = questionText.toLowerCase();
    const brand = (brandNameInput.value || "").trim();
    const prefix = brand ? `for ${brand}, ` : "";
    const matched = gState.slayedOrder.find((t) => q.includes(t.toLowerCase()));
    if (matched) {
      return `${prefix}${CONFIG.FIX_LINES[matched]} since you already nailed ${qState.sorted[0].toLowerCase()}, jammie builds directly on that.`;
    }
    const first = gState.slayedOrder[0] || "Brief";
    return `${prefix}start with ${first.toLowerCase()}: ${CONFIG.FIX_LINES[first]} join the waitlist to connect your brand once and keep all 3 sorted.`;
  }

  async function submitAiQuestion(rawQuestion) {
    const questionText = (rawQuestion || "").trim();
    if (!questionText) return;
    sound.unlock();
    btnAsk.disabled = true;
    askAnswer.hidden = false;
    askAnswer.textContent = "thinking...";

    const payload = {
      mode: "ask",
      question: questionText,
      brandName: (brandNameInput.value || "").trim(),
      slayed: gState.slayedOrder,
      sorted: qState.sorted
    };

    let liveUsed = false;
    if (CONFIG.AI_ENDPOINT) {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), 6000);
      try {
        const resp = await fetch(CONFIG.AI_ENDPOINT, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(payload),
          signal: controller.signal
        });
        clearTimeout(timer);
        if (resp.ok) {
          const data = await resp.json();
          if (data && typeof data.answer === "string" && data.answer.trim()) {
            askAnswer.textContent = data.answer.trim();
            askBadge.textContent = "ai · live";
            liveUsed = true;
          }
        }
      } catch (_) {
        clearTimeout(timer);
      }
    }

    if (!liveUsed) {
      askAnswer.textContent = buildLocalFallbackAnswer(questionText);
      askBadge.textContent = "ai · demo";
    }

    btnAsk.disabled = false;
    track("ai question asked", { live: liveUsed });
  }

  askForm.addEventListener("submit", (e) => {
    e.preventDefault();
    submitAiQuestion(askInput.value);
  });

  function wrapCanvasText(c, text, x, y, maxW, lineH) {
    const words = text.split(" ");
    let line = "";
    let cy = y;
    for (let i = 0; i < words.length; i++) {
      const test = line ? `${line} ${words[i]}` : words[i];
      if (c.measureText(test).width > maxW && line) {
        c.fillText(line, x, cy);
        line = words[i];
        cy += lineH;
      } else {
        line = test;
      }
    }
    if (line) c.fillText(line, x, cy);
    return cy;
  }

  function renderShareCardCanvas() {
    const c = cardPreviewCanvas.getContext("2d");
    const W = 1080;
    const H = 1920;

    const firstMonster = gState.slayedOrder[0] || qState.unsorted[0];
    const cardTitle = CONFIG.CARD_TITLES[firstMonster] || "the human briefing machine";
    const brandName = (brandNameInput.value || "").trim();
    const gameUrl = getGameUrl();

    c.fillStyle = CONFIG.COLORS.cream;
    c.fillRect(0, 0, W, H);

    // Subtle polka texture
    c.fillStyle = "rgba(30,20,18,0.055)";
    for (let gx = 90; gx < W; gx += 120) {
      for (let gy = 100; gy < H; gy += 120) {
        c.beginPath();
        c.arc(gx, gy, 5, 0, Math.PI * 2);
        c.fill();
      }
    }

    // Offset drop shadow behind main card
    c.fillStyle = CONFIG.COLORS.burntToast;
    c.beginPath();
    c.roundRect(78, 102, W - 128, H - 172, 56);
    c.fill();

    // Main white poster card
    c.fillStyle = "#FFFFFF";
    c.strokeStyle = CONFIG.COLORS.burntToast;
    c.lineWidth = 10;
    c.beginPath();
    c.roundRect(64, 84, W - 128, H - 172, 56);
    c.fill();
    c.stroke();

    // Top row: unsorted pill + brand name
    c.fillStyle = CONFIG.COLORS.jamRed;
    c.beginPath();
    c.roundRect(120, 146, 250, 64, 32);
    c.fill();
    c.fillStyle = CONFIG.COLORS.cream;
    c.font = "800 32px 'Hanken Grotesk', sans-serif";
    c.textAlign = "center";
    c.textBaseline = "middle";
    c.fillText("unsorted", 245, 179);

    if (brandName) {
      c.textAlign = "right";
      c.fillStyle = CONFIG.COLORS.burntToast;
      let bSize = 38;
      c.font = `800 ${bSize}px 'Hanken Grotesk', sans-serif`;
      while (c.measureText(brandName).width > 540 && bSize > 22) {
        bSize -= 2;
        c.font = `800 ${bSize}px 'Hanken Grotesk', sans-serif`;
      }
      c.fillText(brandName, W - 120, 179);
    } else {
      c.textAlign = "right";
      c.fillStyle = "rgba(30,20,18,0.45)";
      c.font = "700 28px 'Hanken Grotesk', sans-serif";
      c.fillText("3 slayed · 2 sorted", W - 120, 179);
    }

    // Card title
    c.textAlign = "left";
    c.textBaseline = "alphabetic";
    c.fillStyle = CONFIG.COLORS.burntToast;
    c.font = "900 120px 'Sofia Sans Extra Condensed', sans-serif";
    const titleBottomY = wrapCanvasText(c, cardTitle, 120, 344, W - 240, 112);

    // Accent bar
    c.fillStyle = CONFIG.COLORS.jamRed;
    c.fillRect(120, titleBottomY + 26, 180, 12);

    // Prominent user insight callout in noticeably larger text
    const insightText = gState.cardInsight || getFallbackCardInsight(firstMonster);
    const insightBoxY = titleBottomY + 62;
    const insightMaxW = W - 308;

    // Measure insight lines first so the callout box fits dynamically
    c.font = "800 48px 'Hanken Grotesk', sans-serif";
    const words = insightText.split(" ");
    const insightLines = [];
    let curLine = "";
    for (let i = 0; i < words.length; i++) {
      const test = curLine ? `${curLine} ${words[i]}` : words[i];
      if (c.measureText(test).width > insightMaxW && curLine) {
        insightLines.push(curLine);
        curLine = words[i];
      } else {
        curLine = test;
      }
    }
    if (curLine) insightLines.push(curLine);
    const clampedLines = insightLines.slice(0, 4);
    const insightLineH = 58;
    const insightBoxH = 92 + clampedLines.length * insightLineH;

    c.fillStyle = "#FFF6E5";
    c.strokeStyle = CONFIG.COLORS.burntToast;
    c.lineWidth = 5;
    c.beginPath();
    c.roundRect(120, insightBoxY, W - 240, insightBoxH, 26);
    c.fill();
    c.stroke();

    // Bold red left accent stripe inside insight box
    c.fillStyle = CONFIG.COLORS.jamRed;
    c.beginPath();
    c.roundRect(120, insightBoxY, 18, insightBoxH, [26, 0, 0, 26]);
    c.fill();

    c.fillStyle = CONFIG.COLORS.jamRed;
    c.font = "800 30px 'Hanken Grotesk', sans-serif";
    c.fillText("what we noticed:", 164, insightBoxY + 52);

    c.fillStyle = CONFIG.COLORS.burntToast;
    c.font = "800 48px 'Hanken Grotesk', sans-serif";
    clampedLines.forEach((ln, idx) => {
      c.fillText(ln, 164, insightBoxY + 114 + idx * insightLineH);
    });

    // "nailed:" (2 sorted topics)
    let y = insightBoxY + insightBoxH + 58;
    c.fillStyle = CONFIG.COLORS.blueberry;
    c.font = "800 38px 'Hanken Grotesk', sans-serif";
    c.fillText("nailed:", 120, y);

    y += 24;
    qState.sorted.forEach((topic, idx) => {
      const px = 120 + idx * 428;
      c.fillStyle = "#EEF4FF";
      c.strokeStyle = CONFIG.COLORS.blueberry;
      c.lineWidth = 5;
      c.beginPath();
      c.roundRect(px, y, 408, 84, 22);
      c.fill();
      c.stroke();

      c.fillStyle = CONFIG.COLORS.burntToast;
      c.font = "800 38px 'Hanken Grotesk', sans-serif";
      c.textAlign = "center";
      c.fillText(topic.toLowerCase(), px + 204, y + 55);
    });

    // "slayed:" (3 monsters)
    c.textAlign = "left";
    y += 148;
    c.fillStyle = CONFIG.COLORS.blackcurrant;
    c.font = "800 38px 'Hanken Grotesk', sans-serif";
    c.fillText("slayed:", 120, y);

    y += 24;
    gState.slayedOrder.forEach((topic) => {
      c.fillStyle = "#F5EFFB";
      c.strokeStyle = CONFIG.COLORS.blackcurrant;
      c.lineWidth = 5;
      c.beginPath();
      c.roundRect(120, y, W - 240, 86, 22);
      c.fill();
      c.stroke();

      c.fillStyle = CONFIG.COLORS.jamRed;
      c.beginPath();
      c.arc(174, y + 43, 15, 0, Math.PI * 2);
      c.fill();

      c.fillStyle = CONFIG.COLORS.burntToast;
      c.font = "800 40px 'Hanken Grotesk', sans-serif";
      c.fillText(topic.toLowerCase(), 212, y + 56);
      y += 104;
    });

    // Bottom prompt, URL, footer
    const bottomY = Math.max(y + 28, H - 320);
    c.strokeStyle = "rgba(30,20,18,0.16)";
    c.lineWidth = 4;
    c.beginPath();
    c.moveTo(120, bottomY);
    c.lineTo(W - 120, bottomY);
    c.stroke();

    c.fillStyle = CONFIG.COLORS.burntToast;
    c.font = "800 56px 'Sofia Sans Extra Condensed', sans-serif";
    c.fillText(CONFIG.COPY.shareTitlePrompt, 120, bottomY + 76);

    c.fillStyle = CONFIG.COLORS.jamRed;
    c.font = "700 30px 'Hanken Grotesk', sans-serif";
    wrapCanvasText(c, gameUrl, 120, bottomY + 128, W - 240, 38);

    c.fillStyle = "rgba(30,20,18,0.68)";
    c.font = "700 32px 'Hanken Grotesk', sans-serif";
    c.fillText(CONFIG.COPY.shareFooter, 120, H - 126);

    // Pre-cache PNG blob so share button fires synchronously inside user gesture
    cardPreviewCanvas.toBlob((blob) => {
      cachedCardBlob = blob;
    }, "image/png");
  }

  brandNameInput.addEventListener("input", renderShareCardCanvas);

  async function copyToClipboard(text) {
    if (navigator.clipboard && navigator.clipboard.writeText) {
      try {
        await navigator.clipboard.writeText(text);
        return true;
      } catch (_) {}
    }
    return false;
  }

  function downloadBlob(blob) {
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "unsorted-jammie-card.png";
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }

  function getCardBlobSyncOrAsync() {
    if (cachedCardBlob) return Promise.resolve(cachedCardBlob);
    return new Promise((resolve) => cardPreviewCanvas.toBlob(resolve, "image/png"));
  }

  btnDownloadCard.addEventListener("click", async () => {
    sound.unlock();
    const blob = await getCardBlobSyncOrAsync();
    if (!blob) return;
    downloadBlob(blob);
    const gameUrl = getGameUrl();
    const caption = CONFIG.COPY.shareCaptionTemplate.replace("{GAME_URL}", gameUrl);
    await copyToClipboard(caption);
    shareStatus.textContent = CONFIG.COPY.shareFallbackHint;
  });

  btnShareCard.addEventListener("click", async () => {
    sound.unlock();
    const firstMonster = gState.slayedOrder[0] || qState.unsorted[0];
    track("share tapped", { firstMonster });

    const gameUrl = getGameUrl();
    const caption = CONFIG.COPY.shareCaptionTemplate.replace("{GAME_URL}", gameUrl);

    const blob = await getCardBlobSyncOrAsync();
    if (!blob) return;

    const file = new File([blob], "unsorted-jammie-card.png", { type: "image/png" });

    // Invoke Web Share immediately inside user gesture
    if (navigator.share) {
      if (navigator.canShare && navigator.canShare({ files: [file] })) {
        try {
          await navigator.share({
            files: [file],
            title: "unsorted · jammie",
            text: caption,
            url: gameUrl
          });
          await copyToClipboard(caption);
          shareStatus.textContent = "shared!";
          return;
        } catch (err) {
          if (err && err.name === "AbortError") return;
        }
      }
    }

    // Fallback: download image, copy link, show exact story sticker prompt
    downloadBlob(blob);
    await copyToClipboard(gameUrl);
    shareStatus.textContent = CONFIG.COPY.shareFallbackHint;
  });

  btnWaitlist.addEventListener("click", () => {
    track("waitlist tapped", { url: getWaitlistUrl() });
  });

  btnPlayAgain.addEventListener("click", () => {
    sound.unlock();
    resetToQuestions();
  });

  function resetToQuestions() {
    qState.step = 0;
    qState.usedTopics = new Set();
    qState.unsorted = [];
    qState.sorted = [];
    qState.history = [];
    qState.lastAnswer = null;
    qState.currentQuestion = null;
    qState.pickOptions = [];
    qState.isLoading = false;
    qState.requestToken += 1;
    cachedCardBlob = null;
    brandNameInput.value = "";
    askInput.value = "";
    askAnswer.hidden = true;
    askBadge.textContent = "ai";
    showScreen(screenQuestions);
    loadNextQuestion();
  }

  // =========================================================
  // 9. BOOT
  // =========================================================
  updateMuteButtons();
  detectShareArrival();
  loadMascotSprite();
  loadNextQuestion();
})();
