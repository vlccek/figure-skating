# Architektura aplikace (Figure Skating & Freestyle Trainer)

Tento dokument definuje technickou architekturu, adresářovou strukturu, zmrazené TypeScript kontrakty a komunikační rozhraní mezi moduly pro open-source (FOSS) Vue 3 PWA aplikaci určenou k výuce krasobruslení a freestylu na ledě.

---

## 1. Přehled systému a technologický stack

Aplikace je navržena jako **offline-first Single Page Application (SPA / PWA)** optimalizovaná pro použití přímo na zimním stadionu (mobilní i desktopové rozhraní, nulová závislost na backendovém serveru).

| Vrstva | Technologie | Účel a konfigurace |
| --- | --- | --- |
| **Frontend Framework** | Vue 3 (Composition API, `<script setup lang="ts">`) | Reaktivní komponentová architektura, přísné oddělení prezentačních komponent a aplikačního stavu. |
| **Jazyk & Typování** | TypeScript (`strict: true`, `noUncheckedIndexedAccess: true`) | Sdílené kontrakty v `src/types/` zabraňují nekompatibilitě při paralelním vývoji. |
| **Build nástroj** | Vite | Rychlý dev server a produkční bundle; v `vite.config.ts` je nutné předat `...templateCompilerOptions` z `@tresjs/core`. |
| **3D Vizualizace** | Three.js přes TresJS (`@tresjs/core`, `@tresjs/cientos`) | Deklarativní 3D scéna pro interaktivní drátěný skeleton model skoků z datasetu FS-Jump3D. |
| **State Management** | Pinia + `StorageAdapter` | Správa progresu uživatele a stavu filtrů; lokální perzistence v `localStorage` s verzováním a zálohou do JSON. |
| **Routing** | Vue Router 4 | Navigace mezi kurikulem (`/`), detailem prvku (`/trick/:id`) a správou progresu (`/progress`). |
| **Styling** | Tailwind CSS | Utility-first stylování, mobile-first layout s vysokým kontrastem pro čitelnost na ledě. |
| **Offline & PWA** | `vite-plugin-pwa` (Workbox) | Precaching aplikačního shellu, `tricks.json` a 3D dat `public/mocap/*.json`; elegantní fallback pro YouTube iframe v offline režimu. |
| **Testování** | Vitest + `@vue/test-utils` + `happy-dom` | Unit testy dat, parserů, storů a komponent; integrační testy celých uživatelských toků. |

### Strategie offline perzistence

Veškerá uživatelská data (stav naučení a tréninkové poznámky) se ukládají lokálně přes abstrakci `StorageAdapter` v `src/stores/persistence.ts`:
- Výchozí implementace ukládá serializovaný JSON pod verzovaným klíčem `figure-skating:progress:v1` v `localStorage`.
- Adaptér ošetřuje `QuotaExceededError`, poškozený JSON i privátní režim prohlížeče (fallback na in-memory mapu bez pádu aplikace).
- Rozhraní adaptéru je navrženo tak, aby jej bylo možné v budoucnu beze změny storů rozšířit o IndexedDB backend; pro zálohování mezi zařízeními slouží ruční export/import JSON (`ProgressBackupV1`).

---

## 2. Struktura složek a mapa vlastnictví

Následující adresářová struktura odděluje sdílené typy a data od nezávislých funkčních modulů tak, aby agenti ve Wave 1 mohli pracovat paralelně bez konfliktů:

