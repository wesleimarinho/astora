export function createPlayer(x, y) {
  return {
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
    weapon: 'punch', // 'punch' | 'slingshot'
    hasSlingshot: false,
    hasLavaBucket: false,
    attackCd: 0,
    attackAnimTimer: 0,
    attackAnimKind: null, // 'punch' | 'slingshot'
    invulnTimer: 0,
    lavaDistAcc: 0,
    animTime: 0,
    moving: false
  };
}

export function createEnemy(kind, x, y) {
  const specs = {
    rat: { hp: 4, maxHp: 4, speed: 145, radius: 18, flying: false, score: 10 },
    slime: { hp: 6, maxHp: 6, speed: 78, radius: 22, flying: false, score: 15 },
    skeleton: { hp: 7, maxHp: 7, speed: 95, radius: 20, flying: false, score: 20 },
    bat: { hp: 4, maxHp: 4, speed: 132, radius: 18, flying: true, score: 15 },
    boss_fly: { hp: 48, maxHp: 48, speed: 108, radius: 42, flying: true, isBoss: true, score: 150 }
  };
  const s = specs[kind];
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
    lavaTick: 0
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
    life: 3.6,
    maxLife: 3.6,
    phase: Math.random() * Math.PI * 2
  };
}
