/* ═══════════════════════════════════════════════════════════════
   ROGUELIKE MODE
   ───────────────────────────────────────────────────────────────
   • Route map drawn over the "roadmap" image: start = top hexagon,
     goal = bottom ring. Every route from start to goal visits
       shortest route : 8~9 nodes
       longest route  : 11~12 nodes
     (guaranteed by generate-and-validate, see generateMap()).
   • Node types: '?' event, 'mine' (mining tetris stage),
                 'pirate' (pirate-ship tetris stage)
   • Events spend run points (starting points + points earned in
     stages). Choice buttons have three states:
       ok     → blue  button (clickable)
       poor   → red   button (not enough points)
       locked → black button (some other condition not met)
   • First event: "자격증 시험일" (license exam) – 4 licenses × 4 grades.
   Depends on globals from tetris.js (startGame, score, lines, ...).
   ═══════════════════════════════════════════════════════════════ */
(function (global) {
  'use strict';

  // ─── CONFIG ───
  const ROGUE_START_POINTS = 3000;         // points at the start of a run
  const MAP_W = 572, MAP_H = 1024;         // roadmap image native size
  const START_PT = { x: 285, y: 52 };      // hexagon (start) in the image
  const END_PT = { x: 286, y: 966 };       // ring (goal) in the image
  const LANES = 4;
  const LANE_X = [115, 229, 343, 457];     // symmetric around the centre line
  const ROW_Y0 = 140, ROW_Y1 = 885;        // first / last node row (image px)
  const SHORTEST_RANGE = [8, 9];
  const LONGEST_RANGE = [11, 12];
  const HUB_X = 286;                       // all routes meet here (map centre line)
  const HUB_COL = 9;                       // pseudo column → unique node id for the hub
  const EVENT_RATIO = 0.3;                 // (mine + pirate) : event = 7 : 3
  const PIRATE_SHARE = 0.35;               // share of pirate nodes among combat nodes

  const ASSET = 'roguelike/';
  const EVENT_TEXT_DELAY = 1000;           // ms between the event image and its text

  // ─── SPACESHIP UI ───
  const SHIP = ASSET + 'ship/';
  const SHIP_UI_W = 1024, SHIP_UI_H = 683;   // spaceship_UI image size
  // Gauge slots = the dark bars inside the gold frames (image px). The % text
  // goes in the free space to the right of each bar, inside the same frame.
  const SHIP_GAUGES = [
    { id: 'reactor', label: '동력로', bar: [444, 54, 96, 31],  text: [546, 54, 70, 31] },
    { id: 'engine',  label: '엔진',   bar: [65, 558, 104, 35], text: [175, 558, 84, 35] },
    { id: 'weapon',  label: '무기',   bar: [436, 618, 101, 28], text: [543, 618, 84, 28] },
  ];
  const SHIP_GAUGE_BASE = 10;               // initial gauge %
  const SHIP_GAUGE_PER_STAGE = 3;           // + per passed stage
  const INVENTORY_SLOTS = 36;               // 6 × 6
  const INV_W = 882, INV_H = 889;           // inventory_inside image size
  const INV_INNER = [74, 87, 801, 796];     // inner plate (x0, y0, x1, y1)
  // item_introduce window (768×1024): image box on top, 3-part text box below
  const INTRO_W = 768, INTRO_H = 1024;
  const INTRO_IMG = [217, 148, 547, 309];   // top window (x0, y0, x1, y1)
  const INTRO_TXT = [160, 472, 607, 836];   // bottom window inner area

  // ─── ITEMS ───  (effects are descriptive for now; logic comes later)
  const ITEM_DIR = ASSET + 'items/';
  const ITEMS = {
    cats_eye:     { name: '캣츠아이',          effect: '점수 5% 추가 획득',
                    desc: "그렇게 비싼 보석은 아니지만 이 근처에 서성이는 '광대'를 상대할 때 쓸모 있다는 소문이 있다." },
    figure:       { name: '우주 아이돌 피규어', effect: '점수 5% 추가 획득',
                    desc: '먼 옛날 이름이 잊혀진 별에서부터 날아온 비행체에 타고 있던 그림에서 시작된 아이돌, 전 우주 제패 중' },
    encient_coin: { name: '상평통보',          effect: '점수 5% 추가 획득',
                    desc: '한 동안 유행하던 고대의 동전, 어디서 왔는지는 아무도 모른다.' },
    old_music:    { name: '전축',              effect: '하강 속도 5% 감소',
                    desc: '음악은 들을 수 없지만 있기만 해도 여유로워진다.' },
    living_seed:  { name: '우주괴수의 XX',      effect: '줄을 2줄 이상 제거 시 즉시 보석 생성',
                    desc: '잘 때 조심하자.' },
    lucky_star:   { name: '행운의 별',          effect: '점수 소비 시 1회 무료 사용 후 제거',
                    desc: '이게 있으면 어떤 일도 어떻게든 해결된다고 한다.' },
    unlucky_star: { name: '불운의 별',          effect: '점수 소비 시 1회 200%~300% 추가 소비 후 제거됨 (0점까지 떨어질 수 있음)',
                    desc: '가지기 싫어도 달라 붙는다. 최악의 사태를 방지하려면 액땜을 빨리 하자.' },
    monster_nail: { name: '우주괴수의 손톱',    effect: '줄을 4줄 제거 시 화면 전체 클리어 (제거한 줄의 수 만큼 점수 획득)',
                    desc: '어디엔가 존재하는 우주 괴수의 손톱, 위험할 수 있으니 조심하자.' },
    old_book:     { name: '오래된 잡지',        effect: '특정 이벤트에 유효함',
                    desc: '쓰레기 더미에서 찾은 것 중에서 쓸모가 크게 있는 건 아니지만 어쩌겠나. 나중을 위해 가지고 있어 보자.' },
    policy:       { name: '보험설계서',         effect: '점수가 부족할 시 해당 점수 지불을 대신 해주고 제거',
                    desc: '우주 여행하는 데 이거 없으면 미친 짓이지.' },
    rare_seed:    { name: '희귀한 종자',        effect: '점수 획득 20% 증가',
                    desc: '이젠 멸종한 식물의 씨앗이라고 한다. 소중히 간직하자.' },
    repair_box:   { name: '수리상자',           effect: '특정 이벤트에 유효함',
                    desc: '우주를 여행하는 자들에겐 언제나 준비성이 요구된다.' },
    robot_canary: { name: '카나리아',           effect: '?칸에 마우스를 대면 그 칸이 무엇인지 알려준다',
                    desc: '과거엔 산 채로 데리고 다녔다는데 산 놈은 귀여웠을까?' },
    tenken_drill: { name: '신기한 드릴 파편',   effect: '스테이지 패배 시 클리어 판정 후 아이템 제거',
                    desc: '이 일대에 채굴하고 남은 걸까? 그렇다고 치기엔 뭔가 열혈의 기운이 느껴지는데?' },
    trash:        { name: '쓰레기',             effect: '쓰레기', desc: '쓰레기' },
    water_chip:   { name: '워터칩',             effect: '보석 채굴 시 점수 계수 x 10',
                    desc: '카세트 뭐시기인가 하는 영화 장르에서 따온 소품이라고 하는데 보석 제조에 쓸모 있는 건 뭔 경우일까.' },
  };
  Object.keys(ITEMS).forEach(id => { ITEMS[id].id = id; ITEMS[id].icon = ITEM_DIR + id + '.webp'; });
  const esc = t => String(t == null ? '' : t).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

  const BTN_IMG = { ok: ASSET + 'btn_blue.webp', poor: ASSET + 'btn_red.webp', locked: ASSET + 'btn_black.webp' };

  // ─── LICENSES ───
  const LICENSE_TYPES = [
    { id: 'bounty_hunter', name: '현상금 사냥꾼' },
    { id: 'gem',           name: '보석 감별사' },
    { id: 'mining',        name: '채굴사' },
    { id: 'repair',        name: '수리공' },
  ];
  const LICENSE_GRADES = [
    { id: 'bronze',   name: '브론즈',   cost: 1000 },
    { id: 'silver',   name: '실버',     cost: 5000 },
    { id: 'gold',     name: '골드',     cost: 10000 },
    { id: 'platinum', name: '플래티넘', cost: 50000 },
  ];
  // License effects per grade (bronze, silver, gold, platinum)
  const LICENSE_EFFECTS = {
    bounty_hunter: { bountyBonus: [10000, 30000, 70000, 150000] },
    gem:           { gemScoreBonus: [0.1, 0.2, 0.4, 1.0], gemReqReduce: [0.1, 0.15, 0.25, 0.4] },
    mining:        { scoreMult: [1.1, 1.3, 1.5, 2] },
    repair:        { repairUses: [1, 2, 3, 4] },
  };
  function licenseEffectText(type, g) {
    const e = LICENSE_EFFECTS[type];
    switch (type) {
      case 'bounty_hunter': return `해적선 격추 시 +${e.bountyBonus[g].toLocaleString('ko-KR')}점`;
      case 'gem':    return `보석 점수 +${Math.round(e.gemScoreBonus[g] * 100)}% · 보석 등장 요구치 -${Math.round(e.gemReqReduce[g] * 100)}%`;
      case 'mining': return `기본 점수 x${e.scoreMult[g]}`;
      case 'repair': return `블록이 천장에 닿아도 스테이지당 ${e.repairUses[g]}회 생존`;
    }
    return '';
  }
  /** Game modifiers for tetris.js built from the owned licenses */
  function licenseMods(licenses) {
    const m = {};
    for (const [type, g] of Object.entries(licenses)) {
      if (g < 0 || !LICENSE_EFFECTS[type]) continue;
      for (const [k, arr] of Object.entries(LICENSE_EFFECTS[type])) m[k] = arr[g];
    }
    return m;
  }
  const licenseImg = (type, gradeIdx) => `${ASSET}licenses/${type}_${LICENSE_GRADES[gradeIdx].id}.webp`;
  const licenseName = (type, gradeIdx) =>
    `${LICENSE_TYPES.find(t => t.id === type).name} ${LICENSE_GRADES[gradeIdx].name}`;

  const NODE_INFO = {
    event:  { icon: '?',  label: '이벤트',  desc: '무슨 일이 일어날지 모른다' },
    mine:   { icon: '⛏', label: '광산',    desc: '클리어 조건을 모두 달성하면 클리어' },
    pirate: { icon: '☠', label: '해적선',  desc: '해적선을 격파하고 조건을 달성하면 클리어' },
    hub:    { icon: '📜', label: '자격증 시험', desc: '모든 경로가 만나는 지점 — 반드시 자격증 시험이 열린다' },
  };

  // ═══════════════════════════════════════════════════════════
  //  MAP GENERATION (pure – no DOM)
  // ═══════════════════════════════════════════════════════════
  const rowY = (r, rows) => ROW_Y0 + (ROW_Y1 - ROW_Y0) * (r / (rows - 1));
  const key = (r, c) => r * 10 + c;

  function randInt(rand, a, b) { return a + Math.floor(rand() * (b - a + 1)); }
  function shuffle(rand, arr) {
    for (let i = arr.length - 1; i > 0; i--) { const j = Math.floor(rand() * (i + 1)); [arr[i], arr[j]] = [arr[j], arr[i]]; }
    return arr;
  }

  // Shortest / longest number of nodes on any start→goal route
  function routeStats(nodes, rows) {
    const list = [...nodes.values()].sort((a, b) => a.row - b.row);
    const sh = new Map(), lo = new Map();
    for (const n of list) {
      if (n.row === 0) { sh.set(n.id, 1); lo.set(n.id, 1); }
      for (const nx of n.next) {
        if (!sh.has(n.id)) continue;
        sh.set(nx, Math.min(sh.has(nx) ? sh.get(nx) : Infinity, sh.get(n.id) + 1));
        lo.set(nx, Math.max(lo.has(nx) ? lo.get(nx) : 0, lo.get(n.id) + 1));
      }
    }
    let shortest = Infinity, longest = 0;
    for (const n of list) {
      if (n.row !== rows - 1 || !sh.has(n.id)) continue;
      shortest = Math.min(shortest, sh.get(n.id));
      longest = Math.max(longest, lo.get(n.id));
    }
    return { shortest, longest };
  }

  // Geometry checks: no crossing edges, no edge passing over another node
  function geometryOk(nodes, rows) {
    const P = n => ({ x: n.bx, y: rowY(n.row, rows) });
    const edges = [];
    for (const n of nodes.values()) for (const m of n.next) edges.push([n, nodes.get(m)]);
    const orient = (a, b, c) => Math.sign((b.x - a.x) * (c.y - a.y) - (b.y - a.y) * (c.x - a.x));
    for (let i = 0; i < edges.length; i++) {
      const [a, b] = edges[i], pa = P(a), pb = P(b);
      for (let j = i + 1; j < edges.length; j++) {
        const [c, d] = edges[j];
        if (a === c || a === d || b === c || b === d) continue;
        const pc = P(c), pd = P(d);
        if (orient(pa, pb, pc) * orient(pa, pb, pd) < 0 && orient(pc, pd, pa) * orient(pc, pd, pb) < 0) return false;
      }
      // Skip edges must not run over an intermediate node
      for (const n of nodes.values()) {
        if (n === a || n === b || n.row <= a.row || n.row >= b.row) continue;
        const p = P(n), dx = pb.x - pa.x, dy = pb.y - pa.y;
        const t = ((p.x - pa.x) * dx + (p.y - pa.y) * dy) / (dx * dx + dy * dy);
        const qx = pa.x + t * dx, qy = pa.y + t * dy;
        if (Math.hypot(p.x - qx, p.y - qy) < 30) return false;
      }
    }
    return true;
  }

  /**
   * Node types. The hub is always the license exam. Of all nodes (hub
   * included) exactly round(N * 0.3) are events, so over many maps the
   * (mine + pirate) : event ratio converges to 7 : 3.
   * Among the random layouts tried, the one with the fewest "bad" patterns
   * (event→event, pirate→pirate, pirate on the first row) is kept.
   */
  function assignTypes(rand, nodes, hubId) {
    const list = [...nodes.values()];
    const others = list.filter(n => n.id !== hubId);
    const total = list.length;
    const eventsWanted = Math.max(1, Math.round(total * EVENT_RATIO));
    const evOthers = eventsWanted - 1;               // hub is one of the events
    const combat = others.length - evOthers;
    const pirates = Math.round(combat * PIRATE_SHARE);
    const hub = nodes.get(hubId);
    hub.type = 'event'; hub.event = 'exam'; hub.hub = true;

    let best = null, bestScore = Infinity;
    for (let attempt = 0; attempt < 250 && bestScore > 0; attempt++) {
      const order = shuffle(rand, others.slice());
      const types = new Map([[hubId, 'event']]);
      order.forEach((n, i) => types.set(n.id, i < evOthers ? 'event' : 'mine'));
      // Pirates: prefer combat nodes that are not on the first row
      const combatNodes = shuffle(rand, order.slice(evOthers)).sort((x, y) => (x.row === 0) - (y.row === 0));
      combatNodes.slice(0, pirates).forEach(n => types.set(n.id, 'pirate'));

      let score = 0;
      for (const n of list) {
        const t = types.get(n.id);
        if (n.row === 0 && t === 'pirate') score += 5;
        for (const m of n.next) {
          const u = types.get(m);
          if (t === 'event' && u === 'event') score += 3;
          if (t === 'pirate' && u === 'pirate') score += 2;
        }
      }
      if (score < bestScore) { bestScore = score; best = types; }
    }
    for (const n of others) n.type = best.get(n.id);
  }

  /**
   * Walk `numPaths` lane paths from row r0 to row r1 (inclusive).
   * Path 0 never skips (longest route), path 1 uses `shortcutSkips`
   * vertical 2-row skips (shortest route), the others 0~1 skip.
   */
  function walkSegment(rand, nodes, add, r0, r1, numPaths, shortcutSkips) {
    const crosses = (r, c, nc) => {
      if (nc === c) return false;
      const o = nodes.get(key(r, nc));
      return !!(o && o.next.has(key(r + 1, c)));
    };
    const starts = shuffle(rand, [0, 1, 2, 3]);
    for (let p = 0; p < numPaths; p++) {
      let skips = p === 0 ? 0 : p === 1 ? shortcutSkips : (rand() < 0.4 ? 1 : 0);
      let c = p < LANES ? starts[p] : randInt(rand, 0, LANES - 1);
      let r = r0, n = add(r0, c);
      while (r < r1) {
        const rowsLeft = r1 - r;
        let skip = skips > 0 && r + 2 <= r1 &&
          (rand() < skips / Math.max(1, rowsLeft - skips) || rowsLeft <= skips * 2);
        if (skip && nodes.has(key(r + 1, c))) skip = false;   // vertical skip must pass an empty slot
        let nr, nc;
        if (skip) { nr = r + 2; nc = c; skips--; }
        else {
          nr = r + 1;
          nc = Math.max(0, Math.min(LANES - 1, c + randInt(rand, -1, 1)));
          if (crosses(r, c, nc)) nc = c;
        }
        const m = add(nr, nc);
        n.next.add(m.id); m.prev.add(n.id);
        n = m; r = nr; c = nc;
      }
    }
  }

  /**
   * Map = top half → HUB (license exam, every route passes it) → bottom half.
   * Route length = top + 1 + bottom, so shortest/longest are controlled by
   * the skips in each half and then verified exactly with routeStats().
   */
  function tryGenerate(rand) {
    const rows = rand() < 0.5 ? LONGEST_RANGE[0] : LONGEST_RANGE[1];
    const hubRow = rows === 11 ? 5 : (rand() < 0.5 ? 5 : 6);
    const nodes = new Map();
    const add = (r, c) => {
      const k = key(r, c);
      if (!nodes.has(k)) {
        nodes.set(k, { id: k, row: r, col: c, bx: c === HUB_COL ? HUB_X : LANE_X[c], next: new Set(), prev: new Set() });
      }
      return nodes.get(k);
    };

    // Skip budget so that the shortest route lands on the target length
    const targetShort = randInt(rand, SHORTEST_RANGE[0], SHORTEST_RANGE[1]);
    const totalSkips = rows - targetShort;
    const topRows = hubRow, botRows = rows - 1 - hubRow;
    const maxTop = Math.floor((topRows - 1) / 2), maxBot = Math.floor((botRows - 1) / 2);
    const lo = Math.max(0, totalSkips - maxBot), hi = Math.min(maxTop, totalSkips);
    if (lo > hi) return null;
    const skipTop = randInt(rand, lo, hi), skipBot = totalSkips - skipTop;

    walkSegment(rand, nodes, add, 0, hubRow - 1, 3 + (rand() < 0.5 ? 1 : 0), skipTop);
    walkSegment(rand, nodes, add, hubRow + 1, rows - 1, 3 + (rand() < 0.5 ? 1 : 0), skipBot);

    // Converge into the hub and fan out again
    const hub = add(hubRow, HUB_COL);
    for (const n of [...nodes.values()]) {
      if (n.row === hubRow - 1) { n.next.add(hub.id); hub.prev.add(n.id); }
      if (n.row === hubRow + 1) { hub.next.add(n.id); n.prev.add(hub.id); }
    }

    const { shortest, longest } = routeStats(nodes, rows);
    if (shortest < SHORTEST_RANGE[0] || shortest > SHORTEST_RANGE[1]) return null;
    if (longest < LONGEST_RANGE[0] || longest > LONGEST_RANGE[1]) return null;
    if (!geometryOk(nodes, rows)) return null;

    assignTypes(rand, nodes, hub.id);
    for (const n of nodes.values()) {
      const jitter = n.hub ? 0 : 1;
      n.x = n.bx + (rand() - 0.5) * 26 * jitter;
      n.y = rowY(n.row, rows) + (rand() - 0.5) * 12 * jitter;
      n.next = [...n.next].sort((a, b) => a - b);
      n.prev = [...n.prev].sort((a, b) => a - b);
      delete n.bx;
    }
    return { rows, hubRow, hubId: hub.id, shortest, longest, nodes: Object.fromEntries([...nodes]) };
  }

  function generateMap(rand = Math.random) {
    for (let i = 0; i < 20000; i++) {
      const m = tryGenerate(rand);
      if (m) return m;
    }
    throw new Error('roguelike map generation failed');
  }

  // ═══════════════════════════════════════════════════════════
  //  STAGE CONDITIONS (pure – no DOM)
  //  1 score   : (level²) × 10,000 points
  //  2 survive : survive 30s ~ 3min
  //  3 pirate  : destroy max(step - 3, 1) pirate ships (pirate stages only,
  //              and every pirate stage has it)
  //  4 level   : reach min(level + 2, 30) (never offered at level 30)
  //  5 gem     : collect `level` gems
  //  6 nopiece : play without I, O or both (a handicap – always "met")
  //  A stage has 1~4 conditions. 1 (or 2) are active from the start, the rest
  //  are added every COND_ADD_INTERVAL seconds. The stage is cleared the
  //  moment every ACTIVE condition is met (pending ones are then skipped).
  //  Targets that depend on the level use the level when the condition is
  //  activated, and progress is counted from that moment.
  // ═══════════════════════════════════════════════════════════
  const COND_SCORE_PER_LEVEL_SQ = 10000;
  const SURVIVE_MIN = 30, SURVIVE_MAX = 180;
  const COND_ADD_INTERVAL = 45;            // seconds between condition additions
  const START_LEVEL_FLOOR = 20;            // min(max(prev - 2, floor, 20), 30)
  const MAX_FLOOR = 12;
  const PIRATE_BOUNTY_BASE = 1500, PIRATE_BOUNTY_PER_FLOOR = 250;
  const NOPIECE_VARIANTS = [
    { pieces: ['I'],      label: '1자(I) 블록' },
    { pieces: ['O'],      label: '정사각형(O) 블록' },
    { pieces: ['I', 'O'], label: '1자(I)·정사각형(O) 블록' },
  ];
  const COND_INFO = {
    score:   { no: 1, icon: '💰', name: '채굴' },
    survive: { no: 2, icon: '⏱', name: '버티기' },
    pirate:  { no: 3, icon: '☠', name: '해적선 격파' },
    level:   { no: 4, icon: '⬆', name: '레벨 도달' },
    gem:     { no: 5, icon: '💎', name: '보석 수집' },
    nopiece: { no: 6, icon: '🚫', name: '블록 봉인' },
  };
  const scoreTargetFor = L => L * L * COND_SCORE_PER_LEVEL_SQ;
  const levelTargetFor = L => Math.min(L + 2, 30);

  const LAPS = 3;                          // maps per run (start map included)
  const LAP_BASE_LEVEL = [1, 10, 20];      // first stage level of each map

  /**
   * Starting level of a stage.
   *   formula   : min(min(max(previous level - 2, 1), play floor, 20), 30)
   *   play floor: floor counted across maps (map 2 starts at floor 10, map 3 at 20)
   *   The first stage of each map always starts at LAP_BASE_LEVEL[lap] and
   *   later stages never go below it.
   */
  function stageStartLevel(prevLevel, floor, lap = 0, firstOfLap = false) {
    const base = LAP_BASE_LEVEL[Math.min(lap, LAP_BASE_LEVEL.length - 1)];
    if (firstOfLap) return base;
    const playFloor = base - 1 + floor;
    const f = Math.min(Math.min(Math.max((prevLevel | 0) - 2, 1), playFloor, START_LEVEL_FLOOR), 30);
    return Math.max(base, f);
  }

  function planStage(type, floor, startLevel, rand = Math.random) {
    const total = Math.max(1, Math.min(4, 1 + Math.floor(floor / 4) + (rand() < 0.5 ? 1 : 0)));
    const goals = ['score', 'survive', 'gem'];
    if (startLevel < 30) goals.push('level');
    const picks = [type === 'pirate' ? 'pirate' : goals[Math.floor(rand() * goals.length)]];
    const pool = shuffle(rand, [...goals, 'nopiece'].filter(k => !picks.includes(k)));
    while (picks.length < total && pool.length) picks.push(pool.shift());
    const startCount = picks.length === 4 ? 2 : 1;
    return picks.map((kind, i) => {
      const c = { kind, at: i < startCount ? 0 : (i - startCount + 1) * COND_ADD_INTERVAL };
      if (kind === 'survive') {
        const t = SURVIVE_MIN + (SURVIVE_MAX - SURVIVE_MIN) * (floor - 1) / (MAX_FLOOR - 1) + (rand() - 0.5) * 30;
        c.seconds = Math.max(SURVIVE_MIN, Math.min(SURVIVE_MAX, Math.round(t / 10) * 10));
      }
      if (kind === 'pirate') c.count = Math.max(floor - 3, 1);
      if (kind === 'nopiece') c.variant = randInt(rand, 0, NOPIECE_VARIANTS.length - 1);
      return c;
    });
  }

  /** Human-readable goal text. `L` = level used for level-based targets (null → formula). */
  function condGoalText(c, L) {
    switch (c.kind) {
      case 'score':   return L ? `${fmt(scoreTargetFor(L))}점 채굴` : '(레벨²) × 10,000점 채굴';
      case 'survive': return `${c.seconds}초 버티기`;
      case 'pirate':  return `해적선 ${c.count}척 격파`;
      case 'level':   return L ? `레벨 ${levelTargetFor(L)} 도달` : '레벨 +2 도달';
      case 'gem':     return L ? `보석 ${L}개 모으기` : '보석 (레벨)개 모으기';
      case 'nopiece': return `${NOPIECE_VARIANTS[c.variant].label} 없이 플레이`;
    }
    return '';
  }

  // ═══════════════════════════════════════════════════════════
  //  RUN STATE & UI
  // ═══════════════════════════════════════════════════════════
  const fmt = n => Math.max(0, Math.floor(n)).toLocaleString('ko-KR');
  const $ = id => document.getElementById(id);

  const Rogue = {
    run: null,
    inStage: false,
    stage: null,
    _built: false,

    // ── Run lifecycle ──
    start() {
      this.pendingStage = null;
      this.run = {
        map: generateMap(),
        points: ROGUE_START_POINTS,
        licenses: Object.fromEntries(LICENSE_TYPES.map(t => [t.id, -1])), // highest grade idx
        currentId: null,       // null = at start hexagon
        path: [],              // visited node ids in order
        earned: 0,
        stagesCleared: 0,
        piratesKilled: 0,
        // "previous play level" for the stage start-level formula (persists across runs)
        lastLevel: Number(localStorage.getItem('tetris_rogue_lastLevel')) || 1,
        inventory: Array(INVENTORY_SLOTS).fill(null),   // items go here later
        lap: 0,                // 0..LAPS-1
        lapStagePlayed: false, // first stage of the current map already played?
        totalMoves: 0,
      };
      this._loadFonts();
      this.inStage = false;
      this.stage = null;
      this.showMap();
    },

    // ═════════════════ SPACESHIP UI ═════════════════
    // Gauge % = 10 + passed stages × 3, capped at 100 (functions come later)
    shipGauge() {
      const passed = this.run ? this.run.totalMoves : 0;
      return Math.min(100, SHIP_GAUGE_BASE + passed * SHIP_GAUGE_PER_STAGE);
    },

    openShip() {
      if (!this.run || this._transitioning || this.inStage || this.pendingStage) return;
      AudioManager.playSFX('button_click');
      this._fitShip();
      this.renderShip();
      $('rg-ship').classList.remove('hidden');
    },

    renderShip() {
      const v = this.shipGauge();
      SHIP_GAUGES.forEach(g => {
        const fill = $(`rg-gauge-${g.id}`), txt = $(`rg-gauge-txt-${g.id}`);
        if (fill) fill.style.width = v + '%';
        if (txt) txt.textContent = v + '%';
      });
    },

    openInventory() {
      AudioManager.playSFX('button_click');
      this._fitInventory();
      this.renderInventory();
      $('rg-inv').classList.remove('hidden');
    },

    renderInventory() {
      const inv = this.run ? this.run.inventory : [];
      $('rg-inv-grid').innerHTML = inv.map((it, i) => it
        ? `<div class="rg-inv-slot has-item" data-slot="${i}" title="${esc(it.name)}" onclick="Rogue.openItemInfo(${i})">
             ${it.icon ? `<img src="${esc(it.icon)}" alt="">` : ''}<span class="rg-inv-name">${esc(it.name)}</span>
             ${it.count > 1 ? `<span class="rg-inv-count">${it.count}</span>` : ''}</div>`
        : `<div class="rg-inv-slot" data-slot="${i}"></div>`).join('');
      const used = inv.filter(Boolean).length;
      $('rg-inv-count').textContent = `${used} / ${INVENTORY_SLOTS}`;
    },

    /** Put an item in the first empty slot. item = { id, name, icon?, count? }. Returns slot index or -1. */
    addItem(item) {
      if (!this.run) return -1;
      if (typeof item === 'string') item = { id: item };
      const base = (item && ITEMS[item.id]) || {};
      const i = this.run.inventory.findIndex(x => !x);
      if (i >= 0) this.run.inventory[i] = { count: 1, ...base, ...item };
      if (!$('rg-inv').classList.contains('hidden')) this.renderInventory();
      return i;
    },

    /** Debug helper: fill the inventory with one of every catalog item. */
    giveAllItems() { Object.keys(ITEMS).forEach(id => this.addItem(id)); },

    // Item description window (item_introduce): image / name / effect / description
    openItemInfo(slot) {
      const it = this.run && this.run.inventory[slot];
      if (!it) return;
      AudioManager.playSFX('button_click');
      const def = ITEMS[it.id] || {};
      const icon = it.icon || def.icon;
      $('rg-intro-img').innerHTML = icon ? `<img src="${esc(icon)}" alt="">` : '';
      $('rg-intro-name').textContent = it.name || def.name || '';
      $('rg-intro-effect').textContent = it.effect || def.effect || '';
      $('rg-intro-desc').textContent = it.desc || def.desc || '';
      this._fitIntro();
      $('rg-intro').classList.remove('hidden');
    },

    // Back one level: item info → inventory → ship UI → map. Returns true if something closed.
    shipBack() {
      if (!$('rg-intro').classList.contains('hidden')) { $('rg-intro').classList.add('hidden'); AudioManager.playSFX('button_click'); return true; }
      if (!$('rg-inv').classList.contains('hidden')) { $('rg-inv').classList.add('hidden'); AudioManager.playSFX('button_click'); return true; }
      if (!$('rg-ship').classList.contains('hidden')) { $('rg-ship').classList.add('hidden'); AudioManager.playSFX('button_click'); return true; }
      return false;
    },

    // Size the ship UI / inventory to the viewport (1em = 16 image px)
    _fitShip() {
      const el = $('rg-ship-panel'); if (!el) return;
      const w = Math.min(window.innerWidth * 0.94, SHIP_UI_W * 1.25, (window.innerHeight - 40) * SHIP_UI_W / SHIP_UI_H);
      el.style.width = w + 'px';
      el.style.height = (w * SHIP_UI_H / SHIP_UI_W) + 'px';
      el.style.fontSize = (w / SHIP_UI_W * 16) + 'px';
    },
    _fitIntro() {
      const el = $('rg-intro-panel'); if (!el) return;
      const w = Math.min(window.innerWidth * 0.9, INTRO_W * 0.8, (window.innerHeight - 90) * INTRO_W / INTRO_H);
      el.style.width = w + 'px';
      el.style.height = (w * INTRO_H / INTRO_W) + 'px';
      el.style.fontSize = (w / INTRO_W * 16) + 'px';
    },
    _fitInventory() {
      const el = $('rg-inv-panel'); if (!el) return;
      const w = Math.min(window.innerWidth * 0.9, INV_W, (window.innerHeight - 40) * INV_W / INV_H);
      el.style.width = w + 'px';
      el.style.height = (w * INV_H / INV_W) + 'px';
      el.style.fontSize = (w / INV_W * 16) + 'px';
    },

    // Ship icon = 2 × the size of a map node (selection button)
    _sizeShipIcon() {
      const node = document.querySelector('#rg-map .rg-node:not(.rg-node--hub)');
      const btn = $('rg-ship-btn');
      if (!node || !btn) return;
      const size = node.getBoundingClientRect().width * 2;
      if (size > 0) btn.style.width = size + 'px';
    },

    // The event/choice fonts are large (Korean) – start loading them early
    _loadFonts() {
      if (this._fontsRequested || !document.fonts) return;
      this._fontsRequested = true;
      ['GameBold', 'GameNormal', 'GameItem'].forEach(f => document.fonts.load(`16px "${f}"`, '가').catch(() => {}));
    },

    abandon() {
      this.pendingStage = null;
      this.inStage = false;
      this.stage = null;
      this.run = null;
      this._closeModals();
    },

    confirmAbandon() {
      if (confirm('탐사를 포기하고 메뉴로 돌아갈까요?')) {
        this.abandon();
        showMenu();
      }
    },

    available() {
      const { map, currentId } = this.run;
      if (currentId === null) return Object.values(map.nodes).filter(n => n.row === 0).map(n => n.id);
      const cur = map.nodes[currentId];
      if (cur.row === map.rows - 1) return ['END'];
      return cur.next.slice();
    },

    // ── Map screen ──
    showMap() {
      this._build();
      switchScreen('rogue-screen');
      this._closeModals();
      this.renderMap();
      this.renderSide();
    },

    renderMap() {
      const { map, path, currentId } = this.run;
      const avail = new Set(this.available());
      const visited = new Set(path);
      const svg = $('rg-edges');
      const nodesEl = $('rg-nodes');
      const pt = id => (id === 'S' ? START_PT : id === 'E' ? END_PT : map.nodes[id]);

      // Edges
      const done = new Set();
      const chain = ['S', ...path];
      for (let i = 1; i < chain.length; i++) done.add(chain[i - 1] + '>' + chain[i]);
      if (this.run.finished) done.add(chain[chain.length - 1] + '>E');
      const curKey = currentId === null ? 'S' : currentId;
      let lines = '';
      const line = (a, b) => {
        const k = a + '>' + b, pa = pt(a), pb = pt(b);
        let cls = 'rg-edge';
        if (done.has(k)) cls += ' done';
        else if (String(a) === String(curKey) && (avail.has(b) || (b === 'E' && avail.has('END')))) cls += ' open';
        lines += `<line class="${cls}" x1="${pa.x.toFixed(1)}" y1="${pa.y.toFixed(1)}" x2="${pb.x.toFixed(1)}" y2="${pb.y.toFixed(1)}"/>`;
      };
      for (const n of Object.values(map.nodes)) {
        if (n.row === 0) line('S', n.id);
        n.next.forEach(m => line(n.id, m));
        if (n.row === map.rows - 1) line(n.id, 'E');
      }
      svg.innerHTML = lines;

      // Nodes
      const pct = (v, total) => (v / total * 100).toFixed(3) + '%';
      let html = '';
      for (const n of Object.values(map.nodes)) {
        const info = n.hub ? NODE_INFO.hub : NODE_INFO[n.type];
        let st = 'locked';
        if (n.id === currentId) st = 'current';
        else if (visited.has(n.id)) st = 'visited';
        else if (avail.has(n.id) && !this.run.finished) st = 'available';
        html += `<button class="rg-node rg-node--${n.type}${n.hub ? ' rg-node--hub' : ''} is-${st}" data-id="${n.id}"
          style="left:${pct(n.x, MAP_W)};top:${pct(n.y, MAP_H)}"
          title="${info.label} — ${info.desc}" ${st === 'available' ? '' : 'tabindex="-1"'}>
          ${n.hub ? `<img class="rg-hub-icon" src="${licenseImg('gem', 2)}" alt="">` : `<span class="rg-node-icon">${info.icon}</span>`}</button>`;
      }
      const endOpen = avail.has('END') && !this.run.finished;
      html += `<button class="rg-end ${endOpen ? 'is-available' : ''} ${this.run.finished ? 'is-done' : ''}"
        style="left:${pct(END_PT.x, MAP_W)};top:${pct(END_PT.y, MAP_H)}" title="도착 지점"></button>`;
      html += `<div class="rg-start-label" style="left:${pct(START_PT.x, MAP_W)};top:${pct(START_PT.y + 34, MAP_H)}">START</div>`;
      html += `<div class="rg-end-label" style="left:${pct(END_PT.x, MAP_W)};top:${pct(END_PT.y - 46, MAP_H)}">GOAL</div>`;
      if (currentId === null) {
        html += `<div class="rg-player" style="left:${pct(START_PT.x, MAP_W)};top:${pct(START_PT.y, MAP_H)}"></div>`;
      }
      nodesEl.innerHTML = html;
      this._sizeShipIcon();
    },

    renderSide() {
      const r = this.run;
      $('rg-points').textContent = fmt(r.points);
      const depth = r.path.length;
      $('rg-progress').textContent = r.finished ? '탐사 완료!' : `${r.lap + 1} / ${LAPS} 바퀴 · ${depth}칸`;
      $('rg-route-info').textContent = `경로 길이 ${r.map.shortest}~${r.map.longest}칸`;
      $('rg-licenses').innerHTML = LICENSE_TYPES.map(t => {
        const g = r.licenses[t.id];
        return `<div class="rg-lic-row ${g < 0 ? 'none' : ''}">
          <img src="${licenseImg(t.id, Math.max(0, g))}" alt="">
          <div><div class="rg-lic-name">${t.name}</div>
          <div class="rg-lic-grade grade-${g < 0 ? 'none' : LICENSE_GRADES[g].id}">${g < 0 ? '미보유' : LICENSE_GRADES[g].name}</div>
          ${g < 0 ? '' : `<div class="rg-lic-effect">${licenseEffectText(t.id, g)}</div>`}</div>
        </div>`;
      }).join('');
    },

    onMapClick(e) {
      if (this.pendingStage) return;   // a node is already chosen
      const end = e.target.closest('.rg-end');
      if (end && end.classList.contains('is-available')) { this.reachGoal(); return; }
      const btn = e.target.closest('.rg-node.is-available');
      if (!btn) return;
      AudioManager.playSFX('button_click');
      this.enterNode(Number(btn.dataset.id));
    },

    enterNode(id) {
      if (this.pendingStage) return;
      const node = this.run.map.nodes[id];
      if (!node || !this.available().includes(id)) return;
      if (node.type === 'event') this.openEvent(node);
      else this.startStage(node);
    },

    // GOAL reached: blackout, then a fresh map from START (3 maps per run)
    reachGoal() {
      if (this._transitioning) return;
      AudioManager.playSFX('button_click');
      if (this.run.lap >= LAPS - 1) { this.finishRun(); return; }
      this._transitioning = true;
      const fade = $('rg-fade');
      const nextLap = this.run.lap + 1;
      $('rg-fade-text').innerHTML = `<b>${nextLap + 1} / ${LAPS}</b><span>새로운 지도 · 시작 레벨 ${LAP_BASE_LEVEL[nextLap]}</span>`;
      fade.classList.remove('hidden');
      void fade.offsetWidth;
      fade.classList.add('on');
      setTimeout(() => {
        const r = this.run;
        r.lap = nextLap;
        r.map = generateMap();
        r.currentId = null;
        r.path = [];
        r.lapStagePlayed = false;
        this.renderMap();
        this.renderSide();
        setTimeout(() => {
          fade.classList.remove('on');
          setTimeout(() => { fade.classList.add('hidden'); this._transitioning = false; }, 700);
        }, 900);
      }, 800);
    },

    completeNode(id) {
      this.run.totalMoves++;
      this.run.path.push(id);
      this.run.currentId = id;
      this.showMap();
    },

    finishRun() {
      this.run.finished = true;
      this.renderMap();
      this.renderSide();
      const owned = LICENSE_TYPES.filter(t => this.run.licenses[t.id] >= 0)
        .map(t => `<img src="${licenseImg(t.id, this.run.licenses[t.id])}" title="${licenseName(t.id, this.run.licenses[t.id])}">`).join('');
      this._showResult('🏁 탐사 완료!', `
        <p>${LAPS}개의 지도를 모두 돌파했다!</p>
        <p>이동한 칸: <b>${this.run.totalMoves}</b></p>
        <p>클리어한 스테이지: <b>${this.run.stagesCleared}</b> · 격추한 해적선: <b>${this.run.piratesKilled}</b></p>
        <p>남은 포인트: <b>${fmt(this.run.points)} P</b></p>
        <div class="rg-result-lics">${owned || '<span class="dim">취득한 자격증 없음</span>'}</div>`,
        '메뉴로', () => { this.abandon(); showMenu(); });
    },

    // ── Stages (tetris) ──
    startStage(node) {
      const floor = node.row + 1;
      const startLevel = stageStartLevel(this.run.lastLevel, floor, this.run.lap, !this.run.lapStagePlayed);
      const plan = planStage(node.type, floor, startLevel);
      this.pendingStage = { node, floor, startLevel, plan };
      this._showBriefing();
    },

    // Pre-game briefing: every condition and when it is added
    _showBriefing() {
      const { node, floor, startLevel, plan } = this.pendingStage;
      const isPirate = node.type === 'pirate';
      $('rg-brief-type').textContent = isPirate ? '☠ 해적선 스테이지' : '⛏ 광산 스테이지';
      $('rg-brief-type').className = 'rg-brief-type ' + (isPirate ? 'pirate' : 'mine');
      $('rg-brief-title').textContent = `${this.run.lap + 1}바퀴 ${floor}층 · 시작 레벨 ${startLevel}`;
      $('rg-brief-meta').textContent = `클리어 조건 ${plan.length}개` +
        (plan.some(c => c.at > 0) ? ` · ${COND_ADD_INTERVAL}초마다 추가` : '');
      $('rg-brief-list').innerHTML = plan.map(c => {
        const info = COND_INFO[c.kind];
        const when = c.at === 0 ? '<span class="when now">시작 시</span>' : `<span class="when">${c.at}초 후 추가</span>`;
        const note = c.at > 0 && ['score', 'level', 'gem'].includes(c.kind) ? '<span class="note">추가될 때의 레벨 기준</span>' : '';
        const hint = c.kind === 'nopiece' ? '<span class="note">봉인 조건 — 다른 조건과 함께 적용</span>' : '';
        return `<li class="rg-brief-item k-${c.kind}">
          <span class="ico">${info.icon}</span>
          <span class="txt"><b>${condGoalText(c, c.at === 0 ? startLevel : null)}</b>${note}${hint}</span>${when}</li>`;
      }).join('');
      // Choice is final: the briefing only shows the clear conditions and the
      // start button — no way back to the map to pick another node.
      $('rg-brief-go').onclick = () => { AudioManager.playSFX('button_click'); this.launchStage(); };
      $('rg-brief').classList.remove('hidden');
    },

    launchStage() {
      const { node, floor, startLevel, plan } = this.pendingStage;
      this.pendingStage = null;
      $('rg-brief').classList.add('hidden');
      const conds = plan.map(c => ({ ...c, state: 'pending' }));
      this.stage = {
        nodeId: node.id, type: node.type, floor, startLevel, conds,
        elapsed: 0, kills: 0,
        bounty: PIRATE_BOUNTY_BASE + floor * PIRATE_BOUNTY_PER_FLOOR,
      };
      const banned = conds.filter(c => c.at === 0 && c.kind === 'nopiece')
        .flatMap(c => NOPIECE_VARIANTS[c.variant].pieces);
      const mods = licenseMods(this.run.licenses);
      this.stage.repairMax = mods.repairUses || 0;
      this.stage.repairLeft = this.stage.repairMax;
      this.run.lapStagePlayed = true;
      this.inStage = true;
      startGame(node.type === 'pirate' ? 'pirate' : 'mine', {
        startLevel,
        rogue: true,
        levelBySkill: true,          // hidden skill coefficient drives the level
        bannedPieces: banned,
        mods,                        // license effects
        rising: true,                // every roguelike stage uses rising-mode rows
        pirateTimeTrigger: 6,        // ships keep coming in a pirate stage
      });
      conds.filter(c => c.at === 0).forEach(c => this._activate(c, true));
      this.updateStagePanel();
    },

    _activate(c, atStart) {
      const st = this.stage;
      c.state = 'active';
      c.level = level;
      switch (c.kind) {
        case 'score':   c.base = score; c.target = scoreTargetFor(level); break;
        case 'survive': c.base = st.elapsed; c.target = c.seconds; break;
        case 'pirate':  c.base = st.kills; c.target = c.count; break;
        case 'gem':     c.base = totalGemsCollected; c.target = level; break;
        case 'level':
          if (level >= 30) { c.state = 'skipped'; break; }   // not offered at level 30
          c.target = levelTargetFor(level); break;
        case 'nopiece':
          if (!atStart) applyBannedPieces(NOPIECE_VARIANTS[c.variant].pieces);
          break;
      }
      if (!atStart) {
        this._banner(c.state === 'skipped'
          ? `${COND_INFO[c.kind].icon} 조건 생략 (이미 레벨 30)`
          : `조건 추가! ${COND_INFO[c.kind].icon} ${condGoalText(c, c.level)}`);
        AudioManager.playSFX('warning');
      }
    },

    // Current value / done flag of an active condition
    _condProgress(c) {
      const st = this.stage;
      switch (c.kind) {
        case 'score':   { const v = Math.max(0, score - c.base); return { v, done: v >= c.target, txt: `${fmt(v)} / ${fmt(c.target)}` }; }
        case 'survive': { const v = st.elapsed - c.base; return { v, done: v >= c.target, txt: `${Math.max(0, c.target - v)}초 남음` }; }
        case 'pirate':  { const v = st.kills - c.base; return { v, done: v >= c.target, txt: `${Math.min(v, c.target)} / ${c.target}척` }; }
        case 'level':   return { v: level, done: level >= c.target, txt: `Lv ${level} / ${c.target}` };
        case 'gem':     { const v = totalGemsCollected - c.base; return { v, done: v >= c.target, txt: `${Math.min(v, c.target)} / ${c.target}개` }; }
        case 'nopiece': return { v: 1, done: true, txt: '봉인 적용 중' };
      }
      return { v: 0, done: false, txt: '' };
    },

    _checkClear() {
      if (!this.inStage) return;
      const active = this.stage.conds.filter(c => c.state === 'active' || c.state === 'done');
      for (const c of active) if (c.state === 'active' && this._condProgress(c).done) c.state = 'done'; // latch
      const live = active.filter(c => c.state !== 'skipped');
      if (live.length && live.every(c => c.state === 'done')) this._finishStage('clear');
      else this.updateStagePanel();
    },

    // Called once per second by tetris.js while a stage is running
    onTick() {
      if (!this.inStage) return;
      const st = this.stage;
      st.elapsed++;
      st.conds.filter(c => c.state === 'pending' && c.at <= st.elapsed).forEach(c => this._activate(c, false));
      this._checkClear();
    },

    updateStagePanel() {
      if (!this.stage) return;
      const st = this.stage;
      const box = $('rogue-conds');
      if (box) {
        box.innerHTML = st.conds.map(c => {
          const info = COND_INFO[c.kind];
          let status = '', cls = c.state;
          if (c.state === 'pending') status = `${Math.max(0, c.at - st.elapsed)}초 후 추가`;
          else if (c.state === 'skipped') status = '생략';
          else status = c.state === 'done' ? '달성 ✓' : this._condProgress(c).txt;
          const goal = condGoalText(c, c.state === 'pending' ? null : c.level);
          return `<div class="rc-row ${cls}"><span class="rc-ico">${info.icon}</span>
            <div class="rc-body"><div class="rc-goal">${goal}</div><div class="rc-status">${status}</div></div></div>`;
        }).join('');
      }
      const rep = $('rogue-repair');
      if (rep) {
        rep.style.display = st.repairMax ? '' : 'none';
        rep.textContent = `🔧 수리 ${st.repairLeft} / ${st.repairMax}`;
      }
      const pts = $('rogue-run-points');
      if (pts) pts.textContent = `${fmt(this.run.points)} P`;
    },

    _banner(text) {
      const el = $('rogue-banner');
      if (!el) return;
      el.textContent = text;
      el.classList.remove('hidden', 'show');
      void el.offsetWidth;
      el.classList.add('show');
      clearTimeout(this._bannerTmr);
      this._bannerTmr = setTimeout(() => el.classList.add('hidden'), 2600);
    },

    _haltGame() {
      isPlaying = false;
      isPaused = false;
      clearInterval(timerInterval);
      if (animFrame) cancelAnimationFrame(animFrame);
      if (gameMode === 'pirate') endPirateShip();
      AudioManager.stopAllBGM();
      $('pause-overlay').classList.add('hidden');
      const b = $('rogue-banner'); if (b) b.classList.add('hidden');
    },

    _rememberLevel() {
      this.run.lastLevel = level;
      try { localStorage.setItem('tetris_rogue_lastLevel', String(level)); } catch (e) {}
    },

    onLinesCleared() { this._checkClear(); },

    // 수리공 license used (called by tetris.js)
    onRepair(left, removed) {
      if (!this.stage) return;
      this.stage.repairLeft = left;
      this._banner(`🔧 우주선 수리! 맨 위 ${removed}줄 제거 · 남은 횟수 ${left}`);
      this.updateStagePanel();
    },

    // Pirate ship result inside a roguelike stage. Kills count toward condition 3;
    // misses fall through to the normal rule (3 misses = failure).
    onPirateResult(killed) {
      if (!this.inStage || this.stage.type !== 'pirate') return false;
      resetPirateTriggers();                      // short breather before the next ship
      if (killed) { this.stage.kills++; this._checkClear(); }
      return false;
    },

    _finishStage(result) {
      this.inStage = false;
      this._haltGame();
      this._rememberLevel();
      const s = this.stage;
      const stageScore = Math.max(0, score);
      const bonus = s.kills * s.bounty;
      const earned = stageScore + bonus;
      this.run.points += earned;
      this.run.earned += earned;
      this.run.stagesCleared++;
      this.run.piratesKilled += s.kills;
      const title = s.type === 'pirate' ? '☠ 해적선 스테이지 클리어!' : '⛏ 채굴 완료!';
      const body = `
        <p>클리어 시간 <b>${s.elapsed}초</b> · 도달 레벨 <b>${level}</b></p>
        <p>스테이지 점수 <b>+${fmt(stageScore)} P</b></p>
        ${bonus ? `<p>현상금 ${s.kills}척 <b>+${fmt(bonus)} P</b></p>` : ''}
        <p class="rg-total">보유 포인트 <b>${fmt(this.run.points)} P</b></p>`;
      this._stageOverlay(title, body, '지도로 돌아가기', () => this.completeNode(s.nodeId));
    },

    onStageFailed() {
      this.inStage = false;
      this._haltGame();
      this._rememberLevel();
      const reason = gameMode === 'pirate' && pirateMissCount >= PIRATE_MAX_MISS
        ? `해적선을 ${PIRATE_MAX_MISS}번 놓쳤다…` : '블록이 천장에 닿았다…';
      this._stageOverlay('탐사 실패', `
        <p>${reason}</p>
        <p>이동한 칸 <b>${this.run.path.length}</b> · 남은 포인트 <b>${fmt(this.run.points)} P</b></p>`,
        '메뉴로', () => { this.abandon(); showMenu(); });
    },

    _stageOverlay(title, body, btnText, onClick) {
      $('rogue-stage-title').textContent = title;
      $('rogue-stage-body').innerHTML = body;
      const btn = $('rogue-stage-btn');
      btn.textContent = btnText;
      btn.onclick = () => {
        AudioManager.playSFX('button_click');
        $('rogue-stage-overlay').classList.add('hidden');
        onClick();
      };
      $('rogue-stage-overlay').classList.remove('hidden');
    },

    // ═════════════════ EVENTS ═════════════════
    openEvent(node) {
      // Event pool – only the license exam for now
      const pool = [EVENTS.exam];
      // The hub (route meeting point) always hosts its fixed event (license exam)
      const ev = node.event && EVENTS[node.event] ? EVENTS[node.event] : pool[Math.floor(Math.random() * pool.length)];
      this.event = { node, def: ev, state: {} };
      const panel = $('rg-event-panel');
      panel.style.backgroundImage = `url(${ev.image})`;
      $('rg-ev-title').textContent = ev.title || '';
      $('rg-ev-sub').textContent = ev.subtitle || '';
      $('rg-ev-body').textContent = ev.body || '';
      panel.classList.remove('text-on');
      $('rg-event').classList.remove('hidden');
      this._fitEventPanel();
      this.renderEvent();
      // Image first, text (title / description / choices) about 1 second later
      clearTimeout(this._evTextTmr);
      this._evTextTmr = setTimeout(() => panel.classList.add('text-on'), EVENT_TEXT_DELAY);
    },

    renderEvent() {
      const { def, state } = this.event;
      $('rg-event-points').textContent = fmt(this.run.points);
      const choices = def.choices(this.run, state);
      const box = $('rg-choice-box');
      box.className = 'rg-choice-box ' + (def.layout || '');
      box.innerHTML = '';
      choices.forEach(ch => box.appendChild(this._choiceButton(ch)));
    },

    /**
     * Choice button. ch = { state:'ok'|'poor'|'locked', title, sub, icon?, wide?, onSelect, reason? }
     */
    _choiceButton(ch) {
      const b = document.createElement('button');
      b.type = 'button';
      b.className = `rg-btn rg-btn--${ch.state}${ch.wide ? ' rg-btn--wide' : ''}`;
      b.style.borderImageSource = `url(${BTN_IMG[ch.state]})`;
      b.innerHTML = `
        ${ch.icon ? `<img class="rg-btn-icon" src="${ch.icon}" alt="">` : ''}
        <span class="rg-btn-text">
          <span class="rg-btn-title${ch.icon ? ' is-item' : ''}">${ch.title}</span>
          ${ch.sub ? `<span class="rg-btn-sub">${ch.sub}</span>` : ''}
        </span>`;
      if (ch.tip) b.title = ch.tip;
      b.addEventListener('click', () => {
        if (!$('rg-event-panel').classList.contains('text-on')) return;   // text not shown yet
        if (ch.state === 'ok') {
          AudioManager.playSFX('button_click');
          ch.onSelect();
        } else {
          b.classList.remove('shake'); void b.offsetWidth; b.classList.add('shake');
          this._toast(ch.reason || (ch.state === 'poor' ? '포인트가 부족합니다' : '조건을 만족하지 않습니다'),
            ch.state === 'poor' ? 'red' : 'gray');
        }
      });
      return b;
    },

    closeEvent() {
      const node = this.event && this.event.node;
      this.event = null;
      $('rg-event').classList.add('hidden');
      if (node) this.completeNode(node.id);
    },

    _fitEventPanel() {
      const panel = $('rg-event-panel');
      if (!panel || $('rg-event').classList.contains('hidden')) return;
      const w = Math.min(window.innerWidth * 0.94, 1024, (window.innerHeight - 90) * (1024 / 572));
      panel.style.width = w + 'px';
      panel.style.height = (w * 572 / 1024) + 'px';
      panel.style.fontSize = (w / 1024 * 16) + 'px';   // 1em = 16 image px
    },

    _toast(msg, color) {
      const t = $('rg-toast');
      t.textContent = msg;
      t.className = 'rg-toast show ' + (color || '');
      clearTimeout(this._toastTmr);
      this._toastTmr = setTimeout(() => { t.className = 'rg-toast'; }, 1600);
    },

    _showAcquire(type, gradeIdx, done) {
      const el = $('rg-acquire');
      el.innerHTML = `<div class="rg-acquire-card">
          <img src="${licenseImg(type, gradeIdx)}" alt="">
          <div class="rg-acquire-title">자격증 취득!</div>
          <div class="rg-acquire-name grade-${LICENSE_GRADES[gradeIdx].id}">${licenseName(type, gradeIdx)}</div>
          <div class="rg-acquire-effect">${licenseEffectText(type, gradeIdx)}</div>
          <div class="rg-acquire-hint">클릭하여 계속</div></div>`;
      el.classList.remove('hidden');
      AudioManager.playSFX('levelup');
      el.onclick = () => { el.classList.add('hidden'); el.onclick = null; done && done(); };
    },

    _showResult(title, body, btnText, onClick) {
      $('rg-result-title').textContent = title;
      $('rg-result-body').innerHTML = body;
      const btn = $('rg-result-btn');
      btn.textContent = btnText;
      btn.onclick = () => { AudioManager.playSFX('button_click'); $('rg-result').classList.add('hidden'); onClick(); };
      $('rg-result').classList.remove('hidden');
    },

    _closeModals() {
      ['rg-event', 'rg-result', 'rg-acquire', 'rg-brief', 'rg-ship', 'rg-inv', 'rg-intro'].forEach(id => { const el = $(id); if (el) el.classList.add('hidden'); });
    },

    // ── DOM construction (once) ──
    _build() {
      if (this._built) return;
      this._built = true;
      const root = $('rogue-screen');
      const pct = (v, total) => (v / total * 100).toFixed(3) + '%';
      root.innerHTML = `
        <div class="rg-layout">
          <aside class="rg-side">
            <div class="rg-side-head">
              <div class="rg-title">🗺️ 로그라이크</div>
              <button class="rg-ship-btn" id="rg-ship-btn" title="우주선" onclick="Rogue.openShip()">
                <img src="${SHIP}spaceship_manu.webp" alt="우주선"></button>
            </div>
            <div class="panel-box"><div class="panel-label">보유 포인트</div>
              <div class="panel-value rg-points"><span id="rg-points">0</span><small> P</small></div></div>
            <div class="panel-box"><div class="panel-label">진행</div>
              <div class="rg-progress" id="rg-progress"></div><div class="rg-route-info" id="rg-route-info"></div></div>
            <div class="panel-box"><div class="panel-label">자격증</div><div class="rg-licenses" id="rg-licenses"></div></div>
            <div class="panel-box rg-legend">
              <div><span class="rg-legend-dot rg-node--event">?</span> 이벤트</div>
              <div><span class="rg-legend-dot rg-node--mine">⛏</span> 광산</div>
              <div><span class="rg-legend-dot rg-node--pirate">☠</span> 해적선</div>
              <div><span class="rg-legend-dot rg-node--hub"><img src="${licenseImg('gem', 2)}" alt=""></span> 자격증</div>
            </div>
            <button class="btn btn-menu rg-giveup" onclick="Rogue.confirmAbandon()">포기하고 메뉴로</button>
          </aside>
          <div class="rg-map" id="rg-map">
            <svg id="rg-edges" viewBox="0 0 ${MAP_W} ${MAP_H}" preserveAspectRatio="none"></svg>
            <div id="rg-nodes"></div>
          </div>
        </div>

        <div id="rg-event" class="rg-modal hidden">
          <div class="rg-event-wrap">
            <div class="rg-event-top">💰 보유 포인트 <b id="rg-event-points">0</b> P</div>
            <div class="rg-event-panel" id="rg-event-panel">
              <div class="rg-ev-title-wrap"><span class="rg-ev-line"></span><h3 class="rg-ev-title" id="rg-ev-title"></h3><span class="rg-ev-line"></span></div>
              <div class="rg-ev-sub" id="rg-ev-sub"></div>
              <p class="rg-ev-body" id="rg-ev-body"></p>
              <div class="rg-choice-box" id="rg-choice-box"></div>
            </div>
          </div>
          <div id="rg-acquire" class="rg-acquire hidden"></div>
        </div>

        <div id="rg-brief" class="rg-modal hidden">
          <div class="rg-brief-card">
            <div class="rg-brief-type" id="rg-brief-type"></div>
            <h2 id="rg-brief-title"></h2>
            <div class="rg-brief-meta" id="rg-brief-meta"></div>
            <ol class="rg-brief-list" id="rg-brief-list"></ol>
            <p class="rg-brief-rule">⬆ 모든 스테이지는 <b>라이징 방식</b> — 아래에서 블록 줄이 올라옵니다<br>
              활성화된 조건을 <b>모두</b> 달성하면 즉시 클리어!<br>
              시간이 지나면 조건이 추가됩니다 · 블록이 천장에 닿으면 탐사 실패</p>
            <div class="rg-brief-btns">
              <button class="btn btn-resume" id="rg-brief-go">출발!</button>
            </div>
          </div>
        </div>

        <div id="rg-result" class="rg-modal hidden">
          <div class="rg-result-card">
            <h2 id="rg-result-title"></h2>
            <div id="rg-result-body"></div>
            <button class="btn btn-resume" id="rg-result-btn"></button>
          </div>
        </div>
        <div id="rg-toast" class="rg-toast"></div>
        <div id="rg-fade" class="rg-fade hidden"><div class="rg-fade-text" id="rg-fade-text"></div></div>

        <div id="rg-ship" class="rg-modal rg-ship-modal hidden">
          <div class="rg-ship-panel" id="rg-ship-panel">
              <div class="rg-gauge" style="left:${pct(444, SHIP_UI_W)};top:${pct(54, SHIP_UI_H)};width:${pct(96, SHIP_UI_W)};height:${pct(31, SHIP_UI_H)}" title="동력로">
                <div class="rg-gauge-fill" id="rg-gauge-reactor"></div></div>
              <div class="rg-gauge-txt" id="rg-gauge-txt-reactor" style="left:${pct(546, SHIP_UI_W)};top:${pct(54, SHIP_UI_H)};width:${pct(70, SHIP_UI_W)};height:${pct(31, SHIP_UI_H)}"></div>
              <div class="rg-gauge" style="left:${pct(65, SHIP_UI_W)};top:${pct(558, SHIP_UI_H)};width:${pct(104, SHIP_UI_W)};height:${pct(35, SHIP_UI_H)}" title="엔진">
                <div class="rg-gauge-fill" id="rg-gauge-engine"></div></div>
              <div class="rg-gauge-txt" id="rg-gauge-txt-engine" style="left:${pct(175, SHIP_UI_W)};top:${pct(558, SHIP_UI_H)};width:${pct(84, SHIP_UI_W)};height:${pct(35, SHIP_UI_H)}"></div>
              <div class="rg-gauge" style="left:${pct(436, SHIP_UI_W)};top:${pct(618, SHIP_UI_H)};width:${pct(101, SHIP_UI_W)};height:${pct(28, SHIP_UI_H)}" title="무기">
                <div class="rg-gauge-fill" id="rg-gauge-weapon"></div></div>
              <div class="rg-gauge-txt" id="rg-gauge-txt-weapon" style="left:${pct(543, SHIP_UI_W)};top:${pct(618, SHIP_UI_H)};width:${pct(84, SHIP_UI_W)};height:${pct(28, SHIP_UI_H)}"></div>
            <button class="rg-inv-btn" id="rg-inv-btn" title="인벤토리" onclick="Rogue.openInventory()">
              <img src="${SHIP}spaceship_inventory.webp" alt="인벤토리"></button>
          </div>
          <button class="btn btn-menu rg-back-btn" onclick="Rogue.shipBack()">← 돌아가기</button>
        </div>

        <div id="rg-inv" class="rg-modal rg-inv-modal hidden">
          <div class="rg-inv-panel" id="rg-inv-panel">
            <div class="rg-inv-grid" id="rg-inv-grid"
              style="left:${pct(INV_INNER[0], INV_W)};top:${pct(INV_INNER[1], INV_H)};width:${pct(INV_INNER[2] - INV_INNER[0], INV_W)};height:${pct(INV_INNER[3] - INV_INNER[1], INV_H)}"></div>
            <div class="rg-inv-count" id="rg-inv-count"></div>
          </div>
          <button class="btn btn-menu rg-back-btn" onclick="Rogue.shipBack()">← 돌아가기</button>
        </div>

        <div id="rg-intro" class="rg-modal rg-intro-modal hidden">
          <div class="rg-intro-panel" id="rg-intro-panel">
            <div class="rg-intro-img" id="rg-intro-img"
              style="left:${pct(INTRO_IMG[0], INTRO_W)};top:${pct(INTRO_IMG[1], INTRO_H)};width:${pct(INTRO_IMG[2] - INTRO_IMG[0], INTRO_W)};height:${pct(INTRO_IMG[3] - INTRO_IMG[1], INTRO_H)}"></div>
            <div class="rg-intro-txt"
              style="left:${pct(INTRO_TXT[0], INTRO_W)};top:${pct(INTRO_TXT[1], INTRO_H)};width:${pct(INTRO_TXT[2] - INTRO_TXT[0], INTRO_W)};height:${pct(INTRO_TXT[3] - INTRO_TXT[1], INTRO_H)}">
              <div class="rg-intro-name" id="rg-intro-name"></div>
              <div class="rg-intro-sep"></div>
              <div class="rg-intro-effect" id="rg-intro-effect"></div>
              <div class="rg-intro-sep"></div>
              <div class="rg-intro-desc" id="rg-intro-desc"></div>
            </div>
          </div>
          <button class="btn btn-menu rg-back-btn" onclick="Rogue.shipBack()">← 돌아가기</button>
        </div>`;
      $('rg-map').addEventListener('click', e => this.onMapClick(e));
      window.addEventListener('resize', () => {
        this._fitEventPanel(); this._fitShip(); this._fitInventory(); this._fitIntro(); this._sizeShipIcon();
      });
      // ESC = back (inventory → ship UI → map)
      document.addEventListener('keydown', e => {
        if (e.key !== 'Escape' && e.code !== 'Escape') return;
        if (!$('rogue-screen').classList.contains('active')) return;
        if (this.shipBack()) { e.preventDefault(); e.stopPropagation(); }
      });
    },
  };

  // ═══════════════════════════════════════════════════════════
  //  EVENT DEFINITIONS
  // ═══════════════════════════════════════════════════════════
  const EVENTS = {
    // 「자격증 시험일」 – take ONE license exam per visit
    exam: {
      id: 'exam',
      image: ASSET + 'event_exam.webp',
      title: '「자격증 시험」',
      subtitle: '「자격증은 언제나 필요하지」',
      body: '아무리 유명무실해진 자격증이라 하더라도 있으면 없는 것보다 훨씬 좋은 법이다. ' +
        '여전히 혜택도 많고, 있기만 해도 편해지는 법이다. 한 번에 여러 개를 따고 싶은 마음도 ' +
        '굴뚝 같지만 뭐, 한 번에 하나만 딸 수 있다고 법이 그러는데 별 수 있나.',
      layout: 'grid-2x2',
      choices(run, state) {
        const list = LICENSE_TYPES.map(t => {
          const owned = run.licenses[t.id];
          if (owned >= LICENSE_GRADES.length - 1) {
            return {
              state: 'locked', icon: licenseImg(t.id, owned),
              title: `${t.name} ${LICENSE_GRADES[owned].name}`,
              sub: '최고 등급 보유 중', reason: '이미 최고 등급 자격증을 가지고 있다',
            };
          }
          const g = owned + 1, grade = LICENSE_GRADES[g];
          const base = { icon: licenseImg(t.id, g), title: licenseName(t.id, g), tip: licenseEffectText(t.id, g) };
          if (state.taken) {
            return { ...base, state: 'locked', sub: '이번 시험은 이미 응시',
              reason: '한 번에 하나 준비하는 게 고작이다' };
          }
          if (run.points < grade.cost) {
            return { ...base, state: 'poor',
              sub: `${fmt(grade.cost)} P · ${fmt(grade.cost - run.points)} P 부족`,
              reason: `포인트가 ${fmt(grade.cost - run.points)} P 부족합니다` };
          }
          return { ...base, state: 'ok', sub: `${fmt(grade.cost)} P 소모`,
            onSelect: () => {
              run.points -= grade.cost;
              run.licenses[t.id] = g;
              state.taken = true;
              Rogue.renderEvent();
              Rogue._showAcquire(t.id, g);
            } };
        });
        list.push(state.taken
          ? { state: 'ok', wide: true, title: '시험장을 나선다', sub: '지도로 돌아간다', onSelect: () => Rogue.closeEvent() }
          : { state: 'ok', wide: true, title: '그냥 돌아간다', sub: '시험을 보지 않고 떠난다', onSelect: () => Rogue.closeEvent() });
        return list;
      },
    },
  };

  // Exposed for debugging / tests
  Rogue._generateMap = generateMap;
  Rogue._routeStats = routeStats;
  Rogue._planStage = planStage;
  Rogue._stageStartLevel = stageStartLevel;
  Rogue._licenseMods = licenseMods;
  Rogue.INVENTORY_SLOTS = INVENTORY_SLOTS;
  Rogue.ITEMS = ITEMS;
  Rogue._condGoalText = condGoalText;
  Rogue.LICENSE_TYPES = LICENSE_TYPES;
  Rogue.LICENSE_GRADES = LICENSE_GRADES;
  Rogue.START_POINTS = ROGUE_START_POINTS;

  global.Rogue = Rogue;
})(typeof window !== 'undefined' ? window : globalThis);