```text
figure-skating/
├── public/
│   ├── icons/                      # PWA ikony (SVG/PNG)
│   └── mocap/
│       └── salchow-mock.json       # Mock FS-Jump3D sekvence pro Wave 0/1
├── src/
│   ├── types/                      # Zmrazené TS kontrakty (Wave 0 - T02)
│   │   ├── trick.ts
│   │   ├── video.ts
│   │   ├── mocap.ts
│   │   ├── progress.ts
│   │   ├── filter.ts
│   │   └── index.ts
│   ├── data/                       # Statické kurikulum (Wave 0 - T03)
│   │   ├── tricks.json
│   │   ├── index.ts
│   │   └── __tests__/
│   │       └── tricks.spec.ts
│   ├── stores/                     # Pinia stores + perzistence (Wave 1 - Agent C / T06)
│   │   ├── persistence.ts
│   │   ├── progressStore.ts
│   │   ├── filterStore.ts
│   │   ├── index.ts
│   │   └── __tests__/
│   ├── components/
│   │   ├── viewer3d/               # TresJS 3D vizualizér (Wave 1 - Agent A / T04)
│   │   │   ├── SkeletonCanvas.vue
│   │   │   ├── SkeletonRig.vue
│   │   │   ├── MocapControls.vue
│   │   │   ├── JumpViewer3D.vue
│   │   │   ├── index.ts
│   │   │   └── __tests__/
│   │   ├── video/                  # Chytrý YT přehrávač (Wave 1 - Agent B / T05)
│   │   │   ├── SmartVideoPlayer.vue
│   │   │   ├── ChapterList.vue
│   │   │   ├── LoopControls.vue
│   │   │   ├── index.ts
│   │   │   └── __tests__/
│   │   ├── curriculum/             # Přehled a filtry kurikula (Wave 1 - Agent D / T07)
│   │   │   ├── CurriculumFilters.vue
│   │   │   ├── TrickCard.vue
│   │   │   ├── CurriculumList.vue
│   │   │   ├── ProgressSummaryBar.vue
│   │   │   ├── index.ts
│   │   │   └── __tests__/
│   │   ├── trick/                  # Detail prvku (Wave 1 - Agent E / T08)
│   │   │   ├── TrickDetail.vue
│   │   │   ├── TrickSteps.vue
│   │   │   ├── TrickMistakes.vue
│   │   │   ├── TrickProgressPanel.vue
│   │   │   ├── index.ts
│   │   │   └── __tests__/
│   │   ├── progress/               # Záloha progresu (Wave 2 - T10)
│   │   │   ├── ProgressBackupPanel.vue
│   │   │   ├── index.ts
│   │   │   └── __tests__/
│   │   └── pwa/                    # Offline a update UI (Wave 2 - T11)
│   │       ├── OfflineBanner.vue
│   │       ├── PwaUpdatePrompt.vue
│   │       ├── index.ts
│   │       └── __tests__/
│   ├── composables/
│   │   ├── useYouTubePlayer.ts     # Wave 1 - Agent B / T05
│   │   ├── useNetworkStatus.ts     # Wave 2 - T11
│   │   └── __tests__/
│   ├── utils/
│   │   ├── mocapParser.ts          # Wave 1 - Agent A / T04
│   │   ├── progressBackup.ts       # Wave 2 - T10
│   │   └── __tests__/
│   ├── views/                      # Propojení ve Wave 2 (T09, T10)
│   │   ├── HomeView.vue
│   │   ├── TrickDetailView.vue
│   │   └── ProgressView.vue
│   ├── router/
│   │   └── index.ts
│   ├── __tests__/
│   │   └── integration/            # End-to-end / integrační toky (Wave 2 - T12)
│   ├── App.vue
│   ├── main.ts
│   ├── style.css
│   └── vite-env.d.ts
├── docs/
├── tasks/
├── AGENTS.md
├── TASKS.md
├── index.html
├── package.json
├── tailwind.config.ts
├── tsconfig.json
├── tsconfig.app.json
├── tsconfig.node.json
├── vite.config.ts
└── vitest.config.ts
```

---

## 3. Architektonické hranice a tok závislostí

