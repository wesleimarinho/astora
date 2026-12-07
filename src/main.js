import { SpriteBank } from './renderer.js';
import { GameEngine } from './engine.js';

const canvas = document.getElementById('game-canvas');
const minimap = document.getElementById('minimap');
const hudEl = document.getElementById('hud');
const heartsEl = document.getElementById('hearts');
const weaponBadge = document.getElementById('weapon-badge');
const keyBadge = document.getElementById('key-badge');
const lavaBadge = document.getElementById('lava-badge');
const roomTitle = document.getElementById('room-title');
const bossBarWrap = document.getElementById('boss-bar-wrap');
const bossBarFill = document.getElementById('boss-bar-fill');
const overlayMenu = document.getElementById('overlay-menu');
const overlayEnd = document.getElementById('overlay-end');
const endTitle = document.getElementById('end-title');
const endDesc = document.getElementById('end-desc');
const toastEl = document.getElementById('toast');

let toastTimer = null;

const ui = {
  showHud() {
    hudEl.classList.remove('hidden');
  },
  hideOverlays() {
    overlayMenu.classList.add('hidden');
    overlayEnd.classList.add('hidden');
  },
  showEnd(title, desc, won) {
    endTitle.textContent = title;
    endTitle.style.color = won ? '#8ce99a' : '#ff7b72';
    endDesc.textContent = desc;
    overlayEnd.classList.remove('hidden');
  },
  showToast(msg) {
    toastEl.textContent = msg;
    toastEl.classList.remove('hidden');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => toastEl.classList.add('hidden'), 2500);
  },
  updateHud(player, room, floor = 1) {
    heartsEl.innerHTML = '';
    for (let i = 0; i < player.maxHp; i++) {
      const span = document.createElement('span');
      span.textContent = '♥';
      if (player.hp >= i + 1) span.className = 'heart-full';
      else if (player.hp >= i + 0.5) span.className = 'heart-half';
      else span.className = 'heart-empty';
      heartsEl.appendChild(span);
    }
    weaponBadge.textContent =
      player.weapon === 'boleadeira'
        ? '🪢 Boleadeira (Q)'
        : player.weapon === 'slingshot'
          ? '🪃 Estilingue (Q)'
          : '✊ Soco';
    keyBadge.textContent = `🔑 ${player.keys || 0}`;
    lavaBadge.classList.toggle('hidden', !player.hasLavaBucket);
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

const sprites = new SpriteBank();
const engine = new GameEngine(canvas, minimap, sprites, ui);

sprites.load().then(() => {
  engine.startLoop();
});

document.getElementById('btn-start').addEventListener('click', () => {
  engine.startNewRun();
});

document.getElementById('btn-restart').addEventListener('click', () => {
  engine.startNewRun();
});
