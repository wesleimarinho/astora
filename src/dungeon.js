export const ROOM_W = 960;
export const ROOM_H = 600;
export const WALL_T = 64;
export const DOOR_W = 84;

export const ENEMY_ROOM_TYPES = [
  { key: 'cellblock', title: 'Cela dos Ratos', enemy: 'rat', floorTint: '#312b27' },
  { key: 'mold_pit', title: 'Poço de Mofo', enemy: 'slime', floorTint: '#263026' },
  { key: 'ossuary', title: 'Ala dos Ossos', enemy: 'skeleton', floorTint: '#2f2a2c' },
  { key: 'belfry', title: 'Torre dos Morcegos', enemy: 'bat', floorTint: '#252430' }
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

function makeObstacles(roomType) {
  if (roomType === 'start' || roomType === 'treasure') return [];
  if (roomType === 'boss') {
    return [
      { x: 210, y: 170, w: 54, h: 54, kind: 'pillar' },
      { x: 696, y: 170, w: 54, h: 54, kind: 'pillar' },
      { x: 210, y: 376, w: 54, h: 54, kind: 'pillar' },
      { x: 696, y: 376, w: 54, h: 54, kind: 'pillar' }
    ];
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
  return patterns[randInt(0, patterns.length - 1)].map((o) => ({ ...o }));
}

export function generateDungeon() {
  const targetCount = randInt(9, 11);
  const rooms = new Map();
  const queue = [{ x: 3, y: 3, dist: 0 }];
  rooms.set(keyOf(3, 3), {
    x: 3,
    y: 3,
    dist: 0,
    type: 'start',
    title: 'Cela Inicial',
    floorTint: '#302a25',
    doors: { N: false, S: false, W: false, E: false },
    cleared: true,
    visited: true,
    obstacles: [],
    spawns: [],
    pickups: []
  });

  while (rooms.size < targetCount) {
    const baseList = Array.from(rooms.values());
    const base = baseList[randInt(0, baseList.length - 1)];
    const dir = DIRS[randInt(0, DIRS.length - 1)];
    const nx = base.x + dir.dx;
    const ny = base.y + dir.dy;
    if (nx < 0 || nx > 6 || ny < 0 || ny > 6) continue;
    const k = keyOf(nx, ny);
    if (rooms.has(k)) continue;

    // Isaac rule: avoid 2x2 loops by limiting neighbor count to 1 when expanding
    let neighborCount = 0;
    for (const d of DIRS) {
      if (rooms.has(keyOf(nx + d.dx, ny + d.dy))) neighborCount++;
    }
    if (neighborCount > 1) continue;

    rooms.set(k, {
      x: nx,
      y: ny,
      dist: Math.abs(nx - 3) + Math.abs(ny - 3),
      type: 'combat',
      title: 'Corredor',
      floorTint: '#2f2925',
      doors: { N: false, S: false, W: false, E: false },
      cleared: false,
      visited: false,
      obstacles: [],
      spawns: [],
      pickups: []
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
  bossRoom.type = 'boss';
  bossRoom.title = 'Sala da Mosca Gigante';
  bossRoom.floorTint = '#352222';
  bossRoom.obstacles = makeObstacles('boss');
  bossRoom.spawns = [{ kind: 'boss_fly', x: ROOM_W / 2, y: ROOM_H / 2 - 40 }];

  // Pick up to 2 treasure rooms (prefer dead-ends not adjacent to start if possible)
  const candidates = nonStart.slice(1).sort((a, b) => {
    const degA = Object.values(a.doors).filter(Boolean).length;
    const degB = Object.values(b.doors).filter(Boolean).length;
    return degA - degB;
  });

  const treasureRooms = candidates.slice(0, Math.min(2, candidates.length));
  const luckyItems = shuffle([
    Math.random() < 0.8 ? 'slingshot' : 'heart',
    Math.random() < 0.75 ? 'lava_bucket' : 'heart'
  ]);

  treasureRooms.forEach((tr, idx) => {
    tr.type = 'treasure';
    tr.title = 'Sala Secreta';
    tr.floorTint = '#363022';
    tr.cleared = true;
    tr.obstacles = [];
    tr.pickups = [{ kind: luckyItems[idx] || 'heart', x: ROOM_W / 2, y: ROOM_H / 2 }];
  });

  // Assign the 4 distinct enemy room types to remaining combat rooms
  const combatRooms = nonStart.filter((r) => r.type === 'combat');
  const shuffledTypes = shuffle(ENEMY_ROOM_TYPES);

  combatRooms.forEach((cr, idx) => {
    const spec = shuffledTypes[idx % shuffledTypes.length];
    cr.roomArchetype = spec.key;
    cr.title = spec.title;
    cr.floorTint = spec.floorTint;
    cr.obstacles = makeObstacles(spec.key);

    const count = randInt(3, 4);
    const spots = [
      { x: 220, y: 170 },
      { x: 740, y: 170 },
      { x: 220, y: 430 },
      { x: 740, y: 430 },
      { x: 480, y: 150 },
      { x: 480, y: 450 }
    ];
    const chosen = shuffle(spots).slice(0, count);
    cr.spawns = chosen.map((p) => ({ kind: spec.enemy, x: p.x, y: p.y }));
  });

  return {
    rooms,
    currentKey: keyOf(3, 3)
  };
}