```mermaid
flowchart TD
    Views["src/views/ (Wave 2: HomeView, TrickDetailView, ProgressView)"]
    Router["src/router/index.ts"]
    Comp3D["src/components/viewer3d/ (Agent A)"]
    CompVideo["src/components/video/ (Agent B)"]
    CompCurr["src/components/curriculum/ (Agent D)"]
    CompTrick["src/components/trick/ (Agent E)"]
    CompProgress["src/components/progress/ (T10)"]
    CompPWA["src/components/pwa/ (T11)"]
    Stores["src/stores/ (Agent C)"]
    Utils3D["src/utils/mocapParser.ts (Agent A)"]
    UtilsBackup["src/utils/progressBackup.ts (T10)"]
    CompYT["src/composables/useYouTubePlayer.ts (Agent B)"]
    CompNet["src/composables/useNetworkStatus.ts (T11)"]
    Data["src/data/tricks.json + index.ts (T03)"]
    Types["src/types/ (T02 - Zmrazené kontrakty)"]

    Router --> Views
    Views --> Comp3D
    Views --> CompVideo
    Views --> CompCurr
    Views --> CompTrick
    Views --> CompProgress
    Views --> Stores
    Views --> Data

    Comp3D --> Utils3D
    CompVideo --> CompYT
    CompProgress --> UtilsBackup
    CompPWA --> CompNet

    Stores --> Data
    Comp3D --> Types
    CompVideo --> Types
    CompCurr --> Types
    CompTrick --> Types
    CompProgress --> Types
    Stores --> Types
    Utils3D --> Types
    UtilsBackup --> Types
    Data --> Types
```

### Klíčové pravidlo izolace pro Wave 1

1. **Komponenty jsou bezstavové vůči Pinia storům:** Komponenty v `src/components/viewer3d/`, `src/components/video/`, `src/components/curriculum/` a `src/components/trick/` **nesmí importovat** z `src/stores/` ani mezi sebou navzájem.
2. **Komunikace probíhá výhradně přes `props`, `emits` a `slots`:** Veškerá data vstupují shora jako typované props a změny uživatele odcházejí ven jako typované události.
3. **Skládání až ve Wave 2:** `src/views/` propojují Pinia stores, data z `src/data/` a jednotlivé UI komponenty (včetně vložení `SmartVideoPlayer` do slotu `#video` a `JumpViewer3D` do slotu `#viewer3d` v `TrickDetail`).
4. **Jediný zdroj pravdy:** Všichni agenti importují doménové typy výhradně z `@/types`.

---

## 4. Přesné TypeScript kontrakty (`src/types/`)

Tyto soubory jsou vytvořeny v úkolu `T02` a po jeho dokončení jsou **zmrazené**.

### `src/types/video.ts`

```typescript
export type VideoSegmentType = 'explanation' | 'demo' | 'slowmo' | 'mistakes';

export interface VideoSegment {
  id: string;
  youtubeId: string;
  title: string;
  label: string;
  startSec: number;
  endSec: number;
  type: VideoSegmentType;
  defaultPlaybackRate?: number;
}
```

### `src/types/trick.ts`

```typescript
import type { VideoSegment } from './video';

export type TrickStyle = 'basics' | 'figure' | 'freestyle';

export type TrickLevel = 0 | 1 | 2 | 3;

export type SkateType = 'figure' | 'hockey' | 'both';

export interface CommonMistake {
  mistake: string;
  cause: string;
  fix: string;
}

export interface Trick {
  id: string;
  name: string;
  englishName?: string;
  summary: string;
  style: TrickStyle;
  level: TrickLevel;
  skateType: SkateType;
  prerequisites: string[];
  steps: string[];
  tips: string[];
  commonMistakes: CommonMistake[];
  videoSegments: VideoSegment[];
  mocapFile?: string;
}
```

### `src/types/mocap.ts`

```typescript
export type JointName =
  | 'pelvis'
  | 'spine'
  | 'neck'
  | 'head'
  | 'left_shoulder'
  | 'left_elbow'
  | 'left_wrist'
  | 'right_shoulder'
  | 'right_elbow'
  | 'right_wrist'
  | 'left_hip'
  | 'left_knee'
  | 'left_ankle'
  | 'left_toe'
  | 'right_hip'
  | 'right_knee'
  | 'right_ankle'
  | 'right_toe';

export interface JointCoordinate {
  x: number;
  y: number;
  z: number;
  confidence?: number;
}

export interface MotionFrame {
  frameIndex: number;
  timestampSec: number;
  joints: Record<JointName, JointCoordinate>;
}

export type BoneConnection = readonly [JointName, JointName];

export interface MocapKeyEvents {
  takeoffFrame?: number;
  apexFrame?: number;
  landingFrame?: number;
}

export interface MocapClip {
  id: string;
  trickId: string;
  source: 'FS-Jump3D' | 'mock';
  fps: number;
  coordinateSystem: 'y-up' | 'z-up';
  bones: BoneConnection[];
  frames: MotionFrame[];
  keyEvents?: MocapKeyEvents;
}
```

