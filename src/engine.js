import { generateDungeon, ROOM_W, ROOM_H, WALL_T, DOOR_W, TILE_SIZE } from './dungeon.js';
import { createPlayer, createEnemy, createProjectile, createLavaPool } from './entities.js';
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

  cycleWeapon() {
    if (!this.running || this.ended || !this.state) return;
    const p = this.state.player;
    const unlocked = ['punch'];
    if (p.hasSlingshot) unlocked.push('slingshot');
    if (p.hasBoleadeira) unlocked.push('boleadeira');
    if (unlocked.length <= 1) {
      this.ui.showToast('Você só tem o Soco ainda!');
      return;
    }
    const nextIdx = (unlocked.indexOf(p.weapon) + 1) % unlocked.length;
    p.weapon = unlocked[nextIdx];
    this._syncHud();
    const names = {
      punch: 'Arma: Soco',
      slingshot: 'Arma: Estilingue',
      boleadeira: 'Arma: Boleadeira'
    };
    this.ui.showToast(names[p.weapon]);
  }

  _hasArrowAim() {
    return (
      this.keys.has('ArrowUp') ||
      this.keys.has('ArrowDown') ||
      this.keys.has('ArrowLeft') ||
      this.keys.has('ArrowRight')
    );
  }

  _bindInputs() {
    window.addEventListener('keydown', (e) => {
      const code = e.code;
      this.keys.add(code);
      if (code === 'KeyQ' && this.running && !this.ended) {
        this.cycleWeapon();
      }
      if (code === 'KeyR' && (this.running || this.ended)) {
        this.startNewRun();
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
    window.addEventListener('pointerup', (e) => {
      if (e.pointerType === 'touch') return;
      if (e.button === 0) this.mouse.down = false;
    });
    window.addEventListener('pointercancel', (e) => {
      if (e.pointerType === 'touch') return;
      this.mouse.down = false;
    });
  }

  startNewRun() {
    const floor = 1;
    const dungeon = generateDungeon(floor);
    for (const r of dungeon.rooms.values()) {
      r._allRooms = dungeon.rooms;
    }
    const startRoom = dungeon.rooms.get(dungeon.currentKey);

    this.state = {
      floor,
      dungeon,
      room: startRoom,
      player: createPlayer(ROOM_W / 2, ROOM_H / 2),
      enemies: [],
      projectiles: [],
      lavaPools: [],
      particles: [],
      floatTexts: [],
      shake: 0,
      kills: 0,
      roomsCleared: 0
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
    this.state.lavaPools = [];
    this.state.particles = [];
    this.state.floatTexts = [];
    this.state.player.x = ROOM_W / 2;
    this.state.player.y = ROOM_H / 2;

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

  _findSafeSpawnPos(room, enemy, player, placed, minDist) {
    if (Math.hypot(enemy.x - player.x, enemy.y - player.y) >= minDist) {
      return { x: enemy.x, y: enemy.y };
    }
    const pad = WALL_T + enemy.radius + 14;
    const candidates = [];
    for (let x = pad; x <= ROOM_W - pad; x += TILE_SIZE) {
      for (let y = pad; y <= ROOM_H - pad; y += TILE_SIZE) {
        const distPlayer = Math.hypot(x - player.x, y - player.y);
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

  _enterRoom(dir) {
    const { dungeon, player } = this.state;
    const cur = this.state.room;
    const offsets = { N: [0, -1], S: [0, 1], W: [-1, 0], E: [1, 0] };
    const [dx, dy] = offsets[dir];
    const nextKey = `${cur.x + dx},${cur.y + dy}`;
    const nextRoom = dungeon.rooms.get(nextKey);
    if (!nextRoom) return false;

    if (nextRoom.locked) {
      if (player.keys > 0) {
        player.keys -= 1;
        nextRoom.locked = false;
        sfx.door();
        this.ui.showToast('Sala Secreta destrancada! (-1 Chave)');
        this._addFloatText(player.x, player.y - player.radius - 8, '-1 Chave', '#ffd56b');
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
    this.state.lavaPools = [];
    this.state.particles = [];
    this.state.enemies = [];

    if (dir === 'N') { player.x = ROOM_W / 2; player.y = ROOM_H - WALL_T - 34; }
    else if (dir === 'S') { player.x = ROOM_W / 2; player.y = WALL_T + 34; }
    else if (dir === 'W') { player.x = ROOM_W - WALL_T - 34; player.y = ROOM_H / 2; }
    else { player.x = WALL_T + 34; player.y = ROOM_H / 2; }

    if (!nextRoom.cleared && nextRoom.spawns.length > 0) {
      const minSpawnDist = TILE_SIZE * 2 + player.radius + 24;
      const placed = [];
      for (const s of nextRoom.spawns) {
        const enemy = createEnemy(s.kind, s.x, s.y, this.state.floor);
        const safe = this._findSafeSpawnPos(nextRoom, enemy, player, placed, minSpawnDist);
        enemy.x = safe.x;
        enemy.y = safe.y;
        placed.push(enemy);
      }
      this.state.enemies = placed;
      if (nextRoom.type === 'boss') {
        sfx.bossRoar();
      }
    }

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

  _damagePlayer(dmg) {
    const p = this.state.player;
    if (p.invulnTimer > 0) return;
    p.hp = Math.max(0, p.hp - dmg);
    p.invulnTimer = 0.95;
    this.state.shake = 10;
    sfx.hurt();
    this._spawnParticles(p.x, p.y, '#e2453c', 8);
    this._syncHud();

    if (p.hp <= 0) {
      this.ended = true;
      this.ui.showEnd(
        'VOCÊ CAIU NA PRISÃO',
        `Fase: ${this.state.floor} | Inimigos derrotados: ${this.state.kills} | Salas limpas: ${this.state.roomsCleared}`,
        false
      );
    }
  }

  update(dt) {
    const { player, room, enemies, projectiles, lavaPools, particles, floatTexts } = this.state;
    this.state.shake = Math.max(0, this.state.shake - dt * 28);
    this._lockToastCooldown = Math.max(0, this._lockToastCooldown - dt);

    // 1. Player movement (WASD + Touch joystick)
    let mx = this.touchInput.moveX;
    let my = this.touchInput.moveY;
    if (this.keys.has('KeyW')) my -= 1;
    if (this.keys.has('KeyS')) my += 1;
    if (this.keys.has('KeyA')) mx -= 1;
    if (this.keys.has('KeyD')) mx += 1;

    const moveLen = Math.hypot(mx, my);
    if (moveLen > 0.01) {
      if (moveLen > 1) {
        mx /= moveLen;
        my /= moveLen;
      }
      const normX = mx / (moveLen > 1 ? 1 : moveLen);
      const normY = my / (moveLen > 1 ? 1 : moveLen);
      player.moving = true;
      if (Math.abs(mx) > Math.abs(my)) player.facing = mx < 0 ? 'left' : 'right';
      else player.facing = my < 0 ? 'up' : 'down';

      // Default aim follows player's movement direction when aim stick/arrows/mouse aren't active
      if (!this.touchInput.aimActive && !this.mouse.down && !this._hasArrowAim()) {
        player.aimX = normX;
        player.aimY = normY;
      }
    } else {
      player.moving = false;
    }

    const prevX = player.x;
    const prevY = player.y;
    player.x += mx * player.speed * dt;
    player.y += my * player.speed * dt;

    // Lava trail passive
    if (player.hasLavaBucket) {
      player.lavaDistAcc += Math.hypot(player.x - prevX, player.y - prevY);
      if (player.lavaDistAcc >= 28) {
        player.lavaDistAcc = 0;
        lavaPools.push(createLavaPool(prevX, prevY));
      }
    }

    // Room door check before clamping to walls
    const canExit = room.cleared && enemies.length === 0;
    if (canExit) {
      const halfDoor = DOOR_W / 2 + 4;
      const triggerDist = WALL_T + player.radius + 3;
      if (room.doors.N && my < 0 && player.y <= triggerDist && Math.abs(player.x - ROOM_W / 2) < halfDoor) {
        if (this._enterRoom('N')) return;
      }
      if (room.doors.S && my > 0 && player.y >= ROOM_H - triggerDist && Math.abs(player.x - ROOM_W / 2) < halfDoor) {
        if (this._enterRoom('S')) return;
      }
      if (room.doors.W && mx < 0 && player.x <= triggerDist && Math.abs(player.y - ROOM_H / 2) < halfDoor) {
        if (this._enterRoom('W')) return;
      }
      if (room.doors.E && mx > 0 && player.x >= ROOM_W - triggerDist && Math.abs(player.y - ROOM_H / 2) < halfDoor) {
        if (this._enterRoom('E')) return;
      }
    }

    player.x = clamp(player.x, WALL_T + player.radius, ROOM_W - WALL_T - player.radius);
    player.y = clamp(player.y, WALL_T + player.radius, ROOM_H - WALL_T - player.radius);
    resolveObstacles(player, room.obstacles);

    player.animTime += dt;
    player.attackCd = Math.max(0, player.attackCd - dt);
    player.attackAnimTimer = Math.max(0, player.attackAnimTimer - dt);
    player.invulnTimer = Math.max(0, player.invulnTimer - dt);

    // 2. Player attack (Arrow keys, Touch aim stick, or Mouse)
    let ax = 0;
    let ay = 0;
    if (this.keys.has('ArrowUp')) ay -= 1;
    if (this.keys.has('ArrowDown')) ay += 1;
    if (this.keys.has('ArrowLeft')) ax -= 1;
    if (this.keys.has('ArrowRight')) ax += 1;

    let wantsAttack = ax !== 0 || ay !== 0;
    if (wantsAttack) {
      const d = Math.hypot(ax, ay) || 1;
      ax /= d;
      ay /= d;
    } else if (this.touchInput.aimActive) {
      wantsAttack = true;
      if (this.touchInput.aimUsingStick) {
        ax = this.touchInput.aimX;
        ay = this.touchInput.aimY;
      } else {
        // Aim stick touched without directional drag: attack in player's direction
        ax = player.aimX;
        ay = player.aimY;
      }
    } else if (this.mouse.down) {
      const dx = this.mouse.x - player.x;
      const dy = this.mouse.y - player.y;
      const d = Math.hypot(dx, dy) || 1;
      ax = dx / d;
      ay = dy / d;
      wantsAttack = true;
    }

    if (wantsAttack && player.attackCd <= 0) {
      player.aimX = ax;
      player.aimY = ay;
      if (player.weapon === 'boleadeira' && player.hasBoleadeira) {
        player.attackCd = 0.42;
        player.attackAnimTimer = 0.24;
        player.attackAnimKind = 'slingshot';
        sfx.slingshot();
        const baseAng = Math.atan2(ay, ax);
        for (let k = -1; k <= 1; k++) {
          const a = baseAng + k * 0.22;
          const vx = Math.cos(a) * 500;
          const vy = Math.sin(a) * 500;
          projectiles.push(
            createProjectile({
              x: player.x + Math.cos(a) * 18,
              y: player.y + Math.sin(a) * 18,
              vx,
              vy,
              radius: 7,
              damage: 2,
              fromPlayer: true,
              kind: 'pebble',
              life: 1.05
            })
          );
        }
      } else if (player.weapon === 'slingshot' && player.hasSlingshot) {
        player.attackCd = 0.28;
        player.attackAnimTimer = 0.22;
        player.attackAnimKind = 'slingshot';
        sfx.slingshot();
        projectiles.push(
          createProjectile({
            x: player.x + ax * 18,
            y: player.y + ay * 18,
            vx: ax * 520,
            vy: ay * 520,
            radius: 7,
            damage: 2,
            fromPlayer: true,
            kind: 'pebble',
            life: 1.15
          })
        );
      } else {
        player.attackCd = 0.32;
        player.attackAnimTimer = 0.22;
        player.attackAnimKind = 'punch';
        sfx.punch();
        const hitX = player.x + ax * 42;
        const hitY = player.y + ay * 42;
        for (const e of enemies) {
          const dist = Math.hypot(e.x - hitX, e.y - hitY);
          if (dist <= e.radius + 38) {
            this._damageEnemy(e, 2, ax * 260, ay * 260);
          }
        }
      }
    }

    // 3. Trapdoor check (descend to next floor)
    if (room.trapdoor) {
      room.trapdoor.cooldown = Math.max(0, room.trapdoor.cooldown - dt);
      if (
        room.trapdoor.cooldown <= 0 &&
        Math.hypot(player.x - room.trapdoor.x, player.y - room.trapdoor.y) <
          player.radius + room.trapdoor.radius - 8
      ) {
        this._nextFloor();
        return;
      }
    }

    // 4. Pickups
    for (let i = room.pickups.length - 1; i >= 0; i--) {
      const pk = room.pickups[i];
      if (Math.hypot(player.x - pk.x, player.y - pk.y) < player.radius + 24) {
        sfx.pickup();
        if (pk.kind === 'slingshot') {
          player.hasSlingshot = true;
          player.weapon = 'slingshot';
          this.ui.showToast('Você achou um ESTILINGUE! (Q para trocar)');
        } else if (pk.kind === 'boleadeira') {
          player.hasBoleadeira = true;
          player.weapon = 'boleadeira';
          this.ui.showToast('Você achou a BOLEADEIRA! Atira 3 pedras! (Q para trocar)');
        } else if (pk.kind === 'lava_bucket') {
          player.hasLavaBucket = true;
          this.ui.showToast('Você achou o BALDE DE LAVA! Deixe rastro de fogo!');
        } else if (pk.kind === 'max_heart') {
          player.maxHp += 1;
          player.hp = Math.min(player.maxHp, player.hp + 2);
          this.ui.showToast('+1 Coração Máximo!');
        } else if (pk.kind === 'heart') {
          player.hp = Math.min(player.maxHp, player.hp + 2);
          this.ui.showToast('+2 Corações!');
        } else if (pk.kind === 'key') {
          player.keys += 1;
          this.ui.showToast('Você achou uma CHAVE! Use em uma porta dourada!');
          this._addFloatText(player.x, player.y - player.radius - 8, '+1 Chave', '#ffd56b');
        }
        room.pickups.splice(i, 1);
        this._syncHud();
      }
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

    // 5. Enemies update
    for (let i = enemies.length - 1; i >= 0; i--) {
      const e = enemies[i];
      e.animTime += dt;
      e.hitFlash = Math.max(0, e.hitFlash - dt);
      e.lavaTick = Math.max(0, e.lavaTick - dt);

      if (e.hp <= 0) {
        this._spawnParticles(e.x, e.y, '#d9480f', e.isBoss ? 22 : 10);
        this.state.kills++;
        if (e.isBoss) {
          enemies.splice(i, 1);
          room.cleared = true;
          this.state.roomsCleared++;
          sfx.door();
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

      const dx = player.x - e.x;
      const dy = player.y - e.y;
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
      }

      e.x += (e.vx + e.kbX) * dt;
      e.y += (e.vy + e.kbY) * dt;
      e.kbX *= Math.pow(0.05, dt);
      e.kbY *= Math.pow(0.05, dt);

      e.x = clamp(e.x, WALL_T + e.radius, ROOM_W - WALL_T - e.radius);
      e.y = clamp(e.y, WALL_T + e.radius, ROOM_H - WALL_T - e.radius);
      resolveObstacles(e, room.obstacles);

      if (Math.hypot(e.x - player.x, e.y - player.y) < e.radius + player.radius - 4) {
        this._damagePlayer(e.damage || 1);
      }
    }

    if (!room.cleared && enemies.length === 0) {
      room.cleared = true;
      this.state.roomsCleared++;
      sfx.door();
      if (Math.random() < 0.35 && player.hp < player.maxHp) {
        room.pickups.push({ kind: 'heart', x: ROOM_W / 2, y: ROOM_H / 2 });
      }
      this.ui.showToast('Sala limpa! Portas abertas!');
    }

    // 6. Projectiles
    for (let i = projectiles.length - 1; i >= 0; i--) {
      const pr = projectiles[i];
      pr.life -= dt;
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
        if (Math.hypot(pr.x - player.x, pr.y - player.y) < pr.radius + player.radius - 2) {
          this._damagePlayer(pr.damage);
          projectiles.splice(i, 1);
        }
      }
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
    this.ui.updateHud(this.state.player, this.state.room, this.state.floor);
    this._syncBossBar();
  }
}
