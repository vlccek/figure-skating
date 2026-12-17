# Kurikulum výuky krasobruslení a freestylu na ledě

Tento dokument definuje kompletní pedagogickou osnovu kurikula (Úroveň 0 až 3), strom prerekvizit, podporu typů bruslí a JSON schéma pro datový soubor `src/data/tricks.json`.

---

## 1. Pedagogická struktura kurikula

### 1.1 Úrovně obtížnosti (`level`: `0 | 1 | 2 | 3`)

- **Úroveň 0 — První krůčky a bezpečný skluz:** Získání rovnováhy nad noži, bezpečné padání a vstávání, základní skluz vpřed i vzad a spolehlivé zastavení (pluh, T-brzda). Bez těchto základů není bezpečné postupovat na hrany.
- **Úroveň 1 — Hrany, překládání a první obraty:** Vědomá jízda po vnitřní a vnější hraně, plynulé nabírání rychlosti překládáním, základní obraty vpřed–vzad, hokejová brzda a první rotace na ledě.
- **Úroveň 2 — První skoky, piruety a freestyle flow:** Trojkový obrat, pirueta na jedné noze, první skoky se zoubky i z hrany (Kadet, Salchow, Toeloop) a typické freestyle prvky (Spread Eagle, Crazylegs, 360° skok).
- **Úroveň 3 — Pokročilé skoky, piruety a freestyle triky:** Jednoduché skoky vyšší obtížnosti (Loop/Rittberger, Flip, Axel s 1,5 otáčkou), pirueta v sedu a dynamické freestyle prvky u ledu (Hydroblade, skluz po koleni).

### 1.2 Styly (`style`)

| Hodnota | Český název | Zaměření |
| --- | --- | --- |
| `basics` | Základy | Univerzální bruslařská abeceda společná pro krasobruslení i freestyle. |
| `figure` | Krasobruslení | Technické obraty, piruety a bodované skoky s čistým držením těla a výjezdem. |
| `freestyle` | Freestyle na ledě | Dynamické změny směru, slidování, trikové brzdění a flow prvky populární na veřejném bruslení. |

### 1.3 Kompatibilita bruslí (`skateType`)

- **`both`** — Prvek lze bezpečně a technicky správně provést na krasobruslích i na hokejových bruslích.
- **`figure`** — Prvek vyžaduje zoubky na špičce nože (odraz ze zoubků u skoků typu Toeloop/Flip nebo opora špičky u piruet a zaječího skoku) nebo specifickou geometrii krasobruslařského nože.
- **`hockey`** — Prvek je optimalizovaný pro hokejové brusle bez zoubků a s kratším kolébkovým profilem nože (např. nízké freestyle skluzy s výjezdem přes patu/špičku bez rizika zaseknutí zoubků).

### 1.4 Prerekvizity a odemykání prvků

Každý prvek definuje pole `prerequisites: string[]`, které tvoří **orientovaný acyklický graf (DAG)**.
- Prvek je považován za **odemčený** (`onlyUnlocked` filtr), pokud má `prerequisites.length === 0` **nebo** všechny jeho prerekvizity mají v uživatelově progresu stav `'landed'` nebo `'mastered'`.
- Uživatel si může prohlédnout i zamčený prvek (aby viděl, k čemu směřuje), ale v UI je jasně označeno, které předpoklady mu ještě chybí.

---

## 2. Přehled 29 prvků kurikula (Úroveň 0–3)

> **Poznámka k 3D datům (Wave 0 seed v `T03`):** Prvek `salchow-jump` má od začátku připojený funkční mock záznam `mocapFile: "/mocap/salchow-mock.json"`. U ostatních skoků uvedených s poznámkou *(plánováno)* zůstává pole `mocapFile` v `src/data/tricks.json` vynechané (`undefined`) až do přidání příslušných souborů z datasetu FS-Jump3D, aby filtr „Pouze s 3D modelem“ vždy nabízel pouze funkční 3D scény.

### Úroveň 0 — Základy rovnováhy a skluzu (7 prvků)