### `src/types/progress.ts`

```typescript
export type ProgressStatus = 'not_started' | 'learning' | 'landed' | 'mastered';

export interface TrickProgress {
  trickId: string;
  status: ProgressStatus;
  notes: string;
  updatedAt: string;
}

export interface ProgressBackupV1 {
  schemaVersion: 1;
  exportedAt: string;
  app: 'figure-skating-trainer';
  records: Record<string, TrickProgress>;
}
```

### `src/types/filter.ts`

```typescript
import type { ProgressStatus } from './progress';
import type { SkateType, TrickLevel, TrickStyle } from './trick';

export interface FilterState {
  searchQuery: string;
  styles: TrickStyle[];
  levels: TrickLevel[];
  skateTypes: SkateType[];
  statuses: ProgressStatus[];
  onlyWith3D: boolean;
  onlyUnlocked: boolean;
}
```

### `src/types/index.ts`

```typescript
export * from './video';
export * from './trick';
export * from './mocap';
export * from './progress';
export * from './filter';
```

---

## 5. Kontrakty rozhraní mezi moduly (Wave 1 -> Wave 2)

Aby se komponenty z Wave 1 daly v `T09` napojit bez úprav, musí dodržet následující veřejná rozhraní.

### 5.1 `JumpViewer3D.vue` (`src/components/viewer3d/`)

- **Props:**
  - `clip: MocapClip | null` — normalizovaný 3D klip (nebo `null` během načítání).
  - `loading?: boolean` — indikátor načítání JSON souboru.
  - `error?: string | null` — chybová zpráva při selhání načtení/parsování.
  - `initialSpeed?: number` — výchozí rychlost přehrávání (např. `1`).
- **Emits:**
  - `frame-change: [frameIndex: number]`
  - `playback-change: [isPlaying: boolean]`

### 5.2 `SmartVideoPlayer.vue` (`src/components/video/`)

- **Props:**
  - `segments: VideoSegment[]` — seznam kapitol pro daný prvek.
  - `initialSegmentId?: string` — volitelné předvybrané ID kapitoly.
  - `isOnline?: boolean` — stav sítě (výchozí `true`, umožňuje čistě testovat offline fallback).
- **Emits:**
  - `segment-change: [segment: VideoSegment]`
  - `loop-change: [enabled: boolean]`
  - `player-error: [message: string]`

### 5.3 Komponenty kurikula (`src/components/curriculum/`)

- **`ProgressSummaryBar.vue`**
  - **Props:** `totalTricks: number`, `masteredCount: number`, `landedCount: number`, `learningCount: number`, `overallPercent: number`, `levelBreakdown?: Array<{ level: TrickLevel; total: number; completed: number; percent: number }>`
- **`CurriculumFilters.vue`**
  - **Props:** `modelValue: FilterState`, `totalCount: number`, `filteredCount: number`
  - **Emits:** `update:modelValue: [value: FilterState]`, `reset: []`
- **`CurriculumList.vue`**
  - **Props:** `tricks: Trick[]`, `progressMap: Record<string, TrickProgress>`, `unlockedIds: Set<string> | string[]`
  - **Emits:** `select-trick: [trickId: string]`

### 5.4 `TrickDetail.vue` (`src/components/trick/`)

- **Props:**
  - `trick: Trick`
  - `progress: TrickProgress`
  - `prerequisiteTricks: Array<{ id: string; name: string; status: ProgressStatus }>`
  - `isUnlocked: boolean`
- **Emits:**
  - `update-status: [status: ProgressStatus]`
  - `update-notes: [notes: string]`
  - `select-trick: [trickId: string]`
  - `back: []`
