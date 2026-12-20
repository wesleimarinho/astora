# Astora

Front-end do jogo Astora (Vite + TypeScript, Canvas 2D, sem framework). Fala por WebSocket com o
[astora-server](https://github.com/wesleimarinho/astora-server) (Rust/axum), que é autoritativo.

## Rodar

```bash
npm i
# em outro terminal, o servidor (porta 3001):
#   cd ../astora-server && cargo run --release --bin astora-server
npm run dev        # http://localhost:5173
```

Outros scripts: `npm run build` (tsc + vite, saída em `dist/`), `npm run preview`, `npm test` (vitest).
Teste de fumaça contra um server rodando: `node scripts/smoke.mjs [url]`.

## Servidor

A URL do WebSocket vem de `VITE_SERVER_URL` (default `ws://localhost:3001/ws`). O build de produção
usa `.env.production`. O cliente acrescenta `?room=...&name=...`.

## Controles

- **WASD**: mover
- **Clique esquerdo / tecla 1**: Golpe (na direção do mouse)
- **Clique direito / tecla 2**: Bola de Fogo
- **Celular**: analógico esquerdo move; direito mira e ataca (Golpe)

`public/sprites/` guarda os sprites; `api/` guarda as funções serverless do Vercel (registro de partidas).
