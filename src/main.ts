import "./styles.css";
import { attachKeyboard } from "./input/keyboard";
import { attachMouse } from "./input/mouse";
import { quantizeDir, Stick } from "./input/touch";
import { Connection } from "./net/connection";
import { SnapshotBuffer } from "./net/interpolation";
import type { PlayerSnapshot, ServerMessage } from "./net/protocol";
import { Renderer, screenToWorld } from "./render/renderer";
import { CollisionMap } from "./sim/collision";
import { Predictor } from "./sim/prediction";
import { Hud } from "./ui/hud";
import { initMenu } from "./ui/menu";

const canvas = document.getElementById("game-canvas") as HTMLCanvasElement;
const renderer = new Renderer(canvas);
const hud = new Hud();
const buffer = new SnapshotBuffer(100);
const isTouch = matchMedia("(pointer: coarse)").matches;

let myId: number | null = null;
let tickRate = 25;
let roomLabel = "-";
let joined = false;
let myPos: { x: number; y: number } | null = null;
let mouseCss = { x: 0, y: 0 };
let kbDir: number | null = null;
let lastSentDir: number | null = null; // null = idle
let touchMove = { active: false, dir: 0 };
let touchAim = { active: false, dir: 0 };
/** Skill disparada pelo analógico de mira (alternada pelo botão). */
let touchSkill = 1;
let lastAimSend = 0;

// Predição do jogador local (desligada com ?pred=0; tecla P alterna em runtime)
let predEnabled = new URLSearchParams(location.search).get("pred") !== "0";
let predictor: Predictor | null = null;
let collisionMap: CollisionMap | null = null;
let mySpeed: number | null = null;
let latestMe: PlayerSnapshot | null = null;
let lastFrameTime = 0;
let tickAcc = 0;
let serverSupportsPred = true;

function resetPredictor(): void {
  predictor = collisionMap ? new Predictor(collisionMap, tickRate) : null;
  if (predictor) {
    if (mySpeed !== null) predictor.setMoveSpeed(mySpeed);
    predictor.setMove(lastSentDir, conn.currentSeq);
    if (latestMe) predictor.onServerState(latestMe);
  }
  tickAcc = 0;
}

const conn: Connection = new Connection({
  onState(state) {
    if (state === "reconnecting") hud.setBanner("Reconectando...");
    else hud.setBanner(null);
    if (state === "open") lastSentDir = null;
    if (state === "reconnecting" && !joined) menu.setStatus("Falha ao conectar. Tentando de novo...");
  },
  onMessage(msg: ServerMessage, recv: number) {
    switch (msg.type) {
      case "welcome":
        myId = msg.player_id;
        tickRate = msg.tick_rate || 25;
        roomLabel = msg.room_id;
        buffer.clear();
        renderer.effects.clear();
        renderer.setMap(msg.map);
        collisionMap = new CollisionMap(msg.map);
        latestMe = null;
        resetPredictor();
        joined = true;
        menu.hide();
        hud.show();
        break;
      case "snapshot":
        buffer.push(msg, recv);
        renderer.effects.ingest(msg.players, msg.enemies, msg.events, recv);
        latestMe = msg.players.find((p) => p.id === myId) ?? null;
        // server sem ack_ticks (versão antiga): sem replay a predição só atrapalha, então fica desligada
        serverSupportsPred = !latestMe || latestMe.ack_ticks !== undefined;
        if (latestMe && predictor && serverSupportsPred) predictor.onServerState(latestMe);
        break;
      case "stats":
        if (msg.net_id === myId && typeof msg.stats.move_speed === "number") {
          mySpeed = msg.stats.move_speed;
          predictor?.setMoveSpeed(mySpeed);
        }
        break;
      default:
        break;
    }
  },
});

const menu = initMenu((room, name) => conn.connect(room, name));

function effectiveDir(): number | null {
  if (touchMove.active) return quantizeDir(touchMove.dir);
  return kbDir;
}

