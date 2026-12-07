# Fuga da Cela (Prison Escape Roguelike)

Jogo estilo *Binding of Isaac* com estética de traços mal desenhados à mão, mapa aleatório recriado a cada run, 4 tipos de salas/inimigos, itens de sorte (Estilingue e Balde de Lava) e Boss Mosca Gigante — com modelos 3D em Three.js que exportam spritesheets PNG programaticamente.

## Como Jogar (Zero Instalação)

1. Inicie o servidor local com PowerShell:
   ```powershell
   powershell -ExecutionPolicy Bypass -File .\serve.ps1
   ```
2. Abra no navegador (Edge/Chrome):
   - **Jogo:** `http://127.0.0.1:4173/`
   - **Estúdio 3D de Sprites:** `http://127.0.0.1:4173/tools/sprite-studio.html`

## Controles

- **WASD**: Mover
- **Setas ou Mouse**: Atacar (Soco inicial ou Estilingue)
- **Q**: Trocar entre Soco e Estilingue (quando encontrado)
- **R**: Gerar nova run com mapa aleatório

## Inimigos, Itens e Boss

- **4 Salas e Inimigos**:
  - *Cela dos Ratos*: Rato de Cela (`rat`)
  - *Poço de Mofo*: Gosma de Mofo (`slime`)
  - *Ala dos Ossos*: Prisioneiro Esqueleto (`skeleton`)
  - *Torre dos Morcegos*: Morcego da Masmorra (`bat`)
- **Salas Secretas (Sorte)**:
  - **Estilingue/Funda**: Ataque à distância com pedras.
  - **Balde de Lava**: Deixa um rastro de lava por onde o menino anda, queimando inimigos.
- **Boss**: **Mosca Gigante** (`boss_fly`).
