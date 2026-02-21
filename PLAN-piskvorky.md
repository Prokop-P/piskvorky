## Plan: Piškvorky jako čistá browser aplikace (bez frameworků)

### Cíl
- Mít hru spustitelnou přímo v prohlížeči otevřením `index.html`.
- Bez frameworku, bez backendu, bez build kroku.

### Technologie
- `HTML + CSS + JavaScript` (vanilla).
- Data persistence: `localStorage`.
- Zvuk: Web Audio API.

### Souborová struktura
- `/Users/prokoppospisil/Složky/Piškovrky/index.html`
- `/Users/prokoppospisil/Složky/Piškovrky/styles.css`
- `/Users/prokoppospisil/Složky/Piškovrky/app.js`
- `/Users/prokoppospisil/Složky/Piškovrky/PLAN-piskvorky.md`

### Funkční rozsah
- Režim `Hráč vs Hráč` a `Hráč vs AI`.
- Velikost pole `3x3` a `5x5`.
- Pravidla výhry: `3 v řadě` pro 3x3, `4 v řadě` pro 5x5.
- AI obtížnosti: `easy`, `medium`, `hard`.
- Dvojjazyčné UI: `CZ/EN`.
- Zvuk zap/vyp.
- Ukládání skóre a nastavení do `localStorage`.

### Implementační poznámky
- Všechen JS je v jednom souboru `app.js` (IIFE), bez import/export.
- `index.html` používá relativní cesty (`./styles.css`, `./app.js`).
- UI je plně renderované JS kódem z interního stavu.

### Akceptace
- Otevření `index.html` v prohlížeči zobrazí a spustí hru bez dalších kroků.
- Hra funguje na desktopu i mobilu.
- Po reloadu zůstane nastavení a skóre zachované.
