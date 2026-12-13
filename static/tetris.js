/* ================================================================
   TETRIS – Full Game Engine
   ================================================================ */

// ─── AUDIO SYSTEM ───
const AudioManager = {
  // Volume settings (0-100)
  bgmVolume: 50,
  sfxVolume: 50,

  // Audio pools for SFX (allows overlapping plays)
  sfxBuffers: {},
  bgmCurrent: null,       // currently playing default BGM
  bgmPirate: null,        // currently playing pirate BGM
  bgmFadeInterval: null,
  bgmPirateFadeInterval: null,

  // Preload all sound files
  init() {
    // Load saved volume from localStorage
    const savedBgm = localStorage.getItem('tetris_bgmVolume');
    const savedSfx = localStorage.getItem('tetris_sfxVolume');
    if (savedBgm !== null) this.bgmVolume = parseInt(savedBgm);
    if (savedSfx !== null) this.sfxVolume = parseInt(savedSfx);

    // Preload SFX
    this.preloadSFX('levelup', 'sounds/levelup.mp3');
    this.preloadSFX('tile_put_on', 'sounds/tile_put_on.mp3');
    this.preloadSFX('button_click', 'sounds/button_click.mp3');
    this.preloadSFX('line_destroy', 'sounds/line_destroy.mp3');
    this.preloadSFX('warning', 'sounds/warning.mp3');

    // Pre-create BGM audio elements
    this.defaultBgm1 = new Audio('sounds/default_bgm1.mp3');
    this.defaultBgm1.loop = true;
    this.defaultBgm2 = new Audio('sounds/default_bgm2.mp3');
    this.defaultBgm2.loop = true;
    this.pirateBgm1 = new Audio('sounds/pirate_bgm1.mp3');
    this.pirateBgm1.loop = true;
    this.pirateBgm2 = new Audio('sounds/pirate_bgm2.mp3');
    this.pirateBgm2.loop = true;
  },

  preloadSFX(name, src) {
    // Create a pool of 4 audio elements per SFX for overlapping
    this.sfxBuffers[name] = [];
    for (let i = 0; i < 4; i++) {
      const audio = new Audio(src);
      audio.preload = 'auto';
      this.sfxBuffers[name].push(audio);
    }
  },

  // Play a sound effect
  playSFX(name) {
    if (this.sfxVolume <= 0) return;
    const pool = this.sfxBuffers[name];
    if (!pool) return;
    // Find an available (not playing) audio element
    let audio = pool.find(a => a.paused || a.ended);
    if (!audio) {
      audio = pool[0]; // reuse first if all busy
      audio.currentTime = 0;
    }
    audio.volume = this.sfxVolume / 100;
    audio.currentTime = 0;
    audio.play().catch(() => {});
  },

  // Start default background music (random 1 or 2)
  startDefaultBGM() {
    this.stopAllBGM();
    const pick = Math.random() < 0.5 ? this.defaultBgm1 : this.defaultBgm2;
    pick.volume = this.bgmVolume / 100;
    pick.currentTime = 0;
    pick.play().catch(() => {});
    this.bgmCurrent = pick;
  },

  // Start pirate BGM with crossfade from default
  startPirateBGM() {
    // Pick random pirate bgm
    const pick = Math.random() < 0.5 ? this.pirateBgm1 : this.pirateBgm2;
    pick.volume = 0;
    pick.currentTime = 0;
    pick.play().catch(() => {});
    this.bgmPirate = pick;

    // Fade out default BGM over 3 seconds
    if (this.bgmCurrent) {
      this._fadeOut(this.bgmCurrent, 3000, 'bgmFadeInterval');
    }
    // Fade in pirate BGM over 1 second
    this._fadeIn(pick, 1000, 'bgmPirateFadeInterval');
  },

  // Stop pirate BGM (fade out over 5 seconds) and resume default BGM
  stopPirateBGM() {
    if (this.bgmPirate) {
      this._fadeOut(this.bgmPirate, 5000, 'bgmPirateFadeInterval');
      this.bgmPirate = null;
    }
    // Fade default BGM back in
    if (this.bgmCurrent) {
      this._fadeIn(this.bgmCurrent, 2000, 'bgmFadeInterval');
    }
  },

  // Stop all BGM immediately
  stopAllBGM() {
    clearInterval(this.bgmFadeInterval);
    clearInterval(this.bgmPirateFadeInterval);
    [this.defaultBgm1, this.defaultBgm2, this.pirateBgm1, this.pirateBgm2].forEach(a => {
      a.pause();
      a.currentTime = 0;
    });
    this.bgmCurrent = null;
    this.bgmPirate = null;
  },

  // Pause all BGM (for game pause)
  pauseAllBGM() {
    if (this.bgmCurrent && !this.bgmCurrent.paused) this.bgmCurrent.pause();
    if (this.bgmPirate && !this.bgmPirate.paused) this.bgmPirate.pause();
  },

  // Resume BGM (for game unpause)
  resumeAllBGM() {
    if (this.bgmCurrent && this.bgmCurrent.currentTime > 0) {
      this.bgmCurrent.play().catch(() => {});
    }
    if (this.bgmPirate && this.bgmPirate.currentTime > 0) {
      this.bgmPirate.play().catch(() => {});
    }
  },

  // Set BGM volume (0-100)
  setBgmVolume(val) {
    this.bgmVolume = val;
    localStorage.setItem('tetris_bgmVolume', val);
    // Apply to currently playing BGM
    if (this.bgmCurrent && !this.bgmCurrent.paused) {
      this.bgmCurrent.volume = val / 100;
    }
    if (this.bgmPirate && !this.bgmPirate.paused) {
      this.bgmPirate.volume = val / 100;
    }
  },

  // Set SFX volume (0-100)
  setSfxVolume(val) {
    this.sfxVolume = val;
    localStorage.setItem('tetris_sfxVolume', val);
  },

  // Internal fade helpers
  _fadeOut(audio, durationMs, intervalKey) {
    clearInterval(this[intervalKey]);
    const startVol = audio.volume;
    const steps = 30;
    const stepTime = durationMs / steps;
    const volStep = startVol / steps;
    let current = startVol;
    this[intervalKey] = setInterval(() => {
      current -= volStep;
      if (current <= 0) {
        current = 0;
        audio.volume = 0;
        audio.pause();
        clearInterval(this[intervalKey]);
      } else {
        audio.volume = current;
      }
    }, stepTime);
  },

  _fadeIn(audio, durationMs, intervalKey) {
    clearInterval(this[intervalKey]);
    const targetVol = this.bgmVolume / 100;
    const steps = 30;
    const stepTime = durationMs / steps;
    const volStep = targetVol / steps;
    let current = audio.volume || 0;
    if (audio.paused) {
      audio.volume = 0;
      audio.play().catch(() => {});
    }
    this[intervalKey] = setInterval(() => {
      current += volStep;
      if (current >= targetVol) {
        current = targetVol;
        audio.volume = current;
        clearInterval(this[intervalKey]);
      } else {
        audio.volume = current;
      }
    }, stepTime);
  },
};

// ─── CONSTANTS ───
const COLS = 10;
const ROWS = 20;
const HIDDEN_ROWS = 2;         // rows above visible area
const TOTAL_ROWS = ROWS + HIDDEN_ROWS;
const CELL = 32;               // px per cell
const NEXT_CELL = 20;          // px per cell in preview

// Piece colors (index 1-7)
const COLORS = [
  null,
  '#ff3b3b',   // 1 red    – Z
  '#3b7bff',   // 2 blue   – J
  '#ffd83b',   // 3 yellow – O
  '#3bff6e',   // 4 green  – S
  '#b83bff',   // 5 purple – T
  '#3bffff',   // 6 cyan   – I
  '#ff8c3b',   // 7 orange – L
];

const GLOW = [
  null,
  'rgba(255,59,59,0.35)',
  'rgba(59,123,255,0.35)',
  'rgba(255,216,59,0.35)',
  'rgba(59,255,110,0.35)',
  'rgba(184,59,255,0.35)',
  'rgba(59,255,255,0.35)',
  'rgba(255,140,59,0.35)',
];

// Piece shapes – each is array of rotations, each rotation is array of [row, col]
const SHAPES = {
  Z: { id: 1, rotations: [
    [[0,0],[0,1],[1,1],[1,2]],
    [[0,1],[1,0],[1,1],[2,0]],
    [[0,0],[0,1],[1,1],[1,2]],
    [[0,1],[1,0],[1,1],[2,0]],
  ]},
  J: { id: 2, rotations: [
    [[0,0],[1,0],[1,1],[1,2]],
    [[0,0],[0,1],[1,0],[2,0]],
    [[0,0],[0,1],[0,2],[1,2]],
    [[0,0],[1,0],[2,-1],[2,0]],
  ]},
  O: { id: 3, rotations: [
    [[0,0],[0,1],[1,0],[1,1]],
    [[0,0],[0,1],[1,0],[1,1]],
    [[0,0],[0,1],[1,0],[1,1]],
    [[0,0],[0,1],[1,0],[1,1]],
  ]},
  S: { id: 4, rotations: [
    [[0,1],[0,2],[1,0],[1,1]],
    [[0,0],[1,0],[1,1],[2,1]],
    [[0,1],[0,2],[1,0],[1,1]],
    [[0,0],[1,0],[1,1],[2,1]],
  ]},
  T: { id: 5, rotations: [
    [[0,1],[1,0],[1,1],[1,2]],
    [[0,0],[1,0],[1,1],[2,0]],
    [[0,0],[0,1],[0,2],[1,1]],
    [[0,0],[1,-1],[1,0],[2,0]],
  ]},
  I: { id: 6, rotations: [
    [[0,0],[0,1],[0,2],[0,3]],
    [[0,0],[1,0],[2,0],[3,0]],
    [[0,0],[0,1],[0,2],[0,3]],
    [[0,0],[1,0],[2,0],[3,0]],
  ]},
  L: { id: 7, rotations: [
    [[0,2],[1,0],[1,1],[1,2]],
    [[0,0],[1,0],[2,0],[2,1]],
    [[0,0],[0,1],[0,2],[1,0]],
    [[0,0],[0,1],[1,1],[2,1]],
  ]},
};

const PIECE_NAMES = ['Z','J','O','S','T','I','L'];

// Wall kicks: horizontal only. Vertical kicks (up/down) were removed together
// with T-spin/twist behaviour — a rotation can no longer pull a piece down into
// an overhang or push it up a row.
const WALL_KICKS = [[0, 0], [-1, 0], [1, 0], [-2, 0], [2, 0]];

// Scoring
const LINE_SCORES = [0, 100, 300, 500, 800]; // 0,1,2,3,4 lines

// ─── BACKGROUND THEME ───
// 'space' = Space Open-Pit Mine, 'jewel' = Jewel Mine (see bg-scroller.js)
const BG_THEME_BY_MODE = { pirate: 'space', rising: 'jewel', mine: 'jewel' };
const BG_VEIL_ALPHA = 0.5; // dark overlay over the background so blocks stay readable

// ─── GAME STATE ───
let gameMode = 'pirate';      // 'pirate' or 'rising'
let board = [];
let gemBoard = [];            // parallel board: true if cell has a gem
let currentPiece = null;
let heldPiece = null;
let canHold = true;
let nextQueue = [];
let bag = [];
let score = 0;
let level = 1;
let levelOffset = 0;          // starting level - 1 (roguelike stages start at higher levels)

