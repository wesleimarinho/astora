const KEY_NAME = "astora.name";
const KEY_ROOM = "astora.room";

export function initMenu(onJoin: (room: string, name: string) => void): { setStatus(t: string): void; show(): void; hide(): void } {
  const overlay = document.getElementById("overlay-menu")!;
  const form = document.getElementById("menu-form") as HTMLFormElement;
  const inpName = document.getElementById("inp-name") as HTMLInputElement;
  const inpRoom = document.getElementById("inp-room") as HTMLInputElement;
  const btn = document.getElementById("btn-join") as HTMLButtonElement;
  const status = document.getElementById("menu-status")!;

  const params = new URLSearchParams(location.search);
  inpName.value = params.get("name") || localStorage.getItem(KEY_NAME) || `Jogador${Math.floor(100 + Math.random() * 900)}`;
  inpRoom.value = params.get("room") || localStorage.getItem(KEY_ROOM) || "lobby";

  form.addEventListener("submit", (e) => {
    e.preventDefault();
    const name = inpName.value.trim() || "Jogador";
    const room = inpRoom.value.trim() || "lobby";
    localStorage.setItem(KEY_NAME, name);
    localStorage.setItem(KEY_ROOM, room);
    btn.disabled = true;
    status.textContent = "Conectando...";
    onJoin(room, name);
  });

  return {
    setStatus(t) {
      status.textContent = t;
    },
    show() {
      btn.disabled = false;
      overlay.classList.remove("hidden");
    },
    hide() {
      overlay.classList.add("hidden");
    },
  };
}
