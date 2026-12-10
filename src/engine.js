import { generateDungeon, ROOM_W, ROOM_H, WALL_T, DOOR_W, TILE_SIZE } from './dungeon.js';
import { createPlayer, createEnemy, createProjectile, createLavaPool, createPoisonPool, createSummon } from './entities.js';
import { renderGame, renderMinimap } from './renderer.js';
import { sfx } from './audio.js';

function clamp(v, min, max) {
  return Math.max(min, Math.min(max, v));
}

function circleRectCollide(cx, cy, r, rect) {
  const nx = clamp(cx, rect.x, rect.x + rect.w);
  const ny = clamp(cy, rect.y, rect.y + rect.h);
  const dx = cx - nx;
  const dy = cy - ny;
  return dx * dx + dy * dy < r * r;
}

function resolveObstacles(entity, obstacles) {
  if (entity.flying) return;
  for (const ob of obstacles) {
    if (!circleRectCollide(entity.x, entity.y, entity.radius, ob)) continue;
    const cx = clamp(entity.x, ob.x, ob.x + ob.w);
    const cy = clamp(entity.y, ob.y, ob.y + ob.h);
    let dx = entity.x - cx;
    let dy = entity.y - cy;
    const d = Math.hypot(dx, dy) || 0.001;
    const overlap = entity.radius - d;
    if (overlap > 0) {
      entity.x += (dx / d) * overlap;
      entity.y += (dy / d) * overlap;
    }
  }
}

const DIR8 = ['e', 'se', 's', 'sw', 'w', 'nw', 'n', 'ne'];
function vectorToDir8(vx, vy) {
  const oct = Math.round(Math.atan2(vy, vx) / (Math.PI / 4));
  return DIR8[((oct % 8) + 8) % 8];
}

function pointToSegmentDist(px, py, x1, y1, x2, y2) {
  const vx = x2 - x1;
  const vy = y2 - y1;
  const lenSq = vx * vx + vy * vy || 1;
  const t = clamp(((px - x1) * vx + (py - y1) * vy) / lenSq, 0, 1);
  return Math.hypot(px - (x1 + t * vx), py - (y1 + t * vy));
}

function rayToRoomBounds(x, y, dx, dy) {
  let tMax = 2000;
  if (dx > 1e-6) tMax = Math.min(tMax, (ROOM_W - WALL_T - x) / dx);
  else if (dx < -1e-6) tMax = Math.min(tMax, (WALL_T - x) / dx);
  if (dy > 1e-6) tMax = Math.min(tMax, (ROOM_H - WALL_T - y) / dy);
  else if (dy < -1e-6) tMax = Math.min(tMax, (WALL_T - y) / dy);
  tMax = Math.max(0, tMax);
  return { x: x + dx * tMax, y: y + dy * tMax };
}

export class GameEngine {
  constructor(canvas, minimapCanvas, sprites, ui) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d');
    this.minimapCanvas = minimapCanvas;
    this.sprites = sprites;
    this.ui = ui;

    this.keys = new Set();
    this.mouse = { down: false, x: ROOM_W / 2, y: ROOM_H / 2 };
    this.touchInput = {
      moveX: 0,
      moveY: 0,
      aimActive: false,
      aimX: 0,
      aimY: 0,
      aimUsingStick: false
    };
    this.running = false;
    this.ended = false;
    this.playerCount = 1;
    this.lastTime = 0;