// ─── HIDDEN SKILL COEFFICIENT (never shown to the player) ───
// Fixed values per clear (not the level-scaled score): 1 line +1, 2 lines +3,
// 3 lines +5, 4 lines +10. Consecutive clears (combo) multiply it:
// 2nd in a row x2, 3rd x3, 4th and later x4. A lock that clears nothing
// resets the combo. With levelBySkill (roguelike stages) the level rises by
// one every SKILL_PER_LEVEL points, so singles-only play keeps the old pace
// (10 lines per level) while multi-line clears and combos level up faster.
const SKILL_LINE_POINTS = [0, 1, 3, 5, 10];
const SKILL_PER_LEVEL = 10;
let skillPoints = 0;
let comboCount = 0;
let levelBySkill = false;
let bannedPieces = [];        // pieces removed from the bag (roguelike condition)
let lines = 0;
let playTime = 0;
let timerInterval = null;
let gameInterval = null;
let isPlaying = false;
let isPaused = false;
let dropSpeed = 800;
let lastDrop = 0;
let animFrame = null;
let lockDelay = 0;
let lockLimit = 2000; // ms a resting piece can still slide before it locks
let lockMoveCount = 0;       // how many times lock delay was reset by move/rotate
const LOCK_MOVE_LIMIT = 15;  // max resets allowed (standard guideline)
let lineFlashRows = [];
let lineFlashTime = 0;

// ─── SCORE MULTIPLIER ───
// Every point gain is scaled by Difficulty.scoreMultiplier(level)
// (= 1 + int(sqrt(level + 6)) * 0.2). The fractional part is carried over so
// small gains such as +1 soft-drop points are not lost to rounding.
let scoreCarry = 0;

// ─── ROGUELIKE LICENSE EFFECTS ───
// Passed in via startGame(..., { mods }) by roguelike.js; neutral everywhere else.
//   scoreMult     : 채굴사 – multiplier on every point gain
//   gemScoreBonus : 보석 감별사 – extra gem clear score (0.1 = +10%)
//   gemReqReduce  : 보석 감별사 – gem trigger requirements reduced (0.1 = -10%)
//   bountyBonus   : 현상금 사냥꾼 – flat points per pirate ship destroyed
//   repairUses    : 수리공 – top-outs survived per stage
const DEFAULT_MODS = { scoreMult: 1, gemScoreBonus: 0, gemReqReduce: 0, bountyBonus: 0, repairUses: 0 };
let rogueMods = { ...DEFAULT_MODS };

// Rising mechanics (rows slide up from below) also run in other modes when
// startGame(..., { rising: true }) is used – every roguelike stage does this.
let risingForced = false;
function isRisingActive() { return gameMode === 'rising' || risingForced; }
let repairLeft = 0;

function scalePoints(base) {
  const v = base * Difficulty.scoreMultiplier(level) * rogueMods.scoreMult + scoreCarry;
  const pts = Math.floor(v + 1e-9);
  scoreCarry = v - pts;
  return pts;
}

// ─── GEM SYSTEM STATE ───
let gemTimeThreshold = 0;     // seconds until gem activates (10-30)
let gemBlockThreshold = 0;    // blocks until gem activates (100-500)
let gemTimerElapsed = 0;      // seconds elapsed since last gem reset
let gemBlocksDropped = 0;     // blocks dropped since last gem reset
let gemNextPieceReady = false; // flag: the NEXT spawned piece gets a gem
let gemBonusPopup = null;     // {text, x, y, time} for "x10" popup animation
let totalGemsCollected = 0;   // lifetime gems cleared this game

// ─── RISING MODE STATE ───
const RISING_INITIAL_SPEED = 5.0; // seconds per row
const RISING_FINAL_SPEED = 2.0;   // seconds per row
const RISING_MAX_LEVEL = 10;      // level cap for speed calc
const RISING_MAX_TIME = 120;      // seconds cap for speed calc
const RISING_CHUNK_COLORS = [1, 2, 3, 4, 5, 6, 7]; // color ids for chunks
let risingAccumulator = 0;        // ms accumulated toward next rising row
let risingSpeed = RISING_INITIAL_SPEED; // current interval in seconds
let risingLastGaps = [];          // gap columns of last row (for consecutive gap limit)
let risingConsecutiveGap = {};    // col -> count of consecutive gaps
let risingFlashTime = 0;          // timestamp for bottom-row flash
let risingRowsPushed = 0;         // total rows pushed up this game
let risingSlideOffset = 0;        // px offset for smooth slide-up (0 → CELL)
let risingPendingRow = null;      // pre-generated next row waiting to slide in
let risingPendingGemRow = null;   // gem data for pending row

// ─── PIRATE MODE STATE ───
const PIRATE_SCORE_TRIGGER = 1000;   // points threshold for spaceship spawn
const PIRATE_TIME_TRIGGER = 60;      // seconds threshold for spaceship spawn
const PIRATE_WARN_DURATION = 2000;   // ms warning before ship appears
const PIRATE_SCORE_STEAL = 3000;     // points stolen on arrival
const PIRATE_LANE_HEIGHT = 2;        // cells tall for the ship lane
const PIRATE_LANE_PX = PIRATE_LANE_HEIGHT * CELL; // 64px
const PIRATE_SHIP_WIDTH = 60;
const PIRATE_SHIP_HEIGHT = 30;

// Speed caps for the 4 factors
const PIRATE_MAX_KILLS_FOR_SPEED = 5;
const PIRATE_MAX_SCORE_FOR_SPEED = 10000;
const PIRATE_MAX_LEVEL_FOR_SPEED = 5;
const PIRATE_MAX_TIME_FOR_SPEED = 180;

// Gauge scaling
const PIRATE_GAUGE_BASE = 500;       // initial gauge requirement
const PIRATE_GAUGE_CAP = 2000;       // max gauge requirement
const PIRATE_GAUGE_MAX_KILLS = 3;    // kills that cap the gauge scaling
const PIRATE_MAX_MISS = 3;           // 3 misses → game over

let pirateTimeTrigger = PIRATE_TIME_TRIGGER; // overridable per game (roguelike pirate stage)
let pirateScoreAccum = 0;
let pirateTimeAccum = 0;
let pirateShipActive = false;
let pirateWarning = false;
let pirateWarningStart = 0;
let pirateShipX = 0;                 // X position in canvas coords
let pirateShipY = 0;                 // Y position (within the lane)
let pirateShipState = 'idle';        // 'moving', 'arrived', 'stealing', 'escaping', 'counter', 'dying'
let pirateShipDirection = 1;         // 1 = moving left (R→L), -1 = moving right (escaping)
let pirateShipSpeed = 0;             // px per ms
let pirateTravelDuration = 60;       // seconds to cross (current, recalculated)
let pirateArrivedTime = 0;           // timestamp when ship arrived at left
let pirateStealDone = false;         // has the 3000pt steal happened?
let pirateEscapeStart = 0;           // timestamp when escape began
let pirateKillCount = 0;             // total successful kills this game
let pirateMissCount = 0;             // total missed ships this game
let pirateGaugeValue = 0;
let pirateGaugeMax = PIRATE_GAUGE_BASE; // current gauge requirement (scales with kills)
let pirateGaugeVisible = false;
let pirateCounterLaser = false;
let pirateCounterStart = 0;
let pirateShipAngle = 0;
let pirateShipDyingStart = 0;
let pirateSmokeParticles = [];
let pirateScorePopups = [];
let pirateLaneVisible = false;       // is the 2-row lane showing?

// Canvas refs
let canvas, ctx;
let holdCanvas, holdCtx;
let nextCanvases = [], nextCtxs = [];

// ─── INITIALIZATION ───
function initCanvases() {
  canvas = document.getElementById('game-canvas');
  canvas.width = COLS * CELL;
  canvas.height = ROWS * CELL;
  ctx = canvas.getContext('2d');

  holdCanvas = document.getElementById('hold-canvas');
  holdCtx = holdCanvas.getContext('2d');

  nextCanvases = [];
  nextCtxs = [];
  for (let i = 0; i < 3; i++) {
    const c = document.getElementById(`next-canvas-${i}`);
    nextCanvases.push(c);
    nextCtxs.push(c.getContext('2d'));
  }
}

// ─── BAG SYSTEM (7-bag randomizer) ───
function refillBag() {
  bag = PIECE_NAMES.filter(n => !bannedPieces.includes(n));
  for (let i = bag.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [bag[i], bag[j]] = [bag[j], bag[i]];
  }
}

function getNextPieceName() {
  if (bag.length === 0) refillBag();
  return bag.pop();
}

function fillQueue() {
  while (nextQueue.length < 4) {
    nextQueue.push(getNextPieceName());
  }
}

// ─── PIECE MANAGEMENT ───
function createPiece(name) {
  const shape = SHAPES[name];
  return {
    name,
    id: shape.id,
    rotation: 0,
    row: HIDDEN_ROWS - 1,
    col: Math.floor(COLS / 2) - 1,
    cells: shape.rotations[0],
  };
}

function getPieceCells(piece, rotation) {
  return SHAPES[piece.name].rotations[rotation !== undefined ? rotation : piece.rotation];
}

function getAbsCells(piece, rowOff, colOff, rotation) {
  const cells = getPieceCells(piece, rotation);
  const r = piece.row + (rowOff || 0);
  const c = piece.col + (colOff || 0);
  return cells.map(([dr, dc]) => [r + dr, c + dc]);
}

function isValid(piece, rowOff, colOff, rotation) {
  const abs = getAbsCells(piece, rowOff, colOff, rotation);
  return abs.every(([r, c]) => r >= 0 && r < TOTAL_ROWS && c >= 0 && c < COLS && board[r][c] === 0);
}

// ─── GEM HELPERS ───
function resetGemCounters() {
  const req = 1 - rogueMods.gemReqReduce;                      // 보석 감별사 license
  gemTimeThreshold = Math.max(1, Math.round((10 + Math.floor(Math.random() * 21)) * req));    // 10-30 s
  gemBlockThreshold = Math.max(1, Math.round((100 + Math.floor(Math.random() * 401)) * req)); // 100-500 blocks
  gemTimerElapsed = 0;
  gemBlocksDropped = 0;
  gemNextPieceReady = false;
  updateGemUI();
}

function checkGemTrigger() {
  if (gemNextPieceReady) return; // already triggered, waiting for spawn
  if (gemTimerElapsed >= gemTimeThreshold || gemBlocksDropped >= gemBlockThreshold) {
    gemNextPieceReady = true;
    updateGemUI();
  }
}

function updateGemUI() {
  const el = document.getElementById('gem-status');
  if (!el) return;
  if (gemNextPieceReady) {
    el.textContent = '준비됨!';
    el.className = 'panel-value gem-ready';
  } else {
    // Show whichever condition is closer (as percentage)
    const timePct = Math.min(100, Math.floor((gemTimerElapsed / gemTimeThreshold) * 100));
    const blockPct = Math.min(100, Math.floor((gemBlocksDropped / gemBlockThreshold) * 100));
    const pct = Math.max(timePct, blockPct);
    el.textContent = `${pct}%`;
    el.className = 'panel-value' + (pct >= 70 ? ' gem-near' : '');
  }
}

