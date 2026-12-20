export interface MouseHandlers {
  /** Posição do mouse em pixels CSS relativos ao canvas. */
  onMove(cssX: number, cssY: number): void;
  onSkill(skillId: number, cssX: number, cssY: number): void;
}

export function attachMouse(canvas: HTMLCanvasElement, h: MouseHandlers): () => void {
  const rel = (e: MouseEvent) => {
    const r = canvas.getBoundingClientRect();
    return [e.clientX - r.left, e.clientY - r.top] as const;
  };
  const ctxMenu = (e: Event) => e.preventDefault();
  const move = (e: MouseEvent) => h.onMove(...rel(e));
  const down = (e: MouseEvent) => {
    const [x, y] = rel(e);
    h.onMove(x, y);
    if (e.button === 0) h.onSkill(1, x, y);
    else if (e.button === 2) h.onSkill(2, x, y);
  };
  canvas.addEventListener("contextmenu", ctxMenu);
  canvas.addEventListener("mousemove", move);
  canvas.addEventListener("mousedown", down);
  return () => {
    canvas.removeEventListener("contextmenu", ctxMenu);
    canvas.removeEventListener("mousemove", move);
    canvas.removeEventListener("mousedown", down);
  };
}
