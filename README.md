# JuanELG.github.io

Portfolio of Juan Leal, Unity and C# game engineer. Plain HTML, CSS and JavaScript: no framework, no build step.

| Path | What it is |
|---|---|
| `index.html` | All the content, including every game |
| `es/index.html` | Spanish page, generated; do not edit by hand |
| `i18n/es.json` | Spanish texts |
| `css/site.css` | Styles; each game's two colours are at the top |
| `js/selector.js` | Game selector: selection, keyboard and shareable links |
| `js/feel.js` | Decoration: particles, tilt and the contact character |
| `404.html` | Page for missing addresses |
| `tools/` | Scripts that write the Spanish page and the share image |
| `tests/` | Browser tests |
| `docs/decisiones.md` | Design and technical decisions, in Spanish |

## Run it

```
python3 -m http.server 8000
```

Then open http://localhost:8000.

## Change a text

Edit it in `index.html`, update its Spanish version in `i18n/es.json` and run:

```
node tools/build-es.js
```

## Test it

With Node 20 or later and Playwright installed (`npm i -g playwright && playwright install chromium`):

```
NODE_PATH=$(npm root -g) node --test
```

Game art belongs to its studios. Fonts are under the SIL Open Font License; see `fonts/`.