// ─── BOARD ───
function createBoard() {
  board = Array.from({ length: TOTAL_ROWS }, () => Array(COLS).fill(0));
  gemBoard = Array.from({ length: TOTAL_ROWS }, () => Array(COLS).fill(false));
}

function lockPiece() {
  const abs = getAbsCells(currentPiece);
  abs.forEach(([r, c], idx) => {
    if (r >= 0 && r < TOTAL_ROWS && c >= 0 && c < COLS) {
      board[r][c] = currentPiece.id;
      // If this piece has a gem and this is the gem cell, mark it
      if (currentPiece.hasGem && idx === currentPiece.gemCellIndex) {
        gemBoard[r][c] = true;
      }
    }
  });
  canHold = true;

  // SFX: tile placed
  AudioManager.playSFX('tile_put_on');

  // Count this block for gem system
  gemBlocksDropped++;
  checkGemTrigger();
  updateGemUI();

  clearLines();
  spawnPiece();
}

function clearLines() {
  const fullRows = [];
  for (let r = HIDDEN_ROWS; r < TOTAL_ROWS; r++) {
    if (board[r].every(cell => cell !== 0)) {
      fullRows.push(r);
    }
  }
  if (fullRows.length === 0) { comboCount = 0; return; }

  // Hidden skill coefficient (fixed values x combo multiplier)
  comboCount++;
  skillPoints += SKILL_LINE_POINTS[Math.min(4, fullRows.length)] * Math.min(4, comboCount);

  // SFX: line destroy
  AudioManager.playSFX('line_destroy');

  // Check if any cleared row contains a gem
  let hasGemInCleared = false;
  for (const r of fullRows) {
    for (let c = 0; c < COLS; c++) {
      if (gemBoard[r][c]) {
        hasGemInCleared = true;
        break;
      }
    }
    if (hasGemInCleared) break;
  }

  // Flash animation — gem rows flash gold instead of white
  lineFlashRows = fullRows;
  lineFlashTime = performance.now();
  lineFlashGem = hasGemInCleared;

  setTimeout(() => {
    // Remove rows from both boards
    fullRows.forEach(r => {
      board.splice(r, 1);
      board.unshift(Array(COLS).fill(0));
      gemBoard.splice(r, 1);
      gemBoard.unshift(Array(COLS).fill(false));
    });
    lineFlashRows = [];
    lineFlashGem = false;

    const cleared = fullRows.length;
    lines += cleared;

    // SCORING: 10x multiplier if gem was in cleared rows
    const gemMult = 10 * (1 + rogueMods.gemScoreBonus);   // 보석 감별사 license raises the x10
    const multiplier = hasGemInCleared ? gemMult : 1;
    const gained = scalePoints(LINE_SCORES[cleared] * level * multiplier);

    // Pirate mode: divert to gauge if ship active, else add to score
    if (gameMode === 'pirate' && pirateShipActive && pirateGaugeVisible) {
      addPirateGaugeEnergy(gained);
    } else {
      score += gained;
      // Track score for pirate trigger
      if (gameMode === 'pirate') {
        pirateScoreAccum += gained;
        checkPirateSpawnTrigger();
      }
    }

    if (hasGemInCleared) {
      totalGemsCollected++;
      // Show x10 bonus popup
      gemBonusPopup = {
        text: `x${+gemMult.toFixed(1)} GEM! +${gained.toLocaleString()}`,
        y: (fullRows[0] - HIDDEN_ROWS) * CELL,
        time: performance.now(),
      };
      // Reset gem counters for next cycle
      resetGemCounters();
    }

    const oldLevel = level;
    level = levelBySkill
      ? Difficulty.clampLevel(1 + levelOffset + Math.floor(skillPoints / SKILL_PER_LEVEL))
      : Difficulty.levelFromLines(lines, 1 + levelOffset);      // capped at 30
    dropSpeed = Difficulty.dropInterval(level);

    // SFX: level up
    if (level > oldLevel) {
      AudioManager.playSFX('levelup');
    }

    updateUI();

    // Roguelike: stage goal check
    if (window.Rogue) Rogue.onLinesCleared(cleared);
  }, 200);
}

let lineFlashGem = false; // true if gem flash (golden)

function spawnPiece() {
  fillQueue();
  const name = nextQueue.shift();
  currentPiece = createPiece(name);

  // Gem system: attach gem to this piece if triggered
  if (gemNextPieceReady) {
    currentPiece.hasGem = true;
    const cellCount = getPieceCells(currentPiece).length;
    currentPiece.gemCellIndex = Math.floor(Math.random() * cellCount);
    gemNextPieceReady = false;
    // Don't reset counters yet — reset happens when gem line is cleared
    // But DO reset the trigger counters so next cycle starts fresh
    resetGemCounters();
  }

  fillQueue();
  drawNextPreviews();

  if (!isValid(currentPiece, 0, 0)) {
    gameOver('topout');
  }
}

// ─── MOVEMENT ───
function resetLockDelay() {
  // Only reset if we haven't exceeded the move limit
  if (lockMoveCount < LOCK_MOVE_LIMIT) {
    lockDelay = 0;
    lockMoveCount++;
  }
}

function moveLeft() {
  if (!currentPiece || !isPlaying || isPaused) return;
  if (isValid(currentPiece, 0, -1)) {
    currentPiece.col--;
    // Only reset lock delay if piece is on the ground
    if (!isValid(currentPiece, 1, 0)) {
      resetLockDelay();
    }
  }
}

function moveRight() {
  if (!currentPiece || !isPlaying || isPaused) return;
  if (isValid(currentPiece, 0, 1)) {
    currentPiece.col++;
    // Only reset lock delay if piece is on the ground
    if (!isValid(currentPiece, 1, 0)) {
      resetLockDelay();
    }
  }
}

function moveDown() {
  if (!currentPiece || !isPlaying || isPaused) return;
  if (isValid(currentPiece, 1, 0)) {
    currentPiece.row++;
    // Pirate: divert score to gauge if ship active
    const pts = scalePoints(1); // soft drop bonus
    if (gameMode === 'pirate' && pirateShipActive && pirateGaugeVisible) {
      addPirateGaugeEnergy(pts);
    } else {
      score += pts;
      if (gameMode === 'pirate') { pirateScoreAccum += pts; }
    }
    // When piece moves down, reset lock delay timer but NOT the move count
    // (gravity/soft drop doesn't count toward move limit)
    lockDelay = 0;
    updateUI();
    return true;
  }
  return false;
}

function hardDrop() {
  if (!currentPiece || !isPlaying || isPaused) return;
  let dropped = 0;
  while (isValid(currentPiece, 1, 0)) {
    currentPiece.row++;
    dropped++;
  }
  // Pirate: divert hard drop score to gauge if ship active
  const pts = scalePoints(dropped * 2);
  if (gameMode === 'pirate' && pirateShipActive && pirateGaugeVisible) {
    addPirateGaugeEnergy(pts);
  } else {
    score += pts;
    if (gameMode === 'pirate') { pirateScoreAccum += pts; }
  }
  updateUI();
  lockPiece();
}

function rotate() {
  if (!currentPiece || !isPlaying || isPaused) return;
  const newRot = (currentPiece.rotation + 1) % 4;

  // Try wall kicks
  for (const [dc, dr] of WALL_KICKS) {
    const testPiece = { ...currentPiece, col: currentPiece.col + dc, row: currentPiece.row + dr };
    if (isValid(testPiece, 0, 0, newRot)) {
      currentPiece.col = testPiece.col;
      currentPiece.row = testPiece.row;
      currentPiece.rotation = newRot;
      currentPiece.cells = getPieceCells(currentPiece, newRot);
      // Only reset lock delay if piece is on the ground
      if (!isValid(currentPiece, 1, 0)) {
        resetLockDelay();
      }
      return;
    }
  }
}

function holdPiece() {
  if (!currentPiece || !canHold || !isPlaying || isPaused) return;
  canHold = false;
  const hadGem = currentPiece.hasGem;
  const gemIdx = currentPiece.gemCellIndex;
  const name = currentPiece.name;
  if (heldPiece) {
    const held = heldPiece;
    heldPiece = name;
    currentPiece = createPiece(held);
    // Transfer gem to the swapped piece
    if (hadGem) {
      currentPiece.hasGem = true;
      const cellCount = getPieceCells(currentPiece).length;
      currentPiece.gemCellIndex = Math.min(gemIdx, cellCount - 1);
    }
  } else {
    heldPiece = name;
    spawnPiece();
  }
  drawHoldPreview();
}

// ─── GHOST PIECE ───
function getGhostRow() {
  if (!currentPiece) return currentPiece.row;
  let ghostRow = currentPiece.row;
  const ghost = { ...currentPiece };
  while (true) {
    ghost.row = ghostRow + 1;
    if (isValid(ghost, 0, 0)) {
      ghostRow++;
    } else {
      break;
    }
  }
  return ghostRow;
}

// ─── RENDERING ───
function drawCell(ctx, x, y, size, colorIdx, ghost, hasGem) {
  if (!colorIdx) return;
  const color = COLORS[colorIdx];
  const glow = GLOW[colorIdx];

  if (ghost) {
    ctx.strokeStyle = color;
    ctx.lineWidth = 1.5;
    ctx.globalAlpha = 0.3;
    ctx.strokeRect(x + 1, y + 1, size - 2, size - 2);
    if (hasGem) {
      // Ghost gem hint
      ctx.globalAlpha = 0.15;
      drawGemIcon(ctx, x, y, size);
    }
    ctx.globalAlpha = 1;
    return;
  }

  // Main fill
  ctx.fillStyle = color;
  ctx.fillRect(x + 1, y + 1, size - 2, size - 2);

  // Highlight (top-left)
  ctx.fillStyle = 'rgba(255,255,255,0.25)';
  ctx.fillRect(x + 1, y + 1, size - 2, 3);
  ctx.fillRect(x + 1, y + 1, 3, size - 2);

  // Shadow (bottom-right)
  ctx.fillStyle = 'rgba(0,0,0,0.25)';
  ctx.fillRect(x + 1, y + size - 4, size - 2, 3);
  ctx.fillRect(x + size - 4, y + 1, 3, size - 2);

  // Inner glow
  ctx.shadowColor = glow;
  ctx.shadowBlur = 6;
  ctx.fillStyle = 'transparent';
  ctx.fillRect(x, y, size, size);
  ctx.shadowBlur = 0;

  // Draw gem overlay if this cell has a gem
  if (hasGem) {
    drawGemIcon(ctx, x, y, size);
  }
}

