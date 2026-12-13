# T15: Agent G — 2D animace nohou: Základy (`basics`, 12 prvků)

- **ID:** `T15`
- **Vlna:** `Wave 3B` (paralelně s `T14`, `T16`–`T18`)
- **Agent / Role:** Agent G (Basics Footwork Data Author)
- **Závislosti:** `T13`
- **Status:** `TODO`

---

## Cíl

Vytvořit 2D animace práce nohou pro všech **12 prvků stylu `basics`** v `src/data/footwork/basics.ts` (s možností převzít/adaptovat geometrii hran, překládání a obratů z open-source repozitáře `martyn-gg/figureskating` pod `CC BY-SA 4.0`, a s vlastní geometricky věrnou definicí pro základní postoje, citronky a brzdy) a pokrýt je unit testy.

---

## Scope & File Ownership

### Smí vytvořit / upravit
- `src/data/footwork/basics.ts`
- `src/data/footwork/__tests__/basics.spec.ts`

### Nesmí měnit
- `src/types/**`, `src/data/tricks.json`, `src/data/footwork/index.ts` (vlastní `T19`)
- `src/data/footwork/figure.ts` (`T16`), `src/data/footwork/freestyle.ts` (`T17`)
- `src/components/**`, `src/stores/**`, `src/views/**`, `src/utils/**`

---

## Vstupní kontrakty z `src/types/` a veřejné rozhraní

Importované typy z `@/types`:
- `FootworkAnimation`, `FootKeyframe`, `FootworkPhase`

Veřejné exporty z `src/data/footwork/basics.ts`:
- `export const BASICS_FOOTWORK_ANIMATIONS: Record<string, FootworkAnimation>` — mapa obsahující všech 12 prvků klíčovaných podle `trickId`.

Povinných 12 ID prvků (`docs/CURRICULUM.md`):
1. `basic-stance-fall` (`source: 'original'`) — stabilní paralelní postoj, pokles do dřepu, řízený pád na bok (`onIce: false` u zvednuté brusle při vstávání) a návrat do postoje.
2. `marching-gliding` (`source: 'original'`) — střídavé krátké kroky (`onIce: false` při krátkém zvednutí) s přechodem do souběžného skluzu po obou nohách.
3. `forward-swizzles` (`source: 'original'`) — symetrický pohyb obou bruslí ve tvaru přesýpacích hodin (`inside` hrana při roztažení do šířky a stažení pat k sobě).
4. `snowplow-stop` (`source: 'original'`) — paralelní skluz přecházející do roznožení pat do tvaru písmene `A` s přibrzděním vnitřními hranami.
5. `backward-swizzles` (`source: 'original'`) — symetrický pohyb vzad (`direction: 'backward'`) se stlačováním pat k sobě a špiček od sebe na vnitřních hranách.
6. `one-foot-glide` (`source: 'figureskating-guide'` nebo `'original'`) — odraz z levé vnitřní hrany a dlouhý stabilní skluz po pravé brusli (`weight: 1`) se zvednutou volnou nohou (`onIce: false`, `weight: 0`).
7. `t-stop` (`source: 'original'`) — skluz na přední noze a přiložení zadní nohy kolmo za patu (`angleDeg` cca `90°` vůči směru jízdy) na hranu.
8. `forward-edges` (`source: 'figureskating-guide'`) — plynulý oblouk na vnější hraně (`outside`) s přenesením váhy na druhý oblouk po vnitřní/vnější hraně.
9. `forward-crossovers` (`source: 'figureskating-guide'`) — oblouk v kruhu s překřížením vnější nohy přes vnitřní (`onIce: false` při přenosu před stojnou nohu) a podtlačením spodní nohy pod tělem.
10. `backward-crossovers` (`source: 'figureskating-guide'`) — oblouk vzad (`direction: 'backward'`) s překřížením a dotlačením vnitřní nohy pod těžištěm.
11. `two-foot-turn` (`source: 'figureskating-guide'`) — souběžná jízda vpřed, synchronní otočení obou bruslí o `180°` na špičkách/středech nožů (`direction: 'pivot'`) a výjezd vzad.
12. `mohawk-turn` (`source: 'figureskating-guide'`) — nájezd na levou vnitřní hranu vpřed, otevření kyčlí (`180°` rozdíl pat k sobě), přenesení váhy na pravou vnitřní hranu vzad (`direction: 'backward'`).

---

## Implementační detaily a známá úskalí (Pitfalls)

1. **Jednotný `viewBox` a orientace:** Použij konzistentní souřadnice např. `viewBox: { width: 400, height: 240 }` (kde pohyb zleva doprava nebo zdola nahoru má dostatek okraje min. `20 px`, aby se silueta brusle neořízla).
2. **Kvalita keyframů:**
   - Každá noha (`leftFoot`, `rightFoot`) musí mít alespoň **5 keyframů**, s přísně rostoucím `t` od `0` do `1`.
   - Vždy musí souhlasit součet/logika `weight` (`0..1`) a `onIce` (když `onIce === false`, musí být `weight === 0`).
   - Každý prvek musí mít 2–4 české fáze (`phases`) s plynulými intervaly `[startT, endT]` pokrývajícími `[0, 1]` a praktickým trenérským pokynem `cue`.
3. **Adaptace `figureskating.guide` (`CC BY-SA 4.0`):** Pokud pro hrany, překládání a obraty převezmeš křivky/fáze z `martyn-gg/figureskating`, nastav `source: 'figureskating-guide'` a krátce to zmiň v `notes` (atribuce bude doplněna v `THIRD_PARTY_LICENSES.md`).

---

## Akceptační kritéria

- [ ] `BASICS_FOOTWORK_ANIMATIONS` obsahuje všech 12 přesných `trickId`.
- [ ] Všechny keyframy mají monotónní `t ∈ [0, 1]`, platné souřadnice uvnitř `viewBox`, `weight ∈ [0, 1]` a žádné `onIce === false` s nenulovou vahou.
- [ ] České názvy fází a `cue` dávají trenérsky smysl a odpovídají popisu v `src/data/tricks.json`.
- [ ] Unit test `src/data/footwork/__tests__/basics.spec.ts` ověřuje všechna strukturální i sémantická pravidla pro všech 12 prvků a prochází.
- [ ] `bun run typecheck`, `bun run test` a `bun run build` projdou bez chyb.

---

## Ověřovací příkazy

> Poznámka: Prostředí používá `bun` (v prostředí s `npm` spusť ekvivalentně `npm run ...`).

```bash
bunx vitest run src/data/footwork/__tests__/basics.spec.ts
bun run typecheck
bun run test
bun run build
```
