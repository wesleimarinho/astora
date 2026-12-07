import { ROOM_W, ROOM_H, WALL_T, DOOR_W } from './dungeon.js';

export class SpriteBank {
  constructor() {
    this.manifest = null;
    this.images = new Map();
    this.ready = false;
    this.hdMode = false;
  }

  async load(hdMode = this.hdMode) {
    this.hdMode = Boolean(hdMode);
    const manifestFile = this.hdMode ? 'sprites/hd_manifest.json' : 'sprites/manifest.json';
    try {
      let res = await fetch(manifestFile, { cache: 'no-store' });
      if (!res.ok && this.hdMode) {
        this.hdMode = false;
        res = await fetch('sprites/manifest.json', { cache: 'no-store' });
      }
      if (!res.ok) return;
      const manifest = await res.json();
      const nextImages = new Map();
      const entries = Object.entries(manifest);
      const bust = Date.now();
      await Promise.all(
        entries.map(([id, spec]) =>
          new Promise((resolve) => {
            const img = new Image();
            img.onload = () => {
              nextImages.set(id, img);
              resolve();
            };
            img.onerror = () => resolve();
            img.src = spec.file + '?v=' + bust;
          })
        )
      );
      this.manifest = manifest;
      this.images = nextImages;
      this.ready = this.images.size > 0;
    } catch {
      this.ready = false;
    }
  }

