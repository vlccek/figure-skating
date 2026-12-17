# Hlavní přehled úkolů (`TASKS.md`)

Tento dokument koordinuje paralelní vývoj aplikace mezi více AI agenty. Práce je rozdělena do čtyř vln (**Wave 0 → Wave 1 → Wave 2 → Wave 3**) s přísně odděleným vlastnictvím souborů (**File Ownership**), aby při paralelním běhu nevznikaly merge konflikty.

Před převzetím jakéhokoli úkolu si přečti [AGENTS.md](./AGENTS.md) a [docs/ARCHITECTURE.md](./docs/ARCHITECTURE.md).

---

## 1. Průběh vln a graf závislostí

- **Wave 0 (Sekvenční základ):** Založení repozitáře, zmrazení sdílených TypeScript kontraktů v `src/types/` a příprava seed dat kurikula + mock 3D záznamu.
- **Wave 1 (Paralelní – 5 nezávislých agentů):** Každý agent vlastní izolovanou doménovou složku a komunikuje výhradně přes zmrazené typy z `src/types/` a definované prop/emit kontrakty.
- **Wave 2 (Integrace, PWA & Testy):** Propojení modulů ve `src/views/`, přidání JSON zálohování a PWA podpory (`T10` a `T11` mohou běžet paralelně) a finální integrační ověření.
- **Wave 3 (2D animace práce nohou, reálné 3D mocap datasety & přeřazení videa):**
  - **Wave 3A (Sekvenční základ):** `T13` (schválené rozšíření `src/types/` pro 2D footwork animace a zdroje 3D mocapu).
  - **Wave 3B (Paralelní – 5 nezávislých agentů, nulový překryv souborů):** `T14` (2D SVG přehrávač), `T15` (2D data `basics`), `T16` (2D data `figure`), `T17` (2D data `freestyle`), `T18` (Human3.6M konvertor pro `FS-Jump3D` / `AthletePose3D` + 6 skoků).
  - **Wave 3C (Integrace & Ověření):** `T19` (přepnutí 2D animace jako hlavního vizuálu a přesun videa do sbalitelné doplňkové sekce) → `T20` (lokální upload vlastních 3D mocap JSONů a aktualizace integračních testů).

```mermaid
flowchart LR
    T01["T01: Project Setup (Wave 0)"] --> T02["T02: Shared Types (Wave 0)"]
    T02 --> T03["T03: Seed Data & Mocap (Wave 0)"]

    T03 --> T04["T04: Agent A - 3D Viewer (Wave 1)"]
    T02 --> T05["T05: Agent B - Smart Video (Wave 1)"]
    T03 --> T06["T06: Agent C - Pinia Stores (Wave 1)"]
    T02 --> T07["T07: Agent D - Curriculum UI (Wave 1)"]
    T02 --> T08["T08: Agent E - Trick Detail UI (Wave 1)"]

    T04 --> T09["T09: Views & Router (Wave 2)"]
    T05 --> T09
    T06 --> T09
    T07 --> T09
    T08 --> T09

    T06 --> T10["T10: JSON Backup (Wave 2)"]
    T09 --> T10
    T09 --> T11["T11: PWA Offline (Wave 2)"]

    T10 --> T12["T12: Integration Tests (Wave 2)"]
    T11 --> T12

    T12 --> T13["T13: Footwork Types & Mocap Sources (Wave 3A)"]
    T13 --> T14["T14: Agent F - 2D Footwork Viewer (Wave 3B)"]
    T13 --> T15["T15: Agent G - Basics 2D Data (Wave 3B)"]
    T13 --> T16["T16: Agent H - Figure 2D Data (Wave 3B)"]
    T13 --> T17["T17: Agent I - Freestyle 2D Data (Wave 3B)"]
    T13 --> T18["T18: Agent J - H36M Converter & 6 Jumps (Wave 3B)"]

    T14 --> T19["T19: 2D Primary + Collapsible Video (Wave 3C)"]
    T15 --> T19
    T16 --> T19
    T17 --> T19
    T18 --> T19
    T19 --> T20["T20: Custom 3D Upload & E2E Tests (Wave 3C)"]
```

