# T10: Export a import progresu do JSON

- **ID:** `T10`
- **Vlna:** `Wave 2` (paralelně s `T11`)
- **Agent / Role:** Backup & Portability Agent
- **Závislosti:** `T06`, `T09`
- **Status:** `TODO`

---

## Cíl

Umožnit uživatelům bezpečně zálohovat a přenášet svůj tréninkový progres (stavy a poznámky) mezi prohlížeči/zařízeními pomocí exportu do `.json` souboru (`ProgressBackupV1`) a validovaného importu s volbou sloučení (`merge`) nebo přepsání (`replace`).

---

## Scope & File Ownership

### Smí vytvořit / upravit
- `src/utils/progressBackup.ts`
- `src/utils/__tests__/progressBackup.spec.ts`
- `src/components/progress/ProgressBackupPanel.vue`
- `src/components/progress/index.ts`
- `src/components/progress/__tests__/ProgressBackupPanel.spec.ts`
- `src/views/ProgressView.vue` (pouze doplnění `<ProgressBackupPanel />` a jeho obsluhy)

### Nesmí měnit
- `vite.config.ts`, `src/App.vue`, `src/views/HomeView.vue`, `src/views/TrickDetailView.vue` (abychom nekolidovali s `T11`)
- `src/types/**`, `src/data/**`, `src/stores/**`
- `src/components/viewer3d/**`, `src/components/video/**`, `src/components/curriculum/**`, `src/components/trick/**`

---

## Vstupní kontrakty z `src/types/` a veřejné rozhraní

Importované typy z `@/types`:
- `ProgressBackupV1`, `TrickProgress`, `ProgressStatus`

Veřejné funkce `src/utils/progressBackup.ts`:
- `export function createBackupPayload(records: Record<string, TrickProgress>): ProgressBackupV1`
- `export function serializeBackup(records: Record<string, TrickProgress>): string`
- `export function parseBackupJson(rawText: string): ProgressBackupV1` — přísná runtime validace; při neplatném JSONu, neznámém `schemaVersion`, chybějícím `app: 'figure-skating-trainer'` nebo poškozeném `TrickProgress` vyhodí srozumitelnou českou chybu.

---

## Implementační detaily a známá úskalí (Pitfalls)

1. **Přísná runtime validace importu (`parseBackupJson`):**
   - Ověř `schemaVersion === 1` a `app === 'figure-skating-trainer'`.
   - Ověř, že `records` je prostý objekt (ne `null`, ne pole) a každý záznam má `trickId: string`, platný `status` (`'not_started' | 'learning' | 'landed' | 'mastered'`), `notes: string` a `updatedAt: string`.
   - Ignoruj nebo odmítni nebezpečné klíče (`__proto__`, `constructor`, `prototype`), aby nevznikla prototype pollution.
2. **Režimy importu v `ProgressBackupPanel.vue`:**
   - **Sloučit (doporučeno):** zavolá `progressStore.mergeRecords(backup.records)` (ponechá novější záznam podle `updatedAt`).
   - **Nahradit vše:** po potvrzení uživatele zavolá `progressStore.replaceAll(backup.records)`.
3. **Stažení souboru (`Blob` + `<a download>`):**
   - Název souboru např. `figure-skating-progress-YYYY-MM-DD.json`.
   - Nezapomeň po kliknutí uvolnit URL přes `URL.revokeObjectURL(url)`.
4. **Reset progresu:** Panel může obsahovat i oddělené nebezpečné tlačítko „Smazat veškerý lokální progres“ s dvoukrokovým potvrzením.

---

## Akceptační kritéria

- [ ] `progressBackup.ts` vytváří platný `ProgressBackupV1` a přísně validuje importovaný JSON.
- [ ] `ProgressBackupPanel.vue` umožňuje stáhnout JSON zálohu a nahrát `.json` soubor v režimu `merge` nebo `replace` s jasnou zpětnou vazbou (počet importovaných záznamů / chybová hláška).
- [ ] `ProgressView.vue` integruje `ProgressBackupPanel`.
- [ ] Unit testy pokrývají serializaci, validní import, odmítnutí poškozeného JSONu/špatné verze a UI interakci.
- [ ] `npm run typecheck`, `npm run test` a `npm run build` projdou bez chyb.

---

## Ověřovací příkazy

```bash
npx vitest run src/utils/__tests__/progressBackup.spec.ts src/components/progress/__tests__/ProgressBackupPanel.spec.ts
npm run typecheck
npm run test
npm run build
```
