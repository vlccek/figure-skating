# T18: Agent J — Konvertor `FS-Jump3D` / `AthletePose3D` (Human3.6M) + 3D mocap soubory 6 skoků

- **ID:** `T18`
- **Vlna:** `Wave 3B` (paralelně s `T14`–`T17`)
- **Agent / Role:** Agent J (3D Mocap Conversion & Biomechanics Agent)
- **Závislosti:** `T13`
- **Status:** `TODO`

---

## Cíl

Vytvořit adaptér pro převod 17kloubového Human3.6M formátu (`FS-Jump3D` / `AthletePose3D`) na interní 18kloubový `MocapClip` (`src/utils/h36mAdapter.ts`), CLI konvertor (`scripts/convert-h36m-mocap.ts`), dodat validní 3D mocap JSON soubory pro **6 skoků** (`waltz-jump`, `salchow`, `toe-loop`, `loop`, `flip`, `axel`) do `public/mocap/` a zdokumentovat licence třetích stran v `THIRD_PARTY_LICENSES.md`.

---

## Scope & File Ownership

### Smí vytvořit / upravit
- `src/utils/h36mAdapter.ts`
- `src/utils/__tests__/h36mAdapter.spec.ts`
- `scripts/convert-h36m-mocap.ts`
- `scripts/__tests__/convert-h36m-mocap.spec.ts`
- `public/mocap/waltz-jump.json`
- `public/mocap/salchow.json`
- `public/mocap/toe-loop.json`
- `public/mocap/loop.json`
- `public/mocap/flip.json`
- `public/mocap/axel.json`
- `THIRD_PARTY_LICENSES.md`

### Nesmí měnit
- `src/types/**`, `src/data/**`, `public/mocap/salchow-mock.json` (ponech kvůli zpětné kompatibilitě do `T19`)
- `src/utils/mocapParser.ts` (upraví až `T20`)
- `src/components/**`, `src/stores/**`, `src/views/**`, `package.json`

---

## Vstupní kontrakty z `src/types/` a veřejné rozhraní

Importované typy z `@/types`:
- `JointName`, `JointCoordinate`, `MotionFrame`, `BoneConnection`, `MocapKeyEvents`, `MocapClip`

Veřejné rozhraní `src/utils/h36mAdapter.ts`:
- `export const H36M_JOINT_ORDER: readonly string[]` — standardních 17 Human3.6M kloubů (`Hip`, `RHip`, `RKnee`, `RAnkle`, `LHip`, `LKnee`, `LAnkle`, `Spine`, `Thorax`, `Neck`, `Head`, `LShoulder`, `LElbow`, `LWrist`, `RShoulder`, `RElbow`, `RWrist`).
- `export interface H36mConvertOptions { id: string; trickId: string; source: MocapClip['source']; fps?: number; coordinateSystem?: 'y-up' | 'z-up'; keyEvents?: MocapKeyEvents }`
- `export function isH36mPayload(raw: unknown): boolean` — rozpozná pole `[frame][17][3]` nebo objekt se strukturami `{ poses | frames | joints3d }` obsahující 17kloubová H36M data.
- `export function convertH36mToMocapClip(raw: unknown, options: H36mConvertOptions): MocapClip`:
  - Podporuje jak 3D pole `[frame][17][3]`, tak mapu pojmenovaných H36M kloubů.
  - Automaticky detekuje jednotky (pokud je rozpětí postavy `> 10`, např. `~1700 mm`, vydělí souřadnice `1000`, aby výška postavy byla v metrech).
  - Namapuje 17 H36M kloubů na našich 18 `JointName` (`Hip` -> `pelvis`, `Spine`/`Thorax` -> `spine`, `Neck` -> `neck`, `Head` -> `head`, končetiny) a syntetizuje `left_toe` / `right_toe` ve směru pohybu/kotníku (`~0.16 m` dopředu, níže o `~0.04 m` k rovině ledu).
  - Normalizuje `z-up` -> `y-up` (`(x, y, z) -> (x, z, -y)`), posune střed nájezdu do okolí `[0, 0]` a ukotví minimální výšku chodidel k `y = 0`.
  - Pokud `keyEvents` není předáno, automaticky odhadne `takeoffFrame`, `apexFrame` (maximum výšky `pelvis.y`) a `landingFrame`.