---

## 2. Tabulka všech úkolů

| ID | Název | Vlna (Wave) | Závislosti | Status | Vlastněné soubory (File Ownership) | Specifikace |
| --- | --- | --- | --- | --- | --- | --- |
| `T01` | Setup Vue 3 + Vite + Tailwind + TresJS + Pinia + Vitest | Wave 0 | `—` | `DONE` | `package.json`, `tsconfig.json`, `tsconfig.app.json`, `tsconfig.node.json`, `vite.config.ts`, `vitest.config.ts`, `tailwind.config.ts`, `postcss.config.js`, `index.html`, `src/main.ts`, `src/App.vue`, `src/style.css`, `src/router/index.ts`, `src/vite-env.d.ts` | [T01-project-setup.md](./tasks/T01-project-setup.md) |
| `T02` | Sdílené TypeScript kontrakty (`src/types/`) | Wave 0 | `T01` | `DONE` | `src/types/video.ts`, `src/types/trick.ts`, `src/types/mocap.ts`, `src/types/progress.ts`, `src/types/filter.ts`, `src/types/index.ts` | [T02-shared-types.md](./tasks/T02-shared-types.md) |
| `T03` | Seed data kurikula a mock FS-Jump3D JSON | Wave 0 | `T02` | `DONE` | `src/data/tricks.json`, `src/data/index.ts`, `src/data/__tests__/tricks.spec.ts`, `public/mocap/salchow-mock.json` | [T03-seed-data-and-mocap.md](./tasks/T03-seed-data-and-mocap.md) |
| `T04` | Agent A: FS-Jump3D parser a TresJS 3D Skeleton Viewer | Wave 1 | `T03` | `DONE` | `src/utils/mocapParser.ts`, `src/utils/__tests__/mocapParser.spec.ts`, `src/components/viewer3d/**` | [T04-3d-skeleton-viewer.md](./tasks/T04-3d-skeleton-viewer.md) |
| `T05` | Agent B: Smart Video Player (YouTube IFrame API, A-B loop, kapitoly) | Wave 1 | `T02` | `DONE` | `src/composables/useYouTubePlayer.ts`, `src/composables/__tests__/useYouTubePlayer.spec.ts`, `src/components/video/**` | [T05-smart-video-player.md](./tasks/T05-smart-video-player.md) |
| `T06` | Agent C: Pinia stores (Progress + Filtry) a offline perzistence | Wave 1 | `T03` | `DONE` | `src/stores/**` | [T06-pinia-stores-and-persistence.md](./tasks/T06-pinia-stores-and-persistence.md) |
| `T07` | Agent D: UI pro kurikulum, filtry, vyhledávání a přehled progresu | Wave 1 | `T02` | `DONE` | `src/components/curriculum/**` | [T07-curriculum-ui-and-filters.md](./tasks/T07-curriculum-ui-and-filters.md) |
| `T08` | Agent E: Detail prvku (kroky, tipy, chyby, poznámky, sloty) | Wave 1 | `T02` | `DONE` | `src/components/trick/**` | [T08-trick-detail-ui.md](./tasks/T08-trick-detail-ui.md) |
| `T09` | Integrace Views, Routeru a hlavního layoutu | Wave 2 | `T04`, `T05`, `T06`, `T07`, `T08` | `DONE` | `src/views/**`, `src/router/index.ts`, `src/App.vue` | [T09-views-and-routing-integration.md](./tasks/T09-views-and-routing-integration.md) |
| `T10` | Export a import progresu do JSON | Wave 2 | `T06`, `T09` | `DONE` | `src/utils/progressBackup.ts`, `src/utils/__tests__/progressBackup.spec.ts`, `src/components/progress/**`, `src/views/ProgressView.vue` | [T10-progress-export-import.md](./tasks/T10-progress-export-import.md) |
| `T11` | PWA konfigurace pro offline provoz na zimním stadionu | Wave 2 | `T09` | `DONE` | `vite.config.ts`, `public/icons/**`, `src/composables/useNetworkStatus.ts`, `src/composables/__tests__/useNetworkStatus.spec.ts`, `src/components/pwa/**`, `src/App.vue` | [T11-pwa-offline-config.md](./tasks/T11-pwa-offline-config.md) |
| `T12` | Integrační testy, smoke E2E toky a finální ověření | Wave 2 | `T10`, `T11` | `DONE` | `src/__tests__/integration/**` | [T12-integration-and-e2e-tests.md](./tasks/T12-integration-and-e2e-tests.md) |
| `T13` | Kontrakty 2D animací (`footwork.ts`) a rozšíření zdrojů `mocap.ts` | Wave 3A | `T12` | `DONE` | `src/types/footwork.ts`, `src/types/mocap.ts`, `src/types/index.ts` | [T13-footwork-types-and-mocap-sources.md](./tasks/T13-footwork-types-and-mocap-sources.md) |
| `T14` | Agent F: Interaktivní 2D SVG přehrávač práce nohou (`FootworkViewer2D`) | Wave 3B | `T13` | `DONE` | `src/utils/footworkMath.ts`, `src/utils/__tests__/footworkMath.spec.ts`, `src/components/footwork/**` | [T14-2d-footwork-viewer.md](./tasks/T14-2d-footwork-viewer.md) |
| `T15` | Agent G: 2D animace nohou — Základy (`basics`, 12 prvků) | Wave 3B | `T13` | `DONE` | `src/data/footwork/basics.ts`, `src/data/footwork/__tests__/basics.spec.ts` | [T15-footwork-data-basics.md](./tasks/T15-footwork-data-basics.md) |
| `T16` | Agent H: 2D animace nohou — Krasobruslení (`figure`, 11 prvků, adaptace `figureskating.guide`) | Wave 3B | `T13` | `DONE` | `src/data/footwork/figure.ts`, `src/data/footwork/__tests__/figure.spec.ts` | [T16-footwork-data-figure.md](./tasks/T16-footwork-data-figure.md) |
| `T17` | Agent I: 2D animace nohou — Freestyle (`freestyle`, 18 prvků vč. 12 FSIKS) | Wave 3B | `T13` | `DONE` | `src/data/footwork/freestyle.ts`, `src/data/footwork/__tests__/freestyle.spec.ts` | [T17-footwork-data-freestyle.md](./tasks/T17-footwork-data-freestyle.md) |
| `T18` | Agent J: Konvertor `FS-Jump3D` / `AthletePose3D` (Human3.6M) + 3D mocap soubory 6 skoků | Wave 3B | `T13` | `DONE` | `src/utils/h36mAdapter.ts`, `src/utils/__tests__/h36mAdapter.spec.ts`, `scripts/convert-h36m-mocap.ts`, `scripts/__tests__/convert-h36m-mocap.spec.ts`, `public/mocap/waltz-jump.json`, `public/mocap/salchow.json`, `public/mocap/toe-loop.json`, `public/mocap/loop.json`, `public/mocap/flip.json`, `public/mocap/axel.json`, `THIRD_PARTY_LICENSES.md` | [T18-h36m-mocap-converter-and-jumps.md](./tasks/T18-h36m-mocap-converter-and-jumps.md) |
| `T19` | Integrace 2D animace jako hlavního vizuálu, skrytí/odstranění irelevantních videí a napojení 6 skoků + 12 FSIKS prvků (41 celkem) | Wave 3C | `T14`, `T15`, `T16`, `T17`, `T18` | `DONE` | `src/data/footwork/index.ts`, `src/data/index.ts`, `src/data/tricks.json`, `src/data/fsiks-tricks.json`, `src/data/__tests__/tricks.spec.ts`, `src/data/__tests__/fsiks-tricks.spec.ts`, `src/components/trick/TrickDetail.vue`, `src/components/trick/__tests__/TrickDetail.spec.ts`, `src/views/TrickDetailView.vue` | [T19-integrate-2d-primary-and-secondary-video.md](./tasks/T19-integrate-2d-primary-and-secondary-video.md) |
| `T20` | Lokální upload vlastních 3D mocap JSONů (`FS-Jump3D` / `H36M`) a rozšíření integračních testů | Wave 3C | `T19` | `DONE` | `src/utils/mocapParser.ts`, `src/utils/__tests__/mocapParser.spec.ts`, `src/components/viewer3d/JumpViewer3D.vue`, `src/components/viewer3d/__tests__/JumpViewer3D.spec.ts`, `src/__tests__/integration/curriculumFlow.spec.ts` | [T20-custom-mocap-upload-and-integration-tests.md](./tasks/T20-custom-mocap-upload-and-integration-tests.md) |
| `T21` | Footwork v2: deklarativní builder pohybů, nový přehrávač (kamera, tělo, stav bruslí, fáze) a přepracování všech 44 animací | Wave 4 | `T20` | `DONE` | `src/types/footwork.ts` (schváleno), `src/utils/footworkBuilder.ts`, `src/utils/footworkMath.ts`, `src/utils/__tests__/footwork*.spec.ts`, `src/components/footwork/**`, `src/components/trick/TrickDetail.vue`, `src/utils/footworkTo3d.ts`, `src/views/TrickDetailView.vue`, `src/components/viewer3d/JumpViewer3D.vue` (popisek), `src/data/footwork/**`, `scripts/footwork-preview.ts`, `docs/FOOTWORK.md` | [T21-footwork-v2.md](./tasks/T21-footwork-v2.md) |
| `T22` | Kvalita animací: revize 2D dat podle GIFů a fyziky (lint), nový 2D přehrávač, nová 3D postava, 3D pohyb z 2D se správným tempem (bez rigů figureskating.guide) | Wave 4 | `T21` | `DONE` | `src/data/footwork/moves/*`, `src/utils/footworkTo3d.ts`, `src/components/footwork/IceTraceSvg.vue`, `src/components/viewer3d/SkeletonRig.vue`, `SkeletonCanvas.vue`, `scripts/footwork-lint.ts`, `public/mocap/*` (odstranění rigů), `src/data/tricks.json` (`mocapFile`) | [T22-footwork-3d-quality.md](./tasks/T22-footwork-3d-quality.md) |