function syncMove(): void {
  const d = effectiveDir();
  if (d === lastSentDir) return;
  lastSentDir = d;
  const seq = conn.sendAction(d === null ? { kind: "idle" } : { kind: "move", dir: d });
  predictor?.setMove(d, seq);
}

function sendSkill(skillId: number, dir: number): void {
  const seq = conn.sendAction({ kind: "skill", skill_id: skillId, dir });
  predictor?.useSkill(skillId, dir, seq);
}

function skillToMouse(skillId: number, cssX: number, cssY: number): void {
  if (!joined || !myPos) return;
  const w = screenToWorld(renderer.camera, renderer.cssW, renderer.cssH, cssX, cssY);
  sendSkill(skillId, Math.atan2(w.y - myPos.y, w.x - myPos.x));
}

attachKeyboard({
  onDir(d) {
    kbDir = d;
    if (joined) syncMove();
  },
  onSkillKey: (id) => skillToMouse(id, mouseCss.x, mouseCss.y),
  onTogglePrediction() {
    predEnabled = !predEnabled;
    if (predEnabled) resetPredictor();
    else predictor = null;
  },
});
attachMouse(canvas, {
  onMove(x, y) {
    mouseCss = { x, y };
  },
  onSkill: skillToMouse,
});

if (isTouch) {
  document.getElementById("touch-controls")!.classList.remove("hidden");
  hud.setTouch(true);
  new Stick(document.getElementById("stick-move")!, document.querySelector("#stick-move .stick-knob")!, (v) => {
    touchMove = { active: v.active, dir: v.dir };
    if (joined) syncMove();
  });
  new Stick(document.getElementById("stick-aim")!, document.querySelector("#stick-aim .stick-knob")!, (v) => {
    touchAim = { active: v.active, dir: v.dir };
  });
  const btn = document.getElementById("btn-skill-toggle")!;
  const label = document.getElementById("aim-label")!;
  const skillName = (id: number): string => (id === 2 ? "Bola de Fogo" : "Golpe");
  const syncSkillBtn = (): void => {
    btn.textContent = skillName(touchSkill);
    btn.classList.toggle("skill-2", touchSkill === 2);
    label.textContent = `MIRA / ${skillName(touchSkill).toUpperCase()}`;
  };
  btn.addEventListener("pointerdown", (e) => {
    e.preventDefault();
    touchSkill = touchSkill === 1 ? 2 : 1;
    syncSkillBtn();
  });
  syncSkillBtn();
}

void renderer.sprites.load();

function frame(now: number): void {
  const dtMs = lastFrameTime ? Math.min(now - lastFrameTime, 250) : 0;
  lastFrameTime = now;
  const state = buffer.sample(now);

  let override: { x: number; y: number; facing: number; moving: boolean } | undefined;
  if (predEnabled && serverSupportsPred && predictor && predictor.ready && joined) {
    tickAcc += dtMs;
    let n = 0;
    while (tickAcc >= predictor.tickMs) {
      if (n < 5) predictor.tick();
      n++;
      tickAcc -= predictor.tickMs;
    }
    if (n > 5) tickAcc = 0; // descarta o excesso de catch-up
    const rp = predictor.renderPos(tickAcc / predictor.tickMs, dtMs);
    override = { x: rp.x, y: rp.y, facing: predictor.facing, moving: predictor.moving };
  }
  myPos = renderer.draw(state, myId, now, override);

  if (touchAim.active && joined && now - lastAimSend > 250) {
    lastAimSend = now;
    sendSkill(touchSkill, touchAim.dir);
  }

  if (state && joined) {
    const me = state.latest.players.find((p) => p.id === myId);
    hud.update(me, tickRate, conn.rttMs, roomLabel);
    hud.setPrediction(predEnabled && serverSupportsPred && !!predictor, predictor?.lastError ?? 0);
  }
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