// ─── GEM ICON RENDERER ───
function drawGemIcon(ctx, x, y, size) {
  const cx = x + size / 2;
  const cy = y + size / 2;
  const s = size * 0.36;
  const pulse = 0.9 + 0.1 * Math.sin(performance.now() / 200); // subtle pulse
  const ps = s * pulse;

  ctx.save();

  // Outer glow
  ctx.shadowColor = '#ffe066';
  ctx.shadowBlur = 10;

  // Diamond shape
  ctx.beginPath();
  ctx.moveTo(cx, cy - ps);        // top
  ctx.lineTo(cx + ps, cy);        // right
  ctx.lineTo(cx, cy + ps);        // bottom
  ctx.lineTo(cx - ps, cy);        // left
  ctx.closePath();

  // Fill with golden gradient
  const grad = ctx.createLinearGradient(cx - ps, cy - ps, cx + ps, cy + ps);
  grad.addColorStop(0, '#fffbe6');
  grad.addColorStop(0.3, '#ffe066');
  grad.addColorStop(0.6, '#ffb300');
  grad.addColorStop(1, '#ff8f00');
  ctx.fillStyle = grad;
  ctx.fill();

  // Inner highlight
  ctx.shadowBlur = 0;
  ctx.beginPath();
  ctx.moveTo(cx, cy - ps * 0.5);
  ctx.lineTo(cx + ps * 0.3, cy);
  ctx.lineTo(cx, cy + ps * 0.2);
  ctx.lineTo(cx - ps * 0.3, cy);
  ctx.closePath();
  ctx.fillStyle = 'rgba(255,255,255,0.6)';
  ctx.fill();

  // Border
  ctx.beginPath();
  ctx.moveTo(cx, cy - ps);
  ctx.lineTo(cx + ps, cy);
  ctx.lineTo(cx, cy + ps);
  ctx.lineTo(cx - ps, cy);
  ctx.closePath();
  ctx.strokeStyle = 'rgba(255,180,0,0.8)';
  ctx.lineWidth = 1.2;
  ctx.stroke();

  ctx.restore();
}

function drawBoard() {
  // Belt-scrolling theme background (jewel mine / space open-pit mine)
  if (window.BgScroller) {
    BgScroller.draw(ctx, canvas.width, canvas.height, BG_VEIL_ALPHA);
  } else {
    ctx.fillStyle = '#0a0a16';
    ctx.fillRect(0, 0, canvas.width, canvas.height);
  }

  // Grid lines
  ctx.strokeStyle = 'rgba(60, 60, 110, 0.35)';
  ctx.lineWidth = 0.5;
  for (let c = 1; c < COLS; c++) {
    ctx.beginPath();
    ctx.moveTo(c * CELL, 0);
    ctx.lineTo(c * CELL, canvas.height);
    ctx.stroke();
  }
  for (let r = 1; r < ROWS; r++) {
    ctx.beginPath();
    ctx.moveTo(0, r * CELL);
    ctx.lineTo(canvas.width, r * CELL);
    ctx.stroke();
  }

  // Rising mode: compute vertical slide offset
  const slideY = isRisingActive() ? risingSlideOffset : 0;

  // Clip to board area so sliding cells don't overflow
  if (slideY > 0) {
    ctx.save();
    ctx.beginPath();
    ctx.rect(0, 0, canvas.width, canvas.height);
    ctx.clip();
  }

  // Locked cells (shifted up by slideY in rising mode)
  for (let r = HIDDEN_ROWS; r < TOTAL_ROWS; r++) {
    for (let c = 0; c < COLS; c++) {
      if (board[r][c]) {
        const vr = r - HIDDEN_ROWS;
        const drawY = vr * CELL - slideY;
        if (drawY > -CELL && drawY < canvas.height) {
          drawCell(ctx, c * CELL, drawY, CELL, board[r][c], false, gemBoard[r][c]);
        }
      }
    }
  }

  // Rising mode: draw the pending row sliding up from below
  if (isRisingActive() && risingPendingRow && slideY > 0) {
    for (let c = 0; c < COLS; c++) {
      if (risingPendingRow[c]) {
        const drawY = ROWS * CELL - slideY;
        drawCell(ctx, c * CELL, drawY, CELL, risingPendingRow[c], false, false);
      }
    }
  }

  if (slideY > 0) {
    ctx.restore();
  }

  // Line clear flash (golden if gem, white otherwise)
  if (lineFlashRows.length > 0) {
    const elapsed = performance.now() - lineFlashTime;
    const alpha = Math.max(0, 1 - elapsed / 200);
    if (lineFlashGem) {
      ctx.fillStyle = `rgba(255, 215, 0, ${alpha * 0.85})`;
    } else {
      ctx.fillStyle = `rgba(255, 255, 255, ${alpha * 0.7})`;
    }
    lineFlashRows.forEach(r => {
      const vr = r - HIDDEN_ROWS;
      ctx.fillRect(0, vr * CELL - slideY, canvas.width, CELL);
    });
  }

  // Pirate mode badge
  if (gameMode === 'pirate') {
    ctx.save();
    ctx.font = '10px "Press Start 2P", monospace';
    ctx.fillStyle = 'rgba(180, 50, 255, 0.4)';
    ctx.textAlign = 'right';
    ctx.fillText('PIRATE', canvas.width - 6, 14);
    ctx.restore();
  }

  // Mine (roguelike stage) badge
  if (gameMode === 'mine') {
    ctx.save();
    ctx.font = '10px "Press Start 2P", monospace';
    ctx.fillStyle = 'rgba(255, 190, 80, 0.45)';
    ctx.textAlign = 'right';
    ctx.fillText('MINE', canvas.width - 6, 14);
    ctx.restore();
  }

  // Rising mode: flash on bottom row when new row pushed
  if (isRisingActive() && risingFlashTime > 0) {
    const elapsed = performance.now() - risingFlashTime;
    if (elapsed < 300) {
      const alpha = Math.max(0, 1 - elapsed / 300) * 0.5;
      ctx.fillStyle = `rgba(255, 100, 50, ${alpha})`;
      ctx.fillRect(0, (ROWS - 1) * CELL - slideY, canvas.width, CELL);
    }
  }

  // Rising mode: draw a rising progress glow at the bottom edge
  if (isRisingActive() && slideY > 0) {
    // Glowing line at the exact emerging point
    const glowAlpha = Math.min(0.4, slideY / CELL * 0.5);
    ctx.fillStyle = `rgba(255, 80, 30, ${glowAlpha})`;
    ctx.fillRect(0, canvas.height - 2, canvas.width, 2);
    // Subtle gradient glow rising from bottom
    const grad = ctx.createLinearGradient(0, canvas.height - CELL, 0, canvas.height);
    grad.addColorStop(0, 'rgba(255, 80, 30, 0)');
    grad.addColorStop(1, `rgba(255, 80, 30, ${glowAlpha * 0.5})`);
    ctx.fillStyle = grad;
    ctx.fillRect(0, canvas.height - CELL, canvas.width, CELL);
  }

  // Rising mode: badge + speed indicator
  if (isRisingActive()) {
    ctx.save();
    ctx.font = '10px "Press Start 2P", monospace';
    ctx.fillStyle = 'rgba(255, 100, 50, 0.4)';
    ctx.textAlign = 'right';
    if (gameMode === 'rising') ctx.fillText('RISING', canvas.width - 6, 14);
    else ctx.fillText('RISING', canvas.width - 6, 28);   // below the PIRATE / MINE badge
    // Show speed as visual urgency indicator
    if (risingSpeed <= 3.0) {
      const urgency = (3.0 - risingSpeed) / 1.0; // 0..1 as speed 3→2
      const pulseAlpha = 0.05 + urgency * 0.05 * Math.abs(Math.sin(performance.now() / 300));
      ctx.fillStyle = `rgba(255, 50, 20, ${pulseAlpha})`;
      ctx.fillRect(0, 0, canvas.width, canvas.height);
    }
    ctx.restore();
  }

  // Ghost piece (shifted by slideY in rising mode)
  if (currentPiece) {
    const ghostRow = getGhostRow();
    if (ghostRow !== currentPiece.row) {
      const cells = getPieceCells(currentPiece);
      cells.forEach(([dr, dc], idx) => {
        const vr = ghostRow + dr - HIDDEN_ROWS;
        const vc = currentPiece.col + dc;
        const isGemCell = currentPiece.hasGem && idx === currentPiece.gemCellIndex;
        const py = vr * CELL - slideY;
        if (py > -CELL && py < canvas.height) {
          drawCell(ctx, vc * CELL, py, CELL, currentPiece.id, true, isGemCell);
        }
      });
    }

    // Current piece (shifted by slideY in rising mode)
    const pcells = getPieceCells(currentPiece);
    pcells.forEach(([dr, dc], idx) => {
      const vr = currentPiece.row + dr - HIDDEN_ROWS;
      const vc = currentPiece.col + dc;
      const isGemCell = currentPiece.hasGem && idx === currentPiece.gemCellIndex;
      const py = vr * CELL - slideY;
      if (py > -CELL && py < canvas.height) {
        drawCell(ctx, vc * CELL, py, CELL, currentPiece.id, false, isGemCell);
      }
    });
  }

  // Draw pirate ship and effects
  if (gameMode === 'pirate') {
    drawPirateShip(ctx);
  }

  // Draw gem bonus popup
  if (gemBonusPopup) {
    const elapsed = performance.now() - gemBonusPopup.time;
    const duration = 1500;
    if (elapsed < duration) {
      const progress = elapsed / duration;
      const alpha = 1 - progress;
      const yOff = -progress * 60;
      ctx.save();
      ctx.globalAlpha = alpha;
      ctx.font = 'bold 22px "Press Start 2P", monospace';
      ctx.textAlign = 'center';
      ctx.fillStyle = '#ffd700';
      ctx.shadowColor = '#ff8c00';
      ctx.shadowBlur = 15;
      ctx.fillText(gemBonusPopup.text, canvas.width / 2, Math.max(30, gemBonusPopup.y + yOff));
      ctx.restore();
    } else {
      gemBonusPopup = null;
    }
  }
}

function drawPreview(ctx, canvas, pieceName, showGem, gemIdx) {
  ctx.clearRect(0, 0, canvas.width, canvas.height);
  if (!pieceName) return;

  const shape = SHAPES[pieceName];
  const cells = shape.rotations[0];
  const minR = Math.min(...cells.map(c => c[0]));
  const maxR = Math.max(...cells.map(c => c[0]));
  const minC = Math.min(...cells.map(c => c[1]));
  const maxC = Math.max(...cells.map(c => c[1]));
  const w = maxC - minC + 1;
  const h = maxR - minR + 1;
  const offX = (canvas.width - w * NEXT_CELL) / 2;
  const offY = (canvas.height - h * NEXT_CELL) / 2;

  cells.forEach(([r, c], idx) => {
    const isGem = showGem && idx === gemIdx;
    drawCell(ctx, offX + (c - minC) * NEXT_CELL, offY + (r - minR) * NEXT_CELL, NEXT_CELL, shape.id, false, isGem);
  });
}

function drawNextPreviews() {
  for (let i = 0; i < 3; i++) {
    drawPreview(nextCtxs[i], nextCanvases[i], nextQueue[i] || null);
  }
}

function drawHoldPreview() {
  // If hold piece has the gem (transferred via hold), show it
  // We don't track gem on held piece separately — gem stays on currentPiece
  drawPreview(holdCtx, holdCanvas, heldPiece, false, -1);
}

// ─── UI UPDATES ───
function updateUI() {
  document.getElementById('score-display').textContent = score.toLocaleString();
  document.getElementById('level-display').textContent = level;
  const multEl = document.getElementById('score-mult-display');
  if (multEl) multEl.textContent = `점수 x${Difficulty.scoreMultiplier(level).toFixed(1)}`;
  document.getElementById('lines-display').textContent = lines;
  if (window.Rogue && Rogue.inStage) Rogue.updateStagePanel();
}

