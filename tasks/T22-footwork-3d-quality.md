# T22: Kvalita animací — věrohodná práce nohou, nová 3D postava a správné tempo 3D

- **ID:** `T22`
- **Vlna:** `Wave 4`
- **Závislosti:** `T21`
- **Status:** `DONE`
- **Zadání uživatele:** 2D animace nohou jsou stále špatné (např. grapevine nedává smysl), 3D model vypadá „rozklepaně“, 3D animace i u prvků s GIFem, rozbitá rychlost 3D.

---

## Co se mění

1. **Data 2D animací** (`src/data/footwork/moves/*.ts`): druhé kolo revize všech 44 prvků podle textu kurikula a u freestyle podle náhledových GIFů FSIKS. Grapevine je přepracovaný na plynulou rotaci po dvou s křížením nohou.
2. **Kontrola věrohodnosti** `scripts/footwork-lint.ts`: nůž jedoucí bokem bez smyku, dosah nohy, protínání bruslí, blikání hran, přeskakování volné nohy a nereálné tempo.
3. **2D přehrávač** (`IceTraceSvg.vue`):
   - kamera drží bruslaře uprostřed,
   - lehká silueta těla místo šedé skvrny,
   - volná noha jen s krátkou stopou švihu,
   - očíslované fáze přímo na dráze.
4. **3D postava** (`SkeletonRig.vue`, `SkeletonCanvas.vue`):
   - tvarované končetiny a trup ze dvou částí,
   - hlava s obličejem,
   - krasobruslařské brusle se zoubkem,
   - měkké stíny, lepší světla a užší zorný úhel kamery.
5. **Pohyb vypočtené 3D postavy** (`footworkTo3d.ts`):
   - kolena nad špičkami s omezeným vytočením, volná brusle vždy nad stojnou (nekříží se s ní),
   - náklon do oblouku podle rychlosti a poloměru s plynulým bodem opory,
   - paže přitažené v piruetách a skocích a zpožděné za rotací,
   - měkká kolena a časové vyhlazení.
6. **Tempo 3D:** 16 rigů z figureskating.guide se přehrávalo 1,25–2,5× rychleji a obsahovalo skoky v poloze. Rigy jsou odstraněné (`public/mocap/*.json`, `mocapFile` v `tricks.json`) a tyto prvky dostávají 3D vypočtené z 2D. Reálný záznam (FS-Jump3D) zůstává u 5 skoků. Filtr kurikula se proto jmenuje „Pouze se skutečným 3D záznamem“ a štítek karty „3D záznam“.

8. **Nový skok Lutz** (`lutz-jump`, 2D animace + vypočtené 3D) a označení piruet jako přední.
7. **Texty kurikula** (`tricks.json`): opravené fyzikálně chybné hrany a náklony (překládání vpřed i vzad, T-stop, hokejové zastavení, hrany vpřed, mohawk, skluz na jedné noze).

## Soubory
- `src/data/footwork/moves/*.ts`, `src/data/tricks.json` (jen `mocapFile`), `public/mocap/*.json` (odstranění rigů)
- `src/utils/footworkTo3d.ts`, `src/utils/footworkMath.ts`, `src/components/footwork/IceTraceSvg.vue`
- `src/components/viewer3d/SkeletonRig.vue`, `src/components/viewer3d/SkeletonCanvas.vue`
- `src/components/curriculum/TrickCard.vue`, `src/components/curriculum/CurriculumFilters.vue` (jen texty)
- `scripts/footwork-lint.ts`, `docs/FOOTWORK.md`, `docs/ARCHITECTURE.md`, `THIRD_PARTY_LICENSES.md`
- testy: `src/utils/__tests__/footworkTo3d.spec.ts`, `footworkMath.spec.ts`, `src/components/footwork/__tests__/FootworkViewerUx.spec.ts`, `src/data/__tests__/tricks.spec.ts`, `src/components/curriculum/__tests__/CurriculumFilters.spec.ts`, `src/__tests__/integration/curriculumFlow.spec.ts`

## Akceptační kritéria
- [x] `bun scripts/footwork-lint.ts` bez nálezů; zbývá jen `FREE_SWAP` u překládání vpřed i vzad a u hydrobladu, kde nohy skutečně kříží.
- [x] Vypočtená 3D postava nemá skoky v poloze (test: pánev < 5,5 m/s) a naklání se do oblouku.
- [x] `npm run typecheck`, `npm run test`, `npm run build` projdou.
