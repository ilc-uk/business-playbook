# Hand-off prompt for another AI (copy everything below this line)

You are taking over a finished website: the **I Love Coffee campus cart planner** ("Roaming Roast"), built by LSE MG4J2 Group 5 for I Love Coffee (ILC), a London social enterprise that employs Deaf baristas. Gary Hopkins (ILC UK co-founder) is the user.

**Read `SPEC.md` first**: it describes every page, feature, design rule and calculation link. Then read `README.md` for the build, test and update steps.

## Ground rules
1. **Do not change any number or formula logic.** All figures come from the team's financial model (`reference/ILC_Coffee_Cart_Financial_Model_v5.xlsx`), which the site runs live in the browser. After any change, run:
   ```
   python3 tools/build.py && node tools/test_numbers.js && node tools/test_engine.js
   ```
   Both test suites must print "All checks passed" / "All engine checks passed" (44 checks).
2. **Edit only files in `src/`** (and `tools/` if needed), then rebuild. `index.html` is generated: never edit it by hand.
3. Keep the design system in `SPEC.md` (light by default, section colours, cards with shadows, numbered section headings, large − / + controls, British English, no emoji in the interface).
4. Respect `prefers-reduced-motion` for every animation.

## Task A: publish on GitHub Pages (if asked)
1. Create a repository (for example `ilovecoffeeuk.github.io` under an organisation `ilovecoffeeuk`, or any name).
2. Upload the whole folder, including the hidden `.github` folder.
3. Settings → Pages → Deploy from branch → `main` → `/ (root)`.
4. Open the Actions tab: "Check the numbers" must show a green tick.
5. Open the site and confirm: the opening animation shows the ILC logo; the Overview shows **£13,005** Year-1 operating profit, **18 bookings** break-even and **£4,634** money to launch (Expected scenario); "Version …" appears at the bottom of the menu.
6. Reply with the live URL and the repository URL.

## Task A2: automatic online saving (if asked)
Follow `CLOUD_SETUP.md` with the user: it needs them to create a free Supabase account, so guide them step by step.

## Task B: replicate or extend (if asked)
Follow `SPEC.md`. Reuse `src/engine/` (spreadsheet engine), `src/core/` (tested calculation cores) and the data files unchanged; rebuild pages around them.
