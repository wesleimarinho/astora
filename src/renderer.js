import { ROOM_W, ROOM_H, WALL_T, DOOR_W } from './dungeon.js';

export class SpriteBank {
  constructor() {
    this.manifest = null;
    this.images = new Map();
    this.ready = false;
  }

  async load() {
    try {
      const res = await fetch('sprites/manifest.json', { cache: 'no-store' });
      if (!res.ok) return;
      this.manifest = await res.json();
      const entries = Object.entries(this.manifest);
      await Promise.all(
        entries.map(([id, spec]) =>
          new Promise((resolve) => {
            const img = new Image();
            img.onload = () => {
              this.images.set(id, img);
              resolve();
            };
            img.onerror = () => resolve();
            img.src = spec.file + '?v=' + Date.now();
          })
        )
      );
      this.ready = this.images.size > 0;
    } catch {
      this.ready = false;
    }
  }

  drawFrame(ctx, id, animName, animTime, x, y, drawSize, flipX = false, flash = false) {
    const spec = this.manifest?.[id];
    const img = this.images.get(id);
    if (!spec || !img) return false;

    const anim = spec.animations[animName] || Object.values(spec.animations)[0];
    if (!anim) return false;

    const frameIdx = Math.floor((animTime * (anim.fps || 8)) % anim.frames);
    const sx = frameIdx * spec.frameWidth;
    const sy = anim.row * spec.frameHeight;

    ctx.save();
    ctx.translate(x, y);
    if (flipX) ctx.scale(-1, 1);
    if (flash) ctx.filter = 'brightness(2.2) contrast(1.2)';
    ctx.drawImage(
      img,
      sx,
      sy,
      spec.frameWidth,
      spec.frameHeight,
      -drawSize / 2,
      -drawSize / 2,
      drawSize,
      drawSize
    );
    ctx.restore();
    return true;
  }
}

function drawSketchyRect(ctx, x, y, w, h, fill, stroke = '#0b0908', lw = 3) {
  ctx.save();
  ctx.fillStyle = fill;
  ctx.strokeStyle = stroke;
  ctx.lineWidth = lw;
  ctx.beginPath();
  ctx.moveTo(x + 1, y - 1);
  ctx.lineTo(x + w - 1, y + 1);
  ctx.lineTo(x + w + 1, y + h - 1);
  ctx.lineTo(x - 1, y + h + 1);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  ctx.restore();
}

function drawDoor(ctx, dir, room, isOpen) {
  const halfDoor = DOOR_W / 2;
  let x = 0;
  let y = 0;
  let w = 0;
  let h = 0;

  if (dir === 'N') {
    x = ROOM_W / 2 - halfDoor;
    y = 6;
    w = DOOR_W;
    h = WALL_T - 6;
  } else if (dir === 'S') {
    x = ROOM_W / 2 - halfDoor;
    y = ROOM_H - WALL_T;
    w = DOOR_W;
    h = WALL_T - 6;
  } else if (dir === 'W') {
    x = 6;
    y = ROOM_H / 2 - halfDoor;
    w = WALL_T - 6;
    h = DOOR_W;
  } else {
    x = ROOM_W - WALL_T;
    y = ROOM_H / 2 - halfDoor;
    w = WALL_T - 6;
    h = DOOR_W;
  }

  // Neighbor room type hints on door frame
  const neighborKey =
    dir === 'N'
      ? `${room.x},${room.y - 1}`
      : dir === 'S'
        ? `${room.x},${room.y + 1}`
        : dir === 'W'
          ? `${room.x - 1},${room.y}`
          : `${room.x + 1},${room.y}`;
  const nb = room._allRooms?.get(neighborKey);
  let frameColor = '#5a4e46';
  if (nb?.type === 'boss') frameColor = '#9b2b2b';
  else if (nb?.type === 'treasure') frameColor = '#c79b35';

  drawSketchyRect(ctx, x - 4, y - 4, w + 8, h + 8, frameColor, '#0b0908', 3);

  if (isOpen) {
    drawSketchyRect(ctx, x + 4, y + 4, w - 8, h - 8, '#120f0d', '#0b0908', 2);
  } else {
    drawSketchyRect(ctx, x + 4, y + 4, w - 8, h - 8, '#26211e', '#0b0908', 2);
    // Prison iron bars
    ctx.strokeStyle = '#7b746f';
    ctx.lineWidth = 4;
    const bars = 4;
    for (let i = 1; i < bars; i++) {
      ctx.beginPath();
      if (dir === 'N' || dir === 'S') {
        const bx = x + (w / bars) * i;
        ctx.moveTo(bx, y + 4);
        ctx.lineTo(bx, y + h - 4);
      } else {
        const by = y + (h / bars) * i;
        ctx.moveTo(x + 4, by);
        ctx.lineTo(x + w - 4, by);
      }
      ctx.stroke();
    }
  }
}