---

## Implementační detaily a známá úskalí (Pitfalls)

1. **Čisté oddělení pro prohlížeč vs. CLI:**
   - `src/utils/h36mAdapter.ts` nesmí importovat `node:fs` ani `node:path`, protože ho v `T20` bude importovat browserový `mocapParser.ts`!
   - Veškeré čtení/zápis souborů a parsování CLI argumentů (`--input`, `--output`, `--trick-id`, `--source`, `--fps`) patří výhradně do `scripts/convert-h36m-mocap.ts`.
2. **6 mocap souborů v `public/mocap/`:**
   - Soubory: `waltz-jump.json`, `salchow.json`, `toe-loop.json`, `loop.json`, `flip.json`, `axel.json`.
   - Pokud agent nemá v lokálním sandboxu stažené raw `FS-Jump3D`/`AthletePose3D` soubory, může skriptem/generátorem vytvořit biomechanicky věrné sekvence s `source: 'generated'` (s jasným odlišením pro každý skok: Waltz = `0.5` otáčky z levé vpřed na pravou vzad; Salchow = `1` otáčka z levé vnitřní vzad; Toe-loop = `1` otáčka se zapíchnutím levé špičky vzad; Loop = `1` otáčka přímo z pravé vnější vzad; Flip = `1` otáčka z levé vnitřní vzad s pravým zoubkem; Axel = `1.5` otáčky z levé vnější vpřed na pravou vzad).
   - Když uživatel později stáhne reálná data z `FS-Jump3D` nebo `AthletePose3D`, jednoduše je převede přes `bun run scripts/convert-h36m-mocap.ts --input ... --output public/mocap/salchow.json --trick-id salchow-jump --source FS-Jump3D`.
   - Všechny 6 JSONů musí splňovat: `fps: 60`, `coordinateSystem: 'y-up'`, min. 75 snímků, 18 kloubů, `pelvis.y < spine.y < head.y`, ohraničená trajektorie (`|x| <= 4`, `|z| <= 4`), max krok `< 0.25 m`, a `takeoffFrame < apexFrame < landingFrame`.
3. **`THIRD_PARTY_LICENSES.md`:**
   - Uveď přesnou licenční informaci a atribuci pro:
     - `martyn-gg/figureskating` (Field Guide to Figure Skating, `https://figureskating.guide`) — kód pod `MIT`, obsah a diagramy pod `CC BY-SA 4.0`.
     - `ryota-skating/FS-Jump3D` (`https://github.com/ryota-skating/FS-Jump3D`) — `CC BY-NC` (pouze nekomerční/výzkumné využití).
     - `calvinyeungck/AthletePose3D` (`https://github.com/calvinyeungck/AthletePose3D`) — pouze nekomerční/výzkumné využití.

---

## Akceptační kritéria

- [ ] `h36mAdapter.ts` převádí `[frame][17][3]` i objektové H36M záznamy (včetně konverze mm -> m a `z-up` -> `y-up`) bez závislosti na Node.js API.
- [ ] `scripts/convert-h36m-mocap.ts` úspěšně konvertuje vstupní H36M JSON na validní `MocapClip` JSON.
- [ ] Všech 6 souborů (`waltz-jump.json`, `salchow.json`, `toe-loop.json`, `loop.json`, `flip.json`, `axel.json`) v `public/mocap/` má platnou strukturu `MocapClip`, správnou anatomii i odlišenou rotaci (`180°` / `360°` / `540°`).
- [ ] `THIRD_PARTY_LICENSES.md` korektně uvádí všechny tři zdroje a jejich licence.
- [ ] Unit testy v `h36mAdapter.spec.ts` a `convert-h36m-mocap.spec.ts` procházejí.
- [ ] `bun run typecheck`, `bun run test` a `bun run build` projdou bez chyb.

---

## Ověřovací příkazy

> Poznámka: Prostředí používá `bun` (v prostředí s `npm` spusť ekvivalentně `npm run ...`).

```bash
bunx vitest run src/utils/__tests__/h36mAdapter.spec.ts scripts/__tests__/convert-h36m-mocap.spec.ts
bun run typecheck
bun run test
bun run build
```
