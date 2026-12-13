# T19: Integrace 2D animace jako hlavního vizuálu, sbalitelné video a napojení 6 skoků

- **ID:** `T19`
- **Vlna:** `Wave 3C`
- **Agent / Role:** Wave 3 Integration Agent
- **Závislosti:** `T14`, `T15`, `T16`, `T17`, `T18`
- **Status:** `TODO`

---

## Cíl

Propojit 2D animace práce nohou (`basics`, `figure`, `freestyle`) a všech 6 3D mocap souborů skoků do aplikace: nastavit **2D animaci práce nohou jako primární vizuál** na detailu prvku, 3D model skoku jako sekundární vizuál a přesunout YouTube video přehrávač do **doplňkové sbalitelné sekce** mimo hlavní prostor.

---

## Scope & File Ownership

### Smí vytvořit / upravit
- `src/data/footwork/index.ts`
- `src/data/tricks.json` (pouze napojení `mocapFile` u 6 skoků)
- `src/data/__tests__/tricks.spec.ts`
- `src/components/trick/TrickDetail.vue`
- `src/components/trick/__tests__/TrickDetail.spec.ts`
- `src/views/TrickDetailView.vue`

### Nesmí měnit
- `src/types/**`, `src/stores/**`, `src/components/footwork/**`, `src/components/viewer3d/**`, `src/components/video/**`
- `src/data/footwork/basics.ts`, `src/data/footwork/figure.ts`, `src/data/footwork/freestyle.ts`
- `src/utils/**`, `vite.config.ts`, `package.json`

---

## Vstupní kontrakty z `src/types/` a veřejné rozhraní

Importované typy a moduly:
- `@/types`: `FootworkAnimation`, `Trick`, `TrickProgress`, `ProgressStatus`
- `src/data/footwork/index.ts`:
  - `export const footworkAnimationsByTrickId: Record<string, FootworkAnimation>`
  - `export function getFootworkByTrickId(trickId: string): FootworkAnimation | undefined`
- `FootworkViewer2D` z `@/components/footwork`

Aktualizace slotů v `TrickDetail.vue`:
- `#footwork` — **primární vizuál nahoře** (*„Animace práce nohou – pohled shora“*), s fallbackem pokud prvek nemá 2D data.
- `#viewer3d` — **sekundární vizuál u skoků** (*„3D model skoku“*), vykreslený pokud má prvek `trick.mocapFile`.
- `#video` — **doplňkový vizuál níže** uvnitř nativního `<details>` (*„Doplňková video ukázka (vyžaduje internet)“*), ve výchozím stavu sbalený (`open` není nastaveno), aby neodváděl pozornost a nezabíral místo na zimním stadionu bez internetu.

---

## Implementační detaily a známá úskalí (Pitfalls)

1. **Rozložení `TrickDetail.vue`:**
   - V levém (nebo horním) hlavním sloupci je hned pod prerekvizitami **2D animace práce nohou** (`<slot name="footwork">`).
   - Sekce `#viewer3d` se zobrazuje jen u prvků s `trick.mocapFile` (nyní všech 6 skoků). U prvků bez 3D modelu není nutné zabírat velkou kartu zbytečným prázdným boxem — stačí kompaktní jednořádková poznámka nebo zobrazení jen při `trick.mocapFile`.
   - Sekce `<details>` pro `#video` umísti **až pod** kroky/tipy/chyby (nebo pod hlavní grid, před `TrickProgressPanel`). Dej pozor, aby se `<SmartVideoPlayer>` uvnitř `<details>` zbytečně neinicializoval dříve, než uživatel `<details>` rozbalí (můžeš použít lokální `videoExpanded` stav na `<details @toggle="videoExpanded = ...">` a podmíněné vykreslení `<slot v-if="videoExpanded" name="video">`, nebo nechat `<SmartVideoPlayer>` načíst až po rozbalení!).
2. **Napojení 6 mocap souborů v `src/data/tricks.json`:**
   - `waltz-jump` -> `"/mocap/waltz-jump.json"`
   - `salchow-jump` -> `"/mocap/salchow.json"` (nahradí starý `salchow-mock.json`)
   - `toe-loop-jump` -> `"/mocap/toe-loop.json"`
   - `loop-jump` -> `"/mocap/loop.json"`
   - `flip-jump` -> `"/mocap/flip.json"`
   - `axel-jump` -> `"/mocap/axel.json"`
3. **Rozšíření `src/data/__tests__/tricks.spec.ts`:**
   - Ověř, že každý z 29 prvků v `tricks.json` má odpovídající záznam v `getFootworkByTrickId(trick.id)`.
   - Ověř, že všechny prvky s `mocapFile` (přesně 6 skoků) ukazují na existující JSON v `public/mocap/` a každý z těchto 6 JSONů projde anatomickými a trajektoriálními kontrolami.
4. **`TrickDetailView.vue`:**
   - Do `#footwork` vlož `<FootworkViewer2D :key="trick.id" :animation="footworkAnimation ?? null" />`.
   - Pozor na test v `src/__tests__/integration/curriculumFlow.spec.ts`: zatímco v `T20` bude aktualizován na 6 skoků, udržuj `TrickDetail.vue` a `TrickDetailView.vue` čisté bez rozbití stávajících unit testů (`TrickDetail.spec.ts` aktualizuj rovnou v tomto úkolu).

---

## Akceptační kritéria

- [ ] `src/data/footwork/index.ts` sjednocuje všechny tři soubory a pokrývá všech 29 prvků.
- [ ] V `src/data/tricks.json` má všech 6 skoků připojené validní `mocapFile`.
- [ ] `TrickDetail.vue` zobrazuje `#footwork` jako hlavní horní vizuál a `#video` jako sbalitelnou doplňkovou sekci `<details>`.
- [ ] `TrickDetailView.vue` předává `FootworkViewer2D` do `#footwork` a `JumpViewer3D` do `#viewer3d`.
- [ ] `tricks.spec.ts` a `TrickDetail.spec.ts` procházejí; případný nesoulad v `src/__tests__/integration/curriculumFlow.spec.ts` (očekávajícím původně 1 místo 6 prvků s 3D a rozbalené video) řeší navazující `T20` před uzavřením vlny Wave 3C.
- [ ] `bun run typecheck` a `bun run build` projdou bez chyb.

---

## Ověřovací příkazy

> Poznámka: Prostředí používá `bun` (v prostředí s `npm` spusť ekvivalentně `npm run ...`).

```bash
bunx vitest run src/data/__tests__/tricks.spec.ts src/components/trick/__tests__/TrickDetail.spec.ts
bun run typecheck
bun run test
bun run build
```
