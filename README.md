**Automatic online saving:** follow `CLOUD_SETUP.md` once (about 10 minutes, free).

**Start here:** `SPEC.md` describes the whole product; `HANDOFF_PROMPT.md` is a ready-to-paste brief for another AI.

# I Love Coffee · Campus cart planner

An interactive website for I Love Coffee (ILC) to plan its campus coffee cart ("Roaming Roast by ILC") at LSE.
Made by LSE MG4J2 Group 5, December 2026. All calculations match the team's financial model (v7, with the Full / Focused business model switch and the capacity plan).

**Tools:** Home · Plan the year · Quote a booking · Selling days (best opening hours) · Compare deals ·
Staff and placements · Start-up money · How it works. One outlook switch (Cautious / Expected / Optimistic) drives every tool.

## Publish it (GitHub Pages)
`index.html` is the whole site in one self-contained file (only Google Fonts loads from outside).

1. Create a public repository (suggested: an organization such as `ilovecoffeeuk` with a repository named `ilovecoffeeuk.github.io`, giving `https://ilovecoffeeuk.github.io`; or any repository, giving `https://<account>.github.io/<repository>/`).
2. Upload the contents of this folder (at minimum `index.html`) to the repository root on the `main` branch.
3. Settings → Pages → Build and deployment → Deploy from a branch → `main`, folder `/ (root)` → Save.
4. After 1–2 minutes the site is live at the address above.

## Folder structure
```
index.html                      the published site (built from src/)
src/index.template.html         page structure with {{placeholders}}
src/styles.css                  ILC brand styles (teal #164350, gold #E8CE79, Montserrat); {{LOGO_BASE64}} placeholder
src/assets/ilc-logo.png         ILC wordmark (transparent; used as a mask so it can be teal or white)
src/app.js                      the tools' screens and interactions
src/core/planner-core.js        selling-day maths (footfall × conversion, hour by hour)
src/core/site-core.js           quotes, experiences, 3-year plan, deals, staff, placements, start-up money
src/data/model.json             inputs and per-unit figures exported from the financial model (Worst / Base / Best)
src/data/mvp-footfall-and-presets.json   MVP footfall counts (LSE Library plaza) and selling-day presets
tools/build.py                  rebuilds index.html from src/
tools/refresh_data.py           regenerates src/data/*.json from the Excel model and MVP export
tools/test_numbers.js           20 checks that the site matches the financial model
reference/                      ILC_Coffee_Cart_Financial_Model_v7.xlsx and the corrected MVP export
```

## Change something
- **Wording, layout or design:** edit `src/index.template.html`, `src/styles.css` or `src/app.js`, then run `python3 tools/build.py`.
- **New data (real sales, new prices, a new model version):** update the Excel model, open and save it in Excel/LibreOffice (so formulas have values), then run
  `python3 tools/export_book.py <model.xlsx> && node tools/refresh_model.js` (the site data now comes from the workbook itself; `refresh_data.py <model.xlsx> <mvp-export.xlsx>` is only needed for new MVP footfall counts), `python3 tools/build.py` and `node tools/test_numbers.js`.
  If the model's numbers changed on purpose, the tests show the new values; update the expected values in `tools/test_numbers.js` to match the model.
- **Calculations:** change `src/core/*.js` only together with the matching sheet in the financial model, and keep `tools/test_numbers.js` passing.
- Always commit the rebuilt `index.html`; GitHub Pages serves that file.

## Key numbers (Expected outlook) the tests protect
Operating profit £8,896 / £16,157 / £24,291 (Years 1–3) · break-even 28 booked events · Standard corporate booking + mini BSL quote £1,000 (price floor £322.98) ·
selling day 11am–3pm with host fee +£178, with no help −£155 (81 coffees) · barista £19.81/h, helper £17.31/h · launch cash £4,417 (machine on loan).

## Notes
- Footfall is real (9 counted slots, 26 Nov–2 Dec 2026); conversion rates and booking volumes are estimates until the cart trades.
- Brand assets (logo, colours) come from ILC's own materials; ownership of the repository should be transferred to ILC.
- No personal data is stored; nothing a visitor changes is saved.

## The site runs the financial model itself

The page contains the whole financial model (every sheet and all 8,725 formulas, `src/data/book.json`) and runs it in the browser with the HyperFormula spreadsheet engine (`src/vendor/`, GPL-3.0 licence, see `HYPERFORMULA-LICENSE.txt`). `src/engine/adapt.js` rewrites the three Excel functions the engine lacks (AVERAGEIFS, AVERAGEIF, RANK) into exact equivalents. `src/engine/engine.js` reads and changes the model's inputs and rebuilds the site's data from live cells after every change. All 8,725 formula cells reproduce Excel's values; the only differences are display text (number formats inside sentences) and the documentation checklist.

**Changing assumptions:** every input can be edited on the **Financial model** page (Cautious, Expected and Optimistic columns; grey values are calculated by the model). The year plan, pay settings and selling-day settings are also saved into the model's inputs. Edits can be downloaded, copied and loaded again as a JSON file.

**Changing the model:** every assumption can be changed in the website on the **Financial model** page, so no spreadsheet upload is needed. Saved changes can be downloaded, copied and loaded again as a small JSON file, which is also a handy way to share a scenario.

**Changing the model's structure** (a new revenue stream, a new tab or rewritten formulas) is the only thing that needs Excel. Edit the spreadsheet, then run:

```
python3 tools/export_book.py path/to/new_model.xlsx     # writes src/data/book.json
python3 tools/refresh_data.py                           # writes the reference data used by the tests
python3 tools/build.py && node tools/test_numbers.js && node tools/test_engine.js
```

**Download the financial model (Excel):** on Model inputs (Save and load menu) or on Cash flow and statements. The site writes the current inputs and scenario into a copy of the team's workbook (`reference/ILC_Coffee_Cart_Financial_Model_v7.xlsx`, embedded in the page), keeping every sheet, formula and format; Excel recalculates it on opening. The Excel writer (JSZip, MIT licence) is bundled in `src/vendor/`.

## What is linked across the tools

- **Scenario** (Cautious / Expected / Optimistic): applies to every page. Switching scenario resets the year plan, quotes, deals and pay settings to that scenario's values from the financial model (v7).
- **Every input** (Financial model page, Staff page, Plan the year, selling-day settings) changes the financial model itself, so every page, the year plan, break-even, quotes, deals, staff costs and launch money follow it exactly as the spreadsheet would. A note in the menu counts changed assumptions, with "Reset all".
- **Your plan on Plan the year**: drives the overview and the LSE 30% supplier check on the Staff page.
- **Page-only what-ifs**: selling-day hours and assumptions, deal terms, quote options and the start-up route stay on their own page. The year plan uses the model's average hosted day, not one planner setting.
- **Safety**: `node tools/test_numbers.js` runs 33 checks against the financial model. `node tools/test_engine.js` proves the live engine rebuilds the site data exactly, and that after changing inputs (one at a time, together, and all 153 numeric inputs nudged +10%) the site's year plan equals the spreadsheet's own projection to the penny.

## Automatic checks on GitHub

`.github/workflows/check-the-numbers.yml` runs on every push and pull request: it rebuilds the site and runs both test suites (44 checks). A green tick on the repository means every number still matches the financial model; a red cross shows which check failed.