  drawFrame(ctx, id, animName, animTime, x, y, drawSize, flipX = false, flash = false, extraFilter = '') {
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
    if (this.hdMode) {
      ctx.imageSmoothingEnabled = true;
      ctx.imageSmoothingQuality = 'high';
    }
    const filters = [];
    if (extraFilter) filters.push(extraFilter);
    if (flash) filters.push('brightness(2.2) contrast(1.2)');
    if (filters.length > 0) ctx.filter = filters.join(' ');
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

  const isLocked = Boolean(nb?.locked);
  if (isOpen && !isLocked) {
    drawSketchyRect(ctx, x + 4, y + 4, w - 8, h - 8, '#120f0d', '#0b0908', 2);
  } else {
    drawSketchyRect(ctx, x + 4, y + 4, w - 8, h - 8, isLocked ? '#3b2e18' : '#26211e', '#0b0908', 2);
    // Prison iron bars
    ctx.strokeStyle = isLocked ? '#c79b35' : '#7b746f';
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
    if (isLocked) {
      ctx.save();
      ctx.font = 'bold 22px sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('🔒', x + w / 2, y + h / 2);
      ctx.restore();
    }
  }
}

function drawCustomEnemy(ctx, e) {
  ctx.save();
  ctx.translate(e.x, e.y);
  if (e.facingLeft) ctx.scale(-1, 1);
  if (e.hitFlash > 0) ctx.filter = 'brightness(2.2) contrast(1.2)';
  ctx.strokeStyle = '#0b0908';
  ctx.lineWidth = 3;

  const t = e.animTime;
  const bob = Math.sin(t * 7) * 2.5;

  if (e.kind === 'spider') {
    // 8 animated legs
    ctx.strokeStyle = '#0b0908';
    ctx.lineWidth = 3;
    for (let side of [-1, 1]) {
      for (let i = 0; i < 4; i++) {
        const legAng = (i - 1.5) * 0.35 + Math.sin(t * 14 + i + side) * 0.16;
        const lx = side * Math.cos(legAng) * (e.radius + 10);
        const ly = Math.sin(legAng) * (e.radius + 8) + bob;
        ctx.beginPath();
        ctx.moveTo(side * 6, bob);
        ctx.lineTo(lx * 0.7, ly - 6);
        ctx.lineTo(lx, ly + 4);
        ctx.stroke();
      }
    }
    // Body
    ctx.fillStyle = '#2d2233';
    ctx.beginPath();
    ctx.ellipse(0, bob, e.radius * 0.9, e.radius * 0.75, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    // Red eyes
    ctx.fillStyle = '#ff3b3b';
    for (const ex of [-6, 0, 6]) {
      ctx.beginPath();
      ctx.arc(ex + 3, bob - 3, 2.5, 0, Math.PI * 2);
      ctx.fill();
    }
  } else if (e.kind === 'cultist') {
    // Robe body
    ctx.fillStyle = '#4a235a';
    ctx.beginPath();
    ctx.moveTo(0, -e.radius - 4 + bob);
    ctx.lineTo(e.radius, e.radius + 2);
    ctx.lineTo(-e.radius, e.radius + 2);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    // Hood
    ctx.fillStyle = '#2e1438';
    ctx.beginPath();
    ctx.arc(0, -6 + bob, 12, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    // Glowing eyes
    ctx.fillStyle = '#e066ff';
    ctx.beginPath();
    ctx.arc(-4, -6 + bob, 2.4, 0, Math.PI * 2);
    ctx.arc(5, -6 + bob, 2.4, 0, Math.PI * 2);
    ctx.fill();
  } else if (e.kind === 'warden') {
    // Heavy armored torso
    drawSketchyRect(ctx, -e.radius * 0.85, -e.radius * 0.7 + bob, e.radius * 1.7, e.radius * 1.5, '#59626e', '#0b0908', 3);
    // Helmet & visor
    drawSketchyRect(ctx, -13, -e.radius - 5 + bob, 26, 18, '#7d8896', '#0b0908', 3);
    ctx.fillStyle = '#181416';
    ctx.fillRect(-9, -e.radius + 1 + bob, 18, 5);
    ctx.fillStyle = '#ff4d4d';
    ctx.fillRect(-5, -e.radius + 2 + bob, 4, 3);
    ctx.fillRect(3, -e.radius + 2 + bob, 4, 3);
  } else if (e.kind === 'crazy_monkey') {
    const hop = Math.abs(Math.sin(t * 10)) * 5;
    const armWave = Math.sin(t * 16) * 7;

    // Curled tail
    ctx.strokeStyle = '#0b0908';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(-10, 6 - hop);
    ctx.quadraticCurveTo(-24, -4 - hop, -20, -16 - hop);
    ctx.stroke();

    // Flailing arms
    ctx.lineWidth = 3.5;
    ctx.beginPath();
    ctx.moveTo(-12, -2 - hop);
    ctx.lineTo(-22, -10 + armWave - hop);
    ctx.moveTo(12, -2 - hop);
    ctx.lineTo(22, -10 - armWave - hop);
    ctx.stroke();

    // Ears
    ctx.fillStyle = '#e0ac69';
    ctx.lineWidth = 2.5;
    for (const side of [-1, 1]) {
      ctx.beginPath();
      ctx.arc(side * 15, -10 - hop, 6, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    }

    // Body & head
    ctx.fillStyle = '#7c4d2b';
    ctx.beginPath();
    ctx.ellipse(0, 4 - hop, 14, 15, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // Tan belly
    ctx.fillStyle = '#d9a773';
    ctx.beginPath();
    ctx.ellipse(0, 7 - hop, 8, 9, 0, 0, Math.PI * 2);
    ctx.fill();

    // Head
    ctx.fillStyle = '#7c4d2b';
    ctx.beginPath();
    ctx.arc(0, -10 - hop, 13, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // Tan face mask
    ctx.fillStyle = '#e0ac69';
    ctx.beginPath();
    ctx.ellipse(0, -8 - hop, 9.5, 8, 0, 0, Math.PI * 2);
    ctx.fill();

    // Wild mismatched crazy eyes
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(-4.5, -11 - hop, 4.2, 0, Math.PI * 2);
    ctx.arc(4.5, -11 - hop, 3.3, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = '#14100e';
    ctx.beginPath();
    ctx.arc(-4 + Math.sin(t * 14) * 1.2, -11 - hop, 1.7, 0, Math.PI * 2);
    ctx.arc(4.5 + Math.cos(t * 14) * 1.2, -11 - hop, 1.4, 0, Math.PI * 2);
    ctx.fill();

    // Open screeching mouth
    ctx.fillStyle = '#4a0e17';
    ctx.beginPath();
    ctx.ellipse(0, -4 - hop, 4.5, 3.2, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  } else if (e.kind === 'gargoyle') {
    const wingFlap = Math.sin(t * 10) * 8;
    // Wings
    ctx.fillStyle = '#5a5f66';
    for (const side of [-1, 1]) {
      ctx.beginPath();
      ctx.moveTo(side * 8, -2 + bob);
      ctx.lineTo(side * (e.radius + 16), -14 + wingFlap);
      ctx.lineTo(side * (e.radius + 8), 8 + wingFlap * 0.5);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
    }
    // Stone body
    ctx.fillStyle = '#737982';
    ctx.beginPath();
    ctx.arc(0, bob, e.radius * 0.85, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    // Horns
    ctx.fillStyle = '#3f4348';
    for (const side of [-1, 1]) {
      ctx.beginPath();
      ctx.moveTo(side * 6, -e.radius * 0.6 + bob);
      ctx.lineTo(side * 15, -e.radius - 8 + bob);
      ctx.lineTo(side * 12, -e.radius * 0.3 + bob);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
    }
    // Orange eyes
    ctx.fillStyle = '#ff922b';
    ctx.beginPath();
    ctx.arc(-5, -3 + bob, 3, 0, Math.PI * 2);
    ctx.arc(6, -3 + bob, 3, 0, Math.PI * 2);
    ctx.fill();
  } else if (e.kind === 'boss_caterpillar') {
    // Multi-segmented undulating caterpillar body (tail to head)
    const segCount = 5;
    for (let s = segCount; s >= 1; s--) {
      const sx = -s * 22;
      const sy = Math.sin(t * 7 - s * 0.9) * 7;
      const sr = e.radius * (0.82 - s * 0.08);
      // Little legs under each segment
      ctx.strokeStyle = '#0b0908';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(sx - 6, sy + sr * 0.6);
      ctx.lineTo(sx - 10, sy + sr + 8);
      ctx.moveTo(sx + 6, sy + sr * 0.6);
      ctx.lineTo(sx + 10, sy + sr + 8);
      ctx.stroke();

      // Segment body
      ctx.fillStyle = s % 2 === 0 ? '#558b2f' : '#7cb342';
      ctx.beginPath();
      ctx.arc(sx, sy, sr, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      // Dorsal stripe/spot
      ctx.fillStyle = '#d4e157';
      ctx.beginPath();
      ctx.arc(sx, sy - sr * 0.35, sr * 0.28, 0, Math.PI * 2);
      ctx.fill();
    }

    // Head
    const headBob = Math.sin(t * 7) * 4;
    ctx.fillStyle = '#33691e';
    ctx.beginPath();
    ctx.arc(0, headBob, e.radius * 0.92, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // Antennae / horns
    ctx.strokeStyle = '#0b0908';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(-6, -e.radius * 0.75 + headBob);
    ctx.lineTo(-14, -e.radius - 12 + headBob);
    ctx.moveTo(10, -e.radius * 0.75 + headBob);
    ctx.lineTo(18, -e.radius - 12 + headBob);
    ctx.stroke();

    // Mandibles
    ctx.fillStyle = '#e6dcc8';
    ctx.beginPath();
    ctx.moveTo(18, 8 + headBob);
    ctx.lineTo(36, 16 + headBob);
    ctx.lineTo(14, 20 + headBob);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Glowing eyes
    ctx.fillStyle = '#ffeb3b';
    ctx.beginPath();
    ctx.arc(10, -10 + headBob, 6, 0, Math.PI * 2);
    ctx.arc(24, -6 + headBob, 5, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#0b0908';
    ctx.beginPath();
    ctx.arc(12, -10 + headBob, 2.5, 0, Math.PI * 2);
    ctx.arc(26, -6 + headBob, 2, 0, Math.PI * 2);
    ctx.fill();
  } else if (e.kind === 'boss_poop') {
    // Gigantic coiled poop with squash & stretch, stink fumes and buzzing flies
    const jiggleX = e.state === 'spit' ? 1.09 : 1 + Math.sin(t * 7) * 0.05;
    const jiggleY = e.state === 'spit' ? 0.92 : 1 - Math.sin(t * 7) * 0.05;
    ctx.save();
    ctx.scale(jiggleX, jiggleY);

    // Wavy green stink fumes rising behind/above the coils
    ctx.strokeStyle = 'rgba(154, 205, 50, 0.72)';
    ctx.lineWidth = 3.5;
    ctx.lineCap = 'round';
    for (let f = -1; f <= 1; f++) {
      const fx = f * 20;
      const fyBase = -42 - Math.abs(f) * 4;
      ctx.beginPath();
      for (let step = 0; step <= 4; step++) {
        const px = fx + Math.sin(t * 5 + f * 1.7 + step * 1.1) * 5;
        const py = fyBase - step * 6;
        if (step === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      }
      ctx.stroke();
    }

    // Stacked coiled tiers (bottom to top)
    ctx.strokeStyle = '#0b0908';
    ctx.lineWidth = 3.5;
    const coils = [
      { y: 20, rx: 56, ry: 22, fill: '#5c3a1e', hi: '#7d522d' },
      { y: 2, rx: 45, ry: 19, fill: '#6b4423', hi: '#8c5d34' },
      { y: -15, rx: 33, ry: 16, fill: '#754b27', hi: '#9c6b3f' },
      { y: -30, rx: 20, ry: 12, fill: '#7d522d', hi: '#a67446' }
    ];

    for (const c of coils) {
      // Main plump coil
      ctx.fillStyle = c.fill;
      ctx.beginPath();
      ctx.ellipse(0, c.y, c.rx, c.ry, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      // Glossy top-left highlight
      ctx.fillStyle = c.hi;
      ctx.beginPath();
      ctx.ellipse(-c.rx * 0.25, c.y - c.ry * 0.32, c.rx * 0.42, c.ry * 0.28, -0.15, 0, Math.PI * 2);
      ctx.fill();
    }

    // Curled swirl peak at the very top
    ctx.fillStyle = '#7d522d';
    ctx.beginPath();
    ctx.moveTo(-12, -34);
    ctx.quadraticCurveTo(-4, -58, 13, -52);
    ctx.quadraticCurveTo(6, -42, 12, -33);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Comedic corn specks embedded in the coils
    ctx.fillStyle = '#e9c46a';
    ctx.strokeStyle = '#0b0908';
    ctx.lineWidth = 1.8;
    for (const [cx, cy] of [[-28, 18], [24, 22], [-18, -12], [22, 0]]) {
      ctx.beginPath();
      ctx.ellipse(cx, cy, 4, 3, 0.3, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    }

    // Angry boss face on the middle-front coil
    for (const side of [-1, 1]) {
      const ex = side * 14;
      const ey = -4;
      ctx.fillStyle = '#ffffff';
      ctx.strokeStyle = '#0b0908';
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.arc(ex, ey, 7.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      // Pupil
      ctx.fillStyle = '#0b0908';
      ctx.beginPath();
      ctx.arc(ex + 2, ey + 1, 3.2, 0, Math.PI * 2);
      ctx.fill();

      // Furrowed angry brow
      ctx.strokeStyle = '#0b0908';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(ex - side * 7, ey - 10);
      ctx.lineTo(ex + side * 6, ey - 6);
      ctx.stroke();
    }

    // Grimacing mouth
    ctx.fillStyle = '#2b1810';
    ctx.strokeStyle = '#0b0908';
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.ellipse(0, 12, 14, 6, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // Single goofy tooth
    ctx.fillStyle = '#f8f9fa';
    ctx.beginPath();
    ctx.rect(-5, 7, 5, 5);
    ctx.fill();
    ctx.stroke();

    ctx.restore();

    // 3 tiny buzzing flies orbiting the giant poop
    for (let i = 0; i < 3; i++) {
      const ang = t * (3.2 + i * 0.5) + (i * Math.PI * 2) / 3;
      const fx = Math.cos(ang) * (54 + i * 5);
      const fy = -18 + Math.sin(ang * 2) * 14;
      ctx.fillStyle = 'rgba(230, 240, 255, 0.75)';
      ctx.beginPath();
      ctx.ellipse(fx - 2, fy - 2, 3, 1.5, -0.4, 0, Math.PI * 2);
      ctx.ellipse(fx + 2, fy - 2, 3, 1.5, 0.4, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#181414';
      ctx.beginPath();
      ctx.arc(fx, fy, 2.5, 0, Math.PI * 2);
      ctx.fill();
    }
  } else {
    ctx.fillStyle = '#9c3a3a';
    ctx.beginPath();
    ctx.arc(0, 0, e.radius, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  }

  ctx.restore();
}

export function renderGame(ctx, state, sprites) {
  const { room, enemies, summons = [], projectiles, lasers = [], lavaPools, poisonPools = [], particles, floatTexts, shake, floor } = state;
  const players = state.players || (state.player ? [state.player] : []);
  const isCoop = players.length > 1;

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
    ctx.font = 'bold 17px "Comic Sans MS", sans-serif';
    ctx.textAlign = 'center';
    if (isCoop) {
      ctx.fillText('J1: WASD = Mover   |   IJKL / Mouse = Atacar   |   Q = Arma', ROOM_W / 2, ROOM_H / 2 + 122);
      ctx.fillText('J2: Setas = Mover   |   4 8 6 2 = Atacar   |   5 = Arma', ROOM_W / 2, ROOM_H / 2 + 150);
    } else {
      ctx.fillText('WASD = Mover   |   IJKL / Mouse = Atacar   |   Q = Trocar Arma', ROOM_W / 2, ROOM_H / 2 + 125);
      ctx.font = '15px "Comic Sans MS", sans-serif';
      ctx.fillText('Procure as salas secretas (portas douradas) e derrote a Mosca Gigante!', ROOM_W / 2, ROOM_H / 2 + 152);
    }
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

  // Poison trail pools
  for (const pool of poisonPools) {
    const alpha = Math.min(1, pool.life / 1.0);
    const r = pool.radius * (0.93 + Math.sin(pool.phase * 3.5) * 0.07);
    ctx.save();
    ctx.globalAlpha = alpha * 0.85;
    ctx.fillStyle = '#2f9e44';
    ctx.strokeStyle = '#0b0908';
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.arc(pool.x, pool.y, r, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = '#8ce99a';
    ctx.beginPath();
    ctx.arc(pool.x - 5, pool.y - 4, r * 0.42, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = '#b2f2bb';
    ctx.beginPath();
    ctx.arc(pool.x + 6, pool.y + 4, r * 0.22, 0, Math.PI * 2);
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

  // Trapdoor (hole in the floor after defeating boss)
  if (room.trapdoor) {
    const td = room.trapdoor;
    const pulse = 0.85 + Math.sin(performance.now() * 0.005) * 0.15;
    ctx.save();
    // Outer stone rim
    ctx.fillStyle = '#4e4640';
    ctx.strokeStyle = '#0b0908';
    ctx.lineWidth = 3.5;
    ctx.beginPath();
    ctx.arc(td.x, td.y, td.radius + 7, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // Inner abyssal pit
    ctx.fillStyle = '#080608';
    ctx.beginPath();
    ctx.arc(td.x, td.y, td.radius, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // Depth ring & glowing rim
    ctx.strokeStyle = `rgba(165, 105, 225, ${0.45 * pulse})`;
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.arc(td.x, td.y, td.radius - 4, 0, Math.PI * 2);
    ctx.stroke();

    // Ladder rungs inside hole
    ctx.strokeStyle = '#6c533c';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(td.x - 9, td.y - 16);
    ctx.lineTo(td.x - 9, td.y + 18);
    ctx.moveTo(td.x + 9, td.y - 16);
    ctx.lineTo(td.x + 9, td.y + 18);
    for (let ry = -10; ry <= 12; ry += 7) {
      ctx.moveTo(td.x - 9, td.y + ry);
      ctx.lineTo(td.x + 9, td.y + ry);
    }
    ctx.stroke();

    // Label
    ctx.font = 'bold 14px "Comic Sans MS", sans-serif';
    ctx.textAlign = 'center';
    ctx.strokeStyle = '#0b0908';
    ctx.lineWidth = 3;
    const label = `Descer (Fase ${(floor || 1) + 1})`;
    ctx.strokeText(label, td.x, td.y - td.radius - 14);
    ctx.fillStyle = '#e5b8ff';
    ctx.fillText(label, td.x, td.y - td.radius - 14);
    ctx.restore();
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
      ctx.fillText('🏹', 0, 8);
      ctx.font = 'bold 13px "Comic Sans MS", sans-serif';
      ctx.fillStyle = '#ffd56b';
      ctx.fillText('Estilingue', 0, -24);
    } else if (p.kind === 'boleadeira') {
      ctx.fillText('🪢', 0, 8);
      ctx.font = 'bold 13px "Comic Sans MS", sans-serif';
      ctx.fillStyle = '#8ce99a';
      ctx.fillText('Boleadeira', 0, -24);
    } else if (p.kind === 'boomerang') {
      ctx.fillText('🪃', 0, 8);
      ctx.font = 'bold 13px "Comic Sans MS", sans-serif';
      ctx.fillStyle = '#f59f00';
      ctx.fillText('Bumerangue', 0, -24);
    } else if (p.kind === 'laser') {
      ctx.fillText('⚡', 0, 8);
      ctx.font = 'bold 13px "Comic Sans MS", sans-serif';
      ctx.fillStyle = '#ff6b6b';
      ctx.fillText('Laser', 0, -24);
    } else if (p.kind === 'lava_bucket') {
      ctx.fillText('🪣', 0, 8);
      ctx.font = 'bold 13px "Comic Sans MS", sans-serif';
      ctx.fillStyle = '#ff8c42';
      ctx.fillText('Balde de Lava', 0, -24);
    } else if (p.kind === 'baby_fly') {
      ctx.fillText('🪰', 0, 8);
      ctx.font = 'bold 13px "Comic Sans MS", sans-serif';
      ctx.fillStyle = '#a9e34b';
      ctx.fillText('Mosca Filhote', 0, -24);
    } else if (p.kind === 'albino_caterpillar') {
      ctx.fillText('🐛', 0, 8);
      ctx.font = 'bold 13px "Comic Sans MS", sans-serif';
      ctx.fillStyle = '#f8f9fa';
      ctx.fillText('Lagarta Albina', 0, -24);
    } else if (p.kind === 'golden_tamarin') {
      ctx.fillText('🐒', 0, 8);
      ctx.font = 'bold 13px "Comic Sans MS", sans-serif';
      ctx.fillStyle = '#ffd43b';
      ctx.fillText('Mico-Leão-Dourado', 0, -24);
    } else if (p.kind === 'max_heart') {
      ctx.fillText('💖', 0, 8);
      ctx.font = 'bold 13px "Comic Sans MS", sans-serif';
      ctx.fillStyle = '#ff99c8';
      ctx.fillText('+1 Vida Máxima', 0, -24);
    } else if (p.kind === 'key') {
      ctx.fillText('🔑', 0, 8);
      ctx.font = 'bold 13px "Comic Sans MS", sans-serif';
      ctx.fillStyle = '#ffd56b';
      ctx.fillText('Chave', 0, -24);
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
    const isDirAnim = e.anim.startsWith('move_') || e.anim.startsWith('fly_');
    const drew = sprites.drawFrame(
      ctx,
      e.kind,
      e.anim,
      e.animTime,
      e.x,
      e.y - 4,
      size,
      isDirAnim ? false : e.facingLeft,
      e.hitFlash > 0
    );

    if (!drew) {
      drawCustomEnemy(ctx, e);
    }

    if (e.poisonTimer > 0) {
      ctx.save();
      ctx.fillStyle = '#69db7c';
      ctx.strokeStyle = '#0b0908';
      ctx.lineWidth = 1.5;
      const t = e.animTime * 4;
      for (let b = 0; b < 2; b++) {
        const bx = e.x + Math.sin(t + b * 3.1) * (e.radius * 0.55);
        const by = e.y - e.radius * 0.35 - ((t * 10 + b * 9) % 14);
        ctx.beginPath();
        ctx.arc(bx, by, 3.2, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
      }
      ctx.restore();
    }

    if (!e.isBoss && e.hp < e.maxHp) {
      const bw = 36;
      ctx.fillStyle = '#14100e';
      ctx.fillRect(e.x - bw / 2, e.y - e.radius - 14, bw, 5);
      ctx.fillStyle = '#e2453c';
      ctx.fillRect(e.x - bw / 2, e.y - e.radius - 14, bw * Math.max(0, e.hp / e.maxHp), 5);
    }
  }

  // Players
  const sortedPlayers = [...players].sort((a, b) => a.y - b.y);
  for (const player of sortedPlayers) {
    const isP2 = player.id === 2;
    const accentColor = isP2 ? '#74c0fc' : '#f6c453';

    if (player.dead) {
      ctx.save();
      ctx.globalAlpha = 0.65;
      ctx.fillStyle = '#2d2724';
      ctx.strokeStyle = '#0b0908';
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.ellipse(player.x, player.y + 8, 18, 9, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.font = 'bold 20px sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('💀', player.x, player.y + 4);
      ctx.font = 'bold 12px "Comic Sans MS", sans-serif';
      ctx.fillStyle = accentColor;
      ctx.fillText(`${player.label} Caído`, player.x, player.y - 16);
      ctx.restore();
      continue;
    }

    if (s.kind === 'golden_tamarin') {
      const hop = Math.abs(Math.sin(s.animTime * 8)) * 3;
      const throwBoost = s.biteTimer > 0 ? 1 : 0;

      ctx.fillStyle = 'rgba(0,0,0,0.28)';
      ctx.beginPath();
      ctx.ellipse(s.x, s.y + 11, 12, 4.5, 0, 0, Math.PI * 2);
      ctx.fill();

      ctx.save();
      ctx.translate(s.x, s.y - hop);
      if (s.facingLeft) ctx.scale(-1, 1);

      ctx.strokeStyle = '#0b0908';
      ctx.lineWidth = 2;

      // Golden curled tail
      ctx.strokeStyle = '#f59f00';
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.moveTo(-6, 5);
      ctx.quadraticCurveTo(-17, 2, -14, -9);
      ctx.stroke();
      ctx.strokeStyle = '#0b0908';
      ctx.lineWidth = 1.8;
      ctx.stroke();

      // Golden body
      ctx.fillStyle = '#fab005';
      ctx.beginPath();
      ctx.ellipse(0, 3, 7.5, 8.5, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      // Throwing arm
      ctx.beginPath();
      ctx.moveTo(5, 0);
      ctx.lineTo(12, throwBoost ? -7 : 3);
      ctx.stroke();

      // Fluffy lion mane (spiky golden-orange ring)
      ctx.fillStyle = '#f76707';
      ctx.beginPath();
      for (let i = 0; i < 10; i++) {
        const a = (i / 10) * Math.PI * 2;
        const r = i % 2 === 0 ? 12.5 : 9.5;
        const mx = Math.cos(a) * r;
        const my = -6 + Math.sin(a) * r;
        if (i === 0) ctx.moveTo(mx, my);
        else ctx.lineTo(mx, my);
      }
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      // Dark brown tamarin face
      ctx.fillStyle = '#5c3a21';
      ctx.beginPath();
      ctx.arc(1, -6, 6.2, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      // Bright eyes
      ctx.fillStyle = '#fff3bf';
      ctx.beginPath();
      ctx.arc(-1, -7, 1.5, 0, Math.PI * 2);
      ctx.arc(3.5, -7, 1.5, 0, Math.PI * 2);
      ctx.fill();

      ctx.restore();
      continue;
    }

    if (player.invulnTimer <= 0 || Math.floor(player.invulnTimer * 16) % 2 === 0) {
      ctx.fillStyle = 'rgba(0,0,0,0.38)';
      ctx.beginPath();
      ctx.ellipse(player.x, player.y + 18, 17, 7, 0, 0, Math.PI * 2);
      ctx.fill();

      if (isCoop) {
        ctx.save();
        ctx.strokeStyle = isP2 ? 'rgba(77, 171, 247, 0.78)' : 'rgba(246, 196, 83, 0.78)';
        ctx.lineWidth = 2.5;
        ctx.beginPath();
        ctx.ellipse(player.x, player.y + 18, 20, 9, 0, 0, Math.PI * 2);
        ctx.stroke();
        ctx.restore();
      }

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

      const extraFilter = isP2 ? 'hue-rotate(175deg) saturate(1.15)' : '';
      const drewPlayer = sprites.drawFrame(
        ctx,
        'player',
        anim,
        player.animTime,
        player.x,
        player.y - 6,
        86,
        flip,
        false,
        extraFilter
      );
      if (!drewPlayer) {
        ctx.fillStyle = isP2 ? '#4dabf7' : '#e59a38';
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
        ctx.strokeStyle = isP2 ? '#d0ebff' : '#fff3d6';
        ctx.lineWidth = 5;
        ctx.beginPath();
        ctx.arc(0, 0, 26, -0.8, 0.8);
        ctx.stroke();
        ctx.restore();
      }

      // Subtle aim direction chevron
      const aimLen = Math.hypot(player.aimX, player.aimY);
      if (aimLen > 0.1) {
        const ux = player.aimX / aimLen;
        const uy = player.aimY / aimLen;
        const ang = Math.atan2(uy, ux);
        ctx.save();
        ctx.translate(player.x + ux * 32, player.y + uy * 32);
        ctx.rotate(ang);
        ctx.fillStyle = isP2 ? 'rgba(116, 192, 252, 0.8)' : 'rgba(246, 196, 83, 0.72)';
        ctx.strokeStyle = 'rgba(11, 9, 8, 0.85)';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(7, 0);
        ctx.lineTo(-4, -5);
        ctx.lineTo(-2, 0);
        ctx.lineTo(-4, 5);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
        ctx.restore();
      }

      if (isCoop) {
        ctx.save();
        ctx.font = 'bold 12px "Comic Sans MS", sans-serif';
        ctx.textAlign = 'center';
        ctx.strokeStyle = '#0b0908';
        ctx.lineWidth = 3;
        ctx.strokeText(player.label, player.x, player.y - 42);
        ctx.fillStyle = accentColor;
        ctx.fillText(player.label, player.x, player.y - 42);
        ctx.restore();
      }
    }
  }

  // Summons (companions)
  for (const s of summons) {
    if (s.kind === 'albino_caterpillar') {
      const wiggle = s.animTime * 9;
      ctx.fillStyle = 'rgba(0,0,0,0.28)';
      ctx.beginPath();
      ctx.ellipse(s.x, s.y + 11, 15, 5, 0, 0, Math.PI * 2);
      ctx.fill();

      ctx.save();
      ctx.translate(s.x, s.y);
      if (s.facingLeft) ctx.scale(-1, 1);

      ctx.strokeStyle = '#0b0908';
      ctx.lineWidth = 2.2;

      // Tail poison droplet
      ctx.fillStyle = '#69db7c';
      ctx.beginPath();
      ctx.arc(-15, 3 + Math.sin(wiggle) * 1.5, 3.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      // Segmented albino body (tail to head)
      const segments = [
        { x: -11, r: 5.5 },
        { x: -6, r: 6.2 },
        { x: -1, r: 6.8 },
        { x: 4.5, r: 7.2 }
      ];
      for (let i = 0; i < segments.length; i++) {
        const seg = segments[i];
        const sy = Math.sin(wiggle - i * 0.9) * 2.2;
        // Tiny legs
        ctx.beginPath();
        ctx.moveTo(seg.x - 1.5, sy + seg.r - 1);
        ctx.lineTo(seg.x - 2.5, sy + seg.r + 3);
        ctx.moveTo(seg.x + 1.5, sy + seg.r - 1);
        ctx.lineTo(seg.x + 2.5, sy + seg.r + 3);
        ctx.stroke();

        ctx.fillStyle = i % 2 === 0 ? '#f8f9fa' : '#fff5f5';
        ctx.beginPath();
        ctx.arc(seg.x, sy, seg.r, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
      }

      // Head
      const hy = Math.sin(wiggle - 3.6) * 1.8;
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.arc(10, hy - 1, 7.6, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      // Pale pink antennae
      ctx.strokeStyle = '#0b0908';
      ctx.lineWidth = 1.8;
      ctx.beginPath();
      ctx.moveTo(11, hy - 7);
      ctx.lineTo(14, hy - 13);
      ctx.moveTo(8, hy - 7);
      ctx.lineTo(9, hy - 13);
      ctx.stroke();

      ctx.fillStyle = '#ffa8a8';
      ctx.beginPath();
      ctx.arc(14, hy - 13, 1.8, 0, Math.PI * 2);
      ctx.arc(9, hy - 13, 1.8, 0, Math.PI * 2);
      ctx.fill();

      // Albino pink/red eye
      ctx.fillStyle = '#ff6b8b';
      ctx.strokeStyle = '#0b0908';
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.arc(13, hy - 2.5, 2.4, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      ctx.restore();
      continue;
    }

    if (s.kind === 'golden_tamarin') {
      const hop = Math.abs(Math.sin(s.animTime * 8)) * 3;
      const throwBoost = s.biteTimer > 0 ? 1 : 0;

      ctx.fillStyle = 'rgba(0,0,0,0.28)';
      ctx.beginPath();
      ctx.ellipse(s.x, s.y + 11, 12, 4.5, 0, 0, Math.PI * 2);
      ctx.fill();

      ctx.save();
      ctx.translate(s.x, s.y - hop);
      if (s.facingLeft) ctx.scale(-1, 1);

      ctx.strokeStyle = '#0b0908';
      ctx.lineWidth = 2;

      // Golden curled tail
      ctx.strokeStyle = '#f59f00';
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.moveTo(-6, 5);
      ctx.quadraticCurveTo(-17, 2, -14, -9);
      ctx.stroke();
      ctx.strokeStyle = '#0b0908';
      ctx.lineWidth = 1.8;
      ctx.stroke();

      // Golden body
      ctx.fillStyle = '#fab005';
      ctx.beginPath();
      ctx.ellipse(0, 3, 7.5, 8.5, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      // Throwing arm
      ctx.beginPath();
      ctx.moveTo(5, 0);
      ctx.lineTo(12, throwBoost ? -7 : 3);
      ctx.stroke();

      // Fluffy lion mane (spiky golden-orange ring)
      ctx.fillStyle = '#f76707';
      ctx.beginPath();
      for (let i = 0; i < 10; i++) {
        const a = (i / 10) * Math.PI * 2;
        const r = i % 2 === 0 ? 12.5 : 9.5;
        const mx = Math.cos(a) * r;
        const my = -6 + Math.sin(a) * r;
        if (i === 0) ctx.moveTo(mx, my);
        else ctx.lineTo(mx, my);
      }
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      // Dark brown tamarin face
      ctx.fillStyle = '#5c3a21';
      ctx.beginPath();
      ctx.arc(1, -6, 6.2, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      // Bright eyes
      ctx.fillStyle = '#fff3bf';
      ctx.beginPath();
      ctx.arc(-1, -7, 1.5, 0, Math.PI * 2);
      ctx.arc(3.5, -7, 1.5, 0, Math.PI * 2);
      ctx.fill();

      ctx.restore();
      continue;
    }

    const bob = Math.sin(s.animTime * 10) * 3;
    const flap = Math.sin(s.animTime * 42) * 0.45;
    const biteScale = s.biteTimer > 0 ? 1.24 : 1;

    // Ground shadow
    ctx.fillStyle = 'rgba(0,0,0,0.28)';
    ctx.beginPath();
    ctx.ellipse(s.x, s.y + 18, 9, 4, 0, 0, Math.PI * 2);
    ctx.fill();

    ctx.save();
    ctx.translate(s.x, s.y + bob);
    if (s.facingLeft) ctx.scale(-biteScale, biteScale);
    else ctx.scale(biteScale, biteScale);

    ctx.strokeStyle = '#0b0908';
    ctx.lineWidth = 2.5;

    // Fluttering translucent wings
    ctx.fillStyle = 'rgba(225, 242, 255, 0.8)';
    ctx.save();
    ctx.rotate(-0.45 + flap);
    ctx.beginPath();
    ctx.ellipse(-4, -9, 9, 4.5, -0.35, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.restore();

    ctx.save();
    ctx.rotate(0.45 - flap);
    ctx.beginPath();
    ctx.ellipse(2, -9, 8, 4, 0.35, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.restore();

    // Plump little body
    ctx.fillStyle = '#3c4928';
    ctx.beginPath();
    ctx.ellipse(-2, 1, 10, 7.5, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // Cute/fierce big compound eyes
    ctx.fillStyle = '#ff6b35';
    ctx.beginPath();
    ctx.arc(6, -2, 4.2, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = '#ffd166';
    ctx.beginPath();
    ctx.arc(7.5, -3, 1.5, 0, Math.PI * 2);
    ctx.fill();

    ctx.restore();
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
    } else if (pr.kind === 'coconut') {
      ctx.fillStyle = '#6b4226';
      ctx.beginPath();
      ctx.arc(0, 0, pr.radius, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#3b2212';
      ctx.beginPath();
      ctx.arc(-2, -1.5, 1.3, 0, Math.PI * 2);
      ctx.arc(1.8, -1.5, 1.3, 0, Math.PI * 2);
      ctx.arc(0, 2, 1.3, 0, Math.PI * 2);
      ctx.fill();
    } else if (pr.kind === 'boomerang') {
      ctx.fillStyle = '#e69b3a';
      ctx.beginPath();
      ctx.moveTo(-10, -8);
      ctx.quadraticCurveTo(8, -10, 11, 8);
      ctx.quadraticCurveTo(2, -1, -10, -8);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
    } else if (pr.kind === 'bone') {
      ctx.fillStyle = '#efe6d5';
      ctx.fillRect(-8, -3, 16, 6);
      ctx.strokeRect(-8, -3, 16, 6);
    } else if (pr.kind === 'curse_orb') {
      ctx.fillStyle = '#b948e8';
      ctx.beginPath();
      ctx.arc(0, 0, pr.radius, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#ffd6ff';
      ctx.beginPath();
      ctx.arc(-2, -2, pr.radius * 0.4, 0, Math.PI * 2);
      ctx.fill();
    } else if (pr.kind === 'stone_shard') {
      ctx.fillStyle = '#9aa0a6';
      ctx.beginPath();
      ctx.moveTo(pr.radius + 2, 0);
      ctx.lineTo(-pr.radius, -pr.radius * 0.75);
      ctx.lineTo(-pr.radius * 0.5, 0);
      ctx.lineTo(-pr.radius, pr.radius * 0.75);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
    } else if (pr.kind === 'poop_glob') {
      ctx.fillStyle = '#6b4423';
      ctx.beginPath();
      ctx.arc(0, 0, pr.radius, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#9c6b3f';
      ctx.beginPath();
      ctx.arc(-pr.radius * 0.25, -pr.radius * 0.25, pr.radius * 0.35, 0, Math.PI * 2);
      ctx.fill();
    } else if (pr.kind === 'stink_orb') {
      ctx.fillStyle = '#84a92c';
      ctx.beginPath();
      ctx.arc(0, 0, pr.radius, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#d9f96b';
      ctx.beginPath();
      ctx.arc(-2, -2, pr.radius * 0.38, 0, Math.PI * 2);
      ctx.fill();
    } else {
      ctx.fillStyle = pr.kind === 'boss_spit' ? '#b8e93c' : '#74c655';
      ctx.beginPath();
      ctx.arc(0, 0, pr.radius, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    }
    ctx.restore();
  }

  // Laser beams
  for (const l of lasers) {
    const alpha = Math.max(0, l.life / l.maxLife);
    ctx.save();
    ctx.lineCap = 'round';
    ctx.globalAlpha = alpha * 0.45;
    ctx.strokeStyle = '#ff2a55';
    ctx.lineWidth = 18;
    ctx.beginPath();
    ctx.moveTo(l.x1, l.y1);
    ctx.lineTo(l.x2, l.y2);
    ctx.stroke();

    ctx.globalAlpha = alpha * 0.85;
    ctx.strokeStyle = '#ff6b8b';
    ctx.lineWidth = 9;
    ctx.beginPath();
    ctx.moveTo(l.x1, l.y1);
    ctx.lineTo(l.x2, l.y2);
    ctx.stroke();

    ctx.globalAlpha = alpha;
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 3.5;
    ctx.beginPath();
    ctx.moveTo(l.x1, l.y1);
    ctx.lineTo(l.x2, l.y2);
    ctx.stroke();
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
