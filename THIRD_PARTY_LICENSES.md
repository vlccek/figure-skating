# Licence třetích stran a atribuce (Third-Party Licenses)

Tento dokument shrnuje externí zdroje, datové sady a technické reference použité při návrhu kurikula, formátů 3D motion-capture dat a biomechanických modelů v aplikaci **Kraso & Freestyle – Tréninkový průvodce**.

---

## 1. Field Guide to Figure Skating (`martyn-gg/figureskating`)

- **Projekt:** Field Guide to Figure Skating
- **Zdroj / URL:** `https://figureskating.guide` (`https://github.com/martyn-gg/figureskating`)
- **Licence:**
  - Zdrojový kód: **MIT License**
  - Textový obsah a SVG diagramy / ilustrace hran: **Creative Commons Attribution-ShareAlike 4.0 International (CC BY-SA 4.0)**
- **Použití v projektu:** Odborná terminologie a inspirace pro výukové popisy hran, otáček a mechaniky skoků. Odvozené SVG/diagramy podléhají podmínce ShareAlike (`CC BY-SA 4.0`) s uvedením původního autora.

---

## 2. FS-Jump3D (`ryota-skating/FS-Jump3D`)

- **Projekt:** FS-Jump3D — 3D Pose Dataset for Figure Skating Jumps
- **Zdroj / URL:** `https://github.com/ryota-skating/FS-Jump3D`
- **Licence:** **Creative Commons Attribution-NonCommercial (CC BY-NC)** — pouze pro nekomerční a výzkumné / vzdělávací účely.
- **Použití v projektu:**
  - Podpora 17kloubové kostry ve standardním pořadí Human3.6M (`H36M_JOINT_ORDER`) v adaptéru `src/utils/h36mAdapter.ts` a CLI konvertoru `scripts/convert-h36m-mocap.ts`.
  - Soubory aktuálně přibalené v `public/mocap/*.json` mají `source: "generated"` (syntetická biomechanická data kompatibilní s tímto formátem). Případná lokálně konvertovaná data z `FS-Jump3D` nesmí být využita pro komerční účely v rozporu s `CC BY-NC`.

---

## 3. AthletePose3D (`calvinyeungck/AthletePose3D`)

- **Projekt:** AthletePose3D — 3D Sports Athlete Pose Estimation Dataset
- **Zdroj / URL:** `https://github.com/calvinyeungck/AthletePose3D`
- **Licence:** **Non-Commercial Research License** (pouze nekomerční výzkumné a vzdělávací využití dle podmínek autorů datové sady).
- **Použití v projektu:** Podpora importu 17kloubových Human3.6M póz a souřadnicových konvencí (`mm -> m`, `z-up -> y-up`) v `src/utils/h36mAdapter.ts` a `scripts/convert-h36m-mocap.ts`.

---

## 4. Nagyerdei Korisok – FSIKS Tricktionary

- **Projekt:** Nagyerdei Korisok – Figure Skating / Inline / Freestyle Ice Skating Tricktionary (FSIKS Tricktionary)
- **Zdroj / URL:** `https://www.nagyerdeikorisok.com/tricktionary.html`
- **Licence / Použití:** Odborná veřejná reference pro klasifikaci prvků a freestyle ledního bruslení (atribuce původního zdroje bez přebírání chráněných médií).
