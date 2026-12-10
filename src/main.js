import { SpriteBank } from './renderer.js';
import { GameEngine } from './engine.js';
import { RunLogger } from './runlog.js';

const canvas = document.getElementById('game-canvas');
const minimap = document.getElementById('minimap');
const hudEl = document.getElementById('hud');
const heartsEl = document.getElementById('hearts');
const p1Tag = document.getElementById('p1-tag');
const p2Hud = document.getElementById('p2-hud');
const heartsP2El = document.getElementById('hearts-p2');
const weaponBadge = document.getElementById('weapon-badge');
const weaponBadgeP2 = document.getElementById('weapon-badge-p2');
const keyBadge = document.getElementById('key-badge');
const lavaBadge = document.getElementById('lava-badge');
const flyBadge = document.getElementById('fly-badge');
const caterpillarBadge = document.getElementById('caterpillar-badge');
const tamarinBadge = document.getElementById('tamarin-badge');
const roomTitle = document.getElementById('room-title');
const bossBarWrap = document.getElementById('boss-bar-wrap');
const bossBarFill = document.getElementById('boss-bar-fill');
const overlayMenu = document.getElementById('overlay-menu');
const overlayEnd = document.getElementById('overlay-end');
const endTitle = document.getElementById('end-title');
const endDesc = document.getElementById('end-desc');
const toastEl = document.getElementById('toast');
const touchControlsEl = document.getElementById('touch-controls');
const stickMoveEl = document.getElementById('stick-move');
const stickAimEl = document.getElementById('stick-aim');
const btnWeapon = document.getElementById('btn-weapon');
const btnWeaponIcon = document.getElementById('btn-weapon-icon');
const btnWeaponText = document.getElementById('btn-weapon-text');
const btnHudRestart = document.getElementById('btn-hud-restart');
const btnStart2p = document.getElementById('btn-start-2p');
const pcOnlyEls = document.querySelectorAll('.pc-only');

let toastTimer = null;
let isTouchDevice =
  window.matchMedia('(pointer: coarse)').matches ||
  'ontouchstart' in window ||
  navigator.maxTouchPoints > 0;

function syncPcOnlyVisibility() {
  for (const el of pcOnlyEls) {
    el.classList.toggle('hidden', isTouchDevice);
  }
}

function syncTouchVisibility() {
  syncPcOnlyVisibility();
  if (!touchControlsEl) return;
  const shouldShow = isTouchDevice && engine.running && !engine.ended;
  touchControlsEl.classList.toggle('hidden', !shouldShow);
}

function renderHearts(container, player) {
  container.innerHTML = '';
  for (let i = 0; i < player.maxHp; i++) {
    const span = document.createElement('span');
    span.textContent = '♥';
    if (player.dead) span.className = 'heart-empty';
    else if (player.hp >= i + 1) span.className = 'heart-full';
    else if (player.hp >= i + 0.5) span.className = 'heart-half';
    else span.className = 'heart-empty';
    container.appendChild(span);
  }
}

function formatWeaponLabel(player, keyHint) {
  if (player.dead) return '💀 Caído';
  const count = player.weaponCounts?.[player.weapon] || 1;
  const countTag = count > 1 ? ` (${count})` : '';
  if (player.weapon === 'laser') return `⚡ Laser${countTag} (${keyHint})`;
  if (player.weapon === 'boomerang') return `🪃 Bumerangue${countTag} (${keyHint})`;
  if (player.weapon === 'boleadeira') return `🪢 Boleadeira${countTag} (${keyHint})`;
  if (player.weapon === 'slingshot') return `🏹 Estilingue${countTag} (${keyHint})`;
  return '✊ Soco';
}

