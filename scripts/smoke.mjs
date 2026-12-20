// Teste de fumaça: conecta no server, espera welcome + snapshots, envia input e ping.
const url = process.argv[2] || "ws://localhost:3001/ws?room=smoke&name=Smoke";
const ws = new WebSocket(url);
let welcome = null, snaps = 0, pong = false, moved = false;
const t0 = Date.now();
const fail = (m) => { console.error("FALHA:", m); process.exit(1); };
setTimeout(() => fail("timeout"), 8000);
ws.onopen = () => {
  ws.send(JSON.stringify({ type: "ping", ts: 1 }));
  ws.send(JSON.stringify({ type: "input", seq: 1, action: { kind: "move", dir: 0 } }));
};
let firstX = null;
ws.onmessage = (ev) => {
  const m = JSON.parse(ev.data);
  if (m.type === "welcome") welcome = m;
  else if (m.type === "pong") pong = m.ts === 1;
  else if (m.type === "snapshot") {
    snaps++;
    const me = m.players.find((p) => p.id === welcome?.player_id);
    if (me) { if (firstX === null) firstX = me.x; else if (me.x > firstX + 1) moved = true; }
  }
  if (welcome && snaps >= 25 && pong) {
    console.log(`OK welcome(player ${welcome.player_id}, ${welcome.map.width}x${welcome.map.height}, tick ${welcome.tick_rate}) snapshots=${snaps} pong=${pong} moved=${moved} em ${Date.now() - t0}ms`);
    ws.close();
    process.exit(moved ? 0 : 1);
  }
};
ws.onerror = () => fail("erro de websocket");
