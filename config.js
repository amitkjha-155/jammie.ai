// Editable configuration for Unsorted (Jammie)
const CONFIG = {
  // Production waitlist destination; getWaitlistUrl() appends ?ref=TEAM_TAG.
  WAITLIST_URL: "https://jammie.ai",
  // Replace with the campaign or team tag used for this game build.
  TEAM_TAG: "unsorted",
  // Set to the live hosted URL; falls back to the current game URL when blank.
  GAME_URL: "https://jammie-one.vercel.app",
  MASCOT_SPRITE_URL: "https://design.jammie.ai/assets/mascot/svg/sprite.svg",
  BG_IMAGES: {
    web: "bg/jammie_ai_web_background.svg",
    mobile: "bg/jammie_ai_android_background.svg"
  },
  // Serverless AI Q&A endpoint (see api/qa.js). Leave blank to use local topic-aware fallback only.
  AI_ENDPOINT: "/api/qa",

  COPY: {
    introNormal: "your brand has unsorted stuff. let’s shoot it.",
    introFromShare: "your friend beat 3 brand monsters. your turn.",
    btnUnsorted: "that’s me",
    btnSorted: "nah, sorted",
    promptHurtsMore: "which hurts more?",
    promptNailed: "which have you nailed?",
    round1Title: "round 1: clear what’s sorted",
    coinText: "you got one single jammie coin",
    tradeTitle: "trade 1 coin for the jam gun",
    tradeSub: "solves every brand monster in one splat",
    round2Title: "your unsorted problems",
    shopLabel: "jam gun",
    shopCost: "1 coin",
    cleanEndLine: "one brain for your brand.",
    shareTitlePrompt: "how many monsters does your brand have?",
    shareFooter: "Made with Jammie. Join the waitlist.",
    shareBtn: "share my card",
    shareFallbackHint: "add it as a link sticker on your story",
    shareCaptionTemplate:
      "I just beat my brand monsters. How many does yours have? {GAME_URL} Made with Jammie #TheNextBet",
    waitlistBtn: "join the jammie waitlist",
    playAgainBtn: "play again"
  },

  QUESTIONS: {
    set1: [
      { topic: "Memory", text: "your brand lives in old decks, chats and your head." },
      { topic: "Brief", text: "you’ve explained your brand from scratch to someone this month." },
      { topic: "Voice", text: "someone made content for you that didn’t sound like you." },
      { topic: "AI", text: "AI wrote your post, then you rewrote half of it." },
      { topic: "Customer", text: "ask your team who your customer is and you’d get different answers." }
    ],
    // Asked after "that's me" (milder, to draw out a "sorted")
    setA: {
      Brief: "your one-line pitch changes every time you say it.",
      Customer: "you couldn’t describe your best customer in one line.",
      Competitors: "you can’t name your top three rivals right now.",
      Voice: "you couldn’t describe your tone in three words.",
      Memory: "finding your logo file takes more than a minute.",
      AI: "your AI tool has never been told who you sell to."
    },
    // Asked after "nah, sorted" (sharper, to draw out a "that's me")
    setB: {
      Brief: "your last creator brief was “you know the vibe”.",
      Customer: "you’re still guessing why people actually buy.",
      Competitors: "a rival launched something and you heard late.",
      Voice: "your Instagram and your website sound like strangers.",
      Memory: "if you took a week off, marketing would stop.",
      AI: "your AI content could belong to any brand."
    },
    nailed: {
      Brief: "new people get your brand on the first try.",
      Customer: "you know exactly why people buy.",
      Competitors: "you know what rivals did this week.",
      Voice: "you sound like you everywhere.",
      Memory: "your brand files are in one place.",
      AI: "AI gets your brand right first time."
    }
  },

  CARD_TITLES: {
    Brief: "the human briefing machine",
    Customer: "the professional mind reader",
    Competitors: "the heads-down builder",
    Voice: "the original, badly copied",
    Memory: "the walking brand bible",
    AI: "the AI babysitter"
  },

  CARD_INSIGHTS: {
    Brief: "you carry the whole brand in your head, so every handoff starts from scratch.",
    Customer: "you ship fast, but you’re still guessing the exact words that make buyers click.",
    Competitors: "you stay heads-down building, yet rival launches keep catching you off guard.",
    Voice: "your ideas are strong, but every channel still sounds like a different person.",
    Memory: "your brand knowledge lives in scattered chats instead of one clear home.",
    AI: "you spend more time fixing generic AI drafts than shipping real work."
  },

  FIX_LINES: {
    Brief: "jammie reads your site and store, so you don’t start from zero.",
    Customer: "jammie learns from your ads and reviews what buyers care about.",
    Competitors: "jammie watches your rivals for you.",
    Voice: "ideas are made from your own brand, so they sound like you.",
    Memory: "what jammie learns about your brand sits in one place.",
    AI: "no prompt box. ideas arrive drafted for your brand."
  },

  // Crumpler SVG without embedded text node so the label renders on canvas in Hanken Grotesk / Sofia Sans
  CRUMPLER_SVG: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 200 200">
    <g stroke="#1E1412" stroke-width="4" stroke-linejoin="round">
      <path fill="#B9A3E3" d="M58 52L50 14 86 40M126 38L158 14 152 52"/>
      <path fill="#5B2C8A" d="M100 28L126 36 150 32 160 58 180 80 170 106 178 134 150 146 138 170 108 164 80 174 62 154 32 146 36 118 20 94 40 72 42 46 72 46Z"/>
      <circle fill="#F28C1B" cx="72" cy="90" r="17"/>
      <circle fill="#D7192F" cx="130" cy="90" r="12"/>
      <path fill="#E7CBA8" d="M50 60L94 74 91 83 47 69ZM156 62L112 76 115 85 159 71Z"/>
      <path fill="#FFF4E2" d="M56 116L72 128 86 115 100 129 114 115 128 128 146 112 134 146 100 154 68 146Z"/>
      <rect fill="#FFF4E2" x="58" y="158" width="84" height="24" rx="3"/>
    </g>
    <path fill="none" stroke="#B9A3E3" stroke-width="2.5" d="M42 46L72 66 100 28M150 32L132 62 180 80M36 118L54 110M178 134L150 122"/>
    <path stroke="#1E1412" stroke-width="2" d="M80 137h40M86 144h28"/>
    <path fill="#1E1412" d="M65 83h5v5h-5zM75 83h5v5h-5zM65 93h5v5h-5zM75 93h5v5h-5zM124 88h4v4h-4zM132 88h4v4h-4z"/>
    <path fill="#B9A3E3" stroke="#1E1412" stroke-width="2" d="M8 38l20-6-6 20zM184 36l12 20-18 4zM164 168l22-6-6 22z"/>
    <path fill="#5B2C8A" d="M40 150c6 10 9 15 9 20a9 9 0 01-18 0c0-5 3-10 9-20z"/>
  </svg>`,

  COLORS: {
    cream: "#FFF4E2",
    burntToast: "#1E1412",
    jamRed: "#D7192F",
    marmalade: "#F28C1B",
    blackcurrant: "#5B2C8A",
    blueberry: "#2F6FDE",
    lilac: "#B9A3E3",
    sand: "#E7CBA8"
  },

  GAME: {
    width: 360,
    height: 640,
    playerX: 50,
    playerY: 580,
    aimLength: 160,
    minAngleDeg: 5,
    maxAngleDeg: 85,
    shotSpeed: 700,
    shotCooldown: 0.25,
    hitForgiveness: 10,
    pathDuration: 12,
    blueRadius: 22,
    coinRadius: 44,
    crumplerWidth: 80,
    round1Interval: 0.5,
    round2Interval: 1.5,
    round2EndDelayMs: 1000
  }
};
