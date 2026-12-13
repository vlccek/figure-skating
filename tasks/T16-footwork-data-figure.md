# T16: Agent H — 2D animace nohou: Krasobruslení (`figure`, 11 prvků)

- **ID:** `T16`
- **Vlna:** `Wave 3B` (paralelně s `T14`, `T15`, `T17`, `T18`)
- **Agent / Role:** Agent H (Figure Skating Footwork Author)
- **Závislosti:** `T13`
- **Status:** `TODO`

---

## Cíl

Vytvořit 2D animace práce nohou pro všech **11 prvků stylu `figure`** v `src/data/footwork/figure.ts` — s využitím geometrie stop, hran, obratů, piruet a skoků z open-source projektu `martyn-gg/figureskating` (`figureskating.guide`, `CC BY-SA 4.0` / `MIT`) — a pokrýt je unit testy.

---

## Scope & File Ownership

### Smí vytvořit / upravit
- `src/data/footwork/figure.ts`
- `src/data/footwork/__tests__/figure.spec.ts`

### Nesmí měnit
- `src/types/**`, `src/data/tricks.json`, `src/data/footwork/index.ts` (vlastní `T19`)
- `src/data/footwork/basics.ts` (`T15`), `src/data/footwork/freestyle.ts` (`T17`)
- `src/components/**`, `src/stores/**`, `src/views/**`, `src/utils/**`

---

## Vstupní kontrakty z `src/types/` a veřejné rozhraní

Importované typy z `@/types`:
- `FootworkAnimation`, `FootKeyframe`, `FootworkPhase`

Veřejné exporty z `src/data/footwork/figure.ts`:
- `export const FIGURE_FOOTWORK_ANIMATIONS: Record<string, FootworkAnimation>` — mapa všech 11 prvků stylu `figure` klíčovaná podle `trickId`.

Povinných 11 ID prvků (`docs/CURRICULUM.md`):
1. `two-foot-spin` (`source: 'figureskating-guide'`) — obloukový nájezd, zúžení postoje do krouživé spirály na obou nohách (`direction: 'pivot'`), rychlá rotace na místě (`angleDeg` plynule roste o více otáček).
2. `bunny-hop` (`source: 'figureskating-guide'`) — rozjezd na stojné noze, švih volné nohy vpřed, krátká letová fáze (`onIce: false` u obou nohou) a dopad přes špičku (`toepick`) volné nohy na skluz stojné nohy.
3. `three-turn` (`source: 'figureskating-guide'`) — čistý oblouk vpřed (např. LFO), ostrý špičatý obrat o `180°` se změnou hrany (LFO → LBI, tvar čísla 3) a výjezd vzad na stejné noze.
4. `one-foot-spin` (`source: 'figureskating-guide'`) — nájezd levou vnější hranou vpřed, zaháknutí do trojky / zcentrování na bříško levého nože (`direction: 'pivot'`), přitažení pravé volné nohy (`onIce: false`) ke stojné noze.
5. `waltz-jump` (`source: 'figureskating-guide'`) — nájezd na levé vnější hraně vpřed, odraz vpřed + švih pravé nohy, půlotáčka (`180°`) ve vzduchu (`onIce: false`, `edge: 'air'`), dopad na pravou vnější hranu vzad (`direction: 'backward'`).
6. `salchow-jump` (`source: 'figureskating-guide'`) — levá trojka vpřed → nájezd na levé vnitřní hraně vzad, došvih pravé nohy vpřed, 1 otáčka (`360°`) ve vzduchu (`onIce: false`), výjezd na pravou vnější hranu vzad.
7. `toe-loop-jump` (`source: 'figureskating-guide'`) — nájezd na pravou vnější hranu vzad, zapíchnutí levého zoubku (`edge: 'toepick'`, `onIce: true`) za tělem, 1 otáčka ve vzduchu (`onIce: false`) a dopad na pravou vnější hranu vzad.
8. `loop-jump` (`source: 'figureskating-guide'`) — nájezd na pravou vnější hranu vzad se zkříženou levou nohou vpředu (`onIce: false`), odraz přímo z pravé vnější hrany vzad, 1 otáčka ve vzduchu a dopad zpět na pravou vnější hranu vzad.
9. `flip-jump` (`source: 'figureskating-guide'`) — nájezd na levou vnitřní hranu vzad (po trojce/mohawku), zapíchnutí pravého zoubku (`edge: 'toepick'`) přímo za patou, 1 otáčka ve vzduchu (`onIce: false`) a výjezd na pravou vnější hranu vzad.
10. `axel-jump` (`source: 'figureskating-guide'`) — nájezd na levou vnější hranu vpřed, odraz vpřed + 1,5 otáčky (`540°`) ve vzduchu (`onIce: false`) a výjezd na pravou vnější hranu vzad.
11. `sit-spin` (`source: 'figureskating-guide'`) — zcentrování rotace na levé noze a přitažení/přednožení pravé volné nohy před sebe (`onIce: false`) v nízké poloze.

---

## Implementační detaily a známá úskalí (Pitfalls)

1. **Mechanika skoků a zoubků:**
   - U všech skoků (`bunny-hop`, `waltz-jump`, `salchow-jump`, `toe-loop-jump`, `loop-jump`, `flip-jump`, `axel-jump`) musí mít v letové fázi **obě nohy** `onIce: false`, `edge: 'air'` a `weight: 0`.
   - U zoubkových skoků (`toe-loop-jump`, `flip-jump`, `bunny-hop`) musí příslušná odrazová/dopadová noha obsahovat alespoň jeden keyframe s `edge: 'toepick'`.
2. **Plynulá rotace (`angleDeg`):** U piruet a skoků navyšuj `angleDeg` kontinuálně (např. `0 -> -180 -> -360 -> -540` pro standardní CCW skoky), aby interpolátor v `footworkMath.ts` nepůsobil skokové otočky na nesprávnou stranu.
3. **Respektování rozměrů `viewBox`:** Drž souřadnice v rozmezí `viewBox: { width: 400, height: 240 }` s bezpečnou rezervou od okrajů (min. `20 px`).
4. **Atribuce `figureskating-guide`:** Při převzetí/adaptaci geometrie z `martyn-gg/figureskating` nastav `source: 'figureskating-guide'` a uveď odkaz na původní typ prvku v `notes`.

---

## Akceptační kritéria

- [ ] `FIGURE_FOOTWORK_ANIMATIONS` obsahuje všech 11 přesných `trickId`.
- [ ] Každý ze 7 skoků má explicitní letovou fázi (`onIce: false`, `edge: 'air'`, `weight: 0` na obou nohách); `toe-loop-jump`, `flip-jump` a `bunny-hop` mají `edge: 'toepick'`.
- [ ] Všechny keyframy mají monotónní `t ∈ [0, 1]`, validní souřadnice uvnitř `viewBox` a české fáze (`phases`).
- [ ] Unit test `src/data/footwork/__tests__/figure.spec.ts` ověřuje všech 11 prvků, letové fáze i `toepick` body a prochází.
- [ ] `bun run typecheck`, `bun run test` a `bun run build` projdou bez chyb.

---

## Ověřovací příkazy

> Poznámka: Prostředí používá `bun` (v prostředí s `npm` spusť ekvivalentně `npm run ...`).

```bash
bunx vitest run src/data/footwork/__tests__/figure.spec.ts
bun run typecheck
bun run test
bun run build
```
