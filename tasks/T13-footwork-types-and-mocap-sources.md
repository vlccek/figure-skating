# T13: Kontrakty 2D animací (`footwork.ts`) a rozšíření zdrojů `mocap.ts`

- **ID:** `T13`
- **Vlna:** `Wave 3A`
- **Agent / Role:** Wave 3 Core Architect Agent
- **Závislosti:** `T12`
- **Status:** `TODO`

---

## Cíl

Schváleně rozšířit zmrazené sdílené TypeScript kontrakty v `src/types/` pro Wave 3: přidat kontrakty 2D animací práce nohou (`src/types/footwork.ts`), rozšířit povolené zdroje v `MocapClip.source` (`src/types/mocap.ts`) o `'AthletePose3D'` a `'generated'` a vše re-exportovat ze `src/types/index.ts`.

---

## Scope & File Ownership

### Smí vytvořit / upravit
- `src/types/footwork.ts`
- `src/types/mocap.ts` (pouze rozšíření `MocapClip.source`)
- `src/types/index.ts` (pouze přidání `export * from './footwork'`)

### Nesmí měnit
- `src/types/trick.ts`, `src/types/video.ts`, `src/types/progress.ts`, `src/types/filter.ts`
- `src/data/**`, `src/stores/**`, `src/components/**`, `src/views/**`, `src/utils/**`, `public/**`
- `package.json`, `vite.config.ts`, `tsconfig*.json`

---

## Vstupní kontrakty z `src/types/` a veřejné rozhraní

Přesná definice `src/types/footwork.ts` (dle sekce 8.2 v [docs/ARCHITECTURE.md](../docs/ARCHITECTURE.md)):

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

Rozšíření `src/types/mocap.ts`:
- `MocapClip.source`: `'FS-Jump3D' | 'AthletePose3D' | 'generated' | 'mock'` (zachovej zpětnou kompatibilitu se všemi stávajícími soubory a testy).

---

## Implementační detaily a známá úskalí (Pitfalls)

1. **Výjimka ze zmrazení `src/types/`:** Tento úkol je jediné schválené místo pro úpravu `src/types/` před zahájením Wave 3B (`T14`–`T18`). Po jeho dokončení jsou `src/types/` opět zmrazené.
2. **Čisté typy bez runtime kódu:** V `src/types/footwork.ts` používej výhradně `type` a `interface`, bez `enum` a bez jakýchkoli runtime hodnot.
3. **Žádné rozbití stávajících testů:** Rozšíření `MocapClip.source` je nadmnožinou stávající unie `'FS-Jump3D' | 'mock'`, takže `src/utils/mocapParser.ts` i všechny existující testy musí projít beze změny. (Zkontroluj však v `mocapParser.ts`, zda tam není úzká validace `source` — pokud ano, tato validace se aktualizuje až v `T20`, zatímco v `T13` jen ověř stávající testy.)

---

## Akceptační kritéria

- [ ] `src/types/footwork.ts` obsahuje všechny typy přesně podle sekce 8.2 v `docs/ARCHITECTURE.md` s anglickým JSDoc.
- [ ] `src/types/mocap.ts` podporuje `'FS-Jump3D' | 'AthletePose3D' | 'generated' | 'mock'`.
- [ ] `src/types/index.ts` re-exportuje `./footwork`.
- [ ] `bun run typecheck`, `bun run test` a `bun run build` projdou bez chyb.

---

## Ověřovací příkazy

> Poznámka: Prostředí používá `bun` (v prostředí s `npm` spusť ekvivalentně `npm run ...`).

```bash
bun run typecheck
bun run test
bun run build
```
