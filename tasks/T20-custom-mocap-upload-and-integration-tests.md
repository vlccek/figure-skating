# T20: Lokální upload vlastních 3D mocap JSONů (`FS-Jump3D` / `H36M`) a rozšíření integračních testů

- **ID:** `T20`
- **Vlna:** `Wave 3C`
- **Agent / Role:** Wave 3 Custom Mocap & QA Agent
- **Závislosti:** `T19`
- **Status:** `TODO`

---

## Cíl

Umožnit v `mocapParser.ts` automatické rozpoznání a konverzi jak standardního `MocapClip`, tak surového Human3.6M JSONu (z `FS-Jump3D`, `AthletePose3D` nebo vlastního generovaného modelu) pomocí `h36mAdapter.ts`, přidat do `JumpViewer3D.vue` lokální nahrání vlastního `.json` souboru v prohlížeči a aktualizovat integrační testy na novou Wave 3 podobu aplikace.

---

## Scope & File Ownership

### Smí vytvořit / upravit
- `src/utils/mocapParser.ts`
- `src/utils/__tests__/mocapParser.spec.ts`
- `src/components/viewer3d/JumpViewer3D.vue`
- `src/components/viewer3d/__tests__/JumpViewer3D.spec.ts`
- `src/__tests__/integration/curriculumFlow.spec.ts`

### Nesmí měnit
- `src/types/**`, `src/data/**`, `src/stores/**`
- `src/components/footwork/**`, `src/components/trick/**`, `src/components/video/**`
- `src/utils/h36mAdapter.ts`, `src/views/**`, `vite.config.ts`, `package.json`

---

## Vstupní kontrakty z `src/types/` a veřejné rozhraní

Importované typy a moduly:
- `@/types`: `MocapClip`
- `@/utils/h36mAdapter`: `isH36mPayload`, `convertH36mToMocapClip`

Rozšíření `src/utils/mocapParser.ts`:
- `parseMocapClip(raw: unknown, fallbackMeta?: { id?: string; trickId?: string }): MocapClip`:
  - Pokud `isH36mPayload(raw)` vrátí `true`, automaticky převede vstup přes `convertH36mToMocapClip(...)` a výsledek následně zvaliduje a normalizuje.
  - Rozšíří validaci `source` o všechny hodnoty z `MocapClip['source']` (`'FS-Jump3D' | 'AthletePose3D' | 'generated' | 'mock'`).

Rozšíření `JumpViewer3D.vue` (zpětně kompatibilní se všemi stávajícími props/emits):
- Přidá nenápadné tlačítko/upload input „Nahrát vlastní 3D JSON (FS-Jump3D / H36M)“, které načte lokální `.json` soubor v prohlížeči, proparsuje ho přes `parseMocapClip`, zobrazí lokálně přepsaný klip (s možností vrátit se zpět na výchozí model prvku tlačítkem „Obnovit výchozí model“) a při chybném souboru vypíše srozumitelnou českou chybu bez pádu.

---

## Implementační detaily a známá úskalí (Pitfalls)

1. **Žádná změna vnějšího API `JumpViewer3D.vue`:** Existující props (`clip`, `loading`, `error`, `initialSpeed`) a emits (`frame-change`, `playback-change`) musí zůstat 100% kompatibilní s `TrickDetailView.vue`.
2. **Lokální přepis klipu:** Udržuj v `JumpViewer3D.vue` interní `customClip: Ref<MocapClip | null>` a `customError: Ref<string | null>` a pracuj nad `effectiveClip = computed(() => customClip.value ?? props.clip)`. Při změně `props.clip` (např. přechod na jiný skok) resetuj `customClip.value = null` a `customError.value = null`.
3. **Aktualizace `src/__tests__/integration/curriculumFlow.spec.ts`:**
   - Aktualizuj stub `fetch` v `helpers.ts`? **Pozor na File Ownership:** `helpers.ts` je mimo tento scope — stub `fetch` pro nové `/mocap/*.json` soubory můžeš nastavit lokálně v `curriculumFlow.spec.ts` (nebo načíst reálné soubory z `public/mocap/`).
   - Otestuj nový hlavní tok Wave 3:
     - Po zapnutí filtru „Pouze s 3D modelem“ se zobrazí všech **6 skoků** (`waltz-jump`, `salchow-jump`, `toe-loop-jump`, `loop-jump`, `flip-jump`, `axel-jump`).
     - Na detailu prvku je ihned viditelná **2D animace práce nohou** (tlačítko „Zrcadlit L/P“, SVG stopa), **3D model** u skoků a sekce **video** je sbalená v `<details>` (po rozbalení se zpřístupní `SmartVideoPlayer`).

---

## Akceptační kritéria

- [ ] `mocapParser.ts` akceptuje `source` hodnoty `'FS-Jump3D' | 'AthletePose3D' | 'generated' | 'mock'` a automaticky konvertuje surové Human3.6M JSONy přes `h36mAdapter.ts`.
- [ ] `JumpViewer3D.vue` umožňuje nahrát vlastní lokální 3D JSON soubor, zobrazit ho a případně resetovat zpět na výchozí klip.
- [ ] `curriculumFlow.spec.ts` ověřuje 6 prvků s 3D modelem, primární 2D footwork animaci i sbalitelnou sekci videa.
- [ ] Všechny testy (`bun run typecheck`, `bun run test`, `bun run build`) projdou s kódem 0 bez přeskočených testů.

---

## Ověřovací příkazy

> Poznámka: Prostředí používá `bun` (v prostředí s `npm` spusť ekvivalentně `npm run ...`).

```bash
bunx vitest run src/utils/__tests__/mocapParser.spec.ts src/components/viewer3d/__tests__/JumpViewer3D.spec.ts src/__tests__/integration/curriculumFlow.spec.ts
bun run typecheck
bun run test
bun run build
```