| ID | Český název | Anglický název | Styl | Brusle | Prerekvizity | 3D Mocap | Stručný popis |
| --- | --- | --- | --- | --- | --- | --- | --- |
| `basic-stance-fall` | Základní postoj, pád a vstávání | Basic Stance & Safe Fall | `basics` | `both` | `—` | `—` | Stabilní pokrčený postoj, kontrolovaný pád na bok a bezpečné vstávání na ledě. |
| `marching-gliding` | Chůze na ledě a skluz po dvou nohách | Marching & Two-Foot Glide | `basics` | `both` | `basic-stance-fall` | `—` | Krátké kroky bez zvedání kolen do strany následované klidným skluzem po dvou nohách. |
| `forward-swizzles` | Citronky vpřed | Forward Swizzles | `basics` | `both` | `marching-gliding` | `—` | Symetrický odraz vnitřními hranami do tvaru přesýpacích hodin bez zvedání nohou. |
| `snowplow-stop` | Brzdění pluhem | Snowplow Stop | `basics` | `both` | `forward-swizzles` | `—` | Kontrolované seškrábnutí ledu vnitřními hranami při roznožení pat do tvaru písmene A. |
| `backward-swizzles` | Citronky vzad | Backward Swizzles | `basics` | `both` | `forward-swizzles` | `—` | První bezpečný pohyb vzad pomocí stlačování pat k sobě a špiček od sebe. |
| `one-foot-glide` | Skluz po jedné noze vpřed | One-Foot Glide | `basics` | `both` | `marching-gliding`, `snowplow-stop` | `—` | Přenesení celé hmotnosti nad jeden nůž se zvednutou volnou nohou u kotníku. |
| `t-stop` | T-brzda | T-Stop | `basics` | `both` | `one-foot-glide` | `—` | Brzdění přiložením zadní nohy kolmo za patu stojné nohy na vnější nebo vnitřní hranu. |

### Úroveň 1 — Hrany, překládání a první obraty (8 prvků)

| ID | Český název | Anglický název | Styl | Brusle | Prerekvizity | 3D Mocap | Stručný popis |
| --- | --- | --- | --- | --- | --- | --- | --- |
| `forward-edges` | Vnější a vnitřní hrany vpřed | Forward Outside & Inside Edges | `basics` | `both` | `one-foot-glide` | `—` | Plynulé oblouky na jedné noze s vědomým náklonem těžiště do kruhu. |
| `forward-crossovers` | Překládání vpřed | Forward Crossovers | `basics` | `both` | `forward-edges` | `—` | Nabírání rychlosti v zatáčce křížením vnější nohy přes vnitřní s dotlačením pod nohou. |
| `backward-crossovers` | Překládání vzad | Backward Crossovers | `basics` | `both` | `backward-swizzles`, `forward-crossovers` | `—` | Zrychlování v oblouku vzad s pohledem přes rameno do směru jízdy. |
| `two-foot-turn` | Obrat ze dvou nohou vpřed–vzad | Two-Foot Turn | `basics` | `both` | `backward-swizzles`, `one-foot-glide` | `—` | Rychlé otočení pánve a ramen ze jízdy vpřed do jízdy vzad na obou nohách současně. |
| `mohawk-turn` | Mohawk (otevřený obrat vpřed–vzad) | Inside Mohawk Turn | `basics` | `both` | `forward-edges`, `two-foot-turn` | `—` | Otevření kyčlí a plynulé přenesení váhy z jedné vnitřní hrany vpřed na druhou vzad. |
| `hockey-stop` | Hokejová brzda | Hockey Stop | `freestyle` | `both` | `snowplow-stop`, `forward-edges` | `—` | Dynamické vytočení boků o 90° se současným seškrábnutím na přední vnější a zadní vnitřní hraně. |
| `two-foot-spin` | Pirueta na dvou nohách | Two-Foot Spin | `figure` | `both` | `two-foot-turn` | `—` | Zcentrování rotace na předních částech obou nožů po nájezdu obloukem. |
| `bunny-hop` | Zaječí skok | Bunny Hop | `figure` | `figure` | `one-foot-glide` | `—` | První odrazový skok s vyšvihnutím volného kolene vpřed a dopadem přes zoubek na druhou nohu. |

### Úroveň 2 — První skoky, piruety a freestyle flow (8 prvků)