---

## 3. Pravidla koordinace vln a paralelismu

1. **Nulový překryv v paralelních blocích:**
   - Ve **Wave 1** (`T04`–`T08`) nesdílí žádná dvojice úkolů jediný soubor.
   - Ve **Wave 2** mohou `T10` a `T11` běžet paralelně: `T10` rozšiřuje z integrovaných souborů výhradně `src/views/ProgressView.vue`, zatímco `T11` upravuje výhradně `src/App.vue` a `vite.config.ts`.
   - Ve **Wave 3B** (`T14`–`T18`) nesdílí žádná dvojice úkolů jediný soubor — 5 agentů může pracovat zcela paralelně bez merge konfliktů.
2. **Přechod mezi vlnami:**
   - Agent smí převzít úkol pouze tehdy, když mají všechny jeho závislosti v tabulce výše status `DONE` a změny jsou sloučeny v hlavní větvi (`main`).
3. **Aktualizace statusů:**
   - Povolené hodnoty ve sloupci `Status` jsou `TODO`, `IN_PROGRESS` a `DONE`.
   - Označit úkol jako `DONE` lze až po úspěšném spuštění `bun run typecheck`, `bun run test` a `bun run build` (v prostředích s npm ekvivalentně `npm run ...`) a kontrole `git diff --stat`.
