export interface StickValue {
  active: boolean;
  /** Direção em radianos (y para baixo). */
  dir: number;
  /** 0..1 */
  mag: number;
}

const DEAD_ZONE = 0.22;

/** Analógico virtual por pointer events. */
export class Stick {
  value: StickValue = { active: false, dir: 0, mag: 0 };
  private pointerId: number | null = null;

  constructor(private base: HTMLElement, private knob: HTMLElement, private onChange: (v: StickValue) => void) {
    base.addEventListener("pointerdown", this.down);
    base.addEventListener("pointermove", this.move);
    base.addEventListener("pointerup", this.up);
    base.addEventListener("pointercancel", this.up);
  }

  private update(e: PointerEvent): void {
    const r = this.base.getBoundingClientRect();
    const radius = r.width / 2;
    let dx = e.clientX - (r.left + radius);
    let dy = e.clientY - (r.top + radius);
    const len = Math.hypot(dx, dy);
    const mag = Math.min(1, len / radius);
    if (len > radius) {
      dx = (dx / len) * radius;
      dy = (dy / len) * radius;
    }
    this.knob.style.transform = `translate(${dx * 0.6}px, ${dy * 0.6}px)`;
    const active = mag > DEAD_ZONE;
    this.value = { active, dir: active ? Math.atan2(dy, dx) : this.value.dir, mag };
    this.onChange(this.value);
  }

  private down = (e: PointerEvent): void => {
    if (this.pointerId !== null) return;
    e.preventDefault();
    this.pointerId = e.pointerId;
    this.base.setPointerCapture(e.pointerId);
    this.base.classList.add("active");
    this.update(e);
  };
  private move = (e: PointerEvent): void => {
    if (e.pointerId === this.pointerId) this.update(e);
  };
  private up = (e: PointerEvent): void => {
    if (e.pointerId !== this.pointerId) return;
    this.pointerId = null;
    this.base.classList.remove("active");
    this.knob.style.transform = "";
    this.value = { active: false, dir: this.value.dir, mag: 0 };
    this.onChange(this.value);
  };
}

/** Quantiza ângulo em `steps` direções para não inundar o servidor com inputs. */
export function quantizeDir(dir: number, steps = 16): number {
  const q = (Math.PI * 2) / steps;
  return Math.round(dir / q) * q;
}
