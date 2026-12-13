# T14: Agent F — Interaktivní 2D SVG přehrávač práce nohou (`FootworkViewer2D`)

- **ID:** `T14`
- **Vlna:** `Wave 3B` (paralelně s `T15`–`T18`)
- **Agent / Role:** Agent F (2D SVG Footwork Engine Specialist)
- **Závislosti:** `T13`
- **Status:** `TODO`

---

## Cíl

Vytvořit čistý matematický modul pro interpolaci a zrcadlení 2D stop bruslí (`src/utils/footworkMath.ts`) a interaktivní offline SVG přehrávač `FootworkViewer2D.vue` (`src/components/footwork/`), který přehledně ukazuje pohyb levé a pravé brusle shora, vnitřní/vnější hrany, zvednutí nohy ze ledu, aktivní fázi a zrcadlení pro opačný směr rotace.

---

## Scope & File Ownership

### Smí vytvořit / upravit
- `src/utils/footworkMath.ts`
- `src/utils/__tests__/footworkMath.spec.ts`
- `src/components/footwork/FootworkViewer2D.vue`
- `src/components/footwork/IceTraceSvg.vue`
- `src/components/footwork/FootworkControls.vue`
- `src/components/footwork/index.ts`
- `src/components/footwork/__tests__/FootworkViewer2D.spec.ts`

### Nesmí měnit
- `src/types/**`, `src/data/**`, `src/stores/**`
- `src/components/viewer3d/**`, `src/components/video/**`, `src/components/curriculum/**`, `src/components/trick/**`
- `src/views/**`, `src/router/**`, `package.json`, `vite.config.ts`

---

## Vstupní kontrakty z `src/types/` a veřejné rozhraní

Importované typy z `@/types`:
- `FootSide`, `BladeEdge`, `SkateDirection`, `FootKeyframe`, `FootworkPhase`, `FootworkAnimation`

Veřejné funkce `src/utils/footworkMath.ts`:
- `export interface InterpolatedFootPose { t: number; x: number; y: number; angleDeg: number; edge: BladeEdge; direction: SkateDirection; onIce: boolean; weight: number }`
- `export interface TraceSegment { pathD: string; edge: BladeEdge; onIce: boolean }`
- `export function interpolateFootPose(keyframes: readonly FootKeyframe[], t: number): InterpolatedFootPose` — lineární interpolace `(x, y, weight)` a úhlu `angleDeg` nejkratší cestou přes `±180°` (shortest-angle interpolation, aby se brusle při přechodu `170° -> -170°` neotočila opačně o `340°`).
- `export function buildFootTraceSegments(keyframes: readonly FootKeyframe[], upToT: number): TraceSegment[]` — sestaví SVG `M ... L ...` segmenty až do aktuálního času `upToT` rozdělené při změně `(onIce, edge)` (se správným napojením koncového interpolovaného bodu v `upToT`).
- `export function mirrorFootworkAnimation(animation: FootworkAnimation): FootworkAnimation` — zrcadlí animaci podél vertikální osy `viewBox.width` (`x' = width - x`, `angleDeg' = 180 - angleDeg`, a prohodí `leftFoot` <-> `rightFoot`) pro bruslaře, kteří skáčou/točí na opačnou stranu (CW vs. CCW).
- `export function findActivePhase(phases: readonly FootworkPhase[], t: number): FootworkPhase | null`

Veřejné API `FootworkViewer2D.vue` (re-exportováno v `src/components/footwork/index.ts`):
- **Props:**
  - `animation: FootworkAnimation | null`
  - `initialSpeed?: number` (výchozí `1`)
  - `initialMirrored?: boolean` (výchozí `false`)
- **Emits:**
  - `progress-change: [t: number]`
  - `playback-change: [isPlaying: boolean]`
  - `mirror-change: [mirrored: boolean]`

---

## Implementační detaily a známá úskalí (Pitfalls)

1. **Čistá izolace (`Wave 3B`):** Komponenty v `src/components/footwork/` nesmí importovat z `src/stores/`, `src/data/` ani ze sourozeneckých složek (`trick/`, `video/`, `viewer3d/`).
2. **Přehlednost 2D SVG vizualizace (`IceTraceSvg.vue`):**
   - Rozliš barvou levou a pravou nohu (např. levá = modrá/sky `#0284c7`, pravá = oranžová/amber `#ea580c` nebo smaragdová) a ukaž legendu přímo pod SVG.
   - Odliš styl čáry podle `onIce` a `edge`:
     - `onIce === true`: plná čára; `outside` silnější výrazná linka, `inside` jemně odlišený odstín/vzor, `toepick` viditelný bod/hvězdička píchnutí zoubku na ledě.
     - `onIce === false` (ve vzduchu / přenesená volná noha): přerušovaná čára (`stroke-dasharray`) a průhlednější silueta brusle.
   - Silueta brusle (tvar nože se špičkou vepředu a patou vzadu) se otáčí podle `angleDeg`, velikost/sytost indikuje zatížení `weight` a malá boční šipka/tečka může vyznačit aktivní hranu (`inside`/`outside`).
3. **Ovládání (`FootworkControls.vue`) a časování:**
   - Play/Pause, rychlosti `0.25×`, `0.5×`, `1×`, posuvník `0 % – 100 %`, tlačítko „Zrcadlit L/P“, klikatelné kroky fází (`phases[]`) pro rychlý skok na `phase.startT` a zobrazení aktuální trenérské poznámky `activePhase.cue`.
   - Použij `requestAnimationFrame` s clampnutým `deltaSeconds <= 0.1` (při `loop === true` se po `t = 1` vrací na `0`, při `loop === false` se zastaví na `1`). V `onUnmounted` vždy zruš `cancelAnimationFrame`.
4. **Reset při změně `props.animation`:** Když se změní `animation?.trickId`, vrať `progress` na `0` (nebo začni plynule přehrávat od `0`).

---

## Akceptační kritéria

- [ ] `footworkMath.ts` korektně interpoluje úhly přes `±180°`, rozděluje SVG stopy podle `(onIce, edge)` a bezchybně zrcadlí `L/P` (včetně prohození nohou).
- [ ] `FootworkViewer2D.vue` vykresluje interaktivní 2D SVG plochu s levou/pravou bruslí, stopou na ledě, legendou hran, aktivní fází, rychlostmi, zrcadlením a čištěním `rAF` v `onUnmounted`.
- [ ] Žádné importy ze `src/stores/` ani `src/data/`.
- [ ] Unit testy v `footworkMath.spec.ts` a `FootworkViewer2D.spec.ts` pokrývají interpolaci, zrcadlení, ovládání, fáze i změnu props.
- [ ] `bun run typecheck`, `bun run test` a `bun run build` projdou bez chyb.

---

## Ověřovací příkazy

> Poznámka: Prostředí používá `bun` (v prostředí s `npm` spusť ekvivalentně `npm run ...`).

```bash
bunx vitest run src/utils/__tests__/footworkMath.spec.ts src/components/footwork/__tests__/FootworkViewer2D.spec.ts
bun run typecheck
bun run test
bun run build
```
