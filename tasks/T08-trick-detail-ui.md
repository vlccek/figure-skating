# T08: Agent E — Detail prvku (kroky, tipy, časté chyby, poznámky, sloty)

- **ID:** `T08`
- **Vlna:** `Wave 1` (paralelně s `T04`–`T07`)
- **Agent / Role:** Agent E (Trick Detail UI Specialist)
- **Závislosti:** `T02`
- **Status:** `TODO`

---

## Cíl

Vytvořit prezentační komponenty pro detail prvku v `src/components/trick/`: zobrazení popisu a prerekvizit, postupu krok za krokem, praktických tipů od trenérů, sekce „Časté chyby a jak je opravit“, ovládání stavu progresu + vlastních poznámek a pojmenovaných slotů `#video` a `#viewer3d` pro pozdější napojení ve Wave 2.

---

## Scope & File Ownership

### Smí vytvořit / upravit
- `src/components/trick/TrickDetail.vue`
- `src/components/trick/TrickSteps.vue`
- `src/components/trick/TrickMistakes.vue`
- `src/components/trick/TrickProgressPanel.vue`
- `src/components/trick/index.ts`
- `src/components/trick/__tests__/TrickDetail.spec.ts`

### Nesmí měnit
- `src/types/**`, `src/data/**`, `src/stores/**`
- `src/components/viewer3d/**`, `src/components/video/**`, `src/components/curriculum/**`
- `src/views/**`, `src/router/**`, `package.json`, `vite.config.ts`

---

## Vstupní kontrakty z `src/types/` a veřejné rozhraní

Importované typy z `@/types`:
- `Trick`, `CommonMistake`, `TrickProgress`, `ProgressStatus`

Veřejné API `TrickDetail.vue` (re-exportováno spolu s podkomponentami v `src/components/trick/index.ts`):
- **Props:**
  - `trick: Trick`
  - `progress: TrickProgress`
  - `prerequisiteTricks: Array<{ id: string; name: string; status: ProgressStatus }>`
  - `isUnlocked: boolean`
- **Emits:**
  - `update-status: [status: ProgressStatus]`
  - `update-notes: [notes: string]`
  - `select-trick: [trickId: string]`
  - `back: []`
- **Slots:**
  - `#video` — prostor pro chytrou video komponentu
  - `#viewer3d` — prostor pro 3D skeleton vizualizér

---

## Implementační detaily a známá úskalí (Pitfalls)

1. **Čistá `prop`/`emit`/`slot` izolace:**
   - Žádná komponenta v `src/components/trick/` nesmí importovat ze `src/stores/`, `src/components/video/` ani `src/components/viewer3d/`.
   - Všechna propojení na video a 3D jdou výhradně přes `<slot name="video">` a `<slot name="viewer3d">`.
2. **Podmíněné zobrazení slotů a fallbacky:**
   - Sekce videa: pokud `trick.videoSegments.length > 0`, vykresli `<slot name="video">` (s rozumným fallbackem uvnitř slotu pro standalone náhled); pokud je pole prázdné, zobraz stručnou informaci „Pro tento prvek zatím nejsou přidané video kapitoly“.
   - Sekce 3D modelu: pokud je definováno `trick.mocapFile`, vykresli `<slot name="viewer3d">`; jinak zobraz informativní box, že 3D motion-capture model je dostupný primárně pro vybrané skoky.
3. **Tréninkové poznámky (`TrickProgressPanel.vue`):**
   - Synchronizuj lokální hodnotu `<textarea>` s `props.progress.notes` (např. přes `watch(() => props.progress.notes, ...)`), aby se poznámky aktualizovaly při přepnutí mezi prvky.
   - Emituj `update-notes` s krátkým debouncem (např. `300 ms`) nebo při `blur` + ukaž uživateli indikátor „Uloženo lokálně“ (při `progress.updatedAt`).
   - Výběr stavu (`not_started`, `learning`, `landed`, `mastered`) jako přehledné klikací pilulky/tlačítka s `aria-pressed`.
4. **Sekce chyb (`TrickMistakes.vue`) a kroky (`TrickSteps.vue`):**
   - Každá chyba z `trick.commonMistakes` musí přehledně oddělit **Chyba**, **Proč se děje (`cause`)** a **Jak opravit (`fix`)**.
   - Prerekvizity zobraz jako klikací odznaky s indikací stavu každé prerekvizity; kliknutí emituje `select-trick` s ID prerekvizity. Pokud `!isUnlocked`, zobraz jemné upozornění „Doporučujeme nejprve zvládnout prerekvizity výše“.

---

## Akceptační kritéria

- [ ] `TrickDetail.vue` zobrazuje hlavičku prvku, prerekvizity, postup krok za krokem, trenérské tipy, časté chyby, panel progresu s poznámkami a sloty `#video` i `#viewer3d`.
- [ ] Kliknutí na prerekvizitu emituje `select-trick`, tlačítko zpět emituje `back`.
- [ ] Změna stavu a úprava poznámek emitují `update-status` a `update-notes`.
- [ ] Žádné importy ze `src/stores/`, `video/` ani `viewer3d/`.
- [ ] Testy v `TrickDetail.spec.ts` ověřují vykreslení kroků, tipů, chyb, slotů, prerekvizit i emitování událostí.
- [ ] `npm run typecheck`, `npm run test` a `npm run build` projdou bez chyb.

---

## Ověřovací příkazy

```bash
npx vitest run src/components/trick/__tests__/TrickDetail.spec.ts
npm run typecheck
npm run test
npm run build
```
