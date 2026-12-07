export const ROOM_W = 960;
export const ROOM_H = 600;
export const WALL_T = 64;
export const DOOR_W = 84;
export const TILE_SIZE = 64;

export const ENEMY_ROOM_TYPES = [
  { key: 'cellblock', title: 'Cela dos Ratos', enemy: 'rat', floorTint: '#312b27' },
  { key: 'mold_pit', title: 'Poço de Mofo', enemy: 'slime', floorTint: '#263026' },
  { key: 'ossuary', title: 'Ala dos Ossos', enemy: 'skeleton', floorTint: '#2f2a2c' },
  { key: 'belfry', title: 'Torre dos Morcegos', enemy: 'bat', floorTint: '#252430' },
  { key: 'monkey_cage', title: 'Jaula do Macaco Louco', enemy: 'crazy_monkey', floorTint: '#2e2922' }
];

export const DEEP_ENEMY_ROOM_TYPES = [
  { key: 'spider_nest', title: 'Ninho das Aranhas', enemy: 'spider', support: 'bat', floorTint: '#26202b' },
  { key: 'cult_sanctum', title: 'Altar do Culto', enemy: 'cultist', support: 'skeleton', floorTint: '#2c1f2e' },
  { key: 'warden_hall', title: 'Pátio dos Guardas', enemy: 'warden', support: 'rat', floorTint: '#262930' },
  { key: 'gargoyle_spire', title: 'Galeria das Gárgulas', enemy: 'gargoyle', support: 'cultist', floorTint: '#29292e' },
  { key: 'monkey_den', title: 'Covil do Macaco Louco', enemy: 'crazy_monkey', support: 'bat', floorTint: '#2e2720' }
];

const DIRS = [
  { name: 'N', dx: 0, dy: -1, opp: 'S' },
  { name: 'S', dx: 0, dy: 1, opp: 'N' },
  { name: 'W', dx: -1, dy: 0, opp: 'E' },
  { name: 'E', dx: 1, dy: 0, opp: 'W' }
];

function randInt(min, max) {
  return Math.floor(Math.random() * (max - min + 1)) + min;
}