| ID | Český název | Anglický název | Styl | Brusle | Prerekvizity | 3D Mocap | Stručný popis |
| --- | --- | --- | --- | --- | --- | --- | --- |
| `three-turn` | Trojkový obrat | Three-Turn | `figure` | `both` | `forward-edges`, `two-foot-turn` | `—` | Obrat o 180° na jedné noze ze jízdy vpřed do jízdy vzad se změnou hrany (tvar čísla 3). |
| `one-foot-spin` | Přední pirueta na jedné noze | One-Foot Upright Spin | `figure` | `figure` | `two-foot-spin`, `three-turn` | `—` | Nájezd na levou vnější hranu, zcentrování na bříšku chodidla a sbalení paží do osy. |
| `waltz-jump` | Kadet (Valčíkový skok) | Waltz Jump | `figure` | `figure` | `bunny-hop`, `three-turn` | *(plánováno)* | Půlotáčkový skok z levé vnější hrany vpřed s výjezdem na pravou vnější hranu vzad. |
| `salchow-jump` | Salchow | Salchow Jump | `figure` | `figure` | `waltz-jump`, `three-turn` | `/mocap/salchow-mock.json` | Jednootáčkový skok z levé vnitřní hrany vzad s došvihem pravého kolene a výjezdem vzad. |
| `toe-loop-jump` | Toeloop | Toe Loop Jump | `figure` | `figure` | `waltz-jump`, `three-turn` | *(plánováno)* | Skok z pravé vnější hrany vzad s odrazem zapíchnutím levého zoubku do ledu. |
| `spread-eagle` | Roznožka na hranách | Spread Eagle | `freestyle` | `both` | `mohawk-turn`, `forward-edges` | `—` | Jízda v jednom oblouku s chodidly vytočenými patami k sobě (180° otevření kyčlí). |
| `crazylegs` | Crazylegs | Crazylegs | `freestyle` | `both` | `forward-swizzles`, `backward-swizzles`, `forward-edges` | `—` | Rytmické střídání vnějších a vnitřních oblouků vpřed a vzad s plynulým křížením nohou. |
| `freestyle-360-jump` | 360° skok na rovno | Freestyle 360 Jump | `freestyle` | `both` | `two-foot-turn`, `hockey-stop` | `—` | Plnootáčkový obounožný skok ve směru jízdy bez nutnosti výjezdu do krasobruslařské váhy. |

### Úroveň 3 — Pokročilé skoky, piruety a freestyle triky (6 prvků)

| ID | Český název | Anglický název | Styl | Brusle | Prerekvizity | 3D Mocap | Stručný popis |
| --- | --- | --- | --- | --- | --- | --- | --- |
| `loop-jump` | Rittberger (Loop) | Loop Jump | `figure` | `figure` | `salchow-jump`, `backward-crossovers` | *(plánováno)* | Skok přímo z pravé vnější hrany vzad se zkříženýma nohama před odrazem a výjezdem na tutéž nohu. |
| `flip-jump` | Flip | Flip Jump | `figure` | `figure` | `toe-loop-jump`, `salchow-jump` | *(plánováno)* | Skok z levé vnitřní hrany vzad po trojkovém obratu nebo mohawku s píchnutím pravého zoubku. |
| `lutz-jump` | Lutz | Lutz Jump | `figure` | `figure` | `flip-jump`, `backward-crossovers` | `—` | Skok s píchnutím pravého zoubku z dlouhé levé vnější hrany vzad; rotace jde proti oblouku nájezdu. |
| `axel-jump` | Axel | Axel Jump | `figure` | `figure` | `waltz-jump`, `loop-jump`, `one-foot-spin` | *(plánováno)* | Jediný základní skok s odrazem vpřed a 1,5 otáčkou ve vzduchu na pravou vnější hranu vzad. |
| `sit-spin` | Přední pirueta v sedu | Sit Spin | `figure` | `figure` | `one-foot-spin` | `—` | Snížení těžiště v piruetě tak, aby stehno stojné nohy bylo rovnoběžně s ledem a volná noha vpředu. |
| `hydroblade` | Hydroblade | Hydroblade | `freestyle` | `both` | `forward-edges`, `backward-crossovers`, `spread-eagle` | `—` | Extrémně hluboký skluz na vnitřní hraně vzad s těžištěm těsně nad ledem a kříženou volnou nohou. |
| `knee-slide-spinout` | Freestyle skluz po koleni a výjezd | Knee Slide Spinout | `freestyle` | `hockey` | `hockey-stop`, `freestyle-360-jump` | `—` | Kontrolovaný skluz po jednom koleni s přechodem do dynamického výjezdu přes otočku. |

---

## 3. Diagram návazností (hlavní větve prerekvizit)