- **Slots:**
  - `#video` — slot pro vložení `SmartVideoPlayer` (zobrazí sekci videa; pokud je slot prázdný nebo `trick.videoSegments.length === 0`, zobrazí informativní prázdný stav).
  - `#viewer3d` — slot pro vložení `JumpViewer3D` (pokud má `trick.mocapFile`, nabídne interaktivní 3D přehrávač; jinak elegantní hlášku, že 3D model není u tohoto prvku k dispozici).

### 5.5 Pinia Stores (`src/stores/`)

- **`useProgressStore`** (`src/stores/progressStore.ts`):
  - State: `records: Record<string, TrickProgress>`
  - Getters:
    - `getTrickProgress(trickId: string): TrickProgress` (vrací výchozí `{ trickId, status: 'not_started', notes: '', updatedAt: '' }`, pokud záznam neexistuje)
    - `isTrickUnlocked(trickId: string): boolean` (`true`, pokud všechny `prerequisites` prvku mají stav `'landed'` nebo `'mastered'`)
    - `summaryStats`: `{ total, notStarted, learning, landed, mastered, completedPercent }`
    - `levelStats`: rozpad po úrovních `0..3`
  - Actions:
    - `setStatus(trickId: string, status: ProgressStatus): void`
    - `setNotes(trickId: string, notes: string): void`
    - `replaceAll(records: Record<string, TrickProgress>): void`
    - `mergeRecords(records: Record<string, TrickProgress>): void` (slučuje podle novějšího `updatedAt`)
    - `resetProgress(): void`
- **`useFilterStore`** (`src/stores/filterStore.ts`):
  - State: `filters: FilterState`
  - Getters:
    - `filteredTricks: Trick[]` (kombinuje textové hledání v `name` a `englishName`, styly, úrovně, `skateType`, stavy progresu, `onlyWith3D` a `onlyUnlocked`)
    - `activeFilterCount: number`
  - Actions:
    - `setFilters(next: Partial<FilterState>): void`
    - `resetFilters(): void`

---

## 6. Routing tabulka

| Cesta | Název route | View komponenta | Účel |
| --- | --- | --- | --- |
| `/` | `home` | `src/views/HomeView.vue` | Přehled kurikula, souhrn progresu a filtrace prvků. |
| `/trick/:id` | `trick-detail` | `src/views/TrickDetailView.vue` | Detail prvku, video kapitoly, 3D skeleton, kroky, chyby a poznámky. |
| `/progress` | `progress` | `src/views/ProgressView.vue` | Statistiky napříč úrovněmi/styly a export/import JSON zálohy. |

---

## 7. Technické strategie pro klíčové subsystémy

### 7.1 Strategie pro FS-Jump3D (`src/utils/mocapParser.ts` + `viewer3d`)

1. **Normalizace souřadnicového systému:** Dataset FS-Jump3D nebo odvozené exporty mohou používat osu Z směrem nahoru (`z-up`). Parser při `coordinateSystem === 'z-up'` transformuje souřadnice do standardu Three.js (`y-up`): `(x, y, z) -> (x, z, -y)` a výsledek označí jako `'y-up'`.
2. **Ukotvení k ledové ploše:** Z minimální souřadnice `y` kloubů chodidel (`left_ankle`, `left_toe`, `right_ankle`, `right_toe`) v klidových/výchozích snímcích se vypočítá vertikální posun tak, aby bruslař stál na rovině ledu `y = 0` a nepropadal se pod podlahu.
3. **Časování a krokování:** Přehrávač respektuje `fps` klipu (typicky 60 nebo 120 fps), podporuje rychlosti `0.25x`, `0.5x`, `1x`, přímé krokování `-1` / `+1` snímek v pauze, plynulý posuvník (scrubber) a vizuální značky pro `keyEvents` (`takeoffFrame`, `apexFrame`, `landingFrame`).
4. **Testovatelnost bez WebGL:** Veškerá matematická normalizace a validace JSONu žije v čistém TypeScript modulu `src/utils/mocapParser.ts`, takže běží v `happy-dom` bez nutnosti GPU/WebGL kontextu.

