# T02: Sdílené TypeScript kontrakty (`src/types/`)

- **ID:** `T02`
- **Vlna:** `Wave 0`
- **Agent / Role:** Core Architect Agent
- **Závislosti:** `T01`
- **Status:** `TODO`

---

## Cíl

Vytvořit kompletní, striktně typované a dokumentované TypeScript kontrakty v adresáři `src/types/`, které budou sloužit jako neměnný („zmrazený“) základ pro všechny agenty ve Wave 1 a Wave 2.

---

## Scope & File Ownership

### Smí vytvořit / upravit
- `src/types/video.ts`
- `src/types/trick.ts`
- `src/types/mocap.ts`
- `src/types/progress.ts`
- `src/types/filter.ts`
- `src/types/index.ts`

### Nesmí měnit
- `package.json`, `tsconfig*.json`, `vite.config.ts`, `vitest.config.ts`
- `src/main.ts`, `src/App.vue`, `src/router/**`
- `docs/**`, `AGENTS.md`

---

## Vstupní kontrakty z `src/types/` a veřejné rozhraní

Přesné definice všech typů a rozhraní musí 1:1 odpovídat sekci 4 v [docs/ARCHITECTURE.md](../docs/ARCHITECTURE.md):

1. `src/types/video.ts`:
   - `VideoSegmentType = 'explanation' | 'demo' | 'slowmo' | 'mistakes'`
   - `VideoSegment` (`id`, `youtubeId`, `title`, `label`, `startSec`, `endSec`, `type`, `defaultPlaybackRate?`)
2. `src/types/trick.ts`:
   - `TrickStyle = 'basics' | 'figure' | 'freestyle'`
   - `TrickLevel = 0 | 1 | 2 | 3`
   - `SkateType = 'figure' | 'hockey' | 'both'`
   - `CommonMistake` (`mistake`, `cause`, `fix`)
   - `Trick` (`id`, `name`, `englishName?`, `summary`, `style`, `level`, `skateType`, `prerequisites`, `steps`, `tips`, `commonMistakes`, `videoSegments`, `mocapFile?`)
3. `src/types/mocap.ts`:
   - `JointName` (všech 18 kloubů: `pelvis`, `spine`, `neck`, `head`, `left_shoulder`, `left_elbow`, `left_wrist`, `right_shoulder`, `right_elbow`, `right_wrist`, `left_hip`, `left_knee`, `left_ankle`, `left_toe`, `right_hip`, `right_knee`, `right_ankle`, `right_toe`)
   - `JointCoordinate` (`x`, `y`, `z`, `confidence?`)
   - `MotionFrame` (`frameIndex`, `timestampSec`, `joints: Record<JointName, JointCoordinate>`)
   - `BoneConnection = readonly [JointName, JointName]`
   - `MocapKeyEvents` (`takeoffFrame?`, `apexFrame?`, `landingFrame?`)
   - `MocapClip` (`id`, `trickId`, `source: 'FS-Jump3D' | 'mock'`, `fps`, `coordinateSystem: 'y-up' | 'z-up'`, `bones`, `frames`, `keyEvents?`)
4. `src/types/progress.ts`:
   - `ProgressStatus = 'not_started' | 'learning' | 'landed' | 'mastered'`
   - `TrickProgress` (`trickId`, `status`, `notes`, `updatedAt`)
   - `ProgressBackupV1` (`schemaVersion: 1`, `exportedAt`, `app: 'figure-skating-trainer'`, `records: Record<string, TrickProgress>`)
5. `src/types/filter.ts`:
   - `FilterState` (`searchQuery`, `styles`, `levels`, `skateTypes`, `statuses`, `onlyWith3D`, `onlyUnlocked`)
6. `src/types/index.ts`:
   - Re-export všech modulů (`export * from './video'`, atd.).

---

## Implementační detaily a známá úskalí (Pitfalls)

1. **Čisté typy bez runtime kódu:** V `src/types/` nesmí být žádné `enum` s runtime kódem, třídy ani pomocné funkce — používej výhradně `type` a `interface`, aby nedocházelo k cyklickým runtime importům.
2. **Importy mezi soubory v `src/types/`:** Používej `import type { ... } from './...'`.
3. **JSDoc dokumentace:** Přidej stručné anglické JSDoc komentáře k jednotlivým rozhraním a nejasným polím (např. jednotky pro `timestampSec` nebo význam `coordinateSystem`), které pomohou agentům v IDE/překladači.
4. **Kompatibilita s `exactOptionalPropertyTypes` / `noUncheckedIndexedAccess`:** Volitelné vlastnosti definuj standardně pomocí `?:` (např. `mocapFile?: string`).

---

## Akceptační kritéria

- [ ] Všech 6 souborů v `src/types/` existuje a jejich typy přesně odpovídají [docs/ARCHITECTURE.md](../docs/ARCHITECTURE.md).
- [ ] `src/types/index.ts` re-exportuje všechny definované typy a rozhraní.
- [ ] V `src/types/` není žádný runtime kód ani `any`.
- [ ] `npm run typecheck`, `npm run test` a `npm run build` projdou bez chyb.

---

## Ověřovací příkazy

```bash
npm run typecheck
npm run test
npm run build
```
