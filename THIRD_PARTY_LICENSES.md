# Licence třetích stran a atribuce (Third-Party Licenses)

Tento dokument shrnuje externí zdroje, datové sady a média převzatá a adaptovaná v aplikaci **Kraso & Freestyle – Tréninkový průvodce**.

---

## 1. Field Guide to Figure Skating (`martyn-gg/figureskating`)

- **Projekt:** Field Guide to Figure Skating
- **Zdroj / URL:** `https://figureskating.guide` (`https://github.com/martyn-gg/figureskating`)
- **Licence:**
  - Zdrojový kód (`src/lib/*`): **MIT License**
  - Textový obsah a diagramy / data prvků (`src/data/*`): **Creative Commons Attribution-ShareAlike 4.0 International (CC BY-SA 4.0)**
- **Použití v projektu:**
  - Převod a export 16 coach-verified 3D rigů (`source: "figureskating-guide"`) do `public/mocap/*.json` (`marching-gliding`, `forward-swizzles`, `snowplow-stop`, `backward-swizzles`, `one-foot-glide`, `t-stop`, `forward-edges`, `backward-crossovers`, `two-foot-turn`, `two-foot-spin`, `bunny-hop`, `three-turn`, `one-foot-spin`, `waltz-jump`, `sit-spin`, `bracket-turn`) pomocí skriptu `scripts/import-figureskating-guide.mjs`.
  - Adaptace 2D stop práce nohou (`src/data/footwork/moves/basics.ts`, `figure.ts`) a odborných popisů prvků vč. obratů *Bracket*, *Rocker* a *Counter*: poloměry oblouků, časování fází a natočení těla z trenérsky ověřených rigů (`src/lib/moves.js`) jsou převzaty jako reference a znovu zapsány pro vlastní builder (`src/utils/footworkBuilder.ts`). Odvozená data jsou šířena pod stejnou licencí **CC BY-SA 4.0**.
  - Pravidlo směru oblouku pro hrany (`lobeSense` v `src/lib/skating.js`, MIT) je použito v `src/utils/footworkBuilder.ts` pro odvození vnitřní/vnější hrany ze stopy.

---

## 2. FS-Jump3D (`ryota-skating/FS-Jump3D`)

- **Projekt:** FS-Jump3D — 3D Pose Dataset for Figure Skating Jumps
- **Zdroj / URL:** `https://github.com/ryota-skating/FS-Jump3D`
- **Licence:** **Creative Commons Attribution-NonCommercial-ShareAlike 4.0 International (CC BY-NC-SA 4.0)** — pouze pro nekomerční, výzkumné a vzdělávací účely.
- **Použití v projektu:**
  - 5 reálných 12kamerových 3D motion-capture sekvencí (`source: "FS-Jump3D"`, extrahovaných z `Skater_B` přes `scripts/import-fs-jump3d.py` s využitím `utils/rig.json`): `public/mocap/salchow.json`, `toe-loop.json`, `loop.json`, `flip.json` a `axel.json`.
  - Podpora 17kloubové kostry Human3.6M (`H36M_JOINT_ORDER`) v `src/utils/h36mAdapter.ts` a `scripts/convert-h36m-mocap.ts`.

---

## 3. AthletePose3D (`calvinyeungck/AthletePose3D`)

- **Projekt:** AthletePose3D — 3D Sports Athlete Pose Estimation Dataset
- **Zdroj / URL:** `https://github.com/calvinyeungck/AthletePose3D`
- **Licence:** **Non-Commercial Research License** (pouze nekomerční výzkumné a vzdělávací využití).
- **Použití v projektu:** Podpora přímého nahrání a převodu 17kloubových Human3.6M JSON záznamů (`src/utils/h36mAdapter.ts`, `src/utils/mocapParser.ts`).

---

## 4. Nagyerdei Korisok – FSIKS Tricktionary

- **Projekt:** Nagyerdei Korisok – Freestyle Ice Skating Tricktionary (FSIKS Tricktionary)
- **Zdroj / URL:** `https://www.nagyerdeikorisok.com/tricktionary.html`
- **Použití v projektu:**
  - Klasifikace a metodika 12 freestylových prvků (`src/data/fsiks-tricks.json`).
  - 17 reálných animovaných ukázek zkomprimovaných z původních GIFů do optimalizovaného formátu WebP v `public/previews/*.webp` (s uvedením zdroje přímo pod ukázkou v UI).