function updateTimer() {
  playTime++;
  const mins = Math.floor(playTime / 60);
  const secs = playTime % 60;
  const display = mins > 0 ? `${mins}분 ${secs}초` : `${secs}초`;
  document.getElementById('time-display').textContent = display;

  // Gem timer tick
  if (isPlaying && !isPaused) {
    gemTimerElapsed++;
    checkGemTrigger();
    updateGemUI();
  }

  // Pirate mode: time accumulation for spawn trigger
  if (gameMode === 'pirate' && isPlaying && !isPaused) {
    pirateTimeAccum++;
    checkPirateSpawnTrigger();
  }

  // Rising mode: update speed based on time + level
  if (isRisingActive() && isPlaying && !isPaused) {
    updateRisingSpeed();
  }

  // Roguelike: timed condition additions / survive timers
  if (window.Rogue && Rogue.inStage && isPlaying && !isPaused) Rogue.onTick();
}

// Remove pieces from play from now on (roguelike "play without X" condition)
function applyBannedPieces(list) {
  bannedPieces = Array.from(new Set([...bannedPieces, ...list]));
  bag = bag.filter(n => !bannedPieces.includes(n));
  nextQueue = nextQueue.filter(n => !bannedPieces.includes(n));
  if (heldPiece && bannedPieces.includes(heldPiece)) { heldPiece = null; drawHoldPreview(); }
  fillQueue();
  drawNextPreviews();
}

// ─── GAME LOOP ───
let lastFrameTime = 0;

function gameLoop(timestamp) {
  if (!isPlaying || isPaused) {
    lastFrameTime = 0;
    animFrame = requestAnimationFrame(gameLoop);
    return;
  }

  // Frame delta for rising mode
  const frameDelta = lastFrameTime ? (timestamp - lastFrameTime) : 0;
  lastFrameTime = timestamp;

  if (!lastDrop) lastDrop = timestamp;
  const delta = timestamp - lastDrop;

  // Check if piece can fall
  if (currentPiece && !isValid(currentPiece, 1, 0)) {
    // Accumulate only this frame's time. (Adding `delta` — time since the last
    // gravity step — every frame made the delay grow quadratically, so pieces
    // locked after ~0.3s instead of 2s and couldn't be slid into gaps.)
    lockDelay += Math.min(frameDelta, 100);
    lastDrop = timestamp; // gravity clock pauses while resting (no burst when sliding off a ledge)
    if (lockDelay >= lockLimit) {
      lockPiece();
      lockDelay = 0;
      lockMoveCount = 0;
      lastDrop = timestamp;
    }
  } else if (delta >= dropSpeed) {
    // High levels fall faster than one row per frame (L30 = 12.5ms/row), so
    // apply every gravity step that elapsed since the last one.
    // Catch up at most one stale step plus this frame's time, so a stale clock
    // (after spawn / pause) never teleports the piece several rows.
    const effDelta = Math.min(delta, dropSpeed + Math.min(frameDelta || 0, 100));
    const steps = Math.max(1, Math.min(TOTAL_ROWS, Math.floor(effDelta / dropSpeed)));
    let landed = false;
    if (currentPiece) {
      for (let i = 0; i < steps; i++) {
        if (!isValid(currentPiece, 1, 0)) break;
        currentPiece.row++;
      }
      // If piece just landed on something, reset lock state for fresh 2s window
      if (!isValid(currentPiece, 1, 0)) {
        landed = true;
        lockDelay = 0;
        lockMoveCount = 0;
      }
    }
    lastDrop = landed ? timestamp : timestamp - Math.max(0, effDelta - steps * dropSpeed);
  }

  // Rising mode: smooth slide-up
  if (isRisingActive() && frameDelta > 0 && frameDelta < 500) {
    // Ensure pending row exists
    if (!risingPendingRow) {
      risingPendingRow = generateRisingRow();
      risingPendingGemRow = Array(COLS).fill(false);
    }
    // Calculate slide speed: CELL pixels per risingSpeed seconds
    const pxPerMs = CELL / (risingSpeed * 1000);
    risingSlideOffset += pxPerMs * frameDelta;
    // Update progress bar based on slide offset
    risingAccumulator = risingSlideOffset; // sync for UI
    updateRisingProgressBar();
    // When offset reaches a full cell, commit the row shift
    while (risingSlideOffset >= CELL) {
      risingSlideOffset -= CELL;
      commitRisingRow();
    }
  }

  // Pirate mode: update ship
  if (gameMode === 'pirate' && frameDelta > 0 && frameDelta < 500) {
    updatePirateShip(frameDelta);
  }

  // Background belt-scroll (speed follows level; bottom reached at level 10)
  if (window.BgScroller && frameDelta > 0 && frameDelta < 500) {
    BgScroller.update(frameDelta, level, lines);
  }

  drawBoard();
  animFrame = requestAnimationFrame(gameLoop);
}

// ─── GAME CONTROLS ───
function startGame(mode, opts = {}) {
  gameMode = mode || 'pirate';
  const startLevel = Difficulty.clampLevel((opts && opts.startLevel) | 0 || 1);
  rogueMods = { ...DEFAULT_MODS, ...((opts && opts.mods) || {}) };
  risingForced = !!(opts && opts.rising);
  repairLeft = rogueMods.repairUses;
  switchScreen('game-screen');
  initCanvases();
  createBoard();

  score = 0;
  level = startLevel;
  levelOffset = startLevel - 1;
  lines = 0;
  playTime = 0;
  dropSpeed = Difficulty.dropInterval(level);
  scoreCarry = 0;
  skillPoints = 0;
  comboCount = 0;
  levelBySkill = !!(opts && opts.levelBySkill);
  bannedPieces = (opts && opts.bannedPieces) ? opts.bannedPieces.slice() : [];
  pirateTimeTrigger = (opts && opts.pirateTimeTrigger) || PIRATE_TIME_TRIGGER;
  heldPiece = null;
  canHold = true;
  lockDelay = 0;
  lockMoveCount = 0;
  lastDrop = 0;
  lastFrameTime = 0;
  lineFlashRows = [];
  lineFlashGem = false;
  bag = [];
  nextQueue = [];
  gemBonusPopup = null;
  totalGemsCollected = 0;
  resetGemCounters();

  // Pirate mode init
  pirateScoreAccum = 0;
  pirateTimeAccum = 0;
  pirateShipActive = false;
  pirateWarning = false;
  pirateCounterLaser = false;
  pirateGaugeValue = 0;
  pirateGaugeMax = PIRATE_GAUGE_BASE;
  pirateGaugeVisible = false;
  pirateSmokeParticles = [];
  pirateScorePopups = [];
  pirateKillCount = 0;
  pirateMissCount = 0;
  pirateShipState = 'idle';
  pirateLaneVisible = false;
  pirateStealDone = false;
  pirateShipAngle = 0;
  const piratePanel = document.getElementById('pirate-gauge-panel');
  if (piratePanel) piratePanel.style.display = 'none';

  // Rising mode init
  risingAccumulator = 0;
  risingSpeed = RISING_INITIAL_SPEED;
  risingLastGaps = [];
  risingConsecutiveGap = {};
  risingFlashTime = 0;
  risingRowsPushed = 0;
  risingSlideOffset = 0;
  risingPendingRow = null;
  risingPendingGemRow = null;

  // Background theme for this mode
  if (window.BgScroller) BgScroller.start(BG_THEME_BY_MODE[gameMode] || 'jewel', startLevel);

  // Roguelike stage panel / overlay
  const roguePanel = document.getElementById('rogue-panel');
  if (roguePanel) roguePanel.style.display = opts && opts.rogue ? 'block' : 'none';
  const rogueOverlay = document.getElementById('rogue-stage-overlay');
  if (rogueOverlay) rogueOverlay.classList.add('hidden');

  // Show/hide rising panel
  const risingPanel = document.getElementById('rising-panel');
  if (risingPanel) risingPanel.style.display = isRisingActive() ? 'block' : 'none';

  // Update retry button to remember mode
  const retryBtn = document.getElementById('retry-btn');
  if (retryBtn) retryBtn.setAttribute('onclick', `startGame('${gameMode}')`);

  // Update mode badge on game screen
  updateModeLabel();

  updateUI();
  document.getElementById('time-display').textContent = '0초';
  drawHoldPreview();
  if (isRisingActive()) updateRisingUI();

  // Hide overlays
  document.getElementById('pause-overlay').classList.add('hidden');
  document.getElementById('gameover-overlay').classList.add('hidden');

  isPlaying = true;
  isPaused = false;

  fillQueue();
  spawnPiece();
  drawNextPreviews();

  if (timerInterval) clearInterval(timerInterval);
  timerInterval = setInterval(updateTimer, 1000);

  if (animFrame) cancelAnimationFrame(animFrame);
  animFrame = requestAnimationFrame(gameLoop);

  // Start default background music
  AudioManager.startDefaultBGM();
}

function updateModeLabel() {
  // We'll draw mode badge in drawBoard instead
}

function togglePause() {
  if (!isPlaying) return;
  isPaused = !isPaused;
  document.getElementById('pause-overlay').classList.toggle('hidden', !isPaused);
  if (isPaused) {
    clearInterval(timerInterval);
    AudioManager.pauseAllBGM();
  } else {
    timerInterval = setInterval(updateTimer, 1000);
    lastDrop = 0;
    lastFrameTime = 0; // reset frame timer so rising/pirate doesn't jump
    AudioManager.resumeAllBGM();
  }
}

function resumeGame() {
  if (isPaused) togglePause();
}

/**
 * 수리공 license: survive a top-out by removing the two topmost rows that
 * contain blocks (more only if the new piece still can't spawn). These rows
 * are simply erased – no score, lines, combo or skill points are awarded.
 */
function repairTopOut() {
  const topRow = () => board.findIndex(row => row.some(v => v !== 0));
  let removed = 0;
  while (removed < 2 || (currentPiece && !isValid(currentPiece, 0, 0))) {
    const r = topRow();
    if (r < 0) break;
    board.splice(r, 1); board.unshift(Array(COLS).fill(0));
    gemBoard.splice(r, 1); gemBoard.unshift(Array(COLS).fill(false));
    removed++;
  }
  if (currentPiece && !isValid(currentPiece, 0, 0)) return false;
  repairLeft--;
  lockDelay = 0;
  lockMoveCount = 0;
  lastDrop = 0;
  AudioManager.playSFX('levelup');
  if (window.Rogue) Rogue.onRepair(repairLeft, removed);
  return true;
}

function gameOver(reason) {
  // 수리공 license: survive topping out a limited number of times per stage
  if (reason === 'topout' && repairLeft > 0 && isPlaying && repairTopOut()) return;
  // Roguelike stage: topping out ends the whole run
  if (window.Rogue && Rogue.inStage) { Rogue.onStageFailed(); return; }
  isPlaying = false;
  isPaused = false;
  clearInterval(timerInterval);
  AudioManager.stopAllBGM();

  document.getElementById('final-score').textContent = score.toLocaleString();
  document.getElementById('final-level').textContent = level;
  document.getElementById('final-lines').textContent = lines;
  const mins = Math.floor(playTime / 60);
  const secs = playTime % 60;
  document.getElementById('final-time').textContent = mins > 0 ? `${mins}분 ${secs}초` : `${secs}초`;

  document.getElementById('gameover-overlay').classList.remove('hidden');

  // Clean up pirate state
  if (gameMode === 'pirate') endPirateShip();

  // Show mode info in game over
  const modeTag = gameMode === 'rising' ? ' (라이징)' : gameMode === 'pirate' ? ' (파이렛)' : '';
  const goTitle = document.querySelector('#gameover-overlay h2');
  if (goTitle) {
    if (gameMode === 'pirate' && pirateMissCount >= PIRATE_MAX_MISS) {
      goTitle.textContent = '해적에게 패배!' + modeTag;
    } else {
      goTitle.textContent = '게임 오버' + modeTag;
    }
  }
}

