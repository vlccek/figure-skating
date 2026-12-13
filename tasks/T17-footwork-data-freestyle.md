# T17: Agent I — 2D animace nohou: Freestyle (`freestyle`, 6 prvků)

- **ID:** `T17`
- **Vlna:** `Wave 3B` (paralelně s `T14`–`T16`, `T18`)
- **Agent / Role:** Agent I (Freestyle Footwork Author)
- **Závislosti:** `T13`
- **Status:** `TODO`

---

## Cíl

Vytvořit 2D animace práce nohou pro všech **6 prvků stylu `freestyle`** v `src/data/footwork/freestyle.ts` (včetně adaptace `spread-eagle` z `figureskating.guide` a vlastních dynamických křivek pro hokejovou brzdu, crazylegs, 360° skok, hydroblade a skluz po koleni) a pokrýt je unit testy.

---

## Scope & File Ownership

### Smí vytvořit / upravit
- `src/data/footwork/freestyle.ts`
- `src/data/footwork/__tests__/freestyle.spec.ts`

### Nesmí měnit
- `src/types/**`, `src/data/tricks.json`, `src/data/footwork/index.ts` (vlastní `T19`)
- `src/data/footwork/basics.ts` (`T15`), `src/data/footwork/figure.ts` (`T16`)
- `src/components/**`, `src/stores/**`, `src/views/**`, `src/utils/**`

---

## Vstupní kontrakty z `src/types/` a veřejné rozhraní

Importované typy z `@/types`:
- `FootworkAnimation`, `FootKeyframe`, `FootworkPhase`

Veřejné exporty z `src/data/footwork/freestyle.ts`:
- `export const FREESTYLE_FOOTWORK_ANIMATIONS: Record<string, FootworkAnimation>` — mapa všech 6 freestyle prvků klíčovaná podle `trickId`.

Povinných 6 ID prvků (`docs/CURRICULUM.md`):
1. `hockey-stop` (`source: 'original'`) — rychlý nájezd vpřed, synchronní otočení obou bruslí o `90°` bokem ke směru jízdy a současný smyk přední nohy na vnější hraně (`outside`) a zadní na vnitřní (`inside`) do zastavení.
2. `spread-eagle` (`source: 'figureskating-guide'`) — jízda v oblouku s oběma chodidly vytočenými o `180°` patami k sobě (přední noha vpřed, zadní noha vzad na stejné straně oblouku — vnitřní nebo vnější hrany).
3. `crazylegs` (`source: 'original'`) — rytmické střídání vnějších a vnitřních oblouků se změnami směru vpřed/vzad a plynulým křížením nohou kolem společné osy jízdy.
4. `freestyle-360-jump` (`source: 'original'`) — přímý rozjezd vpřed, odraz z obou nohou (`flat`), plná `360°` rotace ve vzduchu (`onIce: false`, `edge: 'air'`, `weight: 0`) a dopad na obě nohy do plynulého skluzu vpřed bez krasobruslařské váhy.
5. `hydroblade` (`source: 'original'`) — hluboký oblouk na vnitřní hraně vzad (`direction: 'backward'`, `edge: 'inside'`, `weight: 1`) s volnou nohou zkříženou za stojnou těsně nad ledem (`onIce: false` nebo lehká opora `weight: 0`).
6. `knee-slide-spinout` (`source: 'original'`) — nájezd vpřed, pokles do skluzu po jednom koleni se zadní bruslí nad ledem (`onIce: false`) a dynamický výjezd otočkou o `180°–360°` zpět do jízdy.

---

## Implementační detaily a známá úskalí (Pitfalls)

1. **Jednotný `viewBox` a čitelnost:** Stejně jako u `T15` a `T16` použij `viewBox: { width: 400, height: 240 }` s min. `20 px` okrajem pro všechny souřadnice.
2. **Specifické detaily freestyle mechaniky:**
   - U `hockey-stop` je klíčové, aby po vytočení bruslí o `90°` směr pohybu (`x, y` trajektorie) ještě kousek dojížděl bokem (smyk), než se zastaví — nevypadá pak jako statická otočka na místě.
   - U `spread-eagle` musí rozdíl `angleDeg` mezi levou a pravou bruslí v hlavní fázi činit přibližně `180°` (paty k sobě, špičky od sebe).
   - U `freestyle-360-jump` musí mít obě nohy v letové fázi `onIce: false`, `edge: 'air'`, `weight: 0`.
3. **Kvalita fází:** Každý prvek má 2–4 české fáze (`phases`) s konkrétním trenérským pokynem (`cue`).

---

## Akceptační kritéria

- [ ] `FREESTYLE_FOOTWORK_ANIMATIONS` obsahuje všech 6 přesných `trickId`.
- [ ] Každý prvek má monotónní `t ∈ [0, 1]`, validní souřadnice v `viewBox`, konzistentní `onIce`/`weight` a české fáze.
- [ ] `hockey-stop` zachycuje boční smyk, `spread-eagle` 180° otevření chodidel a `freestyle-360-jump` letovou fázi.
- [ ] Unit test `src/data/footwork/__tests__/freestyle.spec.ts` ověřuje všechna pravidla a prochází.
- [ ] `bun run typecheck`, `bun run test` a `bun run build` projdou bez chyb.

---

## Ověřovací příkazy

> Poznámka: Prostředí používá `bun` (v prostředí s `npm` spusť ekvivalentně `npm run ...`).

```bash
bunx vitest run src/data/footwork/__tests__/freestyle.spec.ts
bun run typecheck
bun run test
bun run build
```
