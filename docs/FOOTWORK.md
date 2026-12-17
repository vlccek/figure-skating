# Autorský průvodce 2D animací práce nohou (`FOOTWORK.md`)

Animace práce nohou se **nekreslí ručně po bodech**. Každý prvek je popsán deklarativně (`MoveSpec`) tak, jak by ho popsal trenér, a builder `src/utils/footworkBuilder.ts` z popisu vypočítá hustou animaci (~60 vzorků/s) včetně stop obou bruslí, orientace těla, hran, směru jízdy, smyků a přenosu váhy.

- Definice prvků: `src/data/footwork/moves/{basics,figure,freestyle}.ts`
- Napojení a cache: `src/data/footwork/index.ts` (`getFootworkByTrickId`)
- Vizuální kontrola (kontaktní arch):
  ```bash
  bun scripts/footwork-preview.ts /tmp/out.html three-turn,waltz-jump
  google-chrome-stable --headless=new --disable-gpu --window-size=1300,1500 --screenshot=/tmp/out.png /tmp/out.html
  ```
  Arch ukazuje časovou osu hran (fialová = vnější, zelená = vnitřní, šedá = plochá/vzduch, světlá = smyk), textový výpis změn stavu, stopy, polohu boků/ramen (tmavý kříž: čára ramen + šipka boků) a brusle v 11 časech (čárkovaně = ve vzduchu).
- Kontrola fyzikální věrohodnosti:
  ```bash
  bun scripts/footwork-lint.ts                 # přehled všech prvků
  bun scripts/footwork-lint.ts three-turn,t-stop   # detail s časy
  ```
  Hlásí `SIDESLIP` (nůž na hraně jede bokem — smí jen smyk nebo zoubek), `REACH` (noha by musela být delší), `OVERLAP` (brusle na ledě se protínají), `FLICKER` (hrana/směr kratší než 60 ms) a `FREE_SWAP` (volná noha ve vzduchu přeskočí na druhou stranu boků; v pořádku jen u skutečného křížení nohou, např. překládání). Nový či upravený prvek by měl končit `ok`.

---

## 1. Souřadnice a konvence

- Jednotky jsou **centimetry**, souřadnice obrazovky: `+X` vpravo, `+Y` dolů. Úhly ve stupních, `0° = +X`, `90° = +Y` (po směru hodinových ručiček na obrazovce).
- Pohled je **shora**. **Záporný `turn` = oblouk doleva** (proti směru hodinových ručiček na ledě), kladný = doprava.
- Výsledek se automaticky natočí tak, aby se prvek četl zleva doprava (`orient: 'auto'`), a `viewBox` se ořízne na obsah s okrajem 60 cm.

### Pravidlo hran (podle figureskating.guide, `lobeSense`)

| Hrana | Směr oblouku na ledě |
| --- | --- |
| LVven (LFO), PZven (RBO), LZdov (LBI), PVdov (RFI) | **doleva** (proti směru hod. ručiček) → `turn < 0` |
| PVven (RFO), LZven (LBO), PZdov (RBI), LVdov (LFI) | **doprava** (po směru hod. ručiček) → `turn > 0` |

Builder hranu **odvozuje z křivosti stopy každé brusle** podle této tabulky. Když stopa zatáčí špatně, ukáže se špatná hrana. Je to záměrná kontrola, ne chyba.

---

## 2. `MoveSpec`

```ts
{
  trickId, title, source: 'original' | 'figureskating-guide' | 'fsiks-tricktionary', notes?,
  durationSec, loop?: true, startHeading?: 0, orient?: 'auto',
  path:  PathSegment[],   // dráha BOKŮ
  body:  BodyKey[],       // natočení boků a ramen vůči směru jízdy, výška boků
  left:  FootKey[],       // levá noha vůči bokům
  right: FootKey[],       // pravá noha vůči bokům
  phases: FootworkPhase[] // česky, pokrývají 0..1 bez mezer
}
```

### Dráha boků (`path`)

| Segment | Význam |
| --- | --- |
| `{ kind: 'line', len, time }` | rovně `len` cm |
| `{ kind: 'arc', radius, turn, time }` | oblouk s konstantním poloměrem, `turn` ve stupních (záporný = doleva) |
| `{ kind: 'spin', turns, radius?, time }` | vystředěná pirueta: boky obíhají malý kruh (výchozí 8 cm), `turns` otáček (záporné = proti směru hodinových ručiček) |
| `{ kind: 'hold', time }` | stání na místě (konec zastavení) |

`time` je **relativní podíl času** (normalizuje se na součet). Rychlost se na hranách segmentů plynule navazuje: zpomalí se do `hold` a do `spin`.

Doporučené poloměry (podle figureskating.guide a trenérských zvyklostí):

| Situace | Poloměr |
| --- | --- |
| hrany a obraty (trojka, bracket) | 250–350 cm |
| nájezd a výjezd skoku | 200–300 cm |
| překládání | 400–600 cm |
| vstup do piruety | 110 → 42 cm, poté `spin` 8–10 cm |
| výjezd z piruety | 80–150 cm |
| rovné prvky (citronky, zastavení, pochod) | `line` |

### Tělo (`body`)

`{ t, hipYaw?, shoulderYaw?, rise? }`: natočení boků/ramen **vůči směru jízdy** (`0` = čelem vpřed, `±180` = jízda vzad, záporné = natočeno doleva) a `rise` v cm (záporné = pokrčená kolena, kladné = ve vzduchu). Vynechané hodnoty se přenášejí z předchozího klíče, interpolace je monotónní kubická (bez překmitů).

