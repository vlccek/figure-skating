# Pravidla pro spolupráci AI agentů (`AGENTS.md`)

Tento repozitář je navržen pro paralelní vývoj více AI agentů bez merge konfliktů. Každý agent je povinen dodržovat níže uvedená pravidla.

---

## 1. Povinné čtení před zahájením práce

Před napsáním jediného řádku kódu si přečti dokumenty v tomto pořadí:
1. [AGENTS.md](./AGENTS.md) (tento soubor)
2. [docs/ARCHITECTURE.md](./docs/ARCHITECTURE.md) (architektura, hranice modulů a kontrakty)
3. [TASKS.md](./TASKS.md) (aktuální stav vln, závislosti a vlastnictví souborů)
4. Konkrétní zadání tvého úkolu v `tasks/Txx-*.md` (a při práci s daty také [docs/CURRICULUM.md](./docs/CURRICULUM.md))

---

## 2. Jak převzít úkol (Claim Protocol)

1. **Kontrola závislostí:** V [TASKS.md](./TASKS.md) ověř, že **všechny** úkoly uvedené ve sloupci `Závislosti` u tvého cílového úkolu mají status `DONE` a jsou sloučené v aktuální základně (`main`).
2. **Jeden úkol na jednoho agenta:** Převezmi vždy maximálně **1 atomický úkol**.
3. **Vlastní větev:** Pracuj v izolované větvi pojmenované `feat/Txx-kratky-nazev` (např. `feat/T04-3d-viewer`).
4. **Označení `IN_PROGRESS`:**
   - Při sekvenční práci nebo práci jednoho agenta změň v `TASKS.md` status úkolu z `TODO` na `IN_PROGRESS` ještě před implementací.
   - Při souběžném spuštění více agentů v jedné vlně (Wave 1, nebo paralelní `T10` + `T11`) **neupravuj `TASKS.md` přímo ve své pracovní větvi**, pokud změnu statusu spravuje koordinátor/orchestrátor — předejdeš tím zbytečným merge konfliktům v tabulce.

---

## 3. Přísné vlastnictví souborů (File Ownership)

1. **Výhradní právo zápisu:** Smíš vytvářet a upravovat **pouze** soubory uvedené v sekci `Smí vytvořit / upravit` v zadání tvého úkolu `tasks/Txx-*.md` (shodně s `TASKS.md`).
2. **Zákaz zásahu do cizích složek:** Nikdy neupravuj soubory jiného agenta, i kdybys v nich viděl kosmetickou drobnost.
3. **Zmrazení sdílených typů (`src/types/`):**
   - Po dokončení `T02` jsou všechny soubory v `src/types/` **zmrazené**.
   - Žádný agent od `T03` dál nesmí `src/types/*` upravit bez výslovného schválení architekta/uživatele.
   - Pokud zjistíš, že některý kontrakt v `src/types/` chybí nebo brání implementaci, **zastav práci**, nic neupravuj mimo svůj scope a nahlas blokaci včetně konkrétního návrhu `diff` změny.
4. **Zákaz nových balíčků:** Přidávat nebo aktualizovat závislosti v `package.json` je povoleno pouze v rámci `T01` (případně pro PWA typy v `T11`, pokud již nejsou nainstalované). Jiné úkoly nesmí `package.json` měnit bez schválení.
5. **Izolace Wave 1 komponent:** Komponenty v `viewer3d/`, `video/`, `curriculum/` a `trick/` nesmí importovat z `src/stores/` ani mezi sebou navzájem. Propojení řeší až Wave 2 (`T09`).

---

## 4. Kódovací a jazykové konvence

### Jazyková pravidla
- **Anglicky:** veškerý zdrojový kód, názvy souborů a složek, TypeScript typy, rozhraní, proměnné, funkce, props, emits, názvy testů, komentáře v kódu a commit zprávy (např. `feat(T04): implement FS-Jump3D parser and TresJS skeleton viewer`).
- **Česky:** uživatelské rozhraní (tlačítka, popisky filtrů, nadpisy, chybové hlášky pro uživatele, prázdné stavy), obsah kurikula (`tricks.json`), dokumentace a popisy úkolů.

### Technické standardy
- **Vue 3:** Vždy `<script setup lang="ts">`, Composition API, typované `defineProps<...>()` a `defineEmits<...>()`.
- **TypeScript:** `strict: true` — **přísný zákaz `any`**, `@ts-ignore` a `@ts-nocheck`. Při testování mockuj pomocí typovaných pomocníků nebo `unknown` + type guardů.
- **Žádné duplicity:** Sdílenou doménovou logiku extrahuj do čistých funkcí v rámci své vlastněné složky (`utils/`, `composables/`) s jasným JSDoc komentářem.
- **Čistý úklid:** Každý `setInterval`, `requestAnimationFrame`, `window.addEventListener` nebo `YT.Player` musí mít odpovídající úklid v `onUnmounted`.

---

## 5. Povinná verifikační brána před označením `DONE`

Úkol **nesmí** být označen jako `DONE`, dokud nejsou splněny všechny následující body:

1. Prošly cílené testy daného úkolu (pokud existují).
2. Prošla kompletní kontrola projektu bez chyb a bez vynechaných/oslabených testů:
   ```bash
   npm run typecheck
   npm run test
   npm run build
   ```
3. Kontrola rozsahu změn (`git status` a `git diff --stat`) potvrzuje, že byly změněny **výhradně** soubory vlastněné tímto úkolem (plus `TASKS.md`, pokud jej aktualizuješ sám).
4. Veškerá akceptační kritéria v `tasks/Txx-*.md` jsou splněna.
5. V závěrečné zprávě uveď stručný report: změněné soubory, spuštěné příkazy a jejich skutečný výsledek.

---

## 6. Řešení blokací a chyb v cizím kódu

Pokud během implementace nebo testování (zejména v `T09` nebo `T12`) narazíš na chybu v souborech vlastněných jiným úkolem:
1. **Neopravuj cizí soubory potichu.**
2. Vytvoř minimální reprodukci (přesný vstup, očekávaný výstup, skutečný výstup nebo selhávající test).
3. Nahlas blokaci koordinátorovi / uživateli s uvedením dotčeného úkolu a souboru, aby opravu provedl příslušný vlastník nebo byl úkol znovu přiřazen.
