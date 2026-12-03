# I Love Coffee · Campus cart planner

An interactive website for I Love Coffee (ILC) to plan its campus coffee cart ("Roaming Roast by ILC") at LSE.
Made by LSE MG4J2 Group 5, December 2026. All calculations match the team's financial model (v5).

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
reference/                      ILC_Coffee_Cart_Financial_Model_v5.xlsx and the corrected MVP export
```

## Change something
- **Wording, layout or design:** edit `src/index.template.html`, `src/styles.css` or `src/app.js`, then run `python3 tools/build.py`.
- **New data (real sales, new prices, a new model version):** update the Excel model, open and save it in Excel/LibreOffice (so formulas have values), then run
  `python3 tools/refresh_data.py <model.xlsx> <mvp-export.xlsx>`, `python3 tools/build.py` and `node tools/test_numbers.js`.
  If the model's numbers changed on purpose, the tests show the new values; update the expected values in `tools/test_numbers.js` to match the model.
- **Calculations:** change `src/core/*.js` only together with the matching sheet in the financial model, and keep `tools/test_numbers.js` passing.
- Always commit the rebuilt `index.html`; GitHub Pages serves that file.

## Key numbers (Expected outlook) the tests protect
Operating profit £13,005 / £19,771 / £26,836 (Years 1–3) · break-even 18 booked events · Standard corporate booking + mini BSL quote £1,000 (price floor £322.98) ·
selling day 11am–3pm with host fee +£178, with no help −£155 (81 coffees) · barista £19.81/h, helper £17.31/h · launch cash £4,417 (machine on loan).

## Notes
- Footfall is real (9 counted slots, 26 Nov–2 Dec 2026); conversion rates and booking volumes are estimates until the cart trades.
- Brand assets (logo, colours) come from ILC's own materials; ownership of the repository should be transferred to ILC.
- No personal data is stored; nothing a visitor changes is saved.
