# T05: Agent B — Smart Video Player (YouTube IFrame API, A-B loop, kapitoly bez intra)

- **ID:** `T05`
- **Vlna:** `Wave 1` (paralelně s `T04`, `T06`–`T08`)
- **Agent / Role:** Agent B (Media & YouTube Player Specialist)
- **Závislosti:** `T02`
- **Status:** `TODO`

---

## Cíl

Vytvořit chytrou video komponentu `SmartVideoPlayer.vue` a composable `useYouTubePlayer.ts` nad YouTube IFrame API, která automaticky přeskočí úvodní intro na `startSec`, hlídá dosažení `endSec`, umožňuje úsek zacyklit (A-B loop), měnit rychlost přehrávání a přepínat mezi kapitolami (`explanation`, `demo`, `slowmo`, `mistakes`).

---

## Scope & File Ownership

### Smí vytvořit / upravit
- `src/composables/useYouTubePlayer.ts`
- `src/composables/__tests__/useYouTubePlayer.spec.ts`
- `src/components/video/SmartVideoPlayer.vue`
- `src/components/video/ChapterList.vue`
- `src/components/video/LoopControls.vue`
- `src/components/video/index.ts`
- `src/components/video/__tests__/SmartVideoPlayer.spec.ts`

### Nesmí měnit
- `src/types/**`, `src/data/**`, `src/stores/**`
- `src/components/viewer3d/**`, `src/components/curriculum/**`, `src/components/trick/**`
- `src/views/**`, `src/router/**`, `package.json`, `vite.config.ts`

---

## Vstupní kontrakty z `src/types/` a veřejné rozhraní

Importované typy z `@/types`:
- `VideoSegment`, `VideoSegmentType`

Veřejné API `SmartVideoPlayer.vue` (re-exportováno v `src/components/video/index.ts`):
- **Props:**
  - `segments: VideoSegment[]`
  - `initialSegmentId?: string`
  - `isOnline?: boolean` (výchozí `true`)
- **Emits:**
  - `segment-change: [segment: VideoSegment]`
  - `loop-change: [enabled: boolean]`
  - `player-error: [message: string]`

---

## Implementační detaily a známá úskalí (Pitfalls)

1. **YouTube IFrame API singleton loader (`useYouTubePlayer.ts`):**
   - Přidej čisté TypeScript deklarace pro `window.YT` a `window.onYouTubeIframeAPIReady` přímo v `useYouTubePlayer.ts` (bez zásahu do `src/vite-env.d.ts` nebo `src/types/`).
   - Skript `https://www.youtube.com/iframe_api` se smí vložit do `<head>` maximálně jednou (sdílený singleton `Promise<void>`).
   - Pokud `window.YT?.Player` už existuje, okamžitě se vyřeší bez čekání na callback.
2. **Přesný skok na `startSec` a hlídání `endSec`:**
   - Při inicializaci přehrávače předej v `playerVars`: `start: Math.floor(segment.startSec)`, `rel: 0`, `modestbranding: 1`, `playsinline: 1`. Po události `onReady` proveď přesný `seekTo(segment.startSec, true)` (aby fungovala i desetinná přesnost) a aplikuj `segment.defaultPlaybackRate ?? 1`.
   - Při přepnutí na jinou kapitolu:
     - pokud má stejné `youtubeId`, volej `seekTo(next.startSec, true)` a `playVideo()`;
     - pokud má jiné `youtubeId`, volej `loadVideoById({ videoId: next.youtubeId, startSeconds: next.startSec })`.
   - Interval kontroly času (`100 ms`):
     - když `currentTime >= segment.endSec`:
       - při zapnutém A-B loopu skoč na `segment.startSec` (`seekTo(segment.startSec, true)` + `playVideo()`);
       - při vypnutém loopu zastav video (`pauseVideo()`), aby přehrávač nepokračoval do nesouvisejícího outra.
3. **Ovládání (`LoopControls.vue` a `ChapterList.vue`):**
   - Přepínač A-B smyčky (výchozí zapnuto pro `slowmo` nebo dle volby uživatele, viditelný badge `Smyčka: startSec – endSec`).
   - Přepínač rychlosti (`0.5x`, `0.75x`, `1x`, `1.25x`).
   - Tlačítko „Znovu od začátku úseku“ (`seekTo(segment.startSec, true)`).
   - Seznam kapitol s českými štítky typu (`Vysvětlení`, `Ukázka`, `Zpomaleně`, `Chyby`) a časovým rozsahem.
4. **Offline režim & Cleanup:**
   - Pokud `isOnline === false`, nenačítej externí skript a zobraz přátelskou českou hlášku, že YouTube video vyžaduje internetové připojení, zatímco kroky a 3D model fungují offline.
   - Při změně `isOnline` z `false` na `true` umožni inicializaci přehrávače.
   - V `onUnmounted` vždy vyčisti `setInterval` a zavolej `player.destroy()`.
5. **Testování:** V testech mockuj `window.YT` a sleduj volání `seekTo`, `loadVideoById`, `pauseVideo`, `setPlaybackRate` při dosažení `endSec` a při přepnutí kapitoly.

---

## Akceptační kritéria

- [ ] `useYouTubePlayer.ts` načítá YouTube API maximálně jednou, skáče na `startSec`, hlídá `endSec` a podporuje A-B loop i změnu rychlosti.
- [ ] Přepínání kapitol v `ChapterList.vue` skáče přímo na vybraný segment bez přehrání úvodu videa.
- [ ] Při `isOnline === false` přehrávač nespadne a zobrazí čistý offline stav; při prázdném poli `segments` zobrazí informativní prázdný stav.
- [ ] `onUnmounted` spolehlivě čistí intervaly a `YT.Player`.
- [ ] Unit testy pokrývají A-B loop, dosažení `endSec` bez loopu, přepnutí kapitoly, offline stav a cleanup.
- [ ] `npm run typecheck`, `npm run test` a `npm run build` projdou bez chyb.

---

## Ověřovací příkazy

```bash
npx vitest run src/composables/__tests__/useYouTubePlayer.spec.ts src/components/video/__tests__/SmartVideoPlayer.spec.ts
npm run typecheck
npm run test
npm run build
```
