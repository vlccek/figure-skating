# T07: Agent D — UI pro kurikulum, filtry, vyhledávání a přehled progresu

- **ID:** `T07`
- **Vlna:** `Wave 1` (paralelně s `T04`–`T06`, `T08`)
- **Agent / Role:** Agent D (Curriculum UI & UX Specialist)
- **Závislosti:** `T02`
- **Status:** `TODO`

---

## Cíl

Vytvořit sadu čistých, přístupných a responzivních Vue 3 komponent v `src/components/curriculum/` pro zobrazení celkového progresu, filtrování/vyhledávání prvků a přehledný seznam karet prvků kurikula seskupený nebo označený podle úrovní.

---

## Scope & File Ownership

### Smí vytvořit / upravit
- `src/components/curriculum/ProgressSummaryBar.vue`
- `src/components/curriculum/CurriculumFilters.vue`
- `src/components/curriculum/TrickCard.vue`
- `src/components/curriculum/CurriculumList.vue`
- `src/components/curriculum/index.ts`
- `src/components/curriculum/__tests__/CurriculumFilters.spec.ts`
- `src/components/curriculum/__tests__/CurriculumList.spec.ts`

### Nesmí měnit
- `src/types/**`, `src/data/**`, `src/stores/**`
- `src/components/viewer3d/**`, `src/components/video/**`, `src/components/trick/**`
- `src/views/**`, `src/router/**`, `package.json`, `vite.config.ts`

---

## Vstupní kontrakty z `src/types/` a veřejné rozhraní

Importované typy z `@/types`:
- `Trick`, `TrickStyle`, `TrickLevel`, `SkateType`, `TrickProgress`, `ProgressStatus`, `FilterState`

Veřejná rozhraní komponent (re-exportována v `src/components/curriculum/index.ts`):
1. **`ProgressSummaryBar.vue`:**
   - Props:
     - `totalTricks: number`
     - `masteredCount: number`
     - `landedCount: number`
     - `learningCount: number`
     - `overallPercent: number`
     - `levelBreakdown?: Array<{ level: TrickLevel; total: number; completed: number; percent: number }>`
2. **`CurriculumFilters.vue`:**
   - Props: `modelValue: FilterState`, `totalCount: number`, `filteredCount: number`
   - Emits: `update:modelValue: [value: FilterState]`, `reset: []`
3. **`TrickCard.vue`:**
   - Props: `trick: Trick`, `progress?: TrickProgress`, `isUnlocked: boolean`
   - Emits: `select: [trickId: string]`
4. **`CurriculumList.vue`:**
   - Props: `tricks: Trick[]`, `progressMap: Record<string, TrickProgress>`, `unlockedIds: Set<string> | string[]`
   - Emits: `select-trick: [trickId: string]`

---

## Implementační detaily a známá úskalí (Pitfalls)

1. **Čistá `prop`/`emit` architektura:**
   - Žádná komponenta v `src/components/curriculum/` nesmí importovat `useProgressStore`, `useFilterStore` ani `src/data/tricks.json`.
   - V `CurriculumFilters.vue` nemutuj přímo objekt `props.modelValue` — vždy emituj novou kopii objektu (`{ ...props.modelValue, ... }`), aby byl dodržen jednosměrný tok dat ve Vue.
2. **Česká lokalizace štítků a čitelnost na mobilu:**
   - Styly: `basics` -> „Základy“, `figure` -> „Krasobruslení“, `freestyle` -> „Freestyle“.
   - Brusle: `both` -> „Kraso i hokej“, `figure` -> „Krasobrusle“, `hockey` -> „Hokejové brusle“.
   - Stav progresu: `not_started` -> „Nezačato“, `learning` -> „Učím se“, `landed` -> „Skočeno / Zvládnuto“, `mastered` -> „Ovládám“.
   - Zobraz viditelný odznak **„3D“**, pokud má prvek `trick.mocapFile`, a odznak počtu video kapitol, pokud má `videoSegments.length > 0`.
   - Zamčený prvek (`!isUnlocked`) vizuálně odliš (např. ikona zámku + „Vyžaduje prerekvizity“), ale zachovej možnost kartu rozkliknout, aby si uživatel mohl prohlédnout návod.
3. **Prázdný stav a dostupnost:**
   - Pokud `tricks.length === 0`, `CurriculumList.vue` zobrazí přátelskou českou zprávu („Žádné prvky neodpovídají zvoleným filtrům“).
   - Každý vstupní ovládací prvek filtru musí mít `<label>` nebo `aria-label`; karty jsou klikatelné jako `<button>` nebo s korektní klávesnicovou obsluhou (`Enter`/`Space`).
4. **Podpora `Set<string> | string[]` v `unlockedIds`:**
   - V `CurriculumList.vue` ošetři oba typy (např. `Array.isArray(props.unlockedIds) ? props.unlockedIds.includes(id) : props.unlockedIds.has(id)`).

---

## Akceptační kritéria

- [ ] Všechny 4 komponenty implementovány a exportovány v `src/components/curriculum/index.ts`.
- [ ] `CurriculumFilters.vue` umožňuje filtrovat podle textu, stylu, úrovně (0–3), typu bruslí, stavu progresu, pouze s 3D modelem a pouze odemčené, a má tlačítko „Resetovat filtry“.
- [ ] `TrickCard.vue` zobrazuje úroveň, styl, typ bruslí, odznak 3D, stav naučení a indikátor odemčení/zamčení.
- [ ] `ProgressSummaryBar.vue` zobrazuje celkový progress bar a počty zvládnutých prvků.
- [ ] Žádné importy ze `src/stores/` ani `src/data/`.
- [ ] Unit testy ověřují emitování filtrů, reset, zobrazení karet (včetně zamčených a 3D odznaku) i prázdný stav.
- [ ] `npm run typecheck`, `npm run test` a `npm run build` projdou bez chyb.

---

## Ověřovací příkazy

```bash
npx vitest run src/components/curriculum/__tests__/
npm run typecheck
npm run test
npm run build
```