async function saveScore() {
  const name = document.getElementById('player-name').value.trim() || 'Player';
  try {
    await fetch('/api/scores', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ name, score, lines, level, playTime, mode: gameMode }),
    });
  } catch (e) {
    console.log('Score save failed (offline mode)');
  }
  showMenu();
}

function backToMenu() {
  isPlaying = false;
  isPaused = false;
  clearInterval(timerInterval);
  if (animFrame) cancelAnimationFrame(animFrame);
  if (gameMode === 'pirate') endPirateShip();
  AudioManager.stopAllBGM();
  if (window.Rogue) Rogue.abandon();
  showMenu();
}

// ─── SCREEN NAVIGATION ───
function switchScreen(id) {
  document.querySelectorAll('.screen').forEach(s => s.classList.remove('active'));
  document.getElementById(id).classList.add('active');
}

function showMenu() {
  isPlaying = false;
  isPaused = false;
  clearInterval(timerInterval);
  if (animFrame) cancelAnimationFrame(animFrame);
  AudioManager.stopAllBGM();
  switchScreen('menu-screen');
}

async function showScores() {
  switchScreen('score-screen');
  try {
    const res = await fetch('/api/scores');
    const scores = await res.json();
    const tbody = document.getElementById('score-tbody');
    if (scores.length === 0) {
      tbody.innerHTML = '<tr><td colspan="6" class="empty-score">기록이 없습니다</td></tr>';
    } else {
      tbody.innerHTML = scores.map((s, i) => {
        const mins = Math.floor((s.playTime || 0) / 60);
        const secs = (s.playTime || 0) % 60;
        const timeStr = mins > 0 ? `${mins}분 ${secs}초` : `${secs}초`;
        const medals = ['🥇', '🥈', '🥉'];
        const rank = i < 3 ? medals[i] : `${i + 1}`;
        return `<tr>
          <td>${rank}</td>
          <td>${escapeHtml(s.name)}</td>
          <td>${(s.score || 0).toLocaleString()}</td>
          <td>${s.level || 1}</td>
          <td>${s.lines || 0}</td>
          <td>${timeStr}</td>
        </tr>`;
      }).join('');
    }
  } catch (e) {
    document.getElementById('score-tbody').innerHTML =
      '<tr><td colspan="6" class="empty-score">스코어를 불러올 수 없습니다</td></tr>';
  }
}

function escapeHtml(str) {
  const div = document.createElement('div');
  div.textContent = str;
  return div.innerHTML;
}

function quitGame() {
  isPlaying = false;
  isPaused = false;
  clearInterval(timerInterval);
  if (animFrame) cancelAnimationFrame(animFrame);
  switchScreen('quit-screen');
}

// ─── KEYBOARD INPUT ───
const keyState = {};

document.addEventListener('keydown', (e) => {
  if (keyState[e.code]) return; // Prevent key repeat for some actions
  keyState[e.code] = true;

  switch (e.code) {
    case 'ArrowLeft':
      e.preventDefault();
      moveLeft();
      break;
    case 'ArrowRight':
      e.preventDefault();
      moveRight();
      break;
    case 'ArrowDown':
      e.preventDefault();
      moveDown();
      break;
    case 'ArrowUp':
      e.preventDefault();
      rotate();
      break;
    case 'Space':
      e.preventDefault();
      hardDrop();
      break;
    case 'KeyC':
    case 'ShiftLeft':
    case 'ShiftRight':
      holdPiece();
      break;
    case 'KeyP':
    case 'Escape':
      if (isPlaying) togglePause();
      break;
  }
});

document.addEventListener('keyup', (e) => {
  keyState[e.code] = false;
});

// Allow held arrow keys for movement (DAS/ARR).
// The first move happens in the keydown handler above; auto-repeat only starts
// after DAS so a quick tap moves exactly one cell and doesn't overshoot gaps.
const DAS_MS = 170;        // delay before sideways auto-repeat
const ARR_MS = 50;         // sideways auto-repeat interval
const SOFT_DROP_MS = 50;   // soft-drop repeat interval (no initial delay)
let moveRepeatTimer = null;

function stopMoveRepeat() {
  if (!moveRepeatTimer) return;
  clearTimeout(moveRepeatTimer.das);
  clearInterval(moveRepeatTimer.id);
  moveRepeatTimer = null;
}

document.addEventListener('keydown', (e) => {
  if (e.code === 'ArrowLeft' || e.code === 'ArrowRight' || e.code === 'ArrowDown') {
    if (!moveRepeatTimer || moveRepeatTimer.code !== e.code) {
      stopMoveRepeat();
      const action = e.code === 'ArrowLeft' ? moveLeft :
                     e.code === 'ArrowRight' ? moveRight : moveDown;
      const timer = { code: e.code, das: null, id: null };
      if (e.code === 'ArrowDown') {
        timer.id = setInterval(action, SOFT_DROP_MS);
      } else {
        timer.das = setTimeout(() => { timer.id = setInterval(action, ARR_MS); }, DAS_MS);
      }
      moveRepeatTimer = timer;
    }
  }
});

document.addEventListener('keyup', (e) => {
  if (moveRepeatTimer && moveRepeatTimer.code === e.code) stopMoveRepeat();
});
// Losing focus while a key is held must not leave the piece sliding
window.addEventListener('blur', () => {
  stopMoveRepeat();
  Object.keys(keyState).forEach(k => { keyState[k] = false; });
});

// ─── PIRATE MODE SYSTEM ───

function resetPirateTriggers() {
  pirateScoreAccum = 0;
  pirateTimeAccum = 0;
}

function checkPirateSpawnTrigger() {
  if (gameMode !== 'pirate' || pirateShipActive || pirateWarning) return;
  if (pirateScoreAccum >= PIRATE_SCORE_TRIGGER || pirateTimeAccum >= pirateTimeTrigger) {
    startPirateWarning();
    resetPirateTriggers();
  }
}

function startPirateWarning() {
  pirateWarning = true;
  pirateWarningStart = performance.now();

  // SFX: warning sound + start pirate BGM
  AudioManager.playSFX('warning');
  AudioManager.startPirateBGM();
}

/**
 * Calculate how long (seconds) the ship takes to cross from right to left.
 * 4 factors: kills (max 5), score (max 10000), level (max 5), time (max 180s)
 * Each factor normalized to 0–1, averaged, then interpolated 60s → 15s.
 */
function calculatePirateTravelTime() {
  const killFactor = Math.min(pirateKillCount, PIRATE_MAX_KILLS_FOR_SPEED) / PIRATE_MAX_KILLS_FOR_SPEED;
  const scoreFactor = Math.min(score, PIRATE_MAX_SCORE_FOR_SPEED) / PIRATE_MAX_SCORE_FOR_SPEED;
  const levelFactor = Math.min(level, PIRATE_MAX_LEVEL_FOR_SPEED) / PIRATE_MAX_LEVEL_FOR_SPEED;
  const timeFactor = Math.min(playTime, PIRATE_MAX_TIME_FOR_SPEED) / PIRATE_MAX_TIME_FOR_SPEED;
  const combined = (killFactor + scoreFactor + levelFactor + timeFactor) / 4; // 0..1
  return 60 - combined * (60 - 15); // 60s → 15s
}

/**
 * Calculate gauge requirement. Increases with kill count (500 → 2000).
 * On miss, requirement decreases (easier).
 */
function calculatePirateGaugeMax() {
  const effectiveKills = Math.max(0, pirateKillCount - pirateMissCount);
  const killRatio = Math.min(effectiveKills, PIRATE_GAUGE_MAX_KILLS) / PIRATE_GAUGE_MAX_KILLS;
  return Math.round(PIRATE_GAUGE_BASE + killRatio * (PIRATE_GAUGE_CAP - PIRATE_GAUGE_BASE));
}

function spawnPirateShip() {
  pirateShipActive = true;
  pirateWarning = false;
  pirateLaneVisible = true;
  pirateShipState = 'moving';
  pirateShipDirection = 1; // moving left (R→L)
  pirateStealDone = false;
  pirateSmokeParticles = [];
  pirateShipAngle = 0;
  pirateCounterLaser = false;

  // Calculate speed
  pirateTravelDuration = calculatePirateTravelTime();
  const travelPixels = canvas.width + PIRATE_SHIP_WIDTH; // full distance to cross
  pirateShipSpeed = travelPixels / (pirateTravelDuration * 1000); // px per ms

  // Start position: right edge of canvas
  pirateShipX = canvas.width + 10;
  pirateShipY = PIRATE_LANE_PX / 2 - PIRATE_SHIP_HEIGHT / 2; // centered in lane (drawn above board)

  // Gauge setup
  pirateGaugeMax = calculatePirateGaugeMax();
  pirateGaugeValue = 0;
  pirateGaugeVisible = true;
  const panel = document.getElementById('pirate-gauge-panel');
  if (panel) panel.style.display = 'block';
  updatePirateGaugeUI();
}