```mermaid
flowchart LR
    BSF["0: basic-stance-fall"] --> MG["0: marching-gliding"]
    MG --> FS["0: forward-swizzles"]
    FS --> SP["0: snowplow-stop"]
    FS --> BS["0: backward-swizzles"]
    MG --> OFG["0: one-foot-glide"]
    SP --> OFG
    OFG --> TS["0: t-stop"]

    OFG --> FE["1: forward-edges"]
    OFG --> BH["1: bunny-hop"]
    OFG --> TFT["1: two-foot-turn"]
    BS --> TFT

    FE --> FC["1: forward-crossovers"]
    FC --> BC["1: backward-crossovers"]
    BS --> BC
    FE --> MT["1: mohawk-turn"]
    TFT --> MT
    SP --> HS["1: hockey-stop"]
    FE --> HS
    TFT --> TFS["1: two-foot-spin"]

    FE --> TT["2: three-turn"]
    TFT --> TT
    TFS --> OFS["2: one-foot-spin"]
    TT --> OFS
    BH --> WJ["2: waltz-jump"]
    TT --> WJ
    WJ --> SJ["2: salchow-jump"]
    TT --> SJ
    WJ --> TLJ["2: toe-loop-jump"]
    TT --> TLJ
    MT --> SE["2: spread-eagle"]
    FE --> CL["2: crazylegs"]
    BS --> CL
    HS --> F360["2: freestyle-360-jump"]
    TFT --> F360

    SJ --> LJ["3: loop-jump"]
    BC --> LJ
    TLJ --> FJ["3: flip-jump"]
    SJ --> FJ
    FJ --> LZ["3: lutz-jump"]
    BC --> LZ
    WJ --> AJ["3: axel-jump"]
    LJ --> AJ
    OFS --> AJ
    OFS --> SS["3: sit-spin"]
    SE --> HB["3: hydroblade"]
    BC --> HB
    F360 --> KSS["3: knee-slide-spinout"]
    HS --> KSS
```

---

## 4. JSON Schema pro `src/data/tricks.json`

Datový soubor `src/data/tricks.json` je pole objektů typu `Trick` (viz `src/types/trick.ts`). Následující JSON Schema (Draft 2020-12) definuje jeho přesnou validní strukturu:

```json
{
  "$schema": "https://json-schema.org/draft/2020-12/schema",
  "$id": "https://figure-skating-trainer.local/schemas/tricks.schema.json",
  "title": "Figure Skating & Freestyle Curriculum",
  "type": "array",
  "minItems": 1,
  "items": {
    "type": "object",
    "additionalProperties": false,
    "required": [
      "id",
      "name",
      "summary",
      "style",
      "level",
      "skateType",
      "prerequisites",
      "steps",
      "tips",
      "commonMistakes",
      "videoSegments"
    ],
    "properties": {
      "id": {
        "type": "string",
        "pattern": "^[a-z0-9]+(?:-[a-z0-9]+)*$"
      },
      "name": {
        "type": "string",
        "minLength": 2
      },
      "englishName": {
        "type": "string",
        "minLength": 2
      },
      "summary": {
        "type": "string",
        "minLength": 10
      },
      "style": {
        "type": "string",
        "enum": ["basics", "figure", "freestyle"]
      },
      "level": {
        "type": "integer",
        "enum": [0, 1, 2, 3]
      },
      "skateType": {
        "type": "string",
        "enum": ["figure", "hockey", "both"]
      },
      "prerequisites": {
        "type": "array",
        "items": {
          "type": "string",
          "pattern": "^[a-z0-9]+(?:-[a-z0-9]+)*$"
        },
        "uniqueItems": true
      },
      "steps": {
        "type": "array",
        "minItems": 3,
        "items": {
          "type": "string",
          "minLength": 5
        }
      },
      "tips": {
        "type": "array",
        "minItems": 2,
        "items": {
          "type": "string",
          "minLength": 5
        }
      },
      "commonMistakes": {
        "type": "array",
        "minItems": 2,
        "items": {
          "type": "object",
          "additionalProperties": false,
          "required": ["mistake", "cause", "fix"],
          "properties": {
            "mistake": { "type": "string", "minLength": 3 },
            "cause": { "type": "string", "minLength": 3 },
            "fix": { "type": "string", "minLength": 3 }
          }
        }
      },
      "videoSegments": {
        "type": "array",
        "items": {
          "type": "object",
          "additionalProperties": false,
          "required": ["id", "youtubeId", "title", "label", "startSec", "endSec", "type"],
          "properties": {
            "id": { "type": "string", "minLength": 1 },
            "youtubeId": { "type": "string", "pattern": "^[A-Za-z0-9_-]{11}$" },
            "title": { "type": "string", "minLength": 2 },
            "label": { "type": "string", "minLength": 2 },
            "startSec": { "type": "number", "minimum": 0 },
            "endSec": { "type": "number", "exclusiveMinimum": 0 },
            "type": {
              "type": "string",
              "enum": ["explanation", "demo", "slowmo", "mistakes"]
            },
            "defaultPlaybackRate": {
              "type": "number",
              "enum": [0.25, 0.5, 0.75, 1, 1.25, 1.5]
            }
          }
        }
      },
      "mocapFile": {
        "type": "string",
        "pattern": "^/mocap/[a-z0-9-]+\\.json$"
      }
    }
  }
}
```

