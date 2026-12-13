# T01: Setup Vue 3 + Vite + Tailwind + TresJS + Pinia + Vitest

- **ID:** `T01`
- **Vlna:** `Wave 0`
- **Agent / Role:** Infrastructure & Tooling Agent
- **Závislosti:** `—`
- **Status:** `TODO`

---

## Cíl

Inicializovat čistý kosterní projekt ve Vue 3 + TypeScript (strict mode) + Vite s kompletní konfigurací Tailwind CSS, Pinia, Vue Router 4, TresJS (`@tresjs/core`, `@tresjs/cientos`, `three`) a Vitest (`happy-dom`, `@vue/test-utils`), aby bylo možné okamžitě spouštět `typecheck`, `test` a `build`.

---

## Scope & File Ownership

### Smí vytvořit / upravit
- `package.json`
- `package-lock.json` (generováno instalací)
- `tsconfig.json`
- `tsconfig.app.json`
- `tsconfig.node.json`
- `vite.config.ts`
- `vitest.config.ts`
- `tailwind.config.ts`
- `postcss.config.js`
- `index.html`
- `src/main.ts`
- `src/App.vue`
- `src/style.css`
- `src/router/index.ts`
- `src/vite-env.d.ts`

### Nesmí měnit
- `docs/**`, `TASKS.md` (kromě statusu tohoto úkolu podle pravidel v `AGENTS.md`), `AGENTS.md`
- `src/types/**`, `src/data/**`, `src/stores/**`, `src/components/**`, `src/views/**`, `public/mocap/**` (tyto složky vznikají až v navazujících úkolech)

---

## Vstupní kontrakty z `src/types/` a veřejné rozhraní

V tomto úkolu ještě `src/types/` neexistuje. Úkol musí připravit kompatibilní alias `@/*` -> `./src/*` v TypeScriptu i Vite a základní skripty v `package.json`:

```json
{
  "scripts": {
    "dev": "vite",
    "build": "vue-tsc -b && vite build",
    "preview": "vite preview",
    "typecheck": "vue-tsc --noEmit",
    "test": "vitest run",
    "test:watch": "vitest"
  }
}
```

---

## Implementační detaily a známá úskalí (Pitfalls)

1. **TresJS compiler options:** Ve `vite.config.ts` je nutné předat pluginu `vue()` nastavení z `@tresjs/core`:
   ```ts
   import { templateCompilerOptions } from '@tresjs/core';
   // vue({ ...templateCompilerOptions })
   ```
   Bez tohoto nastavení bude Vue hlásit varování/chyby o nerozpoznaných elementech jako `<TresPerspectiveCamera>`, `<TresMesh>` nebo `<TresLineSegments>`.
2. **Přísný TypeScript (`tsconfig.app.json`):**
   - Zapnout `"strict": true`, `"noUncheckedIndexedAccess": true`, `"noUnusedLocals": true`, `"noUnusedParameters": true`.
   - Nastavit `"paths": { "@/*": ["./src/*"] }` a odpovídající `resolve.alias` ve `vite.config.ts` i `vitest.config.ts`.
3. **Dependencies:**
   - Runtime: `vue`, `vue-router`, `pinia`, `three`, `@tresjs/core`, `@tresjs/cientos`.
   - DevDependencies: `typescript`, `vue-tsc`, `vite`, `@vitejs/plugin-vue`, `@types/three`, `tailwindcss`, `postcss`, `autoprefixer`, `vitest`, `@vue/test-utils`, `happy-dom`, `vite-plugin-pwa`. (`vite-plugin-pwa` lze nainstalovat již zde nebo v `T11`, ale v `T01` jej zatím nekonfiguruj v `vite.config.ts`, aby nedocházelo ke konfliktům s `T11`.)
4. **Placeholder soubory:**
   - `src/router/index.ts` zatím obsahuje základní prázdnou/placeholder route `/` ukazující na jednoduchý výchozí stav, aby `src/main.ts` a `src/App.vue` šly čistě přeložit bez závislosti na `src/views/`.
   - `index.html` nastav s `<html lang="cs">` a titulkem `Kraso & Freestyle – Tréninkový průvodce`.
5. **Vitest konfigurace (`vitest.config.ts`):**
   - Použij `environment: 'happy-dom'`, sdílený alias `@`, a flag `passWithNoTests: true` pouze pro `T01` (nebo přidej jeden triviální smoke test pro ověření runneru, případně ověř `vitest run --passWithNoTests` — pozor, lepší je v `vitest.config.ts` nastavit `passWithNoTests: true`, aby `npm run test` prošel i v `T02`).

---

## Akceptační kritéria

- [ ] `package.json` obsahuje všechny požadované závislosti a skripty (`dev`, `build`, `typecheck`, `test`).
- [ ] `tsconfig.app.json` má zapnutý `strict: true` a `noUncheckedIndexedAccess: true` a alias `@/*`.
- [ ] `vite.config.ts` registruje `@vitejs/plugin-vue` s `...templateCompilerOptions` z `@tresjs/core` a alias `@`.
- [ ] Tailwind CSS je funkční (`src/style.css` obsahuje `@tailwind base; @tailwind components; @tailwind utilities;`).
- [ ] `src/main.ts` inicializuje `createPinia()` a `router`.
- [ ] Příkazy `typecheck`, `test` i `build` projdou s kódem 0.

---

## Ověřovací příkazy

```bash
npm run typecheck
npm run test
npm run build
```
