# Hlavní přehled úkolů (`TASKS.md`)

Tento dokument koordinuje paralelní vývoj aplikace mezi více AI agenty. Práce je rozdělena do tří vln (**Wave 0 → Wave 1 → Wave 2**) s přísně odděleným vlastnictvím souborů (**File Ownership**), aby při paralelním běhu nevznikaly merge konflikty.

Před převzetím jakéhokoli úkolu si přečti [AGENTS.md](./AGENTS.md) a [docs/ARCHITECTURE.md](./docs/ARCHITECTURE.md).

---

## 1. Průběh vln a graf závislostí

- **Wave 0 (Sekvenční základ):** Založení repozitáře, zmrazení sdílených TypeScript kontraktů v `src/types/` a příprava seed dat kurikula + mock 3D záznamu.
- **Wave 1 (Paralelní – 5 nezávislých agentů):** Každý agent vlastní izolovanou doménovou složku a komunikuje výhradně přes zmrazené typy z `src/types/` a definované prop/emit kontrakty.
- **Wave 2 (Integrace, PWA & Testy):** Propojení modulů ve `src/views/`, přidání JSON zálohování a PWA podpory (T10 a T11 mohou běžet paralelně) a finální integrační ověření.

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
```

---

## 2. Tabulka všech úkolů

| ID | Název | Vlna (Wave) | Závislosti | Status | Vlastněné soubory (File Ownership) | Specifikace |
| --- | --- | --- | --- | --- | --- | --- |
| `T01` | Setup Vue 3 + Vite + Tailwind + TresJS + Pinia + Vitest | Wave 0 | `—` | `DONE` | `package.json`, `tsconfig.json`, `tsconfig.app.json`, `tsconfig.node.json`, `vite.config.ts`, `vitest.config.ts`, `tailwind.config.ts`, `postcss.config.js`, `index.html`, `src/main.ts`, `src/App.vue`, `src/style.css`, `src/router/index.ts`, `src/vite-env.d.ts` | [T01-project-setup.md](./tasks/T01-project-setup.md) |
| `T02` | Sdílené TypeScript kontrakty (`src/types/`) | Wave 0 | `T01` | `DONE` | `src/types/video.ts`, `src/types/trick.ts`, `src/types/mocap.ts`, `src/types/progress.ts`, `src/types/filter.ts`, `src/types/index.ts` | [T02-shared-types.md](./tasks/T02-shared-types.md) |
| `T03` | Seed data kurikula a mock FS-Jump3D JSON | Wave 0 | `T02` | `DONE` | `src/data/tricks.json`, `src/data/index.ts`, `src/data/__tests__/tricks.spec.ts`, `public/mocap/salchow-mock.json` | [T03-seed-data-and-mocap.md](./tasks/T03-seed-data-and-mocap.md) |
| `T04` | Agent A: FS-Jump3D parser a TresJS 3D Skeleton Viewer | Wave 1 | `T03` | `IN_PROGRESS` | `src/utils/mocapParser.ts`, `src/utils/__tests__/mocapParser.spec.ts`, `src/components/viewer3d/**` | [T04-3d-skeleton-viewer.md](./tasks/T04-3d-skeleton-viewer.md) |
| `T05` | Agent B: Smart Video Player (YouTube IFrame API, A-B loop, kapitoly) | Wave 1 | `T02` | `TODO` | `src/composables/useYouTubePlayer.ts`, `src/composables/__tests__/useYouTubePlayer.spec.ts`, `src/components/video/**` | [T05-smart-video-player.md](./tasks/T05-smart-video-player.md) |
| `T06` | Agent C: Pinia stores (Progress + Filtry) a offline perzistence | Wave 1 | `T03` | `TODO` | `src/stores/**` | [T06-pinia-stores-and-persistence.md](./tasks/T06-pinia-stores-and-persistence.md) |
| `T07` | Agent D: UI pro kurikulum, filtry, vyhledávání a přehled progresu | Wave 1 | `T02` | `TODO` | `src/components/curriculum/**` | [T07-curriculum-ui-and-filters.md](./tasks/T07-curriculum-ui-and-filters.md) |
| `T08` | Agent E: Detail prvku (kroky, tipy, chyby, poznámky, sloty) | Wave 1 | `T02` | `TODO` | `src/components/trick/**` | [T08-trick-detail-ui.md](./tasks/T08-trick-detail-ui.md) |
| `T09` | Integrace Views, Routeru a hlavního layoutu | Wave 2 | `T04`, `T05`, `T06`, `T07`, `T08` | `TODO` | `src/views/**`, `src/router/index.ts`, `src/App.vue` | [T09-views-and-routing-integration.md](./tasks/T09-views-and-routing-integration.md) |
| `T10` | Export a import progresu do JSON | Wave 2 | `T06`, `T09` | `TODO` | `src/utils/progressBackup.ts`, `src/utils/__tests__/progressBackup.spec.ts`, `src/components/progress/**`, `src/views/ProgressView.vue` | [T10-progress-export-import.md](./tasks/T10-progress-export-import.md) |
| `T11` | PWA konfigurace pro offline provoz na zimním stadionu | Wave 2 | `T09` | `TODO` | `vite.config.ts`, `public/icons/**`, `src/composables/useNetworkStatus.ts`, `src/composables/__tests__/useNetworkStatus.spec.ts`, `src/components/pwa/**`, `src/App.vue` | [T11-pwa-offline-config.md](./tasks/T11-pwa-offline-config.md) |
| `T12` | Integrační testy, smoke E2E toky a finální ověření | Wave 2 | `T10`, `T11` | `TODO` | `src/__tests__/integration/**` | [T12-integration-and-e2e-tests.md](./tasks/T12-integration-and-e2e-tests.md) |

---

## 3. Pravidla koordinace vln a paralelismu

1. **Nulový překryv v paralelních blocích:**
   - Ve **Wave 1** (`T04`–`T08`) nesdílí žádná dvojice úkolů jediný soubor.
   - Ve **Wave 2** mohou `T10` a `T11` běžet paralelně: `T10` rozšiřuje z integrovaných souborů výhradně `src/views/ProgressView.vue`, zatímco `T11` upravuje výhradně `src/App.vue` a `vite.config.ts`.
2. **Přechod mezi vlnami:**
   - Agent smí převzít úkol pouze tehdy, když mají všechny jeho závislosti v tabulce výše status `DONE` a změny jsou sloučeny v hlavní větvi (`main`).
3. **Aktualizace statusů:**
   - Povolené hodnoty ve sloupci `Status` jsou `TODO`, `IN_PROGRESS` a `DONE`.
   - Označit úkol jako `DONE` lze až po úspěšném spuštění `npm run typecheck`, `npm run test` a `npm run build` a kontrole `git diff --stat`.