> **Sémantická pravidla nad rámec JSON Schema (ověřována v `src/data/__tests__/tricks.spec.ts`):**
> 1. Všechna `id` prvků musí být unikátní.
> 2. Každý řetězec v `prerequisites` musí odkazovat na existující `id` v témže poli a graf nesmí obsahovat žádný cyklus.
> 3. Pro každý `VideoSegment` musí platit `startSec < endSec`.

---

## 5. Ukázkový záznam JSON (`salchow-jump`)

```json
{
  "id": "salchow-jump",
  "name": "Salchow",
  "englishName": "Salchow Jump",
  "summary": "Základní jednootáčkový skok z levé vnitřní hrany vzad s došvihem pravého kolene vpřed a čistým výjezdem na pravou vnější hranu vzad.",
  "style": "figure",
  "level": 2,
  "skateType": "figure",
  "prerequisites": ["waltz-jump", "three-turn"],
  "steps": [
    "Najeď levou vnější trojkou nebo mohawkem na levou zadní vnitřní hranu s pravou nohou nataženou za tělem.",
    "Klesni do levého kolene, udrž pravé rameno vpředu a nech levou vnitřní hranu vykreslit klidný oblouk.",
    "Přenášej volnou pravou nohu plynulým kyvadlovým pohybem kolem levého kotníku vpřed a vzhůru.",
    "Ve chvíli, kdy pravé koleno směřuje vzhůru, energicky propni odrazovou levou nohu přes špičku a sbal paže k tělu.",
    "Ve vzduchu protoč 1 otáčku v ose levé strany těla a dopadni na špičku pravého nože do pokrčeného kolene na vnější hranu vzad."
  ],
  "tips": [
    "Nespěchej s otočením ramen do skoku — nejprve musí dojít k hlubokému pokrčení kolene a nabrání oblouku vnitřní hrany.",
    "Pohled drž na horizontu až do momentu odrazu; předčasné sklonění hlavy láme osu rotace."
  ],
  "commonMistakes": [
    {
      "mistake": "Předčasné „utržení“ ramen a skok bez hrany",
      "cause": "Bruslař se snaží získat rotaci švihem horní poloviny těla ještě před dotočením trojky.",
      "fix": "Po trojkovém obratu počítej v duchu ‚jedna–dva‘ na levé vnitřní hraně, než pustíš pravou nohu do švihu."
    },
    {
      "mistake": "Pád na vnitřní stranu při dopadu",
      "cause": "Váha zůstala mimo pravou stranu těla (na levé kyčli) a paže se po rotaci neotevřely včas.",
      "fix": "Trénuj samostatný výjezd na pravé vnější hraně vzad (třívteřinová váha) po každém kadetovi i salchowu."
    }
  ],
  "videoSegments": [
    {
      "id": "salchow-explanation",
      "youtubeId": "dQw4w9WgXcQ",
      "title": "Technika nájezdu a odrazu na Salchow",
      "label": "Vysvětlení odrazu",
      "startSec": 48,
      "endSec": 115,
      "type": "explanation"
    },
    {
      "id": "salchow-slowmo",
      "youtubeId": "dQw4w9WgXcQ",
      "title": "Zpomalený rozbor přenosu volné nohy",
      "label": "Zpomalená ukázka (0.5x)",
      "startSec": 122,
      "endSec": 144,
      "type": "slowmo",
      "defaultPlaybackRate": 0.5
    },
    {
      "id": "salchow-mistakes",
      "youtubeId": "dQw4w9WgXcQ",
      "title": "Nejčastější chyby u prvního Salchowu",
      "label": "Časté chyby",
      "startSec": 150,
      "endSec": 210,
      "type": "mistakes"
    }
  ],
  "mocapFile": "/mocap/salchow-mock.json"
}
```