function shuffle(arr) {
  const copy = [...arr];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

function keyOf(x, y) {
  return `${x},${y}`;
}

function makeObstacles(roomType, floor = 1) {
  if (roomType === 'start' || roomType === 'treasure') return [];
  if (roomType === 'boss') {
    const base = [
      { x: 210, y: 170, w: 54, h: 54, kind: 'pillar' },
      { x: 696, y: 170, w: 54, h: 54, kind: 'pillar' },
      { x: 210, y: 376, w: 54, h: 54, kind: 'pillar' },
      { x: 696, y: 376, w: 54, h: 54, kind: 'pillar' }
    ];
    if (floor >= 2) {
      base.push(
        { x: 453, y: 145, w: 54, h: 46, kind: 'crate' },
        { x: 453, y: 409, w: 54, h: 46, kind: 'crate' }
      );
    }
    return base;
  }
  const patterns = [
    [
      { x: 260, y: 200, w: 56, h: 56, kind: 'crate' },
      { x: 644, y: 344, w: 56, h: 56, kind: 'crate' }
    ],
    [
      { x: 452, y: 190, w: 56, h: 56, kind: 'pillar' },
      { x: 452, y: 354, w: 56, h: 56, kind: 'pillar' }
    ],
    [
      { x: 240, y: 272, w: 56, h: 56, kind: 'crate' },
      { x: 664, y: 272, w: 56, h: 56, kind: 'crate' }
    ],
    []
  ];

  const deepPatterns = [
    [
      { x: 240, y: 175, w: 56, h: 56, kind: 'pillar' },
      { x: 664, y: 175, w: 56, h: 56, kind: 'pillar' },
      { x: 240, y: 369, w: 56, h: 56, kind: 'pillar' },
      { x: 664, y: 369, w: 56, h: 56, kind: 'pillar' },
      { x: 452, y: 272, w: 56, h: 56, kind: 'crate' }
    ],
    [
      { x: 310, y: 190, w: 56, h: 56, kind: 'crate' },
      { x: 310, y: 252, w: 56, h: 56, kind: 'crate' },
      { x: 594, y: 292, w: 56, h: 56, kind: 'crate' },
      { x: 594, y: 354, w: 56, h: 56, kind: 'crate' }
    ],
    [
      { x: 230, y: 272, w: 56, h: 56, kind: 'pillar' },
      { x: 452, y: 170, w: 56, h: 56, kind: 'crate' },
      { x: 452, y: 374, w: 56, h: 56, kind: 'crate' },
      { x: 674, y: 272, w: 56, h: 56, kind: 'pillar' }
    ],
    [
      { x: 280, y: 185, w: 56, h: 56, kind: 'pillar' },
      { x: 624, y: 185, w: 56, h: 56, kind: 'crate' },
      { x: 280, y: 359, w: 56, h: 56, kind: 'crate' },
      { x: 624, y: 359, w: 56, h: 56, kind: 'pillar' }
    ]
  ];

  const pool = floor >= 2 ? deepPatterns : patterns;
  return pool[randInt(0, pool.length - 1)].map((o) => ({ ...o }));
}

export function generateDungeon(floor = 1) {
  const minRooms = Math.min(22, 9 + (floor - 1) * 4);
  const maxRooms = Math.min(26, 11 + (floor - 1) * 5);
  const targetCount = randInt(minRooms, maxRooms);
  const rooms = new Map();
  const queue = [{ x: 3, y: 3, dist: 0 }];
  rooms.set(keyOf(3, 3), {
    x: 3,
    y: 3,
    dist: 0,
    type: 'start',
    title: floor === 1 ? 'Cela Inicial' : `Subsolo ${floor}`,
    floorTint: floor >= 2 ? '#252129' : '#302a25',
    doors: { N: false, S: false, W: false, E: false },
    cleared: true,
    visited: true,
    obstacles: [],
    spawns: [],
    pickups: [],
    trapdoor: null
  });

  let attempts = 0;
  while (rooms.size < targetCount && attempts < 600) {
    attempts++;
    const baseList = Array.from(rooms.values());
    const base = baseList[randInt(0, baseList.length - 1)];
    const dir = DIRS[randInt(0, DIRS.length - 1)];
    const nx = base.x + dir.dx;
    const ny = base.y + dir.dy;
    if (nx < 0 || nx > 6 || ny < 0 || ny > 6) continue;
    const k = keyOf(nx, ny);
    if (rooms.has(k)) continue;

    // Isaac rule: avoid 2x2 loops by limiting neighbor count to 1 when expanding,
    // but allow occasional loops on deeper floors for more complex layouts
    let neighborCount = 0;
    for (const d of DIRS) {
      if (rooms.has(keyOf(nx + d.dx, ny + d.dy))) neighborCount++;
    }
    const allowLoop = floor >= 2 && neighborCount === 2 && Math.random() < 0.22;
    if (neighborCount > 1 && !allowLoop) continue;

    rooms.set(k, {
      x: nx,
      y: ny,
      dist: Math.abs(nx - 3) + Math.abs(ny - 3),
      type: 'combat',
      title: 'Corredor',
      floorTint: floor >= 2 ? '#27222b' : '#2f2925',
      doors: { N: false, S: false, W: false, E: false },
      cleared: false,
      visited: false,
      obstacles: [],
      spawns: [],
      pickups: [],
      trapdoor: null
    });
    queue.push({ x: nx, y: ny, dist: Math.abs(nx - 3) + Math.abs(ny - 3) });
  }

  // Connect adjacent rooms
  for (const room of rooms.values()) {
    for (const d of DIRS) {
      const nb = rooms.get(keyOf(room.x + d.dx, room.y + d.dy));
      if (nb) room.doors[d.name] = true;
    }
  }

  // Pick farthest room as Boss Room
  const nonStart = Array.from(rooms.values()).filter((r) => !(r.x === 3 && r.y === 3));
  nonStart.sort((a, b) => b.dist - a.dist);
  const bossRoom = nonStart[0];
  const bossStages = [
    { kind: 'boss_fly', title: 'Sala da Mosca Gigante', floorTint: '#352222' },
    { kind: 'boss_caterpillar', title: 'Toca da Lagarta Gigante', floorTint: '#242e1e' },
    { kind: 'boss_poop', title: 'Fossa da Merda Gigante', floorTint: '#2d2417' }
  ];
  const bossSpec = bossStages[Math.floor(Math.random() * bossStages.length)];
  bossRoom.type = 'boss';
  bossRoom.title = bossSpec.title;
  bossRoom.floorTint = bossSpec.floorTint;
  bossRoom.obstacles = makeObstacles('boss', floor);
  bossRoom.spawns = [
    { kind: bossSpec.kind, x: ROOM_W / 2, y: ROOM_H / 2 - 40 }
  ];

  // Pick up to 2 treasure rooms (prefer dead-ends not adjacent to start if possible)
  const candidates = nonStart.slice(1).sort((a, b) => {
    const degA = Object.values(a.doors).filter(Boolean).length;
    const degB = Object.values(b.doors).filter(Boolean).length;
    return degA - degB;
  });

  const treasureRooms = candidates.slice(0, Math.min(2, candidates.length));
  const weaponPool = shuffle([
    'slingshot',
    'boleadeira',
    'boomerang',
    'laser',
    'lava_bucket',
    'baby_fly',
    'albino_caterpillar',
    'golden_tamarin'
  ]);
  const luckyItems = shuffle([
    weaponPool[0],
    Math.random() < 0.75 ? weaponPool[1] : Math.random() < 0.65 ? 'max_heart' : 'heart'
  ]);

  treasureRooms.forEach((tr, idx) => {
    tr.type = 'treasure';
    tr.title = 'Sala Secreta';
    tr.floorTint = '#363022';
    tr.cleared = true;
    tr.locked = true;
    tr.obstacles = [];
    tr.pickups = [{ kind: luckyItems[idx] || 'heart', x: ROOM_W / 2, y: ROOM_H / 2 }];
  });

  // Assign enemy room types to remaining combat rooms
  const combatRooms = nonStart.filter((r) => r.type === 'combat');
  const typePool = floor >= 2 ? DEEP_ENEMY_ROOM_TYPES : ENEMY_ROOM_TYPES;
  const shuffledTypes = shuffle(typePool);

  const spots = [
    { x: 200, y: 155 },
    { x: 760, y: 155 },
    { x: 200, y: 445 },
    { x: 760, y: 445 },
    { x: 480, y: 140 },
    { x: 480, y: 460 },
    { x: 175, y: 300 },
    { x: 785, y: 300 }
  ];

  combatRooms.forEach((cr, idx) => {
    const spec = shuffledTypes[idx % shuffledTypes.length];
    cr.roomArchetype = spec.key;
    cr.title = spec.title;
    cr.floorTint = spec.floorTint;
    cr.obstacles = makeObstacles(spec.key, floor);

    const minCount = floor === 1 ? 3 : Math.min(5, 3 + floor - 1);
    const maxCount = floor === 1 ? 4 : Math.min(7, 4 + floor);
    const count = randInt(minCount, maxCount);
    const chosen = shuffle(spots).slice(0, count);
    cr.spawns = chosen.map((p, sIdx) => {
      const kind =
        floor >= 2 && spec.support && sIdx === count - 1 && Math.random() < 0.65
          ? spec.support
          : spec.enemy;
      return { kind, x: p.x, y: p.y };
    });
  });

  // Place 1 key per locked secret room in reachable non-locked rooms
  const reachable = [];
  const seen = new Set([keyOf(3, 3)]);
  const bfs = [rooms.get(keyOf(3, 3))];
  while (bfs.length > 0) {
    const cur = bfs.shift();
    if (cur.type === 'combat') reachable.push(cur);
    for (const d of DIRS) {
      if (!cur.doors[d.name]) continue;
      const nk = keyOf(cur.x + d.dx, cur.y + d.dy);
      if (seen.has(nk)) continue;
      const nb = rooms.get(nk);
      if (!nb || nb.locked) continue;
      seen.add(nk);
      bfs.push(nb);
    }
  }

  const keyHolders = shuffle(reachable);
  const keyCandidates = [
    { x: ROOM_W / 2, y: ROOM_H / 2 },
    { x: ROOM_W / 2, y: ROOM_H / 2 - 90 },
    { x: ROOM_W / 2, y: ROOM_H / 2 + 90 },
    { x: ROOM_W / 2 - 120, y: ROOM_H / 2 },
    { x: ROOM_W / 2 + 120, y: ROOM_H / 2 }
  ];
  const findClearSpot = (room) =>
    keyCandidates.find(
      (pt) =>
        !room.obstacles.some(
          (ob) =>
            pt.x + 20 > ob.x &&
            pt.x - 20 < ob.x + ob.w &&
            pt.y + 20 > ob.y &&
            pt.y - 20 < ob.y + ob.h
        )
    ) || { x: ROOM_W / 2, y: ROOM_H / 2 };

  for (let i = 0; i < treasureRooms.length; i++) {
    const targetRoom = keyHolders[i] || rooms.get(keyOf(3, 3));
    const spot = findClearSpot(targetRoom);
    targetRoom.pickups.push({ kind: 'key', x: spot.x, y: spot.y });
  }

  return {
    floor,
    rooms,
    currentKey: keyOf(3, 3)
  };
}
