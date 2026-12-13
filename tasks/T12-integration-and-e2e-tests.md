# T12: Integrační testy, smoke E2E toky a finální ověření

- **ID:** `T12`
- **Vlna:** `Wave 2`
- **Agent / Role:** QA & Integration Verification Agent
- **Závislosti:** `T10`, `T11`
- **Status:** `TODO`

---

## Cíl

Napsat komplexní integrační testy v `src/__tests__/integration/` ověřující hlavní uživatelské cesty celou aplikací (Router + Pinia + perzistence + UI komponenty + data kurikula + export/import zálohy) a provést finální ověření celého projektu.

---

## Scope & File Ownership

### Smí vytvořit / upravit
- `src/__tests__/integration/curriculumFlow.spec.ts`
- `src/__tests__/integration/progressBackupFlow.spec.ts`

### Nesmí měnit
- Jakýkoli produkční kód v `src/**` (kromě `src/__tests__/integration/**`), `vite.config.ts`, `package.json`, `src/types/**`, `src/data/**`.
- Pokud integrační test odhalí chybu v produkčním kódu, agent chybu nahlásí koordinátorovi s minimální reprodukcí podle pravidel v `AGENTS.md`.

---

## Vstupní kontrakty z `src/types/` a veřejné rozhraní

Testy pracují nad integrovanou aplikací:
- `src/router/index.ts`
- `src/App.vue` a `src/views/*`
- `src/stores/*` (`useProgressStore`, `useFilterStore`, `PROGRESS_STORAGE_KEY`)
- `src/data/tricks.json`

---

## Implementační detaily a známá úskalí (Pitfalls)

1. **Testované uživatelské toky (`curriculumFlow.spec.ts`):**
   - **Tok 1 — Filtrování a výběr prvku:** Otevření `/` -> ověření zobrazení 29 prvků -> zapnutí filtru „Pouze s 3D modelem“ (`onlyWith3D`) -> v seznamu zůstane `Salchow` -> kliknutí na prvek přepne router na `/trick/salchow-jump`.
   - **Tok 2 — Progress & perzistence & odemčení prerekvizit:** Na detailu prvku úrovně 0 (`basic-stance-fall`) změnit stav na `'landed'` a zapsat poznámku -> ověřit zápis do `localStorage` pod `figure-skating:progress:v1` -> vytvořit novou Pinia instanci (simulace reloadu stránky) -> ověřit, že stav i poznámka zůstaly zachovány a navazující prvek (`marching-gliding`) je označen jako odemčený.
   - **Tok 3 — Neexistující prvek:** Navigace na `/trick/neexistujici-prvek` zobrazí chybový/404 stav bez pádu aplikace.
2. **Testované toky zálohování (`progressBackupFlow.spec.ts`):**
   - Vytvoření progresu u několika prvků -> vygenerování zálohy přes `ProgressBackupPanel` / `serializeBackup` -> reset progresu -> import vygenerovaného JSONu v režimu `replace` i `merge` -> ověření obnovení všech stavů a poznámek.
3. **Mockování v `happy-dom`:**
   - V integračních testech stubuj WebGL `<TresCanvas>` (případně `JumpViewer3D` canvas část) a `fetch` pro `/mocap/salchow-mock.json` (vrať obsah skutečného `public/mocap/salchow-mock.json`), aby testy běžely deterministicky a rychle bez sítě a GPU.
   - Před každým testem vyčisti `localStorage.clear()` a vytvoř čerstvou instanci Pinia i Routeru (s `createMemoryHistory()`).

---

## Akceptační kritéria

- [ ] `curriculumFlow.spec.ts` a `progressBackupFlow.spec.ts` ověřují kompletní end-to-end chování napříč routerem, story a komponentami.
- [ ] Všechny unit i integrační testy v projektu procházejí bez přeskočených (`skip`) nebo oslabených testů.
- [ ] `npm run typecheck`, `npm run test` a `npm run build` projdou s návratovým kódem 0.

---

## Ověřovací příkazy

```bash
npx vitest run src/__tests__/integration/
npm run typecheck
npm run test
npm run build
```