    this.state = null;
    this._lockToastCooldown = 0;
    this._bindInputs();
  }

  setTouchMove(x, y) {
    this.touchInput.moveX = x;
    this.touchInput.moveY = y;
  }

  setTouchAim(active, x = 0, y = 0, usingStick = false) {
    this.touchInput.aimActive = active;
    this.touchInput.aimX = x;
    this.touchInput.aimY = y;
    this.touchInput.aimUsingStick = usingStick;
  }

  cycleWeapon(playerIdx = 0) {
    if (!this.running || this.ended || !this.state) return;
    const p = this.state.players[playerIdx];
    if (!p || p.dead) return;
    const unlocked = ['punch'];
    if (p.hasSlingshot) unlocked.push('slingshot');
    if (p.hasBoleadeira) unlocked.push('boleadeira');
    if (p.hasBoomerang) unlocked.push('boomerang');
    if (p.hasLaser) unlocked.push('laser');
    if (unlocked.length <= 1) {
      this.ui.showToast(`${this.state.players.length > 1 ? `${p.label}: ` : ''}Você só tem o Soco ainda!`);
      return;
    }
    const nextIdx = (unlocked.indexOf(p.weapon) + 1) % unlocked.length;
    p.weapon = unlocked[nextIdx];
    this._syncHud();
    const names = {
      punch: 'Arma: Soco',
      slingshot: 'Arma: Estilingue',
      boleadeira: 'Arma: Boleadeira',
      boomerang: 'Arma: Bumerangue',
      laser: 'Arma: Laser'
    };
    const prefix = this.state.players.length > 1 ? `${p.label} • ` : '';
    this.ui.showToast(prefix + names[p.weapon]);
  }

  _hasP1AimKey() {
    return (
      this.keys.has('KeyI') ||
      this.keys.has('KeyJ') ||
      this.keys.has('KeyK') ||
      this.keys.has('KeyL')
    );
  }

  _hasP2AimKey() {
    return (
      this.keys.has('Numpad8') ||
      this.keys.has('Numpad2') ||
      this.keys.has('Numpad4') ||
      this.keys.has('Numpad6') ||
      this.keys.has('Digit8') ||
      this.keys.has('Digit2') ||
      this.keys.has('Digit4') ||
      this.keys.has('Digit6')
    );
  }

  _bindInputs() {
    const preventScrollCodes = new Set([
      'ArrowUp',
      'ArrowDown',
      'ArrowLeft',
      'ArrowRight',
      'Numpad2',
      'Numpad4',
      'Numpad6',
      'Numpad8'
    ]);

    window.addEventListener('keydown', (e) => {
      const code = e.code;
      if (this.running && !this.ended && preventScrollCodes.has(code)) {
        e.preventDefault();
      }
      this.keys.add(code);
      if (code === 'KeyQ' && this.running && !this.ended) {
        this.cycleWeapon(0);
      }
      if (
        (code === 'Numpad5' || code === 'Digit5' || code === 'Numpad0' || code === 'Digit0') &&
        this.running &&
        !this.ended &&
        this.state?.players.length > 1
      ) {
        this.cycleWeapon(1);
      }
      if (code === 'KeyR' && (this.running || this.ended)) {
        this.startNewRun(this.playerCount);
      }
    });

    window.addEventListener('keyup', (e) => {
      this.keys.delete(e.code);
    });

    this.canvas.addEventListener('pointermove', (e) => {
      if (e.pointerType === 'touch') return;
      const rect = this.canvas.getBoundingClientRect();
      this.mouse.x = ((e.clientX - rect.left) / rect.width) * ROOM_W;
      this.mouse.y = ((e.clientY - rect.top) / rect.height) * ROOM_H;
    });

    this.canvas.addEventListener('pointerdown', (e) => {
      if (e.pointerType === 'touch') return;
      if (e.button === 0) {
        const rect = this.canvas.getBoundingClientRect();
        this.mouse.x = ((e.clientX - rect.left) / rect.width) * ROOM_W;
        this.mouse.y = ((e.clientY - rect.top) / rect.height) * ROOM_H;
        this.mouse.down = true;
      }
    });
    window.addEventListener('contextmenu', (e) => {
      e.preventDefault();
    });
    window.addEventListener('pointerup', (e) => {
      if (e.pointerType === 'touch') return;
      if (e.button === 0) this.mouse.down = false;
    });
    window.addEventListener('pointercancel', (e) => {
      if (e.pointerType === 'touch') return;
      this.mouse.down = false;
    });
  }

  startNewRun(playerCount = this.playerCount) {
    const count = playerCount === 2 ? 2 : 1;
    this.playerCount = count;

    const floor = 1;
    const dungeon = generateDungeon(floor);
    for (const r of dungeon.rooms.values()) {
      r._allRooms = dungeon.rooms;
    }
    const startRoom = dungeon.rooms.get(dungeon.currentKey);

    const players =
      count === 2
        ? [
            createPlayer(ROOM_W / 2 - 26, ROOM_H / 2, 1),
            createPlayer(ROOM_W / 2 + 26, ROOM_H / 2, 2)
          ]
        : [createPlayer(ROOM_W / 2, ROOM_H / 2, 1)];

    this.state = {
      floor,
      dungeon,
      room: startRoom,
      player: players[0],
      players,
      playerCount: count,
      keys: 0,
      enemies: [],
      summons: [],
      projectiles: [],
      lasers: [],
      lavaPools: [],
      poisonPools: [],
      particles: [],
      floatTexts: [],
      shake: 0,
      kills: 0,
      roomsCleared: 0,
      pickupLog: []
    };

    this.running = true;
    this.ended = false;
    this.mouse.down = false;
    this.setTouchMove(0, 0);
    this.setTouchAim(false, 0, 0, false);
    this.ui.hideOverlays();
    this.ui.showHud();
    this._syncHud();
    renderMinimap(this.minimapCanvas, dungeon);
  }

  _nextFloor() {
    this.state.floor += 1;
    const floor = this.state.floor;
    const dungeon = generateDungeon(floor);
    for (const r of dungeon.rooms.values()) {
      r._allRooms = dungeon.rooms;
    }
    const startRoom = dungeon.rooms.get(dungeon.currentKey);

    this.state.dungeon = dungeon;
    this.state.room = startRoom;
    this.state.enemies = [];
    this.state.projectiles = [];
    this.state.lasers = [];
    this.state.lavaPools = [];
    this.state.poisonPools = [];
    this.state.particles = [];
    this.state.floatTexts = [];

    const players = this.state.players;
    if (players.length === 2) {
      players[0].x = ROOM_W / 2 - 26;
      players[0].y = ROOM_H / 2;
      players[1].x = ROOM_W / 2 + 26;
      players[1].y = ROOM_H / 2;
    } else {
      players[0].x = ROOM_W / 2;
      players[0].y = ROOM_H / 2;
    }

    for (const p of players) {
      if (p.dead) {
        p.dead = false;
        p.hp = Math.max(2, Math.ceil(p.maxHp / 2));
        p.invulnTimer = 1.2;
      }
    }
    this._repositionSummons();

    sfx.descend();
    this.ui.showToast(`Fase ${floor} — Masmorra mais profunda e perigosa!`);
    this._syncHud();
    renderMinimap(this.minimapCanvas, dungeon);
  }

  startLoop() {
    this.lastTime = performance.now();
    const tick = (now) => {
      const dt = Math.min(0.05, (now - this.lastTime) / 1000);
      this.lastTime = now;
      if (this.running && !this.ended && this.state) {
        this.update(dt);
        renderGame(this.ctx, this.state, this.sprites);
      }
      requestAnimationFrame(tick);
    };
    requestAnimationFrame(tick);
  }

  _minDistToPlayers(x, y, players) {
    let minD = Infinity;
    for (const p of players) {
      if (p.dead) continue;
      const d = Math.hypot(x - p.x, y - p.y);
      if (d < minD) minD = d;
    }
    return minD === Infinity ? 0 : minD;
  }

  _findSafeSpawnPos(room, enemy, players, placed, minDist) {
    if (this._minDistToPlayers(enemy.x, enemy.y, players) >= minDist) {
      return { x: enemy.x, y: enemy.y };
    }
    const pad = WALL_T + enemy.radius + 14;
    const candidates = [];
    for (let x = pad; x <= ROOM_W - pad; x += TILE_SIZE) {
      for (let y = pad; y <= ROOM_H - pad; y += TILE_SIZE) {
        const distPlayer = this._minDistToPlayers(x, y, players);
        if (distPlayer < minDist) continue;
        if (!enemy.flying && room.obstacles.some((ob) => circleRectCollide(x, y, enemy.radius + 4, ob))) {
          continue;
        }
        const tooCloseToOther = placed.some((o) => Math.hypot(x - o.x, y - o.y) < enemy.radius + o.radius + 12);
        candidates.push({ x, y, distPlayer, tooCloseToOther });
      }
    }
    const clean = candidates.filter((c) => !c.tooCloseToOther);
    const pool = clean.length > 0 ? clean : candidates;
    if (pool.length === 0) return { x: enemy.x, y: enemy.y };
    pool.sort((a, b) => b.distPlayer - a.distPlayer);
    const top = pool.slice(0, Math.min(6, pool.length));
    return top[Math.floor(Math.random() * top.length)];
  }

  _enterRoom(dir, triggerPlayer = this.state.player) {
    const { dungeon, players } = this.state;
    const cur = this.state.room;
    const offsets = { N: [0, -1], S: [0, 1], W: [-1, 0], E: [1, 0] };
    const [dx, dy] = offsets[dir];
    const nextKey = `${cur.x + dx},${cur.y + dy}`;
    const nextRoom = dungeon.rooms.get(nextKey);
    if (!nextRoom) return false;

    if (nextRoom.locked) {
      if (this.state.keys > 0) {
        this.state.keys -= 1;
        nextRoom.locked = false;
        sfx.door();
        this.ui.showToast('Sala Secreta destrancada! (-1 Chave)');
        this._addFloatText(triggerPlayer.x, triggerPlayer.y - triggerPlayer.radius - 8, '-1 Chave', '#ffd56b');
      } else {
        if (this._lockToastCooldown <= 0) {
          this.ui.showToast('Sala Secreta trancada! Encontre uma chave.');
          this._lockToastCooldown = 1.6;
        }
        return false;
      }
    }

    dungeon.currentKey = nextKey;
    nextRoom.visited = true;
    this.state.room = nextRoom;
    this.state.projectiles = [];
    this.state.lasers = [];
    this.state.lavaPools = [];
    this.state.poisonPools = [];
    this.state.particles = [];
    this.state.enemies = [];

    const isCoop = players.length > 1;
    players.forEach((p, idx) => {
      const spread = isCoop ? (idx === 0 ? -20 : 20) : 0;
      if (dir === 'N') {
        p.x = ROOM_W / 2 + spread;
        p.y = ROOM_H - WALL_T - 34;
      } else if (dir === 'S') {
        p.x = ROOM_W / 2 + spread;
        p.y = WALL_T + 34;
      } else if (dir === 'W') {
        p.x = ROOM_W - WALL_T - 34;
        p.y = ROOM_H / 2 + spread;
      } else {
        p.x = WALL_T + 34;
        p.y = ROOM_H / 2 + spread;
      }
    });

    if (!nextRoom.cleared && nextRoom.spawns.length > 0) {
      const minSpawnDist = TILE_SIZE * 2 + players[0].radius + 24;
      const placed = [];
      for (const s of nextRoom.spawns) {
        const enemy = createEnemy(s.kind, s.x, s.y, this.state.floor);
        if (isCoop) {
          enemy.hp = Math.round(enemy.hp * 1.35);
          enemy.maxHp = enemy.hp;
        }
        const safe = this._findSafeSpawnPos(nextRoom, enemy, players, placed, minSpawnDist);
        enemy.x = safe.x;
        enemy.y = safe.y;
        placed.push(enemy);
      }
      this.state.enemies = placed;
      if (nextRoom.type === 'boss') {
        sfx.bossRoar();
      }
    }

    this._repositionSummons();
    this._syncHud();
    renderMinimap(this.minimapCanvas, dungeon);
    return true;
  }

  _spawnParticles(x, y, color, count = 6) {
    for (let i = 0; i < count; i++) {
      const a = Math.random() * Math.PI * 2;
      const sp = 40 + Math.random() * 110;
      this.state.particles.push({
        x,
        y,
        vx: Math.cos(a) * sp,
        vy: Math.sin(a) * sp,
        size: 2.5 + Math.random() * 3,
        color,
        life: 0.25 + Math.random() * 0.2,
        maxLife: 0.45
      });
    }
  }

  _repositionSummons() {
    if (!this.state?.summons) return;
    const seen = new Map();
    for (const s of this.state.summons) {
      const owner = this.state.players.find((p) => p.id === s.ownerId && !p.dead) || this.state.players[0];
      if (!owner) continue;
      const key = `${s.ownerId}:${s.kind}`;
      const idx = seen.get(key) || 0;
      seen.set(key, idx + 1);
      const baseX = s.kind === 'albino_caterpillar' ? 18 : s.kind === 'golden_tamarin' ? -20 : -18;
      const baseY = s.kind === 'albino_caterpillar' ? 18 : s.kind === 'golden_tamarin' ? 18 : -24;
      const spreadAngle = idx * 2.1;
      const spreadDist = idx === 0 ? 0 : 18 + Math.floor((idx - 1) / 3) * 12;
      const offsetX = baseX + Math.cos(spreadAngle) * spreadDist;
      const offsetY = baseY + Math.sin(spreadAngle) * spreadDist;
      s.x = clamp(owner.x + offsetX, WALL_T + s.radius, ROOM_W - WALL_T - s.radius);
      s.y = clamp(owner.y + offsetY, WALL_T + s.radius, ROOM_H - WALL_T - s.radius);
      s.vx = 0;
      s.vy = 0;
      s.trailDistAcc = 0;
    }
  }

  _updateSummons(dt) {
    const summons = this.state.summons;
    if (!summons || summons.length === 0) return;
    const { players, enemies, poisonPools, projectiles } = this.state;
    const seen = new Map();

    for (const s of summons) {
      s.animTime += dt;
      s.attackCd = Math.max(0, s.attackCd - dt);
      s.biteTimer = Math.max(0, s.biteTimer - dt);

      const key = `${s.ownerId}:${s.kind}`;
      const sameKindIdx = seen.get(key) || 0;
      seen.set(key, sameKindIdx + 1);

      const owner = players.find((p) => p.id === s.ownerId && !p.dead) || players.find((p) => !p.dead) || players[0];

      if (s.kind === 'albino_caterpillar') {
        if (owner) {
          const prevX = s.x;
          const prevY = s.y;
          const formAngle = sameKindIdx * 2.1;
          const formDist = sameKindIdx === 0 ? 0 : 22 + Math.floor((sameKindIdx - 1) / 3) * 14;
          const targetX = owner.x + Math.cos(formAngle) * formDist;
          const targetY = owner.y + Math.sin(formAngle) * formDist;
          const dx = targetX - s.x;
          const dy = targetY - s.y;
          const dist = Math.hypot(dx, dy);
          if (dist > 28) {
            const followSpd = Math.min(s.speed, (dist - 18) * 5.2);
            s.vx = (dx / dist) * followSpd;
            s.vy = (dy / dist) * followSpd;
            s.facingLeft = dx < 0;
          } else {
            s.vx = 0;
            s.vy = 0;
          }
          s.x = clamp(s.x + s.vx * dt, WALL_T + s.radius, ROOM_W - WALL_T - s.radius);
          s.y = clamp(s.y + s.vy * dt, WALL_T + s.radius, ROOM_H - WALL_T - s.radius);

          s.poisonSpawnTimer = (s.poisonSpawnTimer || 0) + dt;
          if (s.poisonSpawnTimer >= 1.5) {
            s.poisonSpawnTimer -= 1.5;
            poisonPools.push(createPoisonPool(s.x, s.y));
          }
        }
        continue;
      }

      if (s.kind === 'golden_tamarin') {
        const aliveEnemies = enemies.filter((e) => e.hp > 0);
        if (aliveEnemies.length > 0) {
          let target = aliveEnemies[0];
          let bestDist = Infinity;
          for (const e of aliveEnemies) {
            const d = Math.hypot(e.x - s.x, e.y - s.y);
            if (d < bestDist) {
              bestDist = d;
              target = e;
            }
          }

          const dx = target.x - s.x;
          const dy = target.y - s.y;
          const dist = Math.hypot(dx, dy) || 1;
          const nx = dx / dist;
          const ny = dy / dist;
          s.facingLeft = dx < 0;

          if (dist > 220) {
            s.vx = nx * s.speed;
            s.vy = ny * s.speed;
          } else if (dist < 110) {
            s.vx = -nx * (s.speed * 0.85);
            s.vy = -ny * (s.speed * 0.85);
          } else {
            const strafe = Math.sin(s.animTime * 3.5);
            s.vx = -ny * 75 * strafe;
            s.vy = nx * 75 * strafe;
          }

          if (dist <= 380 && s.attackCd <= 0) {
            s.attackCd = s.attackInterval;
            s.biteTimer = 0.22;
            projectiles.push(
              createProjectile({
                x: s.x,
                y: s.y,
                vx: nx * 390,
                vy: ny * 390,
                radius: 7,
                damage: s.damage,
                fromPlayer: true,
                kind: 'coconut',
                life: 1.4
              })
            );
            this._spawnParticles(s.x, s.y, '#d99b26', 3);
          }
        } else if (owner) {
          const phase = s.animTime * 2.4 + sameKindIdx * 1.9;
          const hopX = owner.x - 24 + Math.cos(phase) * (14 + sameKindIdx * 6);
          const hopY = owner.y + 16 + Math.sin(s.animTime * 3.2 + sameKindIdx * 1.7) * (8 + sameKindIdx * 4);
          const dx = hopX - s.x;
          const dy = hopY - s.y;
          const dist = Math.hypot(dx, dy);
          if (dist > 4) {
            const followSpd = Math.min(s.speed * 1.1, dist * 5.2);
            s.vx = (dx / dist) * followSpd;
            s.vy = (dy / dist) * followSpd;
            s.facingLeft = dx < 0;
          } else {
            s.vx = 0;
            s.vy = 0;
          }
        }

        s.x = clamp(s.x + s.vx * dt, WALL_T + s.radius, ROOM_W - WALL_T - s.radius);
        s.y = clamp(s.y + s.vy * dt, WALL_T + s.radius, ROOM_H - WALL_T - s.radius);
        continue;
      }

      const aliveEnemies = enemies.filter((e) => e.hp > 0);

      if (aliveEnemies.length > 0) {
        let target = aliveEnemies[0];
        let bestDist = Infinity;
        for (const e of aliveEnemies) {
          const d = Math.hypot(e.x - s.x, e.y - s.y);
          if (d < bestDist) {
            bestDist = d;
            target = e;
          }
        }

        const dx = target.x - s.x;
        const dy = target.y - s.y;
        const dist = Math.hypot(dx, dy) || 1;
        const nx = dx / dist;
        const ny = dy / dist;
        s.facingLeft = dx < 0;

        const attackRange = target.radius + s.radius + 8;
        if (dist > attackRange - 4) {
          s.vx = nx * s.speed;
          s.vy = ny * s.speed;
        } else {
          // Orbit/buzz tightly around the target while attacking
          const buzzAng = s.animTime * 5;
          s.vx = -ny * 90 + Math.cos(buzzAng) * 35;
          s.vy = nx * 90 + Math.sin(buzzAng) * 35;
        }

        if (dist <= attackRange && s.attackCd <= 0) {
          s.attackCd = s.attackInterval;
          s.biteTimer = 0.22;
          this._damageEnemy(target, s.damage, nx * 95, ny * 95);
          this._spawnParticles(target.x, target.y, '#a9e34b', 5);
        }
      } else if (owner) {
        // Follow owner smoothly with a gentle buzzing offset
        const phase = s.animTime * 2.6 + sameKindIdx * 1.9;
        const hoverX = owner.x + Math.cos(phase) * (24 + sameKindIdx * 6);
        const hoverY = owner.y - 26 + Math.sin(s.animTime * 3.4 + sameKindIdx * 1.7) * (10 + sameKindIdx * 4);
        const dx = hoverX - s.x;
        const dy = hoverY - s.y;
        const dist = Math.hypot(dx, dy);
        if (dist > 4) {
          const followSpd = Math.min(s.speed * 1.15, dist * 5.5);
          s.vx = (dx / dist) * followSpd;
          s.vy = (dy / dist) * followSpd;
          s.facingLeft = dx < 0;
        } else {
          s.vx = 0;
          s.vy = 0;
        }
      }

      s.x = clamp(s.x + s.vx * dt, WALL_T + s.radius, ROOM_W - WALL_T - s.radius);
      s.y = clamp(s.y + s.vy * dt, WALL_T + s.radius, ROOM_H - WALL_T - s.radius);
    }
  }

  _addFloatText(x, y, text, color = '#fff') {
    this.state.floatTexts.push({ x, y, text, color, life: 0.75, maxLife: 0.75 });
  }

  _damageEnemy(enemy, dmg, kbX = 0, kbY = 0) {
    enemy.hp -= dmg;
    enemy.hitFlash = 0.12;
    enemy.kbX += kbX;
    enemy.kbY += kbY;
    sfx.hit();
    this._addFloatText(enemy.x, enemy.y - enemy.radius, `-${Number(dmg.toFixed(1))}`, '#ffd56b');
    this._spawnParticles(enemy.x, enemy.y, '#e2453c', 5);
  }

  _reviveFallenPlayers(hpAmount = 2) {
    let revived = false;
    for (const p of this.state.players) {
      if (p.dead) {
        p.dead = false;
        p.hp = Math.min(p.maxHp, hpAmount);
        p.invulnTimer = 1.25;
        revived = true;
        this._spawnParticles(p.x, p.y, '#8ce99a', 14);
        this._addFloatText(p.x, p.y - p.radius - 10, `${p.label} Revivido!`, '#8ce99a');
      }
    }
    if (revived) this._syncHud();
  }

  _getNearestAlivePlayer(x, y) {
    let best = null;
    let bestDist = Infinity;
    for (const p of this.state.players) {
      if (p.dead) continue;
      const d = Math.hypot(p.x - x, p.y - y);
      if (d < bestDist) {
        bestDist = d;
        best = p;
      }
    }
    return best || this.state.players[0];
  }

  _damagePlayer(p, dmg) {
    if (!p || p.dead || p.invulnTimer > 0) return;
    p.hp = Math.max(0, p.hp - dmg);
    p.invulnTimer = 0.95;
    this.state.shake = 10;
    sfx.hurt();
    this._spawnParticles(p.x, p.y, '#e2453c', 8);

    if (p.hp <= 0) {
      p.dead = true;
      const allDead = this.state.players.every((pl) => pl.dead);
      this._syncHud();
      if (allDead) {
        this.ended = true;
        const title = this.state.players.length > 1 ? 'VOCÊS CAÍRAM NA PRISÃO' : 'VOCÊ CAIU NA PRISÃO';
        this.ui.showEnd(
          title,
          `Fase: ${this.state.floor} | Inimigos derrotados: ${this.state.kills} | Salas limpas: ${this.state.roomsCleared}`,
          false
        );
      } else {
        this.ui.showToast(`${p.label} caiu! Limpe a sala para revivê-lo!`);
      }
      return;
    }

    this._syncHud();
  }

  _getPlayerMoveInput(p) {
    let mx = p.id === 1 ? this.touchInput.moveX : 0;
    let my = p.id === 1 ? this.touchInput.moveY : 0;
    if (p.id === 1) {
      if (this.keys.has('KeyW')) my -= 1;
      if (this.keys.has('KeyS')) my += 1;
      if (this.keys.has('KeyA')) mx -= 1;
      if (this.keys.has('KeyD')) mx += 1;
    } else {
      if (this.keys.has('ArrowUp')) my -= 1;
      if (this.keys.has('ArrowDown')) my += 1;
      if (this.keys.has('ArrowLeft')) mx -= 1;
      if (this.keys.has('ArrowRight')) mx += 1;
    }
    return { mx, my };
  }

  _getPlayerAimInput(p) {
    let ax = 0;
    let ay = 0;
    if (p.id === 1) {
      if (this.keys.has('KeyI')) ay -= 1;
      if (this.keys.has('KeyK')) ay += 1;
      if (this.keys.has('KeyJ')) ax -= 1;
      if (this.keys.has('KeyL')) ax += 1;
    } else {
      if (this.keys.has('Numpad8') || this.keys.has('Digit8')) ay -= 1;
      if (this.keys.has('Numpad2') || this.keys.has('Digit2')) ay += 1;
      if (this.keys.has('Numpad4') || this.keys.has('Digit4')) ax -= 1;
      if (this.keys.has('Numpad6') || this.keys.has('Digit6')) ax += 1;
    }

    if (ax !== 0 || ay !== 0) {
      const d = Math.hypot(ax, ay) || 1;
      return { wantsAttack: true, ax: ax / d, ay: ay / d };
    }

    if (p.id === 1 && this.touchInput.aimActive) {
      if (this.touchInput.aimUsingStick) {
        return { wantsAttack: true, ax: this.touchInput.aimX, ay: this.touchInput.aimY };
      }
      return { wantsAttack: true, ax: p.aimX, ay: p.aimY };
    }

    if (p.id === 1 && this.mouse.down) {
      const dx = this.mouse.x - p.x;
      const dy = this.mouse.y - p.y;
      const d = Math.hypot(dx, dy) || 1;
      return { wantsAttack: true, ax: dx / d, ay: dy / d };
    }

    return { wantsAttack: false, ax: 0, ay: 0 };
  }

  _performPlayerAttack(p, ax, ay, enemies, projectiles) {
    p.aimX = ax;
    p.aimY = ay;
    const weaponMult = (kind) => {
      const count = p.weaponCounts?.[kind] || 1;
      return 1 + Math.max(0, count - 1) * 0.5;
    };
    if (p.weapon === 'boleadeira' && p.hasBoleadeira) {
      p.attackCd = 0.72;
      p.attackAnimTimer = 0.24;
      p.attackAnimKind = 'slingshot';
      sfx.slingshot();
      const baseAng = Math.atan2(ay, ax);
      for (let k = -1; k <= 1; k++) {
        const a = baseAng + k * 0.22;
        projectiles.push(
          createProjectile({
            x: p.x + Math.cos(a) * 18,
            y: p.y + Math.sin(a) * 18,
            vx: Math.cos(a) * 500,
            vy: Math.sin(a) * 500,
            radius: 7,
            damage: 2 * weaponMult('boleadeira'),
            fromPlayer: true,
            kind: 'pebble',
            life: 1.05
          })
        );
      }
    } else if (p.weapon === 'boomerang' && p.hasBoomerang) {
      p.attackCd = 0.52;
      p.attackAnimTimer = 0.24;
      p.attackAnimKind = 'slingshot';
      sfx.boomerang();
      const b = createProjectile({
        x: p.x + ax * 20,
        y: p.y + ay * 20,
        vx: ax * 540,
        vy: ay * 540,
        radius: 13,
        damage: 2 * weaponMult('boomerang'),
        fromPlayer: true,
        kind: 'boomerang',
        life: 3.2
      });
      b.ownerId = p.id;
      b.outTimer = 0.42;
      b.returning = false;
      b.hitEnemies = new Set();
      projectiles.push(b);
    } else if (p.weapon === 'laser' && p.hasLaser) {
      p.attackCd = 0.34;
      p.attackAnimTimer = 0.2;
      p.attackAnimKind = 'slingshot';
      sfx.laser();
      const x1 = p.x + ax * 18;
      const y1 = p.y + ay * 18;
      const end = rayToRoomBounds(x1, y1, ax, ay);
      this.state.lasers.push({ x1, y1, x2: end.x, y2: end.y, life: 0.16, maxLife: 0.16 });
      const laserDmg = 1.5 * weaponMult('laser');
      for (const e of enemies) {
        if (e.hp > 0 && pointToSegmentDist(e.x, e.y, x1, y1, end.x, end.y) <= e.radius + 8) {
          this._damageEnemy(e, laserDmg, ax * 90, ay * 90);
          this._spawnParticles(e.x, e.y, '#ff4d6d', 4);
        }
      }
    } else if (p.weapon === 'slingshot' && p.hasSlingshot) {
      p.attackCd = 0.28;
      p.attackAnimTimer = 0.22;
      p.attackAnimKind = 'slingshot';
      sfx.slingshot();
      projectiles.push(
        createProjectile({
          x: p.x + ax * 18,
          y: p.y + ay * 18,
          vx: ax * 520,
          vy: ay * 520,
          radius: 7,
          damage: 2 * weaponMult('slingshot'),
          fromPlayer: true,
          kind: 'pebble',
          life: 1.15
        })
      );
    } else {
      p.attackCd = 0.32;
      p.attackAnimTimer = 0.22;
      p.attackAnimKind = 'punch';
      sfx.punch();
      const hitX = p.x + ax * 42;
      const hitY = p.y + ay * 42;
      for (const e of enemies) {
        if (Math.hypot(e.x - hitX, e.y - hitY) <= e.radius + 38) {
          this._damageEnemy(e, 2, ax * 260, ay * 260);
        }
      }
    }
  }

  _updatePlayer(p, dt, room, enemies, projectiles, lavaPools) {
    if (p.dead) {
      p.moving = false;
      p.attackAnimTimer = Math.max(0, p.attackAnimTimer - dt);
      return false;
    }

    let { mx, my } = this._getPlayerMoveInput(p);
    const moveLen = Math.hypot(mx, my);
    if (moveLen > 0.01) {
      if (moveLen > 1) {
        mx /= moveLen;
        my /= moveLen;
      }
      const normX = mx / (moveLen > 1 ? 1 : moveLen);
      const normY = my / (moveLen > 1 ? 1 : moveLen);
      p.moving = true;
      if (Math.abs(mx) > Math.abs(my)) p.facing = mx < 0 ? 'left' : 'right';
      else p.facing = my < 0 ? 'up' : 'down';

      const manualAimActive =
        p.id === 1
          ? this.touchInput.aimActive || this.mouse.down || this._hasP1AimKey()
          : this._hasP2AimKey();
      if (!manualAimActive) {
        p.aimX = normX;
        p.aimY = normY;
      }
    } else {
      p.moving = false;
    }

    const prevX = p.x;
    const prevY = p.y;
    p.x += mx * p.speed * dt;
    p.y += my * p.speed * dt;

    if (p.hasLavaBucket) {
      p.lavaDistAcc += Math.hypot(p.x - prevX, p.y - prevY);
      if (p.lavaDistAcc >= 28) {
        p.lavaDistAcc = 0;
        lavaPools.push(createLavaPool(prevX, prevY));
      }
    }

    const canExit = room.cleared && enemies.length === 0;
    if (canExit) {
      const halfDoor = DOOR_W / 2 + 4;
      const triggerDist = WALL_T + p.radius + 3;
      if (room.doors.N && my < 0 && p.y <= triggerDist && Math.abs(p.x - ROOM_W / 2) < halfDoor) {
        if (this._enterRoom('N', p)) return true;
      }
      if (room.doors.S && my > 0 && p.y >= ROOM_H - triggerDist && Math.abs(p.x - ROOM_W / 2) < halfDoor) {
        if (this._enterRoom('S', p)) return true;
      }
      if (room.doors.W && mx < 0 && p.x <= triggerDist && Math.abs(p.y - ROOM_H / 2) < halfDoor) {
        if (this._enterRoom('W', p)) return true;
      }
      if (room.doors.E && mx > 0 && p.x >= ROOM_W - triggerDist && Math.abs(p.y - ROOM_H / 2) < halfDoor) {
        if (this._enterRoom('E', p)) return true;
      }
    }

    p.x = clamp(p.x, WALL_T + p.radius, ROOM_W - WALL_T - p.radius);
    p.y = clamp(p.y, WALL_T + p.radius, ROOM_H - WALL_T - p.radius);
    resolveObstacles(p, room.obstacles);

    p.animTime += dt;
    p.attackCd = Math.max(0, p.attackCd - dt);
    p.attackAnimTimer = Math.max(0, p.attackAnimTimer - dt);
    p.invulnTimer = Math.max(0, p.invulnTimer - dt);

    const { wantsAttack, ax, ay } = this._getPlayerAimInput(p);
    if (wantsAttack && p.attackCd <= 0) {
      this._performPlayerAttack(p, ax, ay, enemies, projectiles);
    }

    return false;
  }

  update(dt) {
    const { players, room, enemies, projectiles, lavaPools, poisonPools, particles, floatTexts } = this.state;
    this.state.shake = Math.max(0, this.state.shake - dt * 28);
    this._lockToastCooldown = Math.max(0, this._lockToastCooldown - dt);

    // 1 & 2. Update all players (movement, doors, attacks)
    for (const p of players) {
      if (this._updatePlayer(p, dt, room, enemies, projectiles, lavaPools)) {
        return;
      }
    }

    // 3. Trapdoor check (descend to next floor)
    if (room.trapdoor) {
      room.trapdoor.cooldown = Math.max(0, room.trapdoor.cooldown - dt);
      if (room.trapdoor.cooldown <= 0) {
        const stepped = players.some(
          (p) =>
            !p.dead &&
            Math.hypot(p.x - room.trapdoor.x, p.y - room.trapdoor.y) < p.radius + room.trapdoor.radius - 8
        );
        if (stepped) {
          this._nextFloor();
          return;
        }
      }
    }

    // 4. Pickups
    for (let i = room.pickups.length - 1; i >= 0; i--) {
      const pk = room.pickups[i];
      const picker = players.find((p) => !p.dead && Math.hypot(p.x - pk.x, p.y - pk.y) < p.radius + 24);
      if (!picker) continue;

      sfx.pickup();
      (this.state.pickupLog ||= []).push({
        kind: pk.kind,
        floor: this.state.floor,
        room: room.title || null,
        by: players.length > 1 ? picker.label || null : null
      });
      if (pk.kind === 'slingshot') {
        for (const p of players) {
          p.hasSlingshot = true;
          p.weaponCounts = p.weaponCounts || {};
          p.weaponCounts.slingshot = (p.weaponCounts.slingshot || 0) + 1;
          if (p === picker || p.weapon === 'punch') p.weapon = 'slingshot';
        }
        const count = picker.weaponCounts.slingshot;
        this.ui.showToast(
          count > 1
            ? `ESTILINGUE (${count})! +50% de dano!`
            : players.length > 1
              ? 'Vocês acharam um ESTILINGUE! (Q / 5 para trocar)'
              : 'Você achou um ESTILINGUE! (Q para trocar)'
        );
      } else if (pk.kind === 'boleadeira') {
        for (const p of players) {
          p.hasBoleadeira = true;
          p.weaponCounts = p.weaponCounts || {};
          p.weaponCounts.boleadeira = (p.weaponCounts.boleadeira || 0) + 1;
          if (p === picker || p.weapon === 'punch' || p.weapon === 'slingshot') p.weapon = 'boleadeira';
        }
        const count = picker.weaponCounts.boleadeira;
        this.ui.showToast(
          count > 1
            ? `BOLEADEIRA (${count})! +50% de dano!`
            : players.length > 1
              ? 'Vocês acharam a BOLEADEIRA! Atira 3 pedras! (Q / 5)'
              : 'Você achou a BOLEADEIRA! Atira 3 pedras! (Q para trocar)'
        );
      } else if (pk.kind === 'boomerang') {
        for (const p of players) {
          p.hasBoomerang = true;
          p.weaponCounts = p.weaponCounts || {};
          p.weaponCounts.boomerang = (p.weaponCounts.boomerang || 0) + 1;
          if (p === picker || p.weapon === 'punch' || p.weapon === 'slingshot') p.weapon = 'boomerang';
        }
        const count = picker.weaponCounts.boomerang;
        this.ui.showToast(
          count > 1
            ? `BUMERANGUE (${count})! +50% de dano!`
            : players.length > 1
              ? 'Vocês acharam o BUMERANGUE! Ele vai e volta! (Q / 5)'
              : 'Você achou o BUMERANGUE! Ele vai e volta! (Q para trocar)'
        );
      } else if (pk.kind === 'laser') {
        for (const p of players) {
          p.hasLaser = true;
          p.weaponCounts = p.weaponCounts || {};
          p.weaponCounts.laser = (p.weaponCounts.laser || 0) + 1;
          if (p === picker || p.weapon === 'punch' || p.weapon === 'slingshot') p.weapon = 'laser';
        }
        const count = picker.weaponCounts.laser;
        this.ui.showToast(
          count > 1
            ? `LASER (${count})! +50% de dano!`
            : players.length > 1
              ? 'Vocês acharam o LASER! Atravessa tudo! (Q / 5)'
              : 'Você achou o LASER! Atravessa tudo! (Q para trocar)'
        );
      } else if (pk.kind === 'lava_bucket') {
        for (const p of players) {
          p.hasLavaBucket = true;
        }
        this.ui.showToast('Vocês acharam o BALDE DE LAVA! Deixe rastro de fogo!');
      } else if (pk.kind === 'baby_fly') {
        for (const p of players) {
          p.hasBabyFly = true;
          const count = this.state.summons.filter((s) => s.kind === 'baby_fly' && s.ownerId === p.id).length;
          const angle = count * 2.1;
          const offset = count === 0 ? 0 : 18;
          this.state.summons.push(
            createSummon('baby_fly', p.x + Math.cos(angle) * offset, p.y - 24 + Math.sin(angle) * offset, p.id)
          );
        }
        this.ui.showToast(
          players.length > 1
            ? 'Vocês acharam a MOSCA FILHOTE! Ela segue vocês e ataca inimigos!'
            : 'Você achou a MOSCA FILHOTE! Ela te segue e ataca inimigos!'
        );
      } else if (pk.kind === 'albino_caterpillar') {
        for (const p of players) {
          p.hasAlbinoCaterpillar = true;
          const count = this.state.summons.filter((s) => s.kind === 'albino_caterpillar' && s.ownerId === p.id).length;
          const angle = count * 2.1;
          const offset = count === 0 ? 0 : 18;
          this.state.summons.push(
            createSummon(
              'albino_caterpillar',
              p.x + 18 + Math.cos(angle) * offset,
              p.y + 18 + Math.sin(angle) * offset,
              p.id
            )
          );
        }
        this.ui.showToast(
          players.length > 1
            ? 'Vocês acharam a LAGARTA ALBINA! Ela segue vocês e solta poças de veneno!'
            : 'Você achou a LAGARTA ALBINA! Ela te segue e solta poças de veneno!'
        );
      } else if (pk.kind === 'golden_tamarin') {
        for (const p of players) {
          p.hasGoldenTamarin = true;
          const count = this.state.summons.filter((s) => s.kind === 'golden_tamarin' && s.ownerId === p.id).length;
          const angle = count * 2.1;
          const offset = count === 0 ? 0 : 18;
          this.state.summons.push(
            createSummon(
              'golden_tamarin',
              p.x - 20 + Math.cos(angle) * offset,
              p.y + 18 + Math.sin(angle) * offset,
              p.id
            )
          );
        }
        this.ui.showToast(
          players.length > 1
            ? 'Vocês acharam o MICO-LEÃO-DOURADO! Ele lança coquinhos nos inimigos!'
            : 'Você achou o MICO-LEÃO-DOURADO! Ele lança coquinhos nos inimigos!'
        );
      } else if (pk.kind === 'max_heart') {
        picker.maxHp += 1;
        picker.hp = Math.min(picker.maxHp, picker.hp + 2);
        this.ui.showToast(`${players.length > 1 ? `${picker.label}: ` : ''}+1 Coração Máximo!`);
      } else if (pk.kind === 'heart') {
        const injuredOther = players.find((p) => p !== picker && !p.dead && p.hp < p.maxHp);
        const deadOther = players.find((p) => p !== picker && p.dead);
        if (picker.hp < picker.maxHp) {
          picker.hp = Math.min(picker.maxHp, picker.hp + 2);
          this.ui.showToast(`${players.length > 1 ? `${picker.label}: ` : ''}+2 Corações!`);
        } else if (deadOther) {
          this._reviveFallenPlayers(2);
          this.ui.showToast(`${deadOther.label} foi revivido pelo coração!`);
        } else if (injuredOther) {
          injuredOther.hp = Math.min(injuredOther.maxHp, injuredOther.hp + 2);
          this.ui.showToast(`${injuredOther.label}: +2 Corações!`);
        } else {
          picker.hp = Math.min(picker.maxHp, picker.hp + 2);
          this.ui.showToast('+2 Corações!');
        }
      } else if (pk.kind === 'key') {
        this.state.keys += 1;
        this.ui.showToast('Você achou uma CHAVE! Use em uma porta dourada!');
        this._addFloatText(picker.x, picker.y - picker.radius - 8, '+1 Chave', '#ffd56b');
      }
      room.pickups.splice(i, 1);
      this._syncHud();
    }

    // 4. Lava pools update & damage
    for (let i = lavaPools.length - 1; i >= 0; i--) {
      const pool = lavaPools[i];
      pool.life -= dt;
      pool.phase += dt;
      if (pool.life <= 0) {
        lavaPools.splice(i, 1);
        continue;
      }
      for (const e of enemies) {
        if (e.lavaTick <= 0 && Math.hypot(e.x - pool.x, e.y - pool.y) < e.radius + pool.radius * 0.85) {
          e.lavaTick = 0.35;
          this._damageEnemy(e, 0.8, 0, 0);
          this._spawnParticles(e.x, e.y, '#ff922b', 3);
        }
      }
    }

    // 4.1. Poison pools update & status application
    for (let i = poisonPools.length - 1; i >= 0; i--) {
      const pool = poisonPools[i];
      pool.life -= dt;
      pool.phase += dt;
      if (pool.life <= 0) {
        poisonPools.splice(i, 1);
        continue;
      }
      for (const e of enemies) {
        if (Math.hypot(e.x - pool.x, e.y - pool.y) < e.radius + pool.radius * 0.85) {
          if (e.poisonTimer <= 0) {
            e.poisonTick = 0;
          }
          e.poisonTimer = 5.0;
        }
      }
    }

    // 4.5. Summons update (before enemies so lethal hits resolve this frame)
    this._updateSummons(dt);

    // 5. Enemies update
    for (let i = enemies.length - 1; i >= 0; i--) {
      const e = enemies[i];
      e.animTime += dt;
      e.hitFlash = Math.max(0, e.hitFlash - dt);
      e.lavaTick = Math.max(0, e.lavaTick - dt);
      if (e.poisonTimer > 0) {
        e.poisonTimer = Math.max(0, e.poisonTimer - dt);
        e.poisonTick -= dt;
        if (e.poisonTick <= 0) {
          e.poisonTick = 1.0;
          this._damageEnemy(e, 1, 0, 0);
          this._spawnParticles(e.x, e.y, '#69db7c', 4);
        }
      }

      if (e.hp <= 0) {
        this._spawnParticles(e.x, e.y, '#d9480f', e.isBoss ? 22 : 10);
        this.state.kills++;
        if (e.isBoss) {
          enemies.splice(i, 1);
          room.cleared = true;
          this.state.roomsCleared++;
          sfx.door();
          this._reviveFallenPlayers(2);
          if (this.state.floor >= 3) {
            this._syncHud();
            this.ended = true;
            const title = this.state.players.length > 1 ? 'VOCÊS ESCAPARAM DA PRISÃO!' : 'VOCÊ ESCAPOU DA PRISÃO!';
            this.ui.showEnd(
              title,
              `Fase: ${this.state.floor} | Inimigos derrotados: ${this.state.kills} | Salas limpas: ${this.state.roomsCleared}`,
              true
            );
            return;
          }
          room.trapdoor = {
            x: ROOM_W / 2,
            y: ROOM_H / 2,
            radius: 28,
            cooldown: 0.75
          };
          this._spawnParticles(ROOM_W / 2, ROOM_H / 2, '#9b59b6', 18);
          this.ui.showToast('Chefe derrotado! Entre no buraco no chão para descer!');
          this._syncHud();
          continue;
        }
        enemies.splice(i, 1);
        continue;
      }

      const target = this._getNearestAlivePlayer(e.x, e.y);
      const dx = target.x - e.x;
      const dy = target.y - e.y;
      const dist = Math.hypot(dx, dy) || 1;
      const nx = dx / dist;
      const ny = dy / dist;
      e.facingLeft = dx < 0;

      e.actionTimer -= dt;
      if (e.kind === 'rat') {
        e.anim = 'move';
        const burst = Math.sin(e.animTime * 6) > -0.3 ? 1.15 : 0.35;
        e.vx = nx * e.speed * burst;
        e.vy = ny * e.speed * burst;
      } else if (e.kind === 'slime') {
        e.anim = 'move';
        e.vx = nx * e.speed;
        e.vy = ny * e.speed;
        if (e.actionTimer <= 0) {
          e.actionTimer = 2.1;
          e.anim = 'attack';
          projectiles.push(
            createProjectile({
              x: e.x,
              y: e.y,
              vx: nx * 240,
              vy: ny * 240,
              radius: 8,
              damage: 1,
              fromPlayer: false,
              kind: 'mold_spit'
            })
          );
        }
      } else if (e.kind === 'skeleton') {
        e.anim = 'move';
        const factor = dist > 200 ? 1 : dist < 130 ? -0.7 : 0.1;
        e.vx = nx * e.speed * factor;
        e.vy = ny * e.speed * factor;
        if (e.actionTimer <= 0) {
          e.actionTimer = 1.85;
          e.anim = 'attack';
          projectiles.push(
            createProjectile({
              x: e.x,
              y: e.y,
              vx: nx * 290,
              vy: ny * 290,
              radius: 8,
              damage: 1,
              fromPlayer: false,
              kind: 'bone'
            })
          );
        }
      } else if (e.kind === 'bat') {
        e.anim = 'move';
        const perpX = -ny;
        const perpY = nx;
        const wave = Math.sin(e.animTime * 7) * 70;
        e.vx = nx * e.speed + perpX * wave;
        e.vy = ny * e.speed + perpY * wave;
      } else if (e.kind === 'spider') {
        e.anim = 'move';
        if (e.state === 'dash') {
          e.vx = e.dashVx;
          e.vy = e.dashVy;
          if (e.actionTimer <= 0) {
            e.state = 'chase';
            e.actionTimer = 1.2 + Math.random() * 0.6;
          }
        } else {
          const perpX = -ny;
          const perpY = nx;
          const zigzag = Math.sin(e.animTime * 9) * 85;
          e.vx = nx * e.speed + perpX * zigzag;
          e.vy = ny * e.speed + perpY * zigzag;
          if (e.actionTimer <= 0 && dist < 240) {
            e.state = 'dash';
            e.dashVx = nx * 320;
            e.dashVy = ny * 320;
            e.actionTimer = 0.28;
          }
        }
      } else if (e.kind === 'cultist') {
        e.anim = 'move';
        const factor = dist > 230 ? 1 : dist < 150 ? -0.75 : 0.1;
        e.vx = nx * e.speed * factor;
        e.vy = ny * e.speed * factor;
        if (e.actionTimer <= 0) {
          e.actionTimer = 2.0;
          e.anim = 'attack';
          const baseAng = Math.atan2(dy, dx);
          for (let k = -1; k <= 1; k++) {
            const a = baseAng + k * 0.26;
            projectiles.push(
              createProjectile({
                x: e.x,
                y: e.y,
                vx: Math.cos(a) * 265,
                vy: Math.sin(a) * 265,
                radius: 8,
                damage: e.damage,
                fromPlayer: false,
                kind: 'curse_orb',
                life: 1.9
              })
            );
          }
        }
      } else if (e.kind === 'warden') {
        e.anim = 'move';
        if (e.state === 'dash') {
          e.vx = e.dashVx;
          e.vy = e.dashVy;
          if (e.actionTimer <= 0) {
            e.state = 'chase';
            e.actionTimer = 1.8;
          }
        } else {
          e.vx = nx * e.speed;
          e.vy = ny * e.speed;
          if (e.actionTimer <= 0 && dist < 260) {
            e.state = 'dash';
            e.dashVx = nx * 310;
            e.dashVy = ny * 310;
            e.actionTimer = 0.45;
          }
        }
      } else if (e.kind === 'crazy_monkey') {
        if (e.state === 'dash') {
          e.anim = 'attack';
          e.vx = e.dashVx;
          e.vy = e.dashVy;
          if (e.actionTimer <= 0) {
            e.state = 'chase';
            e.actionTimer = 1.1 + Math.random() * 0.6;
          }
        } else {
          e.anim = 'move';
          const perpX = -ny;
          const perpY = nx;
          const zigzag = Math.sin(e.animTime * 11) * 90;
          e.vx = nx * e.speed + perpX * zigzag;
          e.vy = ny * e.speed + perpY * zigzag;
          if (e.actionTimer <= 0 && dist < 240) {
            e.state = 'dash';
            e.dashVx = nx * 335;
            e.dashVy = ny * 335;
            e.actionTimer = 0.26;
          }
        }
      } else if (e.kind === 'gargoyle') {
        e.anim = 'move';
        const perpX = -ny;
        const perpY = nx;
        const sway = Math.sin(e.animTime * 4) * 55;
        e.vx = nx * e.speed + perpX * sway;
        e.vy = ny * e.speed + perpY * sway;
        if (e.actionTimer <= 0) {
          e.actionTimer = 1.9;
          e.anim = 'attack';
          projectiles.push(
            createProjectile({
              x: e.x,
              y: e.y,
              vx: nx * 310,
              vy: ny * 310,
              radius: 9,
              damage: e.damage,
              fromPlayer: false,
              kind: 'stone_shard',
              life: 1.7
            })
          );
        }
      } else if (e.kind === 'boss_fly') {
        if (e.state === 'chase') {
          e.anim = 'fly';
          e.vx = nx * e.speed;
          e.vy = ny * e.speed;
          if (e.actionTimer <= 0) {
            if (Math.random() < 0.55) {
              e.state = 'spit';
              e.anim = 'spit';
              e.actionTimer = 0.5;
              const baseAng = Math.atan2(dy, dx);
              for (let k = -2; k <= 2; k++) {
                const a = baseAng + k * 0.25;
                projectiles.push(
                  createProjectile({
                    x: e.x,
                    y: e.y,
                    vx: Math.cos(a) * 260,
                    vy: Math.sin(a) * 260,
                    radius: 10,
                    damage: 1,
                    fromPlayer: false,
                    kind: 'boss_spit',
                    life: 2.2
                  })
                );
              }
            } else {
              e.state = 'dash';
              e.anim = 'dash';
              e.dashVx = nx * 360;
              e.dashVy = ny * 360;
              e.actionTimer = 0.65;
            }
          }
        } else if (e.state === 'spit') {
          e.vx *= 0.85;
          e.vy *= 0.85;
          if (e.actionTimer <= 0) {
            e.state = 'chase';
            e.actionTimer = 1.6;
          }
        } else if (e.state === 'dash') {
          e.vx = e.dashVx;
          e.vy = e.dashVy;
          if (e.actionTimer <= 0) {
            e.state = 'chase';
            e.actionTimer = 1.5;
          }
        }
      } else if (e.kind === 'boss_caterpillar') {
        if (!e.summoned && e.hp <= e.maxHp * 0.5) {
          e.summoned = true;
          enemies.push(createEnemy('spider', e.x - 45, e.y + 20, this.state.floor));
          enemies.push(createEnemy('rat', e.x + 45, e.y + 20, this.state.floor));
          this._spawnParticles(e.x, e.y, '#74c655', 16);
        }
        if (e.state === 'chase') {
          e.anim = 'move';
          const perpX = -ny;
          const perpY = nx;
          const slither = Math.sin(e.animTime * 6) * 65;
          e.vx = nx * e.speed + perpX * slither;
          e.vy = ny * e.speed + perpY * slither;
          if (e.actionTimer <= 0) {
            const roll = Math.random();
            if (roll < 0.45) {
              e.state = 'spit';
              e.anim = 'attack';
              e.actionTimer = 0.5;
              const baseAng = Math.atan2(dy, dx);
              for (let k = -2; k <= 2; k++) {
                const a = baseAng + k * 0.24;
                projectiles.push(
                  createProjectile({
                    x: e.x,
                    y: e.y,
                    vx: Math.cos(a) * 285,
                    vy: Math.sin(a) * 285,
                    radius: 10,
                    damage: e.damage,
                    fromPlayer: false,
                    kind: 'boss_spit',
                    life: 2.1
                  })
                );
              }
            } else if (roll < 0.72) {
              e.state = 'spit';
              e.anim = 'attack';
              e.actionTimer = 0.55;
              const ringCount = 8;
              for (let k = 0; k < ringCount; k++) {
                const a = (Math.PI * 2 * k) / ringCount + e.animTime;
                projectiles.push(
                  createProjectile({
                    x: e.x,
                    y: e.y,
                    vx: Math.cos(a) * 235,
                    vy: Math.sin(a) * 235,
                    radius: 9,
                    damage: e.damage,
                    fromPlayer: false,
                    kind: 'mold_spit',
                    life: 2.1
                  })
                );
              }
            } else {
              e.state = 'dash';
              e.anim = 'dash';
              e.dashVx = nx * 365;
              e.dashVy = ny * 365;
              e.actionTimer = 0.65;
            }
          }
        } else if (e.state === 'spit') {
          e.vx *= 0.85;
          e.vy *= 0.85;
          if (e.actionTimer <= 0) {
            e.state = 'chase';
            e.actionTimer = 1.35;
          }
        } else if (e.state === 'dash') {
          e.vx = e.dashVx;
          e.vy = e.dashVy;
          if (e.actionTimer <= 0) {
            e.state = 'chase';
            e.actionTimer = 1.25;
          }
        }
      } else if (e.kind === 'boss_poop') {
        if (!e.summoned && e.hp <= e.maxHp * 0.5) {
          e.summoned = true;
          enemies.push(createEnemy('bat', e.x - 50, e.y + 18, this.state.floor));
          enemies.push(createEnemy('rat', e.x + 50, e.y + 18, this.state.floor));
          this._spawnParticles(e.x, e.y, '#7a5228', 18);
          this._spawnParticles(e.x, e.y, '#84a92c', 12);
          sfx.bossRoar();
        }
        if (e.state === 'chase') {
          e.anim = 'move';
          const wobble = Math.sin(e.animTime * 5) * 28;
          e.vx = nx * e.speed - ny * wobble;
          e.vy = ny * e.speed + nx * wobble;
          if (e.actionTimer <= 0) {
            const roll = Math.random();
            if (roll < 0.4) {
              e.state = 'spit';
              e.anim = 'attack';
              e.actionTimer = 0.52;
              const baseAng = Math.atan2(dy, dx);
              for (let k = -2; k <= 2; k++) {
                const a = baseAng + k * 0.22;
                const spd = 275 + (k % 2 === 0 ? 25 : 0);
                projectiles.push(
                  createProjectile({
                    x: e.x,
                    y: e.y,
                    vx: Math.cos(a) * spd,
                    vy: Math.sin(a) * spd,
                    radius: 11,
                    damage: e.damage,
                    fromPlayer: false,
                    kind: 'poop_glob',
                    life: 2.2
                  })
                );
              }
              this._spawnParticles(e.x, e.y, '#6b4423', 10);
            } else if (roll < 0.72) {
              e.state = 'spit';
              e.anim = 'attack';
              e.actionTimer = 0.58;
              const ringCount = 10;
              for (let k = 0; k < ringCount; k++) {
                const a = (Math.PI * 2 * k) / ringCount + e.animTime * 0.5;
                projectiles.push(
                  createProjectile({
                    x: e.x,
                    y: e.y,
                    vx: Math.cos(a) * 225,
                    vy: Math.sin(a) * 225,
                    radius: 10,
                    damage: e.damage,
                    fromPlayer: false,
                    kind: 'stink_orb',
                    life: 2.3
                  })
                );
              }
              this._spawnParticles(e.x, e.y, '#9acd32', 16);
            } else {
              e.state = 'dash';
              e.anim = 'dash';
              e.dashVx = nx * 380;
              e.dashVy = ny * 380;
              e.actionTimer = 0.62;
            }
          }
        } else if (e.state === 'spit') {
          e.vx *= 0.84;
          e.vy *= 0.84;
          if (e.actionTimer <= 0) {
            e.state = 'chase';
            e.actionTimer = 1.25;
          }
        } else if (e.state === 'dash') {
          e.vx = e.dashVx;
          e.vy = e.dashVy;
          if (Math.random() < 0.45) {
            this._spawnParticles(e.x, e.y + 18, Math.random() < 0.5 ? '#6b4423' : '#84a92c', 1);
          }
          if (e.actionTimer <= 0) {
            e.state = 'chase';
            e.actionTimer = 1.2;
          }
        }
      }

      if (e.anim === 'move' || e.anim === 'fly') {
        const moveMag = Math.hypot(e.vx, e.vy);
        const dir = moveMag > 8 ? vectorToDir8(e.vx, e.vy) : vectorToDir8(dx, dy);
        e.anim = `${e.anim}_${dir}`;
      }

      e.x += (e.vx + e.kbX) * dt;
      e.y += (e.vy + e.kbY) * dt;
      e.kbX *= Math.pow(0.05, dt);
      e.kbY *= Math.pow(0.05, dt);

      e.x = clamp(e.x, WALL_T + e.radius, ROOM_W - WALL_T - e.radius);
      e.y = clamp(e.y, WALL_T + e.radius, ROOM_H - WALL_T - e.radius);
      resolveObstacles(e, room.obstacles);

      for (const p of players) {
        if (!p.dead && Math.hypot(e.x - p.x, e.y - p.y) < e.radius + p.radius - 4) {
          this._damagePlayer(p, e.damage || 1);
        }
      }
    }

    if (!room.cleared && enemies.length === 0) {
      room.cleared = true;
      this.state.roomsCleared++;
      sfx.door();
      this._reviveFallenPlayers(2);
      if (Math.random() < 0.35 && players.some((p) => !p.dead && p.hp < p.maxHp)) {
        room.pickups.push({ kind: 'heart', x: ROOM_W / 2, y: ROOM_H / 2 });
      }
      this.ui.showToast('Sala limpa! Portas abertas!');
    }

    // 6. Projectiles
    for (let i = projectiles.length - 1; i >= 0; i--) {
      const pr = projectiles[i];
      pr.life -= dt;

      if (pr.kind === 'boomerang') {
        pr.rot += dt * 18;
        if (!pr.returning) {
          pr.x += pr.vx * dt;
          pr.y += pr.vy * dt;
          pr.outTimer -= dt;
          const hitBound =
            pr.x < WALL_T ||
            pr.x > ROOM_W - WALL_T ||
            pr.y < WALL_T ||
            pr.y > ROOM_H - WALL_T ||
            room.obstacles.some((ob) => circleRectCollide(pr.x, pr.y, pr.radius, ob));
          if (pr.outTimer <= 0 || hitBound) {
            pr.x = clamp(pr.x, WALL_T, ROOM_W - WALL_T);
            pr.y = clamp(pr.y, WALL_T, ROOM_H - WALL_T);
            pr.returning = true;
            pr.hitEnemies.clear();
          }
        } else {
          const owner = players.find((pl) => pl.id === pr.ownerId && !pl.dead);
          if (!owner || pr.life <= 0) {
            projectiles.splice(i, 1);
            continue;
          }
          const dx = owner.x - pr.x;
          const dy = owner.y - pr.y;
          const dist = Math.hypot(dx, dy) || 1;
          pr.vx = (dx / dist) * 560;
          pr.vy = (dy / dist) * 560;
          pr.x += pr.vx * dt;
          pr.y += pr.vy * dt;
          if (dist <= owner.radius + pr.radius + 6) {
            projectiles.splice(i, 1);
            continue;
          }
        }

        if (pr.life <= 0) {
          projectiles.splice(i, 1);
          continue;
        }

        for (const e of enemies) {
          if (!pr.hitEnemies.has(e) && Math.hypot(pr.x - e.x, pr.y - e.y) < pr.radius + e.radius) {
            pr.hitEnemies.add(e);
            const sp = Math.hypot(pr.vx, pr.vy) || 1;
            this._damageEnemy(e, pr.damage, (pr.vx / sp) * 140, (pr.vy / sp) * 140);
          }
        }
        continue;
      }

      pr.x += pr.vx * dt;
      pr.y += pr.vy * dt;
      pr.rot += dt * 10;

      if (
        pr.life <= 0 ||
        pr.x < WALL_T ||
        pr.x > ROOM_W - WALL_T ||
        pr.y < WALL_T ||
        pr.y > ROOM_H - WALL_T ||
        room.obstacles.some((ob) => circleRectCollide(pr.x, pr.y, pr.radius, ob))
      ) {
        projectiles.splice(i, 1);
        continue;
      }

      if (pr.fromPlayer) {
        let hit = false;
        for (const e of enemies) {
          if (Math.hypot(pr.x - e.x, pr.y - e.y) < pr.radius + e.radius) {
            const sp = Math.hypot(pr.vx, pr.vy) || 1;
            this._damageEnemy(e, pr.damage, (pr.vx / sp) * 140, (pr.vy / sp) * 140);
            hit = true;
            break;
          }
        }
        if (hit) projectiles.splice(i, 1);
      } else {
        for (const p of players) {
          if (!p.dead && Math.hypot(pr.x - p.x, pr.y - p.y) < pr.radius + p.radius - 2) {
            this._damagePlayer(p, pr.damage);
            projectiles.splice(i, 1);
            break;
          }
        }
      }
    }

    // 6.5. Laser beams
    const lasers = this.state.lasers || [];
    for (let i = lasers.length - 1; i >= 0; i--) {
      lasers[i].life -= dt;
      if (lasers[i].life <= 0) lasers.splice(i, 1);
    }

    // 7. Particles & float texts
    for (let i = particles.length - 1; i >= 0; i--) {
      const pt = particles[i];
      pt.life -= dt;
      pt.x += pt.vx * dt;
      pt.y += pt.vy * dt;
      if (pt.life <= 0) particles.splice(i, 1);
    }

    for (let i = floatTexts.length - 1; i >= 0; i--) {
      const ft = floatTexts[i];
      ft.life -= dt;
      ft.y -= 28 * dt;
      if (ft.life <= 0) floatTexts.splice(i, 1);
    }

    this._syncBossBar();
  }

  _syncBossBar() {
    const boss = this.state.enemies.find((e) => e.isBoss);
    this.ui.updateBossBar(boss);
  }

  _syncHud() {
    this.ui.updateHud(this.state.players, this.state.room, this.state.floor, this.state.keys);
    this._syncBossBar();
  }
}
