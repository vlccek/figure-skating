# T21: Footwork v2 — deklarativní builder pohybů, nový přehrávač a přepracování všech 44 animací

- **ID:** `T21`
- **Vlna:** `Wave 4`
- **Agent / Role:** Footwork v2 (koordinátor + 3 autoři dat: basics / figure / freestyle)
- **Závislosti:** `T20`
- **Status:** `DONE`
- **Schválení:** uživatel výslovně povolil přestavbu systému 2D animací („klidně to smaž a předělej, cílem je maximální uživatelská přívětivost“), včetně zpětně kompatibilního rozšíření `src/types/footwork.ts`.

---

## Proč

Původní animace byly ručně psané řídké keyframy (6–10 na nohu) s lineární interpolací:
- stopy byly lomené čáry místo oblouků (osmička = kosočtverec, trojka = „V“),
- natočení nože neodpovídalo směru jízdy,
- hrany v popisu neodpovídaly zakřivení stopy,
- piruety nebyly vystředěné, chyběla orientace těla.

## Co se mění

1. **Builder** `src/utils/footworkBuilder.ts`: prvek se popisuje jako dráha boků (úsečky, oblouky, pirueta, stání), natočení těla a polohy nohou vůči bokům (`path` / `body` rámec, přišpendlení zoubku). Builder vzorkuje ~60×/s a **odvozuje** hrany (z křivosti stopy podle pravidla `lobeSense`), směr jízdy, smyky a váhu. Autorský průvodce: [`docs/FOOTWORK.md`](../docs/FOOTWORK.md).
2. **Typy** (`src/types/footwork.ts`, pouze volitelná pole): `FootKeyframe.lift`, `FootKeyframe.skid`, `BodyKeyframe`, `FootworkAnimation.body`, `FootworkAnimation.unitCm`.
3. **Přehrávač** (`src/components/footwork/**`): kamera sledující bruslaře + minimapa / celá dráha, měřítko 1 m, silueta těla (ramena, hlava se směrem pohledu, šipka směru jízdy), realistické brusle se stínem zvednuté nohy, smyk jako pás, karty stavu obou bruslí (na ledě / volná / zoubek / smyk, směr, hrana, váha), rotace ve vzduchu, předchozí/další fáze, segmentovaná časová osa, „Zastavit po každé fázi“, ovládání klávesnicí.
4. **Data**: všech 44 prvků přepsáno v `src/data/footwork/moves/{basics,figure,freestyle}.ts` (geometrie podle figureskating.guide tam, kde existuje; freestyle podle FSIKS).
5. **Rozvržení detailu**: sloupec s animacemi zabírá 3/5 šířky.
6. **3D pro všechny prvky**: prvky bez reálného 3D záznamu dostanou 3D postavu vypočtenou ze stejné 2D animace (`footworkTo3d.ts`, IK kolen, paže se při skoku/piruetě přitahují).

## Scope & File Ownership

### Smí vytvořit / upravit
- `src/types/footwork.ts` (schváleno uživatelem, jen volitelná pole)
- `src/utils/footworkBuilder.ts`, `src/utils/__tests__/footworkBuilder.spec.ts`
- `src/utils/footworkMath.ts`, `src/utils/__tests__/footworkMath.spec.ts`
- `src/components/footwork/**`
- `src/components/trick/TrickDetail.vue` (šířka sloupců, prop `has3dModel`)
- `src/utils/footworkTo3d.ts` (3D postava vypočtená z 2D animace pro prvky bez 3D záznamu)
- `src/views/TrickDetailView.vue` (napojení vypočteného 3D klipu)
- `src/components/viewer3d/JumpViewer3D.vue` (jen český popisek zdroje dat)
- `src/data/footwork/**` (včetně odstranění legacy dat a jejich testů)
- `scripts/footwork-preview.ts`
- `docs/FOOTWORK.md`, `docs/ARCHITECTURE.md` (sekce 8), `THIRD_PARTY_LICENSES.md`, `TASKS.md`, `tasks/T21-footwork-v2.md`

### Nesmí měnit
- `src/stores/**`, `src/components/video/**`, `package.json`, ostatní soubory `viewer3d/` a `views/`

## Akceptační kritéria

- [x] Všech 44 prvků kurikula má builder animaci s metrickým měřítkem a tělem; legacy data jsou odstraněna.
- [x] Hrany na časové ose odpovídají názvu prvku (odraz/doskok skoků, obraty, překládání).
- [x] `npm run typecheck`, `npm run test`, `npm run build` projdou.
- [x] Přehrávač je použitelný na mobilu (šířka 400 px) i na desktopu.
