# T11: PWA konfigurace pro offline provoz na zimním stadionu

- **ID:** `T11`
- **Vlna:** `Wave 2` (paralelně s `T10`)
- **Agent / Role:** PWA & Offline Specialist Agent
- **Závislosti:** `T09`
- **Status:** `TODO`

---

## Cíl

Nakonfigurovat aplikaci jako plnohodnotnou instalovatelnou PWA (`vite-plugin-pwa`) pro spolehlivý offline běh na zimním stadionu (bez signálu uvnitř haly), přidat sledování stavu sítě (`useNetworkStatus.ts`) a zobrazit uživateli nerušivý indikátor offline režimu (`OfflineBanner.vue`) a dostupné aktualizace (`PwaUpdatePrompt.vue`).

---

## Scope & File Ownership

### Smí vytvořit / upravit
- `vite.config.ts` (přidání a konfigurace `VitePWA`)
- `public/icons/icon.svg` (a případné maskovatelné ikony v `public/icons/**`)
- `src/composables/useNetworkStatus.ts`
- `src/composables/__tests__/useNetworkStatus.spec.ts`
- `src/components/pwa/OfflineBanner.vue`
- `src/components/pwa/PwaUpdatePrompt.vue`
- `src/components/pwa/index.ts`
- `src/components/pwa/__tests__/OfflineBanner.spec.ts`
- `src/App.vue` (pouze zapojení `<OfflineBanner />` a `<PwaUpdatePrompt />` do hlavního layoutu)

### Nesmí měnit
- `src/views/ProgressView.vue` (vlastní `T10`), `src/views/HomeView.vue`, `src/views/TrickDetailView.vue`
- `src/types/**`, `src/data/**`, `src/stores/**`
- `src/components/viewer3d/**`, `src/components/video/**`, `src/components/curriculum/**`, `src/components/trick/**`, `src/components/progress/**`

---

## Vstupní kontrakty z `src/types/` a veřejné rozhraní

Veřejné rozhraní `src/composables/useNetworkStatus.ts`:
- `export function useNetworkStatus(): { isOnline: Readonly<Ref<boolean>> }` — reaktivně sleduje `window` události `'online'` a `'offline'` a při `onUnmounted` čistí listenery.

---

## Implementační detaily a známá úskalí (Pitfalls)

1. **`vite-plugin-pwa` konfigurace ve `vite.config.ts`:**
   - Použij `registerType: 'prompt'`, aby se nová verze Service Workeru nevnucovala uprostřed cvičení bez vědomí uživatele.
   - `manifest`:
     - `name`: `'Kraso & Freestyle – Tréninkový průvodce'`
     - `short_name`: `'KrasoTrénink'`
     - `lang`: `'cs'`
     - `display`: `'standalone'`
     - `theme_color`: `'#0f172a'`, `background_color`: `'#f8fafc'`
     - `icons`: odkaz na ikony v `/icons/`.
   - `workbox`:
     - `globPatterns: ['**/*.{js,css,html,ico,png,svg,json,woff2}']` — zajistí precache aplikačního shellu i `public/mocap/*.json`.
     - `navigateFallback: 'index.html'`, aby hluboké odkazy (`/trick/salchow-jump`) fungovaly offline.
2. **TypeScript deklarace pro `virtual:pwa-register/vue`:**
   - Pokud `PwaUpdatePrompt.vue` používá `virtual:pwa-register/vue`, ověř, že typy z `vite-plugin-pwa/client` jsou viditelné pro `vue-tsc --noEmit` (např. lokálním `/// <reference types="vite-plugin-pwa/client" />` uvnitř `PwaUpdatePrompt.vue` nebo `useRegisterSW` wrapperem, aniž bys zasahoval do `src/vite-env.d.ts`, pokud to není nutné; v `vitest` testech virtuální modul nezapomeň ošetřit nebo testovat pouze prezentační část).
3. **Zachování TresJS voleb ve `vite.config.ts`:**
   - Při přidávání `VitePWA(...)` do pole `plugins` v `vite.config.ts` **zachovej** `vue({ ...templateCompilerOptions })` i `resolve.alias`.

---

## Akceptační kritéria

- [ ] `npm run build` vygeneruje `dist/sw.js` (nebo odpovídající Workbox Service Worker) a `dist/manifest.webmanifest` obsahující precache pro `mocap/salchow-mock.json`.
- [ ] `useNetworkStatus` reaguje na události `online`/`offline` a uklízí po sobě v `onUnmounted`.
- [ ] `OfflineBanner.vue` informuje uživatele v offline režimu, že kurikulum, poznámky a 3D modely zůstávají funkční (pouze YouTube videa vyžadují internet).
- [ ] `src/App.vue` zobrazuje `<OfflineBanner />` a `<PwaUpdatePrompt />`.
- [ ] `npm run typecheck`, `npm run test` a `npm run build` projdou bez chyb.

---

## Ověřovací příkazy

```bash
npx vitest run src/composables/__tests__/useNetworkStatus.spec.ts src/components/pwa/__tests__/OfflineBanner.spec.ts
npm run typecheck
npm run test
npm run build
```
