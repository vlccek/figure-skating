# T06: Agent C — Pinia stores (Progress + Filtry) a offline perzistence

- **ID:** `T06`
- **Vlna:** `Wave 1` (paralelně s `T04`, `T05`, `T07`, `T08`)
- **Agent / Role:** Agent C (State Management & Persistence Specialist)
- **Závislosti:** `T03`
- **Status:** `TODO`

---

## Cíl

Implementovat Pinia stores pro sledování tréninkového progresu (`useProgressStore`) a filtrování kurikula (`useFilterStore`) včetně odolného offline úložiště (`StorageAdapter`) nad `localStorage` s verzováním a kompletní sadou unit testů.

---

## Scope & File Ownership

### Smí vytvořit / upravit
- `src/stores/persistence.ts`
- `src/stores/progressStore.ts`
- `src/stores/filterStore.ts`
- `src/stores/index.ts`
- `src/stores/__tests__/persistence.spec.ts`
- `src/stores/__tests__/progressStore.spec.ts`
- `src/stores/__tests__/filterStore.spec.ts`

### Nesmí měnit
- `src/types/**`, `src/data/**`
- `src/components/**`, `src/views/**`, `src/router/**`
- `package.json`, `vite.config.ts`

---

## Vstupní kontrakty z `src/types/` a veřejné rozhraní

Importované typy z `@/types`:
- `Trick`, `TrickLevel`, `TrickStyle`, `SkateType`
- `ProgressStatus`, `TrickProgress`
- `FilterState`

Import z `@/data`:
- `tricks`, `getTrickById`

Veřejné API podle sekce 5.5 v [docs/ARCHITECTURE.md](../docs/ARCHITECTURE.md):
1. **`src/stores/persistence.ts`:**
   - `export const PROGRESS_STORAGE_KEY = 'figure-skating:progress:v1'`
   - `export interface StorageAdapter { load(): Record<string, TrickProgress>; save(records: Record<string, TrickProgress>): void; clear(): void }`
   - `export function createLocalStorageAdapter(storageKey?: string): StorageAdapter`
2. **`useProgressStore` (`src/stores/progressStore.ts`):**
   - State: `records: Record<string, TrickProgress>`
   - Getters:
     - `getTrickProgress: (trickId: string) => TrickProgress`
     - `isTrickUnlocked: (trickId: string) => boolean` (prvek je odemčený, pokud jsou všechny jeho `prerequisites` ve stavu `'landed'` nebo `'mastered'`; neexistující prvek vrací `false`)
     - `unlockedTrickIds: Set<string>`
     - `summaryStats: { total: number; notStarted: number; learning: number; landed: number; mastered: number; completedPercent: number }` (dokončené pro procento = `landed + mastered`)
     - `levelStats: Array<{ level: TrickLevel; total: number; completed: number; percent: number }>`
   - Actions:
     - `setStatus(trickId: string, status: ProgressStatus): void`
     - `setNotes(trickId: string, notes: string): void`
     - `replaceAll(records: Record<string, TrickProgress>): void`
     - `mergeRecords(records: Record<string, TrickProgress>): void` (při kolizi ponechá záznam s novějším ISO časem `updatedAt`)
     - `resetProgress(): void`
3. **`useFilterStore` (`src/stores/filterStore.ts`):**
   - State: `filters: FilterState` (výchozí prázdné pole pro `styles`, `levels`, `skateTypes`, `statuses`, `searchQuery: ''`, `onlyWith3D: false`, `onlyUnlocked: false`)
   - Getters:
     - `filteredTricks: Trick[]`
     - `activeFilterCount: number`
   - Actions:
     - `setFilters(next: Partial<FilterState>): void`
     - `resetFilters(): void`
4. **`src/stores/index.ts`:** Re-export `useProgressStore`, `useFilterStore`, `PROGRESS_STORAGE_KEY`, `createLocalStorageAdapter`.

---

## Implementační detaily a známá úskalí (Pitfalls)

1. **Odolnost `StorageAdapter` (`persistence.ts`):**
   - Validuj načtený JSON: pokud je poškozený nebo není objekt s validními `TrickProgress` záznamy, nesmí vyhodit neošetřenou výjimku — vrátí `{}` a případně zaloguje varování.
   - Zápis obal do `try/catch` (ochrana před `QuotaExceededError` nebo `SecurityError` v anonymním okně) s in-memory zálohou.
2. **Kompatibilita `skateType` při filtrování:**
   - Uvažuj přesné chování filtru `skateTypes`:
     - pokud `filters.skateTypes` je prázdné, zobraz všechny prvky;
     - pokud uživatel vybere např. `['hockey']`, zobraz prvky s `skateType === 'hockey'` **i** `skateType === 'both'` (protože prvky označené `both` lze dělat i na hokejových bruslích!); analogicky pro `['figure']` zobraz `figure` i `both`. Pokud uživatel vybere explicitně `['both']`, zobraz `both` (anebo definuj jasně v testech: `skateTypes.some(selected => selected === 'both' ? trick.skateType === 'both' : trick.skateType === selected || trick.skateType === 'both')`). Toto chování explicitně otestuj!
3. **Vyhledávání bez diakritiky / case-insensitive:**
   - Normalizuj `searchQuery` (trim, lowercase, ideálně odstranění diakritiky pomocí `.normalize('NFD').replace(/[\u0300-\u036f]/g, '')`), aby uživatel našel „Pirueta“ i při zadání „pirueta“, a prohledávej `name`, `englishName` i `summary`.
4. **Reaktivita po `resetProgress` / `replaceAll`:**
   - Ujisti se, že při každé mutaci (`setStatus`, `setNotes`, `replaceAll`, `mergeRecords`, `resetProgress`) se ihned aktualizuje `updatedAt = new Date().toISOString()` (u `setStatus`/`setNotes`) a volá se `adapter.save(records)`.

---

## Akceptační kritéria

- [ ] `persistence.ts` bezpečně čte a zapisuje pod klíčem `figure-skating:progress:v1`, přežije poškozený JSON i chybu `localStorage`.
- [ ] `progressStore` správně počítá `isTrickUnlocked`, `summaryStats`, `levelStats` a podporuje `mergeRecords` podle `updatedAt`.
- [ ] `filterStore` podporuje kombinaci všech filtrů (`searchQuery`, `styles`, `levels`, `skateTypes`, `statuses`, `onlyWith3D`, `onlyUnlocked`).
- [ ] Unit testy v `src/stores/__tests__/` pokrývají všechny akce, gettery i hraniční případy.
- [ ] `npm run typecheck`, `npm run test` a `npm run build` projdou bez chyb.

---

## Ověřovací příkazy

```bash
npx vitest run src/stores/__tests__/
npm run typecheck
npm run test
npm run build
```