function updatePirateShip(frameDelta) {
  if (gameMode !== 'pirate') return;

  // Warning phase
  if (pirateWarning && !pirateShipActive) {
    const elapsed = performance.now() - pirateWarningStart;
    if (elapsed >= PIRATE_WARN_DURATION) {
      spawnPirateShip();
    }
    return;
  }

  if (!pirateShipActive) return;

  // Death animation (kept from before)
  if (pirateShipState === 'dying') {
    const elapsed = performance.now() - pirateShipDyingStart;
    pirateShipAngle = Math.sin(elapsed / 80) * (0.1 + elapsed / 5000);
    pirateShipY += 0.5;
    pirateShipX += Math.sin(elapsed / 200) * 2;

    if (Math.random() < 0.4) {
      pirateSmokeParticles.push({
        x: pirateShipX + 20 + Math.random() * 30,
        y: pirateShipY + 10 + Math.random() * 20,
        vx: (Math.random() - 0.5) * 2,
        vy: -1 - Math.random() * 2,
        life: 1.0,
        size: 4 + Math.random() * 8,
      });
    }
    pirateSmokeParticles.forEach(p => {
      p.x += p.vx; p.y += p.vy;
      p.life -= 0.02; p.size += 0.3;
    });
    pirateSmokeParticles = pirateSmokeParticles.filter(p => p.life > 0);

    if (elapsed > 2500) {
      pirateKillCount++;
      pirateScorePopups.push({
        text: `+격추! (${pirateKillCount})`,
        x: canvas.width / 2,
        y: PIRATE_LANE_PX + 40,
        time: performance.now(),
        color: '#3bff6e',
      });
      // 현상금 사냥꾼 license: flat bonus points per ship
      if (rogueMods.bountyBonus > 0) {
        score += rogueMods.bountyBonus;
        pirateScorePopups.push({
          text: `현상금 +${rogueMods.bountyBonus.toLocaleString()}`,
          x: canvas.width / 2,
          y: PIRATE_LANE_PX + 70,
          time: performance.now(),
          color: '#ffd34d',
        });
        updateUI();
      }
      endPirateShip();
      if (window.Rogue) Rogue.onPirateResult(true);
    }
    return;
  }

  // Counter laser animation
  if (pirateShipState === 'counter') {
    const elapsed = performance.now() - pirateCounterStart;
    if (elapsed > 1200) {
      pirateShipState = 'dying';
      pirateShipDyingStart = performance.now();
      pirateCounterLaser = false;
    }
    return;
  }

  // Moving R→L
  if (pirateShipState === 'moving') {
    pirateShipX -= pirateShipSpeed * frameDelta;

    // Arrived at left edge (score panel area)?
    if (pirateShipX <= -PIRATE_SHIP_WIDTH + 15) {
      pirateShipX = -PIRATE_SHIP_WIDTH + 15;
      pirateShipState = 'arrived';
      pirateArrivedTime = performance.now();
      pirateStealDone = false;
    }
    return;
  }

  // Arrived at left – wait 2s then steal
  if (pirateShipState === 'arrived') {
    const elapsed = performance.now() - pirateArrivedTime;
    if (elapsed >= 2000 && !pirateStealDone) {
      // STEAL 3000 points
      const stolen = Math.min(score, PIRATE_SCORE_STEAL);
      score -= stolen;
      pirateStealDone = true;
      pirateScorePopups.push({
        text: `-${stolen}`,
        x: 80,
        y: PIRATE_LANE_PX + 30,
        time: performance.now(),
        color: '#ff3b3b',
      });
      updateUI();
      // Start escaping right
      pirateShipState = 'escaping';
      pirateEscapeStart = performance.now();
      pirateShipDirection = -1;
    }
    return;
  }

  // Escaping right (2 seconds to exit)
  if (pirateShipState === 'escaping') {
    const escapeSpeed = (canvas.width + PIRATE_SHIP_WIDTH + 30) / 2000; // full width in 2s
    pirateShipX += escapeSpeed * frameDelta;
    if (pirateShipX > canvas.width + 30) {
      // Ship escaped — miss!
      pirateMissCount++;
      pirateScorePopups.push({
        text: `격추 실패! (${pirateMissCount}/${PIRATE_MAX_MISS})`,
        x: canvas.width / 2,
        y: PIRATE_LANE_PX + 60,
        time: performance.now(),
        color: '#ff8c3b',
      });
      endPirateShip();
      // Roguelike pirate stage: a single encounter decides the stage
      if (window.Rogue && Rogue.onPirateResult(false)) return;
      // Check game over
      if (pirateMissCount >= PIRATE_MAX_MISS) {
        setTimeout(() => { gameOver(); }, 500);
      }
    }
    return;
  }
}

function firePirateCounterLaser() {
  if (!pirateShipActive || pirateShipState === 'dying' || pirateShipState === 'counter') return;
  pirateShipState = 'counter';
  pirateCounterLaser = true;
  pirateCounterStart = performance.now();
  pirateGaugeValue = 0;
  updatePirateGaugeUI();
}

function endPirateShip() {
  pirateShipActive = false;
  pirateWarning = false;
  pirateShipState = 'idle';
  pirateCounterLaser = false;
  pirateGaugeVisible = false;
  pirateGaugeValue = 0;
  pirateSmokeParticles = [];
  pirateLaneVisible = false;

  const panel = document.getElementById('pirate-gauge-panel');
  if (panel) panel.style.display = 'none';

  // Fade out pirate BGM, resume default BGM
  AudioManager.stopPirateBGM();
}

function addPirateGaugeEnergy(points) {
  if (!pirateGaugeVisible || !pirateShipActive) return false;
  pirateGaugeValue = Math.min(pirateGaugeMax, pirateGaugeValue + points);
  updatePirateGaugeUI();
  if (pirateGaugeValue >= pirateGaugeMax) {
    firePirateCounterLaser();
  }
  return true;
}

function updatePirateGaugeUI() {
  const bar = document.getElementById('pirate-gauge-bar');
  const wrap = document.querySelector('.pirate-gauge-wrap');
  const hint = document.getElementById('pirate-gauge-hint');
  if (!bar) return;
  const pct = Math.min(100, (pirateGaugeValue / pirateGaugeMax) * 100);
  bar.style.width = pct + '%';
  if (wrap) wrap.classList.toggle('active', pct > 20);
  if (hint) {
    if (pct >= 100) {
      hint.textContent = '발사 준비 완료!';
    } else {
      hint.textContent = `${Math.floor(pct)}% (${pirateGaugeValue}/${pirateGaugeMax})`;
    }
  }
}

