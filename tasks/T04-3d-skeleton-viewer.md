# T04: Agent A — FS-Jump3D parser a TresJS 3D Skeleton Viewer

- **ID:** `T04`
- **Vlna:** `Wave 1` (paralelně s `T05`–`T08`)
- **Agent / Role:** Agent A (3D Graphics & Mocap Specialist)
- **Závislosti:** `T03`
- **Status:** `TODO`

---

## Cíl

Implementovat čistý parser a normalizátor motion-capture dat pro dataset FS-Jump3D (`src/utils/mocapParser.ts`) a interaktivní 3D komponentu `JumpViewer3D.vue` postavenou na TresJS (`@tresjs/core`, `@tresjs/cientos`) s ovládáním kamery (`OrbitControls`), přehrávání, změnou rychlosti a krokováním po snímcích.

---

## Scope & File Ownership

### Smí vytvořit / upravit
- `src/utils/mocapParser.ts`
- `src/utils/__tests__/mocapParser.spec.ts`
- `src/components/viewer3d/JumpViewer3D.vue`
- `src/components/viewer3d/SkeletonCanvas.vue`
- `src/components/viewer3d/SkeletonRig.vue`
- `src/components/viewer3d/MocapControls.vue`
- `src/components/viewer3d/index.ts`
- `src/components/viewer3d/__tests__/JumpViewer3D.spec.ts` (příp. testy pro `MocapControls.vue`)

### Nesmí měnit
- `src/types/**`, `src/data/**`, `public/mocap/**`
- `src/stores/**`, `src/components/video/**`, `src/components/curriculum/**`, `src/components/trick/**`
- `src/views/**`, `src/router/**`, `package.json`, `vite.config.ts`

---

## Vstupní kontrakty z `src/types/` a veřejné rozhraní

Importované typy z `@/types`:
- `JointName`, `JointCoordinate`, `MotionFrame`, `BoneConnection`, `MocapClip`, `MocapKeyEvents`

Veřejné rozhraní `src/utils/mocapParser.ts`:
- `export const ALL_JOINT_NAMES: readonly JointName[]`
- `export const DEFAULT_SKELETON_BONES: readonly BoneConnection[]`
- `export function parseMocapClip(raw: unknown): MocapClip` — validuje neznámý JSON (vyhazuje popisnou chybu při chybějících polích, prázdných snímcích nebo `NaN`), doplní výchozí `bones`, pokud chybí, a zavolá normalizaci.
- `export function normalizeMocapClip(clip: MocapClip): MocapClip` — převede `z-up` na `y-up` (`(x, y, z) -> (x, z, -y)`), ukotví minimální souřadnici `y` chodidel k rovině ledu `y = 0` a seřadí snímky podle `frameIndex`.
- `export function interpolateFrame(frames: readonly MotionFrame[], exactFrame: number): MotionFrame` — lineární interpolace pozic kloubů pro plynulé zpomalené přehrávání (`0.25x`, `0.5x`).

Veřejné API `JumpViewer3D.vue` (re-exportováno v `src/components/viewer3d/index.ts`):
- **Props:**
  - `clip: MocapClip | null`
  - `loading?: boolean`
  - `error?: string | null`
  - `initialSpeed?: number`
- **Emits:**
  - `frame-change: [frameIndex: number]`
  - `playback-change: [isPlaying: boolean]`

---

## Implementační detaily a známá úskalí (Pitfalls)

1. **Testovatelnost bez WebGL:** `happy-dom` v Vitest nemá WebGL kontext!
   - Veškerá matematika, parsování a validace musí být v čistém TS modulu `src/utils/mocapParser.ts`, aby byla 100% otestována bez WebGL.
   - V komponentových testech (`JumpViewer3D.spec.ts`) stubuj `<TresCanvas>` / `SkeletonCanvas.vue` (např. přes `global.stubs`), aby testy spolehlivě ověřily ovládací prvky (play/pause, změnu rychlosti `0.25x` / `0.5x` / `1x`, krokování `-1` / `+1`, skok na odraz/vrchol/dopad a fallback stavy `loading`/`error`).
2. **TresJS reaktivita a výkon:**
   - Pro vykreslení kostí a kloubů v `SkeletonRig.vue` používej efektivní Three.js geometrie/buffery (`LineSegments` pro kosti, `InstancedMesh` nebo sdílenou sférickou geometrii pro 18 kloubů) a aktualizuj pozice pro aktuální `MotionFrame`, aniž bys na každý snímek alokoval nové Three.js materiály nebo geometrie (prevence memory leaku).
   - Nezapomeň na `OrbitControls` z `@tresjs/cientos` s rozumným `target` (např. `[0, 0.9, 0]`, aby kamera směřovala na těžiště bruslaře) a referenční ledovou mřížku (`TresGridHelper`) v rovině `y = 0`.
3. **Plynulé přehrávání a krokování (`MocapControls.vue`):**
   - Rychlosti: `0.25x`, `0.5x`, `1x`.
   - Tlačítka: Přehrát/Pozastavit, Předchozí snímek (`-1`), Další snímek (`+1`), Reset kamery/snímku, rychlé skoky na `keyEvents` (`Odraz`, `Vrchol`, `Dopad`), pokud jsou v klipu definovány.
   - Posuvník (range input) přes všechny snímky s ukazatelem `Snímek X / N` a času v sekundách (`0.00 s`).
4. **Izolace:** Komponenty v `viewer3d/` nesmí importovat z `src/stores/` ani z `src/data/`.

---

## Akceptační kritéria

- [ ] `mocapParser.ts` validuje JSON a správně normalizuje `z-up` -> `y-up` a ukotvení chodidel na `y = 0`.
- [ ] `mocapParser.spec.ts` testuje validní JSON (včetně `salchow-mock.json`), `z-up` konverzi, interpolaci i chybové vstupy.
- [ ] `JumpViewer3D.vue` zobrazuje 3D drátěného bruslaře nad ledovou plochou s `OrbitControls`, změnou rychlosti, play/pause, krokováním po snímcích a tlačítky pro `keyEvents`.
- [ ] `JumpViewer3D.vue` čistě ošetřuje stavy `loading`, `error` i `clip === null`.
- [ ] Žádný import ze `src/stores/`.
- [ ] `npm run typecheck`, `npm run test` a `npm run build` projdou bez chyb.

---

## Ověřovací příkazy

```bash
npx vitest run src/utils/__tests__/mocapParser.spec.ts src/components/viewer3d/__tests__/JumpViewer3D.spec.ts
npm run typecheck
npm run test
npm run build
```
