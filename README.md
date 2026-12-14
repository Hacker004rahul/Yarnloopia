# Yarnloopia

Yarnloopia is a cozy yarn themed puzzle game with a procedural 3D knitted sculpture. Phases 3 and 4 add strand level unraveling, dependency based access, the continuous pull-to-tray animation, four recoverable collection trays, and per-color objectives. Phase 5 adds 30 data-driven levels with distinct layer arrangements, dependency graphs, tray rules, rewards, stars, and sequential unlocks.

## Run locally

```sh
npm install
npm run dev
```

## Build

```sh
npm run build
```

The project uses React, TypeScript, Vite, Tailwind CSS, Three.js, React Three Fiber, Drei, and Zustand. On the game screen, drag to rotate, scroll or pinch to zoom, and use the zoom slider or camera controls to adjust the view. Tap an exposed strand to pull it into its color tray; when a tray fills, tap it to bank its yarn and make room for more. Complete a level to earn stars and coins and unlock the next one. Level data and solution validation are in `src/game/levels.ts`.