export function renderGame(ctx, state, sprites) {
  const { room, player, enemies, projectiles, lavaPools, particles, floatTexts, shake } = state;

  ctx.save();
  if (shake > 0) {
    ctx.translate((Math.random() - 0.5) * shake, (Math.random() - 0.5) * shake);
  }

  // Floor
  ctx.fillStyle = room.floorTint || '#2f2925';
  ctx.fillRect(0, 0, ROOM_W, ROOM_H);

  // Sketchy floor tiles & cracks
  ctx.strokeStyle = 'rgba(10, 8, 7, 0.25)';
  ctx.lineWidth = 2;
  for (let gx = WALL_T; gx < ROOM_W - WALL_T; gx += 76) {
    ctx.beginPath();
    ctx.moveTo(gx, WALL_T);
    ctx.lineTo(gx + ((gx % 3) - 1) * 4, ROOM_H - WALL_T);
    ctx.stroke();
  }
  for (let gy = WALL_T; gy < ROOM_H - WALL_T; gy += 76) {
    ctx.beginPath();
    ctx.moveTo(WALL_T, gy);
    ctx.lineTo(ROOM_W - WALL_T, gy + ((gy % 3) - 1) * 4);
    ctx.stroke();
  }

  // Tutorial chalk marks in start room
  if (room.type === 'start') {
    ctx.save();
    ctx.fillStyle = 'rgba(243, 234, 216, 0.35)';
    ctx.font = 'bold 18px "Comic Sans MS", sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('WASD = Mover   |   Setas / Mouse = Atacar   |   Q = Trocar Arma', ROOM_W / 2, ROOM_H / 2 + 125);
    ctx.font = '15px "Comic Sans MS", sans-serif';
    ctx.fillText('Procure as salas secretas (portas douradas) e derrote a Mosca Gigante!', ROOM_W / 2, ROOM_H / 2 + 152);
    ctx.restore();
  }

  // Walls
  ctx.fillStyle = '#1b1715';
  ctx.fillRect(0, 0, ROOM_W, WALL_T);
  ctx.fillRect(0, ROOM_H - WALL_T, ROOM_W, WALL_T);
  ctx.fillRect(0, 0, WALL_T, ROOM_H);
  ctx.fillRect(ROOM_W - WALL_T, 0, WALL_T, ROOM_H);

  // Inner sketchy wall border
  ctx.strokeStyle = '#0b0908';
  ctx.lineWidth = 4;
  ctx.strokeRect(WALL_T, WALL_T, ROOM_W - WALL_T * 2, ROOM_H - WALL_T * 2);

  // Doors
  const isOpen = room.cleared && enemies.length === 0;
  for (const dir of ['N', 'S', 'W', 'E']) {
    if (room.doors[dir]) drawDoor(ctx, dir, room, isOpen);
  }

  // Lava trail pools
  for (const pool of lavaPools) {
    const alpha = Math.min(1, pool.life / 0.8);
    const r = pool.radius * (0.92 + Math.sin(pool.phase * 4) * 0.08);
    ctx.save();
    ctx.globalAlpha = alpha * 0.9;
    ctx.fillStyle = '#d9480f';
    ctx.strokeStyle = '#0b0908';
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.arc(pool.x, pool.y, r, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = '#fcc419';
    ctx.beginPath();
    ctx.arc(pool.x - 4, pool.y - 3, r * 0.48, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  // Obstacles
  for (const ob of room.obstacles) {
    const color = ob.kind === 'crate' ? '#6e4e32' : '#4a4542';
    drawSketchyRect(ctx, ob.x, ob.y, ob.w, ob.h, color, '#0b0908', 3);
    if (ob.kind === 'crate') {
      ctx.strokeStyle = '#0b0908';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(ob.x + 4, ob.y + 4);
      ctx.lineTo(ob.x + ob.w - 4, ob.y + ob.h - 4);
      ctx.stroke();
    }
  }

  // Pickups
  for (const p of room.pickups) {
    const bob = Math.sin(performance.now() * 0.005) * 4;
    drawSketchyRect(ctx, p.x - 22, p.y + 8, 44, 16, '#594e45', '#0b0908', 2.5);
    ctx.save();
    ctx.translate(p.x, p.y - 6 + bob);
    ctx.textAlign = 'center';
    ctx.font = 'bold 28px sans-serif';
    if (p.kind === 'slingshot') {
      ctx.fillText('🪃', 0, 8);
      ctx.font = 'bold 13px "Comic Sans MS", sans-serif';
      ctx.fillStyle = '#ffd56b';
      ctx.fillText('Estilingue', 0, -24);
    } else if (p.kind === 'lava_bucket') {
      ctx.fillText('🪣', 0, 8);
      ctx.font = 'bold 13px "Comic Sans MS", sans-serif';
      ctx.fillStyle = '#ff8c42';
      ctx.fillText('Balde de Lava', 0, -24);
    } else {
      ctx.fillText('❤️', 0, 8);
      ctx.font = 'bold 13px "Comic Sans MS", sans-serif';
      ctx.fillStyle = '#ff7b72';
      ctx.fillText('Coração', 0, -24);
    }
    ctx.restore();
  }

  // Enemies
  for (const e of enemies) {
    // Shadow
    ctx.fillStyle = 'rgba(0,0,0,0.35)';
    ctx.beginPath();
    ctx.ellipse(e.x, e.y + e.radius * 0.78, e.radius * 0.85, e.radius * 0.35, 0, 0, Math.PI * 2);
    ctx.fill();

    const size = e.isBoss ? 128 : 74;
    const drew = sprites.drawFrame(
      ctx,
      e.kind,
      e.anim,
      e.animTime,
      e.x,
      e.y - 4,
      size,
      e.facingLeft,
      e.hitFlash > 0
    );

    if (!drew) {
      ctx.fillStyle = e.hitFlash > 0 ? '#fff' : '#9c3a3a';
      ctx.strokeStyle = '#0b0908';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(e.x, e.y, e.radius, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    }

    if (!e.isBoss && e.hp < e.maxHp) {
      const bw = 36;
      ctx.fillStyle = '#14100e';
      ctx.fillRect(e.x - bw / 2, e.y - e.radius - 14, bw, 5);
      ctx.fillStyle = '#e2453c';
      ctx.fillRect(e.x - bw / 2, e.y - e.radius - 14, bw * Math.max(0, e.hp / e.maxHp), 5);
    }
  }

  // Player
  if (player.invulnTimer <= 0 || Math.floor(player.invulnTimer * 16) % 2 === 0) {
    ctx.fillStyle = 'rgba(0,0,0,0.38)';
    ctx.beginPath();
    ctx.ellipse(player.x, player.y + 18, 17, 7, 0, 0, Math.PI * 2);
    ctx.fill();

    let anim = 'idle';
    let flip = false;
    if (player.attackAnimTimer > 0) {
      anim = player.attackAnimKind === 'slingshot' ? 'slingshot' : 'punch';
      flip = player.aimX < -0.1;
    } else if (player.moving) {
      if (player.facing === 'up') anim = 'walk_up';
      else if (player.facing === 'down') anim = 'walk_down';
      else {
        anim = 'walk_side';
        flip = player.facing === 'left';
      }
    }

    const drewPlayer = sprites.drawFrame(ctx, 'player', anim, player.animTime, player.x, player.y - 6, 86, flip, false);
    if (!drewPlayer) {
      ctx.fillStyle = '#e59a38';
      ctx.strokeStyle = '#0b0908';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(player.x, player.y, player.radius, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    }

    // Punch smear arc
    if (player.attackAnimTimer > 0 && player.attackAnimKind === 'punch') {
      const ang = Math.atan2(player.aimY, player.aimX);
      ctx.save();
      ctx.translate(player.x + player.aimX * 34, player.y + player.aimY * 34);
      ctx.rotate(ang);
      ctx.strokeStyle = '#fff3d6';
      ctx.lineWidth = 5;
      ctx.beginPath();
      ctx.arc(0, 0, 26, -0.8, 0.8);
      ctx.stroke();
      ctx.restore();
    }
  }

  // Projectiles
  for (const pr of projectiles) {
    ctx.save();
    ctx.translate(pr.x, pr.y);
    ctx.rotate(pr.rot);
    ctx.strokeStyle = '#0b0908';
    ctx.lineWidth = 2.5;
    if (pr.kind === 'pebble') {
      ctx.fillStyle = '#c4bdb5';
      ctx.beginPath();
      ctx.arc(0, 0, pr.radius, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    } else if (pr.kind === 'bone') {
      ctx.fillStyle = '#efe6d5';
      ctx.fillRect(-8, -3, 16, 6);
      ctx.strokeRect(-8, -3, 16, 6);
    } else {
      ctx.fillStyle = pr.kind === 'boss_spit' ? '#b8e93c' : '#74c655';
      ctx.beginPath();
      ctx.arc(0, 0, pr.radius, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    }
    ctx.restore();
  }

  // Particles
  for (const pt of particles) {
    ctx.save();
    ctx.globalAlpha = Math.max(0, pt.life / pt.maxLife);
    ctx.fillStyle = pt.color;
    ctx.beginPath();
    ctx.arc(pt.x, pt.y, pt.size, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  // Floating damage / pickup text
  for (const ft of floatTexts) {
    ctx.save();
    ctx.globalAlpha = Math.max(0, ft.life / ft.maxLife);
    ctx.font = 'bold 15px "Comic Sans MS", sans-serif';
    ctx.textAlign = 'center';
    ctx.strokeStyle = '#0b0908';
    ctx.lineWidth = 3;
    ctx.strokeText(ft.text, ft.x, ft.y);
    ctx.fillStyle = ft.color;
    ctx.fillText(ft.text, ft.x, ft.y);
    ctx.restore();
  }

  ctx.restore();
}

export function renderMinimap(canvas, dungeon) {
  const ctx = canvas.getContext('2d');
  ctx.clearRect(0, 0, canvas.width, canvas.height);

  const cell = 16;
  const gap = 2;
  const offset = 4;

  for (const room of dungeon.rooms.values()) {
    const isCurrent = `${room.x},${room.y}` === dungeon.currentKey;
    if (!room.visited && !isCurrent) {
      // Show adjacent unvisited rooms as faint outlines
      const adj = [
        `${room.x},${room.y - 1}`,
        `${room.x},${room.y + 1}`,
        `${room.x - 1},${room.y}`,
        `${room.x + 1},${room.y}`
      ].some((k) => dungeon.rooms.get(k)?.visited);
      if (!adj) continue;
    }

    const rx = offset + room.x * (cell + gap);
    const ry = offset + room.y * (cell + gap);

    if (isCurrent) ctx.fillStyle = '#f6c453';
    else if (!room.visited) ctx.fillStyle = '#2d2724';
    else if (room.type === 'boss') ctx.fillStyle = '#c93838';
    else if (room.type === 'treasure') ctx.fillStyle = '#d49a2a';
    else ctx.fillStyle = '#6f655d';

    ctx.fillRect(rx, ry, cell, cell);
    ctx.strokeStyle = '#0b0908';
    ctx.lineWidth = 1.5;
    ctx.strokeRect(rx, ry, cell, cell);
  }
}