const ui = {
  showHud() {
    hudEl.classList.remove('hidden');
    syncTouchVisibility();
  },
  hideOverlays() {
    overlayMenu.classList.add('hidden');
    overlayEnd.classList.add('hidden');
    syncTouchVisibility();
  },
  showEnd(title, desc, won) {
    runLogger.end(won ? 'venceu' : 'morreu', won ? 'vitoria' : 'morte');
    endTitle.textContent = title;
    endTitle.style.color = won ? '#8ce99a' : '#ff7b72';
    endDesc.textContent = desc;
    overlayEnd.classList.remove('hidden');
    syncTouchVisibility();
  },
  showToast(msg) {
    toastEl.textContent = msg;
    toastEl.classList.remove('hidden');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => toastEl.classList.add('hidden'), 2500);
  },
  updateHud(playersOrPlayer, room, floor = 1, keys = 0) {
    const players = Array.isArray(playersOrPlayer) ? playersOrPlayer : [playersOrPlayer];
    const p1 = players[0];
    const p2 = players[1] || null;
    const isCoop = Boolean(p2);

    p1Tag.classList.toggle('hidden', !isCoop);
    p2Hud.classList.toggle('hidden', !isCoop);

    renderHearts(heartsEl, p1);
    weaponBadge.textContent = formatWeaponLabel(p1, 'Q');

    if (p2) {
      renderHearts(heartsP2El, p2);
      weaponBadgeP2.textContent = formatWeaponLabel(p2, '5');
    }

    if (btnWeaponIcon && btnWeaponText) {
      const iconMap = { punch: '✊', slingshot: '🏹', boleadeira: '🪢', boomerang: '🪃', laser: '⚡' };
      const nameMap = { punch: 'Soco', slingshot: 'Estilingue', boleadeira: 'Boleadeira', boomerang: 'Bumerangue', laser: 'Laser' };
      const count = p1.weaponCounts?.[p1.weapon] || 1;
      const countTag = count > 1 ? ` (${count})` : '';
      btnWeaponIcon.textContent = iconMap[p1.weapon] || '✊';
      btnWeaponText.textContent = `${nameMap[p1.weapon] || 'Soco'}${countTag}`;
      const unlockedCount =
        1 +
        (p1.hasSlingshot ? 1 : 0) +
        (p1.hasBoleadeira ? 1 : 0) +
        (p1.hasBoomerang ? 1 : 0) +
        (p1.hasLaser ? 1 : 0);
      btnWeapon.classList.toggle('has-multiple', unlockedCount > 1);
    }

    keyBadge.textContent = `🔑 ${keys || 0}`;
    lavaBadge.classList.toggle('hidden', !players.some((p) => p.hasLavaBucket));
    if (flyBadge) flyBadge.classList.toggle('hidden', !players.some((p) => p.hasBabyFly));
    if (caterpillarBadge) caterpillarBadge.classList.toggle('hidden', !players.some((p) => p.hasAlbinoCaterpillar));
    if (tamarinBadge) tamarinBadge.classList.toggle('hidden', !players.some((p) => p.hasGoldenTamarin));
    roomTitle.textContent = `Fase ${floor} • ${room.title}`;
  },
  updateBossBar(boss) {
    if (!boss) {
      bossBarWrap.classList.add('hidden');
      return;
    }
    const bossNameEl = bossBarWrap.querySelector('.boss-name');
    if (bossNameEl) {
      bossNameEl.textContent = boss.name || 'MOSCA GIGANTE';
    }
    bossBarWrap.classList.remove('hidden');
    bossBarFill.style.width = `${Math.max(0, (boss.hp / boss.maxHp) * 100)}%`;
  }
};

const HD_STORAGE_KEY = 'astora_hd_sprites';
const chkHdSprites = document.getElementById('chk-hd-sprites');
const savedHd = (() => {
  try {
    return localStorage.getItem(HD_STORAGE_KEY) === '1';
  } catch {
    return false;
  }
})();
if (chkHdSprites) {
  chkHdSprites.checked = savedHd;
}

const sprites = new SpriteBank();
const engine = new GameEngine(canvas, minimap, sprites, ui);
syncPcOnlyVisibility();

// Registro de partidas no banco (via /api/runs)
const runLogger = new RunLogger(engine, { isTouch: () => isTouchDevice });
const startRunOriginal = engine.startNewRun.bind(engine);
engine.startNewRun = (playerCount) => {
  if (runLogger.active && engine.running && !engine.ended) {
    runLogger.end('abandonou', 'nova_run');
  }
  startRunOriginal(playerCount);
  runLogger.start();
};

window.addEventListener('pagehide', () => {
  if (runLogger.active && engine.running && !engine.ended) {
    runLogger.end('abandonou', 'fechou_pagina', { beacon: true });
  }
});

document.addEventListener('visibilitychange', () => {
  if (document.visibilityState === 'hidden' && engine.running && !engine.ended) {
    runLogger.checkpoint();
  }
});

sprites.load(savedHd).then(() => {
  engine.startLoop();
});

if (chkHdSprites) {
  chkHdSprites.addEventListener('change', async () => {
    const hd = chkHdSprites.checked;
    try {
      localStorage.setItem(HD_STORAGE_KEY, hd ? '1' : '0');
    } catch {
      // ignore storage errors
    }
    chkHdSprites.disabled = true;
    await sprites.load(hd);
    chkHdSprites.disabled = false;
    ui.showToast(hd ? 'Sprites em HD ativados!' : 'Sprites padrão ativados!', 1.6);
  });
}