- Skok proti směru hodinových ručiček = `hipYaw` klesá (0 → −180 waltz, 0 → −540 axel, 0 → −360 jednoduché skoky).
- Pirueta: během `spin` segmentu se rámec dráhy otáčí sám, `hipYaw` zůstává konstantní (typicky −180 při piruetě vzad na LZdov).

### Nohy (`left`, `right`)

```ts
{ t, frame?: 'path' | 'body', a?, n?, yaw?, lift?, contact?, edge?, weight?, pin? }
```

- `frame: 'path'` (výchozí): `a` = cm před boky **ve směru jízdy**, `n` = cm **vpravo od směru jízdy**, `yaw` = natočení špičky od směru jízdy (`180` / `-180` = jede vzad).
  - Levá brusle vpřed: `n ≈ −12`. Levá brusle vzad: `n ≈ +12`, `yaw = ±180`.
- `frame: 'body'`: stejná čísla, ale měřená od toho, **kam se dívají boky**. Používej pro volnou nohu a pro nohy ve vzduchu (otáčí se s tělem). Levá noha má v `body` vždy `n < 0`.
  - Přepnutí rámce mezi klíči se plynule prolne. Při doskoku přepni na `path` a nastav `yaw` tak, aby navazoval (např. `-180`).
- `contact`: `'blade'` (na hraně), `'skid'` (smyk napříč: zastavení, obraty ze dvou nohou), `'pick'` (zoubek), `'air'` (ve vzduchu / volná noha).
- `edge`: `'auto'` (výchozí, odvodí se), nebo vynucené `'O'` / `'I'` / `'F'`. U smyku vždy uveď hranu (T-stop: zadní noha `'O'`). U obratů s hrotem můžeš vynutit hranu těsně před a po hrotu, aby nebliklo opačné označení.
- `lift`: výška nože nad ledem v cm (volná noha 10–25, skok 30–60).
- `weight`: explicitní podíl váhy; když ho vynecháš, váha se odvodí z kontaktů (oba na ledě = 50/50).
- `pin: true`: noha zůstane **přišpendlená na místě** od tohoto klíče do dalšího (zapíchnutý zoubek u toe loopu/flipu, středová noha u kružítka). Po uvolnění se plynule vrátí na svou dráhu.
- Diskrétní pole (`contact`, `edge`, `frame`) platí od klíče dál, dokud je jiný klíč nezmění.

### Fáze (`phases`)

Česky, krátký `label` (2–4 slova) a `cue` = jedna konkrétní trenérská instrukce (co dělá noha / koleno / ramena). Musí pokrýt interval `0..1` souvisle bez mezer a překryvů.

---

### Známá omezení builderu a jak je obejít

- **Rámec (`frame`) přepínej jen u nohy ve vzduchu.** `n`/`yaw` se interpolují spolu s rámcem, takže přepnutí `path` ↔ `body` u nohy na ledě udělá ve stopě háček nebo falešnou hranu. Klíč před přepnutím dej s `contact: 'air'`; u doskoku srovnej `yaw` na násobky ±360°.
- **Vynechaná hodnota v klíči znamená „drž“.** Klíč, který nastaví jen `edge` nebo `contact`, zároveň zastaví `a`/`n`/`yaw` na předchozí hodnotě. Chceš-li plynulý pohyb, dej diskrétní změnu do klíče, který stejně existuje.
- **Hrot obratu (cusp):** směr jízdy se odvozuje z natočení nože, nedá se vynutit. Explicitní `edge` před i za hrotem dej tak, aby se změnil na stejném vzorku jako směr (vrchol hrotu např. v `t = 0.501`, ne přesně na hraně vzorkování).
- **Přepnutí rámce během velké rotace** (`hipYaw` −540°) protočí nohu kolem boků. Přepínej během ≤ 0,015 a s nohou blízko boků.
- **Uvolnění přišpendlené nohy** (`pin`) trvá ~0,25 s, pak noha jede po svých klíčích.
- **Bota / koleno / ruka na ledě** nemá vlastní typ kontaktu. Použij `'skid'` + `edge: 'F'` a vysvětli to v `notes`.
- **Přenášení váhy na rovince** může krátce probliknout hranou. Pomůže explicitní `edge: 'F'` / `'I'` / `'O'`.

## 3. Kontrolní seznam prvku

1. Arch ukazuje správné hrany na časové ose (porovnej s názvem prvku: např. salchow odraz LZdov, doskok PZven).
2. Brusle míří ve směru jízdy (kromě smyku a zoubku); jízda vzad = špička proti směru stopy.
3. Volná noha nikdy neprojde „skrz“ stojnou nohu, nohy se nepřekrývají (kromě překládání, kde se kříží záměrně).
4. Skoky: ve vzduchu obě nohy `air`, boky se otočí o správný počet půlotáček a výška (`rise`) má vrchol uprostřed letu.
5. Piruety: střed piruety je opravdu na místě (boky neputují), stopa stojné nohy tvoří malá kolečka.
6. Fáze odpovídají tomu, co je v daném čase vidět.

## 4. Zdroje

- **figureskating.guide** (`github.com/martyn-gg/figureskating`, kód MIT, obsah CC BY-SA 4.0): trenérsky ověřené dráhy a klíčové pózy. `src/lib/moves.js` slouží **pouze ke čtení** jako reference (poloměry, časování fází, natočení těla). Kód guide se v tomto projektu nespouští.
- **FSIKS Tricktionary** (nagyerdeikorisok.com): metodika freestylových prvků a WebP ukázky v `public/previews/`.