### 7.2 Strategie pro YouTube IFrame API (`useYouTubePlayer.ts` + `video`)

1. **Lazy singleton loader:** Skript `https://www.youtube.com/iframe_api` se načítá až při prvním připojení video komponenty a vrací sdílenou `Promise<void>` (zabraňuje vícenásobnému vložení `<script>` tagu).
2. **Přeskočení intra a hlídání konce (`endSec`):**
   - Při výběru kapitoly přehrávač zavolá `seekTo(segment.startSec, true)` (nebo `loadVideoById({ videoId, startSeconds })` při změně videa) a aplikuje případné `defaultPlaybackRate`.
   - Během přehrávání běží interval (`100 ms` nebo `requestAnimationFrame`), který kontroluje `player.getCurrentTime()`.
   - Jakmile čas dosáhne `segment.endSec`:
     - pokud je aktivní **A-B loop**, provede se okamžitý skok zpět na `segment.startSec`;
     - jinak se přehrávání zastaví (`pauseVideo()`), aby se nepřehrávalo následující nesouvisející video/outro.
3. **Offline a životní cyklus:** Při `isOnline === false` se IFrame API vůbec neiniciuje a zobrazí se čistý offline placeholder (textový popis prvku a 3D model nadále fungují). V `onUnmounted` se vždy ruší interval i instance `YT.Player.destroy()`.

### 7.3 Strategie pro PWA a provoz na zimním stadionu (`T11`)

- `vite-plugin-pwa` je nakonfigurováno s `registerType: 'prompt'`, aby se aplikace neaktualizovala agresivně uprostřed tréninku, ale nabídla uživateli banner pro obnovení (`PwaUpdatePrompt.vue`).
- Workbox precache zahrnuje HTML/JS/CSS aplikační shell, `tricks.json` (přibalený v bundlu) a statické soubory v `public/mocap/*.json` i `public/icons/*`.
- Navigační fallback směřuje na `index.html`, takže přímé otevření `/trick/salchow-jump` funguje i offline.


---

## 8. Rozšíření Wave 3 — 2D animace práce nohou a import 3D mocap dat (`T13`–`T20`)

Ve **Wave 3** se hlavním vizuálním prvkem na detailu prvku stává **offline 2D SVG animace práce nohou** (pohled shora na stopy na ledě, vnitřní/vnější hrany, směr a zatížení bruslí pro všech 29 prvků), doplněná o **3D mocap data pro 6 skoků** (z `FS-Jump3D` / `AthletePose3D` nebo generovaných sekvencí) a s odsunutím YouTube videa do doplňkové sbalitelné sekce.

### 8.1 Struktura nových složek a souborů

```text
figure-skating/
├── THIRD_PARTY_LICENSES.md                 # Atribuce zdrojů (T18)
├── scripts/
│   ├── convert-h36m-mocap.ts               # CLI konvertor FS-Jump3D / AthletePose3D -> MocapClip (T18)
│   └── __tests__/
│       └── convert-h36m-mocap.spec.ts
├── public/mocap/
│   ├── waltz-jump.json                     # 3D sekvence Kadet / Waltz Jump (T18)
│   ├── salchow.json                        # 3D sekvence Salchow (T18)
│   ├── toe-loop.json                       # 3D sekvence Toeloop (T18)
│   ├── loop.json                           # 3D sekvence Rittberger / Loop (T18)
│   ├── flip.json                           # 3D sekvence Flip (T18)
│   └── axel.json                           # 3D sekvence Axel (T18)
└── src/
    ├── types/
    │   └── footwork.ts                     # Kontrakty pro 2D animace práce nohou (T13)
    ├── components/footwork/                # Wave 3B - Agent F (T14)
    │   ├── FootworkViewer2D.vue
    │   ├── IceTraceSvg.vue
    │   ├── FootworkControls.vue
    │   ├── index.ts
    │   └── __tests__/
    ├── utils/
    │   ├── footworkMath.ts                 # Interpolace pozic, úhlů a zrcadlení L/P (T14)
    │   └── h36mAdapter.ts                  # Převod Human3.6M 17 kloubů -> MocapClip 18 kloubů (T18)
    └── data/footwork/                      # 2D animace rozdělené podle stylu pro paralelní práci
        ├── basics.ts                       # Wave 3B - Agent G (T15, 12 prvků)
        ├── figure.ts                       # Wave 3B - Agent H (T16, 11 prvků)
        ├── freestyle.ts                    # Wave 3B - Agent I (T17, 6 prvků)
        ├── index.ts                        # Wave 3C - Sjednocení a getFootworkByTrickId (T19)
        └── __tests__/
```

