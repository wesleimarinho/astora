export function createPlayer(x, y, id = 1) {
  return {
    id,
    label: id === 1 ? 'J1' : 'J2',
    x,
    y,
    vx: 0,
    vy: 0,
    radius: 18,
    hp: 6,
    maxHp: 6,
    speed: 235,
    facing: 'down', // 'down' | 'up' | 'left' | 'right'
    aimX: 0,
    aimY: 1,
    weapon: 'punch', // 'punch' | 'slingshot' | 'boleadeira' | 'boomerang' | 'laser'
    hasSlingshot: false,
    hasBoleadeira: false,
    hasBoomerang: false,
    hasLaser: false,
    weaponCounts: {
      punch: 1,
      slingshot: 0,
      boleadeira: 0,
      boomerang: 0,
      laser: 0
    },
    hasLavaBucket: false,
    hasBabyFly: false,
    hasAlbinoCaterpillar: false,
    hasGoldenTamarin: false,
    keys: 0,
    attackCd: 0,
    attackAnimTimer: 0,
    attackAnimKind: null, // 'punch' | 'slingshot'
    invulnTimer: 0,
    lavaDistAcc: 0,
    animTime: 0,
    moving: false,
    dead: false
  };
}

export function createEnemy(kind, x, y, floor = 1) {
  const specs = {
    rat: { hp: 4, maxHp: 4, speed: 145, radius: 18, flying: false, damage: 1, score: 10 },
    slime: { hp: 6, maxHp: 6, speed: 78, radius: 22, flying: false, damage: 1, score: 15 },
    skeleton: { hp: 7, maxHp: 7, speed: 95, radius: 20, flying: false, damage: 1, score: 20 },
    bat: { hp: 4, maxHp: 4, speed: 132, radius: 18, flying: true, damage: 1, score: 15 },
    crazy_monkey: { hp: 8, maxHp: 8, speed: 145, radius: 19, flying: false, damage: 1, score: 25 },
    spider: { hp: 9, maxHp: 9, speed: 155, radius: 19, flying: false, damage: 1, score: 25 },
    cultist: { hp: 10, maxHp: 10, speed: 78, radius: 20, flying: false, damage: 1, score: 30 },
    warden: { hp: 14, maxHp: 14, speed: 88, radius: 23, flying: false, damage: 1, score: 35 },
    gargoyle: { hp: 13, maxHp: 13, speed: 108, radius: 22, flying: true, damage: 1, score: 35 },
    boss_fly: {
      hp: 96,
      maxHp: 96,
      speed: 108,
      radius: 84,
      flying: true,
      isBoss: true,
      damage: 1,
      name: 'MOSCA GIGANTE',
      score: 150
    },
    boss_caterpillar: {
      hp: 184,
      maxHp: 184,
      speed: 112,
      radius: 80,
      flying: false,
      isBoss: true,
      damage: 1,
      name: 'LAGARTA GIGANTE',
      score: 300
    },
    boss_poop: {
      hp: 270,
      maxHp: 270,
      speed: 96,
      radius: 92,
      flying: false,
      isBoss: true,
      damage: 1,
      name: 'MERDA GIGANTE ENROLADA',
      score: 500
    }
  };
  const base = specs[kind];
  const hpScale = floor > 2 ? 1 + (floor - 2) * 0.22 : 1;
  const scaledHp = Math.round(base.hp * hpScale);
  const s = { ...base, hp: scaledHp, maxHp: scaledHp };
  return {
    kind,
    x,
    y,
    vx: 0,
    vy: 0,
    kbX: 0,
    kbY: 0,
    ...s,
    facingLeft: false,
    anim: 'idle',
    animTime: Math.random() * 2,
    actionTimer: 0.6 + Math.random() * 0.8,
    state: 'chase',
    dashVx: 0,
    dashVy: 0,
    hitFlash: 0,
    lavaTick: 0,
    poisonTimer: 0,
    poisonTick: 0,
    summoned: false
  };
}

export function createProjectile({ x, y, vx, vy, radius, damage, fromPlayer, kind, life = 1.6 }) {
  return { x, y, vx, vy, radius, damage, fromPlayer, kind, life, rot: 0 };
}

export function createLavaPool(x, y) {
  return {
    x,
    y,
    radius: 23,
    life: 2.16,
    maxLife: 2.16,
    phase: Math.random() * Math.PI * 2
  };
}

export function createPoisonPool(x, y) {
  return {
    x,
    y,
    radius: 36,
    life: 6.0,
    maxLife: 6.0,
    phase: Math.random() * Math.PI * 2
  };
}

export function createSummon(kind, x, y, ownerId = 1) {
  const isCaterpillar = kind === 'albino_caterpillar';
  const isTamarin = kind === 'golden_tamarin';
  return {
    kind,
    x,
    y,
    vx: 0,
    vy: 0,
    ownerId,
    radius: isCaterpillar ? 14 : 13,
    speed: isCaterpillar ? 225 : isTamarin ? 245 : 255,
    damage: isTamarin ? 1.5 : 1,
    attackInterval: isTamarin ? 1.15 : 1.0,
    attackCd: 0,
    biteTimer: 0,
    poisonSpawnTimer: 0,
    animTime: Math.random() * 2,
    facingLeft: false
  };
}
