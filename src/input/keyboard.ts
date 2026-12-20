/** Converte teclas pressionadas em direção (radianos, y para baixo) ou null se parado. */
export function keysToDir(keys: ReadonlySet<string>): number | null {
  let dx = 0;
  let dy = 0;
  if (keys.has("KeyW") || keys.has("ArrowUp")) dy -= 1;
  if (keys.has("KeyS") || keys.has("ArrowDown")) dy += 1;
  if (keys.has("KeyA") || keys.has("ArrowLeft")) dx -= 1;
  if (keys.has("KeyD") || keys.has("ArrowRight")) dx += 1;
  if (dx === 0 && dy === 0) return null;
  return Math.atan2(dy, dx);
}

export interface KeyboardHandlers {
  onDir(dir: number | null): void;
  onSkillKey(skillId: number): void;
  onTogglePrediction?(): void;
}

export function attachKeyboard(h: KeyboardHandlers): () => void {
  const keys = new Set<string>();
  const emit = () => h.onDir(keysToDir(keys));
  const isTyping = (e: KeyboardEvent) => {
    const t = e.target as HTMLElement | null;
    return !!t && (t.tagName === "INPUT" || t.tagName === "TEXTAREA");
  };
  const down = (e: KeyboardEvent) => {
    if (isTyping(e)) return;
    if (e.code.startsWith("Arrow")) e.preventDefault();
    if (!e.repeat && e.code === "Digit1") h.onSkillKey(1);
    if (!e.repeat && e.code === "Digit2") h.onSkillKey(2);
    if (!e.repeat && e.code === "KeyP") h.onTogglePrediction?.();
    if (!keys.has(e.code)) {
      keys.add(e.code);
      emit();
    }
  };
  const up = (e: KeyboardEvent) => {
    if (keys.delete(e.code)) emit();
  };
  const blur = () => {
    if (keys.size) {
      keys.clear();
      emit();
    }
  };
  window.addEventListener("keydown", down);
  window.addEventListener("keyup", up);
  window.addEventListener("blur", blur);
  return () => {
    window.removeEventListener("keydown", down);
    window.removeEventListener("keyup", up);
    window.removeEventListener("blur", blur);
  };
}
