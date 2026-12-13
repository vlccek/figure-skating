# T03: Seed data kurikula a mock FS-Jump3D JSON

- **ID:** `T03`
- **Vlna:** `Wave 0`
- **Agent / Role:** Curriculum Data Agent
- **Závislosti:** `T02`
- **Status:** `TODO`

---

## Cíl

Naplnit `src/data/tricks.json` kompletním kurikulem (29 prvků pro úrovně 0–3 podle `docs/CURRICULUM.md`), vytvořit typovaný datový modul `src/data/index.ts`, realistický mock 3D záznam skoku Salchow (`public/mocap/salchow-mock.json`) kompatibilní se strukturou FS-Jump3D a unit testy ověřující integritu celého kurikula.

---

## Scope & File Ownership

### Smí vytvořit / upravit
- `src/data/tricks.json`
- `src/data/index.ts`
- `src/data/__tests__/tricks.spec.ts`
- `public/mocap/salchow-mock.json`

### Nesmí měnit
- `src/types/**` (typy jsou po `T02` zmrazené)
- `src/stores/**`, `src/components/**`, `src/views/**`, `src/utils/**`
- `package.json`, `vite.config.ts`, `tsconfig*.json`

---

## Vstupní kontrakty z `src/types/` a veřejné rozhraní

Importované typy z `@/types`:
- `Trick`
- `MocapClip`, `MotionFrame`, `JointName`, `BoneConnection`

Veřejné exporty ze `src/data/index.ts`:
- `export const tricks: Trick[]` — typované pole všech prvků načtené z `tricks.json`.
- `export const tricksById: Record<string, Trick>` — rychlá mapa prvků podle `id`.
- `export function getTrickById(id: string): Trick | undefined` — bezpečný lookup prvku.

---

## Implementační detaily a známá úskalí (Pitfalls)

1. **Všech 29 prvků podle `docs/CURRICULUM.md`:**
   - Úroveň 0 (7): `basic-stance-fall`, `marching-gliding`, `forward-swizzles`, `snowplow-stop`, `backward-swizzles`, `one-foot-glide`, `t-stop`.
   - Úroveň 1 (8): `forward-edges`, `forward-crossovers`, `backward-crossovers`, `two-foot-turn`, `mohawk-turn`, `hockey-stop`, `two-foot-spin`, `bunny-hop`.
   - Úroveň 2 (8): `three-turn`, `one-foot-spin`, `waltz-jump`, `salchow-jump`, `toe-loop-jump`, `spread-eagle`, `crazylegs`, `freestyle-360-jump`.
   - Úroveň 3 (6): `loop-jump`, `flip-jump`, `axel-jump`, `sit-spin`, `hydroblade`, `knee-slide-spinout`.
2. **Kvalitní české texty:** Každý prvek musí mít smysluplné české `summary`, alespoň 3 konkrétní `steps`, alespoň 2 trenérské `tips`, alespoň 2 `commonMistakes` (každá s `mistake`, `cause`, `fix`) a minimálně 1–2 `videoSegments` s reálným formátem 11znakového `youtubeId`, popisným `label` a platným rozsahem `startSec < endSec`.
3. **Konzistence `mocapFile`:** Pouze `salchow-jump` má v tomto úkolu nastaveno `"mocapFile": "/mocap/salchow-mock.json"`. Ostatní prvky pole `mocapFile` vynechají (`undefined`), dokud nebudou reálná data k dispozici.
4. **Mock FS-Jump3D JSON (`public/mocap/salchow-mock.json`):**
   - Formát musí přesně odpovídat `MocapClip`:
     - `id: "salchow-mock"`, `trickId: "salchow-jump"`, `source: "mock"`, `fps: 60`, `coordinateSystem: "y-up"`
     - `bones`: kompletní sada kostí spojujících všech 18 kloubů (`pelvis -> spine -> neck -> head`, ruce, nohy až po `left_toe` / `right_toe`).
     - `frames`: minimálně **60 snímků** (1 sekunda při 60 fps nebo 90 snímků = 1.5 s) simulujících realistický pohyb skoku Salchow: nájezd (`0..19`), odraz z levé nohy s přenosem pravého kolene (`20..28`), let a 360° rotace kolem vertikální osy Y (`29..62`), dopad na pravou nohu a výjezd (`63..89`).
     - `keyEvents`: `{ "takeoffFrame": 25, "apexFrame": 45, "landingFrame": 65 }`.
   - Všechny snímky musí mít všech 18 kloubů typu `JointName` s konečnými čísly `x`, `y`, `z` (bez `NaN`).
5. **Unit test (`src/data/__tests__/tricks.spec.ts`):**
   - Ověřuje počet prvků (29), unikátnost `id`, pokrytí všech úrovní `0..3` a stylů `basics`, `figure`, `freestyle`.
   - Ověřuje, že každá prerekvizita existuje v seznamu a graf prerekvizit je acyklický (DAG – detekce cyklu pomocí DFS/topologického třídění).
   - Ověřuje, že pro každý `VideoSegment` platí `startSec >= 0` a `startSec < endSec`.
   - Načte `public/mocap/salchow-mock.json` a ověří, že má alespoň 60 snímků, všechny kosti odkazují na platná `JointName` a každý snímek obsahuje všech 18 kloubů.

---

## Akceptační kritéria

- [ ] `src/data/tricks.json` obsahuje všech 29 prvků z `docs/CURRICULUM.md` v platném formátu `Trick[]`.
- [ ] `src/data/index.ts` exportuje `tricks`, `tricksById` a `getTrickById` bez použití `any`.
- [ ] `public/mocap/salchow-mock.json` obsahuje alespoň 60 validních snímků skoku Salchow se všemi 18 klouby a `keyEvents`.
- [ ] `src/data/__tests__/tricks.spec.ts` pokrývá všechna sémantická pravidla (DAG, unikátní ID, video rozsahy, validita mocap JSONu) a prochází.
- [ ] `npm run typecheck`, `npm run test` a `npm run build` projdou bez chyb.

---

## Ověřovací příkazy

```bash
npx vitest run src/data/__tests__/tricks.spec.ts
npm run typecheck
npm run test
npm run build
```