### 8.2 Schválené TypeScript kontrakty Wave 3 (`T13`)

#### `src/types/footwork.ts`

```typescript
export type FootSide = 'left' | 'right';
export type BladeEdge = 'inside' | 'outside' | 'flat' | 'toepick' | 'air';
export type SkateDirection = 'forward' | 'backward' | 'pivot';

export interface FootKeyframe {
  /** Normalized progress along the animation (0..1). */
  t: number;
  /** Horizontal coordinate inside the SVG viewBox. */
  x: number;
  /** Vertical coordinate inside the SVG viewBox. */
  y: number;
  /** Blade heading angle in degrees (0 = right/+X, 90 = down/+Y). */
  angleDeg: number;
  edge: BladeEdge;
  direction: SkateDirection;
  /** True while blade touches the ice (solid trace); false when lifted/airborne (dashed). */
  onIce: boolean;
  /** Relative body weight on this skate (0..1). */
  weight: number;
}

export interface FootworkPhase {
  label: string;
  startT: number;
  endT: number;
  cue: string;
}

export interface FootworkAnimation {
  trickId: string;
  title: string;
  source: 'figureskating-guide' | 'original';
  viewBox: { width: number; height: number };
  durationSec: number;
  loop: boolean;
  leftFoot: FootKeyframe[];
  rightFoot: FootKeyframe[];
  phases: FootworkPhase[];
  notes?: string;
}
```

#### Rozšíření `src/types/mocap.ts` (`T13`)

Rozšíření povoleného zdroje na `MocapClip.source`:

```typescript
source: 'FS-Jump3D' | 'AthletePose3D' | 'generated' | 'mock';
```

### 8.3 Veřejné API `FootworkViewer2D.vue` (`src/components/footwork/`)

- **Props:**
  - `animation: FootworkAnimation | null` — data 2D animace pro vybraný prvek.
  - `initialSpeed?: number` — výchozí rychlost přehrávání (např. `1`).
  - `initialMirrored?: boolean` — výchozí zrcadlení L/P pro opačný směr rotace.
- **Emits:**
  - `progress-change: [t: number]`
  - `playback-change: [isPlaying: boolean]`
  - `mirror-change: [mirrored: boolean]`

### 8.4 Aktualizace priorit vizuálů v `TrickDetail.vue` (`T19`)

Na detailu prvku jsou vizuály uspořádány podle důležitosti pro offline trénink na ledě:
1. **Primární vizuál nahoře:** slot `#footwork` (*„Animace práce nohou – pohled shora“*) s `FootworkViewer2D`.
2. **Sekundární vizuál u skoků:** slot `#viewer3d` (*„3D model skoku“*) s `JumpViewer3D` (u prvků s `mocapFile`).
3. **Doplňkový vizuál níže (sbalitelná sekce `<details>`):** slot `#video` (*„Doplňková video ukázka – vyžaduje internet“*) se `SmartVideoPlayer`, výchozím stavem sbaleným, aby YouTube přehrávač nepřekážel jako hlavní prvek.

### 8.5 Pokrytí dat ze zdrojů vs. co je potřeba doplnit