// ─── PIRATE SHIP RENDERER ───
function drawPirateShip(ctx) {
  // Draw lane bar when visible
  if (pirateLaneVisible || pirateWarning) {
    // Dark translucent lane at top (drawn ABOVE the board → negative Y in canvas is clipped,
    // so we draw it at Y=0 as an overlay on top of the first 2 rows)
    ctx.save();
    const laneY = 0;
    ctx.fillStyle = 'rgba(30, 10, 40, 0.85)';
    ctx.fillRect(0, laneY, canvas.width, PIRATE_LANE_PX);

    // Lane border bottom
    ctx.strokeStyle = 'rgba(180, 50, 255, 0.5)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(0, laneY + PIRATE_LANE_PX);
    ctx.lineTo(canvas.width, laneY + PIRATE_LANE_PX);
    ctx.stroke();

    // Lane label
    ctx.font = '8px "Press Start 2P", monospace';
    ctx.fillStyle = 'rgba(180, 50, 255, 0.5)';
    ctx.textAlign = 'left';
    ctx.fillText('☠ PIRATE LANE', 6, laneY + 12);

    // Miss counter on lane
    if (pirateMissCount > 0) {
      ctx.textAlign = 'right';
      ctx.fillStyle = 'rgba(255, 80, 80, 0.7)';
      ctx.fillText(`MISS: ${pirateMissCount}/${PIRATE_MAX_MISS}`, canvas.width - 6, laneY + 12);
    }

    // Speed indicator
    ctx.textAlign = 'right';
    ctx.font = '7px "Press Start 2P", monospace';
    ctx.fillStyle = 'rgba(255, 200, 100, 0.4)';
    ctx.fillText(`${pirateTravelDuration.toFixed(0)}s`, canvas.width - 6, laneY + PIRATE_LANE_PX - 6);

    ctx.restore();
  }

  if (!pirateShipActive && !pirateWarning) return;

  ctx.save();

  // WARNING phase
  if (pirateWarning && !pirateShipActive) {
    const elapsed = performance.now() - pirateWarningStart;
    const alpha = 0.5 + 0.5 * Math.sin(elapsed / 150);

    ctx.fillStyle = `rgba(255, 0, 0, ${alpha * 0.08})`;
    ctx.fillRect(0, 0, canvas.width, canvas.height);

    ctx.font = 'bold 32px "Press Start 2P", monospace';
    ctx.textAlign = 'center';
    ctx.fillStyle = `rgba(255, 50, 50, ${alpha})`;
    ctx.shadowColor = '#ff0000';
    ctx.shadowBlur = 20;
    ctx.fillText('⚠ WARNING!', canvas.width / 2, canvas.height / 2 - 20);
    ctx.font = '12px "Noto Sans KR", sans-serif';
    ctx.fillStyle = `rgba(255, 150, 150, ${alpha * 0.8})`;
    ctx.shadowBlur = 0;
    ctx.fillText('해적 우주선 접근 중...', canvas.width / 2, canvas.height / 2 + 15);
    ctx.restore();
    return;
  }

  // Apply death wobble
  if (pirateShipState === 'dying') {
    ctx.translate(pirateShipX + 30, pirateShipY + 15);
    ctx.rotate(pirateShipAngle);
    ctx.translate(-(pirateShipX + 30), -(pirateShipY + 15));
  }

  const sx = pirateShipX;
  const sy = pirateShipY;

  // ── Ship body ──
  // Flip ship when escaping (moving right)
  const facingLeft = (pirateShipState !== 'escaping');
  ctx.save();
  if (!facingLeft) {
    ctx.translate(sx + 35, sy + 15);
    ctx.scale(-1, 1);
    ctx.translate(-(sx + 35), -(sy + 15));
  }

  // Main hull
  ctx.fillStyle = '#2a1a3a';
  ctx.beginPath();
  ctx.moveTo(sx + 10, sy + 20);
  ctx.lineTo(sx + 20, sy + 5);
  ctx.lineTo(sx + 50, sy + 2);
  ctx.lineTo(sx + 60, sy + 10);
  ctx.lineTo(sx + 55, sy + 28);
  ctx.lineTo(sx + 15, sy + 30);
  ctx.closePath();
  ctx.fill();

  // Deck
  ctx.fillStyle = '#4a2a5a';
  ctx.beginPath();
  ctx.moveTo(sx + 15, sy + 15);
  ctx.lineTo(sx + 25, sy + 8);
  ctx.lineTo(sx + 50, sy + 6);
  ctx.lineTo(sx + 55, sy + 15);
  ctx.lineTo(sx + 50, sy + 22);
  ctx.lineTo(sx + 18, sy + 24);
  ctx.closePath();
  ctx.fill();

  // Skull emblem
  ctx.fillStyle = '#fff';
  ctx.font = '14px serif';
  ctx.textAlign = 'center';
  ctx.fillText('☠', sx + 35, sy + 20);

  // Engine glow (rear, which is right side when facing left)
  ctx.fillStyle = 'rgba(180, 50, 255, 0.6)';
  ctx.shadowColor = '#b83bff';
  ctx.shadowBlur = 12;
  ctx.beginPath();
  ctx.ellipse(sx + 58, sy + 18, 5, 3, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.shadowBlur = 0;

  // Mast
  ctx.strokeStyle = '#888';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(sx + 35, sy + 5);
  ctx.lineTo(sx + 35, sy - 8);
  ctx.stroke();

  // Pirate flag
  ctx.fillStyle = '#111';
  ctx.fillRect(sx + 35, sy - 8, 12, 8);
  ctx.fillStyle = '#fff';
  ctx.font = '5px serif';
  ctx.textAlign = 'center';
  ctx.fillText('☠', sx + 41, sy - 2);

  ctx.restore(); // un-flip

  // ── Steal flash when arrived ──
  if (pirateShipState === 'arrived') {
    const elapsed = performance.now() - pirateArrivedTime;
    if (elapsed < 2000) {
      // Pulsing warning at ship
      const pulseAlpha = 0.3 + 0.3 * Math.sin(elapsed / 120);
      ctx.fillStyle = `rgba(255, 50, 50, ${pulseAlpha})`;
      ctx.beginPath();
      ctx.arc(sx + 35, sy + 15, 25 + Math.sin(elapsed / 80) * 5, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  // ── Score steal visual ──
  if (pirateShipState === 'escaping' && pirateStealDone) {
    const elapsed = performance.now() - pirateEscapeStart;
    if (elapsed < 800) {
      const alpha = 1 - elapsed / 800;
      ctx.fillStyle = `rgba(255, 50, 50, ${alpha * 0.3})`;
      ctx.fillRect(0, 0, canvas.width, PIRATE_LANE_PX);
    }
  }

  // ── Counter laser (from board bottom to ship) ──
  if (pirateCounterLaser) {
    const elapsed = performance.now() - pirateCounterStart;
    const laserAlpha = 0.6 + 0.4 * Math.sin(elapsed / 60);

    const startX = canvas.width / 2;
    const startY = canvas.height;
    const endX = sx + 35;
    const endY = sy + 15;

    ctx.strokeStyle = `rgba(255, 140, 0, ${laserAlpha})`;
    ctx.lineWidth = 6;
    ctx.shadowColor = '#ff8c00';
    ctx.shadowBlur = 25;
    ctx.beginPath();
    ctx.moveTo(startX, startY);
    ctx.lineTo(endX, endY);
    ctx.stroke();

    ctx.strokeStyle = `rgba(255, 255, 200, ${laserAlpha})`;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(startX, startY);
    ctx.lineTo(endX, endY);
    ctx.stroke();
    ctx.shadowBlur = 0;

    ctx.fillStyle = `rgba(255, 200, 50, ${laserAlpha * 0.5})`;
    ctx.beginPath();
    ctx.arc(endX, endY, 15 + Math.sin(elapsed / 50) * 5, 0, Math.PI * 2);
    ctx.fill();
  }

  // ── Smoke particles (dying) ──
  pirateSmokeParticles.forEach(p => {
    ctx.globalAlpha = Math.max(0, p.life);
    ctx.fillStyle = `rgba(100, 100, 100, ${p.life * 0.8})`;
    ctx.beginPath();
    ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
    ctx.fill();
    if (p.life > 0.5) {
      ctx.fillStyle = `rgba(255, 100, 0, ${(p.life - 0.5) * 1.5})`;
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.size * 0.6, 0, Math.PI * 2);
      ctx.fill();
    }
  });
  ctx.globalAlpha = 1;

  ctx.restore();

  // ── Score popups ──
  pirateScorePopups.forEach(popup => {
    const elapsed = performance.now() - popup.time;
    const dur = 1500;
    if (elapsed < dur) {
      const prog = elapsed / dur;
      const alpha = 1 - prog;
      const yOff = -prog * 50;
      ctx.save();
      ctx.globalAlpha = alpha;
      ctx.font = 'bold 16px "Press Start 2P", monospace';
      ctx.textAlign = 'center';
      ctx.fillStyle = popup.color;
      ctx.shadowColor = popup.color;
      ctx.shadowBlur = 10;
      ctx.fillText(popup.text, popup.x, popup.y + yOff);
      ctx.restore();
    }
  });
  pirateScorePopups = pirateScorePopups.filter(p => performance.now() - p.time < 1500);
}

// ─── RISING MODE SYSTEM ───

/**
 * Calculate rising speed based on level (max 10) and time (max 120s).
 * Formula: linear interpolation from 5.0s to 2.0s.
 * levelFactor = min(level, 10) / 10  → 0.0 to 1.0
 * timeFactor  = min(time, 120) / 120 → 0.0 to 1.0
 * combined    = (levelFactor + timeFactor) / 2  → 0.0 to 1.0
 * speed       = 5.0 - combined * 3.0            → 5.0 to 2.0
 */
function updateRisingSpeed() {
  const lvlFactor = Math.min(level, RISING_MAX_LEVEL) / RISING_MAX_LEVEL;
  const timeFactor = Math.min(playTime, RISING_MAX_TIME) / RISING_MAX_TIME;
  const combined = (lvlFactor + timeFactor) / 2;
  risingSpeed = RISING_INITIAL_SPEED - combined * (RISING_INITIAL_SPEED - RISING_FINAL_SPEED);
  risingSpeed = Math.max(RISING_FINAL_SPEED, risingSpeed);
  updateRisingUI();
}

function updateRisingUI() {
  const el = document.getElementById('rising-speed-display');
  if (el) el.textContent = risingSpeed.toFixed(1) + '초';
  const hint = document.getElementById('rising-hint');
  if (hint) {
    const remainingPx = Math.max(0, CELL - risingSlideOffset);
    const remainingMs = remainingPx / (CELL / (risingSpeed * 1000));
    hint.textContent = `다음 줄까지 ${(remainingMs / 1000).toFixed(1)}초`;
  }
}

function updateRisingProgressBar() {
  const bar = document.getElementById('rising-bar');
  if (!bar) return;
  const pct = Math.min(100, (risingSlideOffset / CELL) * 100);
  bar.style.width = pct + '%';
  // Color: green -> yellow -> red
  if (pct < 50) bar.style.background = 'var(--green)';
  else if (pct < 80) bar.style.background = 'var(--yellow)';
  else bar.style.background = 'var(--red)';
}

/**
 * Commit the pending rising row into the board (called when slide offset reaches CELL).
 * Uses the pre-generated risingPendingRow.
 */
function commitRisingRow() {
  if (!isPlaying || isPaused) return;

  const newRow = risingPendingRow || generateRisingRow();
  const newGemRow = risingPendingGemRow || Array(COLS).fill(false);

  // Check if pushing up would cause game over
  for (let c = 0; c < COLS; c++) {
    if (board[0][c] !== 0) {
      gameOver('topout');
      return;
    }
  }

  // Push board up: remove top row, add new row at bottom
  board.shift();
  board.push(newRow);
  gemBoard.shift();
  gemBoard.push(newGemRow);

  // Move current piece up by 1
  if (currentPiece) {
    currentPiece.row--;
    if (currentPiece.row < 0) {
      currentPiece.row = 0;
    }
    if (!isValid(currentPiece, 0, 0)) {
      for (let nudge = -1; nudge >= -3; nudge--) {
        const test = { ...currentPiece, row: currentPiece.row + nudge };
        if (test.row >= 0 && isValid(test, 0, 0)) {
          currentPiece.row = test.row;
          break;
        }
      }
      if (!isValid(currentPiece, 0, 0)) {
        gameOver('topout');
        return;
      }
    }
  }

  risingRowsPushed++;
  risingFlashTime = performance.now();

  // Prepare next pending row
  risingPendingRow = generateRisingRow();
  risingPendingGemRow = Array(COLS).fill(false);

  // Bonus points for surviving
  score += scalePoints(5 * level);
  updateUI();
}

/**
 * Generate a rising row with chunk/gap structure.
 * - Total columns: 10
 * - Gaps: 1 to 3 random empty cells
 * - Remaining cells split into 2 or 3 color "chunks"
 * - Gap placement respects consecutive-gap-below rule (max 2 in a row)
 */
function generateRisingRow() {
  const row = Array(COLS).fill(0);

  // Decide number of gaps: 1 to 3
  const numGaps = 1 + Math.floor(Math.random() * 3);

  // Pick gap positions, respecting consecutive constraint
  const gapCols = [];
  const candidates = [];
  for (let c = 0; c < COLS; c++) {
    const consec = risingConsecutiveGap[c] || 0;
    if (consec < 2) {
      candidates.push(c);
    }
  }

  // If not enough candidates, relax constraint
  const pool = candidates.length >= numGaps ? candidates : Array.from({length: COLS}, (_, i) => i);

  // Shuffle and pick
  for (let i = pool.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [pool[i], pool[j]] = [pool[j], pool[i]];
  }
  for (let i = 0; i < numGaps && i < pool.length; i++) {
    gapCols.push(pool[i]);
  }

  // Update consecutive gap tracker
  const newConsecutive = {};
  for (let c = 0; c < COLS; c++) {
    if (gapCols.includes(c)) {
      newConsecutive[c] = (risingConsecutiveGap[c] || 0) + 1;
    } else {
      newConsecutive[c] = 0;
    }
  }
  risingConsecutiveGap = newConsecutive;

  // Fill non-gap cells with 2 or 3 color chunks
  const solidCols = [];
  for (let c = 0; c < COLS; c++) {
    if (!gapCols.includes(c)) solidCols.push(c);
  }

  const numChunks = (solidCols.length >= 6) ? (Math.random() < 0.5 ? 3 : 2) : 2;

  // Split solidCols into chunks
  const chunkSizes = splitIntoChunks(solidCols.length, numChunks);
  const usedColors = [];
  let idx = 0;
  for (const size of chunkSizes) {
    // Pick a color not recently used
    let colorId;
    do {
      colorId = RISING_CHUNK_COLORS[Math.floor(Math.random() * RISING_CHUNK_COLORS.length)];
    } while (usedColors.includes(colorId) && usedColors.length < RISING_CHUNK_COLORS.length);
    usedColors.push(colorId);

    for (let i = 0; i < size; i++) {
      row[solidCols[idx]] = colorId;
      idx++;
    }
  }

  return row;
}

function splitIntoChunks(total, numChunks) {
  const sizes = [];
  let remaining = total;
  for (let i = 0; i < numChunks - 1; i++) {
    const maxSize = remaining - (numChunks - 1 - i);
    const minSize = 1;
    const size = minSize + Math.floor(Math.random() * (maxSize - minSize + 1));
    sizes.push(size);
    remaining -= size;
  }
  sizes.push(remaining);
  return sizes;
}

// ─── DECORATIVE BG BLOCKS ───
function createBgBlocks() {
  const container = document.getElementById('bg-blocks');
  const colors = COLORS.slice(1);
  for (let i = 0; i < 30; i++) {
    const div = document.createElement('div');
    div.className = 'bg-block';
    div.style.left = `${Math.random() * 100}%`;
    div.style.backgroundColor = colors[Math.floor(Math.random() * colors.length)];
    div.style.animationDuration = `${6 + Math.random() * 10}s`;
    div.style.animationDelay = `${Math.random() * 8}s`;
    div.style.width = div.style.height = `${20 + Math.random() * 20}px`;
    container.appendChild(div);
  }
}

// ─── OPTIONS SCREEN ───
function showOptions() {
  AudioManager.playSFX('button_click');
  switchScreen('options-screen');
  // Sync sliders with current values
  const bgmSlider = document.getElementById('bgm-slider');
  const sfxSlider = document.getElementById('sfx-slider');
  if (bgmSlider) {
    bgmSlider.value = AudioManager.bgmVolume;
    document.getElementById('bgm-value').textContent = AudioManager.bgmVolume;
  }
  if (sfxSlider) {
    sfxSlider.value = AudioManager.sfxVolume;
    document.getElementById('sfx-value').textContent = AudioManager.sfxVolume;
  }
}

function onBgmVolumeChange(val) {
  val = parseInt(val);
  AudioManager.setBgmVolume(val);
  document.getElementById('bgm-value').textContent = val;
}

function onSfxVolumeChange(val) {
  val = parseInt(val);
  AudioManager.setSfxVolume(val);
  document.getElementById('sfx-value').textContent = val;
}

function onSfxSliderRelease() {
  // Play a preview sound when user releases the SFX slider
  AudioManager.playSFX('button_click');
}

// Wire button click sound to all menu buttons
function initMenuButtonSounds() {
  document.querySelectorAll('#menu-screen .btn, #options-screen .btn-back').forEach(btn => {
    // Don't double-bind the options button (it plays in showOptions)
    if (btn.classList.contains('btn-options')) return;
    btn.addEventListener('click', () => {
      AudioManager.playSFX('button_click');
    });
  });
}

// ─── INIT ───
AudioManager.init();
createBgBlocks();

// Bind button sounds after DOM ready
initMenuButtonSounds();
