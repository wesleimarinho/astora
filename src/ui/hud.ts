import type { PlayerSnapshot } from "../net/protocol";

const $ = (id: string) => document.getElementById(id)!;

export class Hud {
  private root = $("hud");
  private deathOverlay = $("overlay-death");
  private banner = $("conn-banner");
  private maxCd = new Map<number, number>();
  private touch = false;

  show(): void {
    this.root.classList.remove("hidden");
  }
  hide(): void {
    this.root.classList.add("hidden");
    this.deathOverlay.classList.add("hidden");
  }
  setBanner(text: string | null): void {
    this.banner.classList.toggle("hidden", text === null);
    if (text) this.banner.textContent = text;
  }
  setTouch(v: boolean): void {
    this.touch = v;
    document.querySelector<HTMLElement>(".skills")!.style.display = v ? "none" : "";
  }

  setPrediction(on: boolean, errPx: number): void {
    $("hud-pred").textContent = on ? `on · erro ${Math.round(errPx)}px` : "off";
  }

  update(me: PlayerSnapshot | undefined, tickRate: number, rttMs: number | null, room: string): void {
    $("hud-room").textContent = room;
    $("hud-ping").textContent = rttMs === null ? "--" : `${Math.round(rttMs)} ms`;
    if (!me) return;
    this.bar("hp", me.hp, me.max_hp);
    this.bar("mana", me.mana, me.max_mana);
    this.bar("es", me.es, me.max_es);
    $("mana-row").style.display = me.max_mana > 0 ? "" : "none";
    $("es-row").style.display = me.max_es > 0 ? "" : "none";
    this.deathOverlay.classList.toggle("hidden", !me.dead);
    if (this.touch) return;
    for (const id of [1, 2]) {
      const cd = me.cooldowns.find((c) => c.skill_id === id);
      const el = $(`skill-${id}`);
      const fill = $(`skill-${id}-cd`);
      const time = $(`skill-${id}-time`);
      if (cd && cd.remaining_ticks > 0) {
        const max = Math.max(this.maxCd.get(id) ?? 0, cd.remaining_ticks);
        this.maxCd.set(id, max);
        fill.style.height = `${(cd.remaining_ticks / max) * 100}%`;
        time.textContent = `${(cd.remaining_ticks / tickRate).toFixed(1)}s`;
        el.classList.remove("ready");
      } else {
        fill.style.height = "0";
        time.textContent = "";
        el.classList.add("ready");
      }
    }
  }

  private bar(id: string, v: number, max: number): void {
    const frac = max > 0 ? Math.max(0, Math.min(1, v / max)) : 0;
    $(`${id}-fill`).style.width = `${frac * 100}%`;
    $(`${id}-text`).textContent = max > 0 ? `${Math.ceil(v)}/${Math.ceil(max)}` : "";
  }
}