- **2D z `martyn-gg/figureskating` (MIT + CC BY-SA 4.0):** hrany, překládání, obraty (`two-foot-turn`, `mohawk-turn`, `three-turn`), piruety (`two-foot-spin`, `one-foot-spin`, `sit-spin`), skoky (`bunny-hop`, `waltz-jump`, `salchow-jump`, `toe-loop-jump`, `loop-jump`, `flip-jump`, `axel-jump`), základní skluzy a `spread-eagle`.
- **2D vlastní / generované pro naše kurikulum:** `basic-stance-fall`, `marching-gliding`, `snowplow-stop`, `t-stop`, `hockey-stop`, `crazylegs`, `freestyle-360-jump`, `hydroblade`, `knee-slide-spinout`.
- **3D z `FS-Jump3D` / `AthletePose3D` (CC BY-NC, Human3.6M 17 kloubů):** reálná data pro 5 skoků (`salchow-jump`, `toe-loop-jump`, `loop-jump`, `flip-jump`, `axel-jump`).
- **3D doplněné / generované jinými modely:** `waltz-jump` (v `T18`), plus výhledově piruety a freestyle prvky; uživatel si navíc v `T20` může do prohlížeče nahrát vlastní stažený nebo vygenerovaný Human3.6M / FS-Jump3D JSON.

---

## 9. Footwork v2 — deklarativní builder pohybů a nový přehrávač (`T21`)

Ručně psané řídké keyframy (Wave 3) nahradil **deklarativní popis pohybu** (`MoveSpec`) a builder `src/utils/footworkBuilder.ts`. Podrobný autorský průvodce: [`docs/FOOTWORK.md`](./FOOTWORK.md).

```
MoveSpec (src/data/footwork/moves/*.ts)
  ├─ path:  dráha boků (line / arc / spin / hold), plynulý průběh rychlosti
  ├─ body:  natočení boků a ramen vůči směru jízdy, výška boků
  └─ left/right: nohy vůči bokům (rámec 'path' nebo 'body'), kontakt, zoubek s přišpendlením
        │  buildFootworkAnimation()  — ~60 vzorků/s, cm, auto-orientace a ořez viewBoxu
        ▼
FootworkAnimation (unitCm = 1, body[], dense leftFoot/rightFoot)
  ├─ hrany odvozené z křivosti stopy každé brusle (pravidlo lobeSense), smyky, směr, váha
        ▼
FootworkViewer2D
  ├─ IceTraceSvg      kamera „sledovat bruslaře“ + minimapa / celá dráha, mřížka 1 m, tělo, brusle, smyky, zoubky
  ├─ FootStatusPanel  stav každé brusle česky + otočení ve vzduchu
  ├─ FootworkControls ⏮ ▶ ⏭, rychlosti, zrcadlení, časová osa po fázích, karta „Fáze n / N“
  └─ FootworkLegend   legenda a klávesové zkratky (mezerník, ←/→, ,/.)
```

- **Typy:** `src/types/footwork.ts` rozšířen pouze o volitelná pole (`FootKeyframe.lift`, `FootKeyframe.skid`, `BodyKeyframe`, `FootworkAnimation.body`, `FootworkAnimation.unitCm`). Starší data bez těchto polí se dál vykreslí (bez kamery a měřítka).
- **3D pro všechny prvky:** reálný záznam (FS-Jump3D) mají jen skoky Salchow, toeloop, rittberger, flip a axel; ostatní prvky (včetně dřívějších rigů z figureskating.guide, které měly špatné tempo) používají `src/utils/footworkTo3d.ts`, který z 2D animace vypočte 18kloubový klip (IK kolen nad špičkami, náklon do oblouku podle rychlosti a poloměru, paže přitažené v piruetách a skocích, vyhlazení). Prvky bez reálného 3D záznamu ho zobrazují v `JumpViewer3D`.
- **Výkon:** animace se staví líně při prvním otevření prvku a cachují se (`getFootworkByTrickId`).
- **Kontrola kvality:** `bun scripts/footwork-preview.ts out.html [ids]` vytvoří kontaktní arch (časová osa hran, stopy, tělo, brusle), `bun scripts/footwork-lint.ts [ids]` hlídá fyzikální věrohodnost (nůž bokem bez smyku, dosah nohy, protínání bruslí, blikání hran, přeskakování volné nohy). Testy `src/data/footwork/__tests__/footwork.spec.ts` hlídají pokrytí, fáze, doskoky skoků na PZven, počet otáček a vystředění piruet.
