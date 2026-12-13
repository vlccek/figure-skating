# T09: Integrace Views, Routeru a hlavního layoutu

- **ID:** `T09`
- **Vlna:** `Wave 2`
- **Agent / Role:** Integration Lead Agent
- **Závislosti:** `T04`, `T05`, `T06`, `T07`, `T08`
- **Status:** `TODO`

---

## Cíl

Propojit nezávislé moduly z Wave 1 (`viewer3d`, `video`, `curriculum`, `trick`, `stores`) do tří hlavních pohledů (`HomeView.vue`, `TrickDetailView.vue`, `ProgressView.vue`), nastavit kompletní routování v `src/router/index.ts` a vybudovat responzivní aplikační shell v `src/App.vue`.

---

## Scope & File Ownership

### Smí vytvořit / upravit
- `src/views/HomeView.vue`
- `src/views/TrickDetailView.vue`
- `src/views/ProgressView.vue`
- `src/router/index.ts`
- `src/App.vue`

### Nesmí měnit
- `src/types/**`, `src/data/**`, `src/stores/**`
- `src/components/viewer3d/**`, `src/components/video/**`, `src/components/curriculum/**`, `src/components/trick/**`
- `src/utils/mocapParser.ts`, `src/composables/useYouTubePlayer.ts`
- `package.json`, `vite.config.ts`

---

## Vstupní kontrakty z `src/types/` a veřejné rozhraní

Importované typy a moduly:
- `@/types`: `Trick`, `MocapClip`, `ProgressStatus`
- `@/data`: `tricks`, `getTrickById`
- `@/stores`: `useProgressStore`, `useFilterStore`
- `@/utils/mocapParser`: `parseMocapClip`
- Komponenty z `@/components/curriculum`, `@/components/trick`, `@/components/video`, `@/components/viewer3d`

Definované routy v `src/router/index.ts`:
- `/` (`name: 'home'`) -> `HomeView.vue`
- `/trick/:id` (`name: 'trick-detail'`) -> `TrickDetailView.vue`
- `/progress` (`name: 'progress'`) -> `ProgressView.vue`
- Fallback catch-all (`/:pathMatch(.*)*`) -> přesměrování na `/` nebo `NotFound` stav.

---

## Implementační detaily a známá úskalí (Pitfalls)

1. **`HomeView.vue`:**
   - Napojí `ProgressSummaryBar` na `progressStore.summaryStats` a `progressStore.levelStats`.
   - Napojí `CurriculumFilters` obousměrně (`v-model` nebo `:model-value` + `@update:model-value` přes `filterStore.setFilters`, `@reset="filterStore.resetFilters"`).
   - Napojí `CurriculumList` na `filterStore.filteredTricks`, `progressStore.records` a `progressStore.unlockedTrickIds`.
   - Při `@select-trick` naviguje přes `router.push({ name: 'trick-detail', params: { id } })`.
2. **`TrickDetailView.vue`:**
   - Čte `route.params.id` reaktivně (`watch` na `route.params.id`, protože při kliknutí na prerekvizitu zůstává stejná route komponenta a mění se jen `:id`!).
   - Pokud `getTrickById(id)` vrátí `undefined`, zobrazí čistý 404 stav s tlačítkem „Zpět na kurikulum“.
   - Do slotu `#video` vloží `<SmartVideoPlayer :segments="trick.videoSegments" :is-online="isOnline" />` (pro stav sítě v `T09` použij jednoduchý `navigator.onLine` listener nebo reaktivní ref, než přibude globální `OfflineBanner` v `T11`).
   - Do slotu `#viewer3d` vloží `<JumpViewer3D :clip="mocapClip" :loading="mocapLoading" :error="mocapError" />`.
   - Při změně `trick.mocapFile` načte JSON přes `fetch(trick.mocapFile)` -> `parseMocapClip(json)` s `AbortController` proti race conditions při rychlém přepínání prvků.
3. **`ProgressView.vue`:**
   - Zobrazí přehled celkového progresu, rozpad podle úrovní `0..3` a stylů (`basics`, `figure`, `freestyle`), seznam prvků označených jako `learning` / `landed` / `mastered` a rezervované místo (sekci „Záloha dat“) připravené pro `T10`.
4. **`src/App.vue`:**
   - Hlavička s názvem aplikace a navigací (`Kurikulum`, `Můj progres`), responzivní rozvržení (`max-w-6xl mx-auto px-4`), `<RouterView />`.

---

## Akceptační kritéria

- [ ] Všechny 3 views (`HomeView.vue`, `TrickDetailView.vue`, `ProgressView.vue`) jsou implementované a plně propojené se stores a komponentami Wave 1.
- [ ] Přechod mezi prvkem a jeho prerekvizitou v `/trick/:id` správně aktualizuje data i 3D mocap fetch bez race condition.
- [ ] Neexistující ID prvku zobrazí přehlednou zprávu a odkaz zpět na `/`.
- [ ] `npm run typecheck`, `npm run test` a `npm run build` projdou bez chyb.

---

## Ověřovací příkazy

```bash
npm run typecheck
npm run test
npm run build
```