document.getElementById('btn-start').addEventListener('click', () => {
  engine.startNewRun(1);
});

if (btnStart2p) {
  btnStart2p.addEventListener('click', () => {
    if (isTouchDevice) return;
    engine.startNewRun(2);
  });
}

document.getElementById('btn-restart').addEventListener('click', () => {
  engine.startNewRun(engine.playerCount);
});

document.getElementById('btn-menu').addEventListener('click', () => {
  engine.running = false;
  engine.ended = false;
  hudEl.classList.add('hidden');
  overlayEnd.classList.add('hidden');
  overlayMenu.classList.remove('hidden');
  syncTouchVisibility();
});

btnHudRestart.addEventListener('click', () => {
  engine.startNewRun(engine.playerCount);
});

weaponBadge.addEventListener('click', () => {
  engine.cycleWeapon(0);
});

if (weaponBadgeP2) {
  weaponBadgeP2.addEventListener('click', () => {
    engine.cycleWeapon(1);
  });
}

btnWeapon.addEventListener('pointerdown', (e) => {
  e.preventDefault();
  e.stopPropagation();
  engine.cycleWeapon(0);
});

window.addEventListener(
  'touchstart',
  () => {
    if (!isTouchDevice) {
      isTouchDevice = true;
      syncTouchVisibility();
    }
  },
  { passive: true, once: true }
);

function bindVirtualStick(stickEl, { deadzone = 0.16, onUpdate }) {
  const knobEl = stickEl.querySelector('.stick-knob');
  let activePointerId = null;

  const resetStick = () => {
    activePointerId = null;
    stickEl.classList.remove('active');
    if (knobEl) knobEl.style.transform = 'translate(0px, 0px)';
    onUpdate(false, 0, 0, 0, false);
  };

  const handleMove = (clientX, clientY) => {
    const rect = stickEl.getBoundingClientRect();
    const cx = rect.left + rect.width / 2;
    const cy = rect.top + rect.height / 2;
    const maxRadius = Math.max(24, rect.width * 0.34);

    let dx = clientX - cx;
    let dy = clientY - cy;
    const dist = Math.hypot(dx, dy);
    const clampedDist = Math.min(dist, maxRadius);
    const ux = dist > 0.001 ? dx / dist : 0;
    const uy = dist > 0.001 ? dy / dist : 0;

    if (knobEl) {
      knobEl.style.transform = `translate(${(ux * clampedDist).toFixed(1)}px, ${(uy * clampedDist).toFixed(1)}px)`;
    }

    const mag = clampedDist / maxRadius;
    const pastDeadzone = mag > deadzone;
    const scaledMag = pastDeadzone ? (mag - deadzone) / (1 - deadzone) : 0;
    onUpdate(true, ux, uy, scaledMag, pastDeadzone);
  };

  stickEl.addEventListener('pointerdown', (e) => {
    if (activePointerId !== null) return;
    e.preventDefault();
    activePointerId = e.pointerId;
    stickEl.classList.add('active');
    try {
      stickEl.setPointerCapture(e.pointerId);
    } catch (_) {
      // Ignore if pointer capture is unavailable
    }
    handleMove(e.clientX, e.clientY);
  });

  stickEl.addEventListener('pointermove', (e) => {
    if (e.pointerId !== activePointerId) return;
    e.preventDefault();
    handleMove(e.clientX, e.clientY);
  });

  const endHandler = (e) => {
    if (e.pointerId !== activePointerId) return;
    e.preventDefault();
    resetStick();
  };

  stickEl.addEventListener('pointerup', endHandler);
  stickEl.addEventListener('pointercancel', endHandler);
  stickEl.addEventListener('lostpointercapture', () => {
    if (activePointerId !== null) resetStick();
  });
}

bindVirtualStick(stickMoveEl, {
  deadzone: 0.16,
  onUpdate: (active, ux, uy, mag, pastDeadzone) => {
    if (!active || !pastDeadzone) {
      engine.setTouchMove(0, 0);
    } else {
      engine.setTouchMove(ux * mag, uy * mag);
    }
  }
});

bindVirtualStick(stickAimEl, {
  deadzone: 0.2,
  onUpdate: (active, ux, uy, _mag, pastDeadzone) => {
    if (!active) {
      engine.setTouchAim(false, 0, 0, false);
    } else {
      engine.setTouchAim(true, ux, uy, pastDeadzone);
    }
  }
});
