# Bread Calculator

Lives at https://bread.sourdoughcalculator.uk. It answers one question: with these ingredients in this kitchen, how long after mixing until the dough is ready to shape? **Guidance, not guarantee.**

Same family as the yogurt, lacto-ferment and pasta apps: Vite + React PWA, static files with relative paths, a service worker written at build time, no backend, no accounts, no analytics. The last dough and the settings live in `localStorage`. The only network call is the optional local weather (Open-Meteo), once the person has turned it on.

The page's rules are `@sourdough/calc/lib/readyTime`, on top of the same rise estimate the Expo app runs (`lib/lazyPlan`, `lib/calculations`). The look is `@sourdough/ui`; settings, storage and the offline build are `@sourdough/core`. There is no npm workspace.

## Run

```sh
npm install
npm run dev
npm test           # this app, plus the tests of packages/core and packages/ui
npm run build      # type-check + static files in dist/
npm run preview
npm run icons
```

## Screens

| Tab | What |
| --- | --- |
| Calculator | The answer, kept in view at the top; then the inputs: room temperature, flour (up to three), water (weight, temperature, hardness), starter (grams, cold or active, and what it is made of), salt, oil and butter; then the dough's true totals, what is driving the time, and how the estimate is made |
| More | A Settings row (water hardness, theme, units, reset), the four Sourdough Calculators, and the About, Privacy and Source links |

## Behaviour worth knowing

- Live: no Calculate button. The last dough is remembered.
- Amounts are typed in grams. The starter is described once, in grams of flour and water, whatever flour the loaf uses; its flour and water count in the totals. Butter counts as 16 % water.
- "Likely between" is a quarter either side of the estimate: a judgement, not a measurement.
- "What is driving the time" recalculates with one thing at a time put back to a plain loaf (`REFERENCE` in `readyTime.ts`). The lines do not add up to the total.
- Water hardness, oil and butter do not change the time, and the page says so: no usable measurements were found. Sources and limits: `research/fermentation/bread_rise_model.md`.
- The room temperature is what the person types; else, once they have tapped "Use my local weather", the average outdoor temperature for the next 24 hours; else 22 °C. The page says which. The weather is read again when the page is opened or looked at and the last reading is over three hours old, and never while a typed temperature is in use. Offline, a stored forecast serves for two days. (Owner's decision, 31 December 2026: the kitchen is usually unheated.)
- "I've just mixed it" fixes the clock, so the answer becomes a time of day that survives closing the app. A mix time older than three days is dropped.
- The first version (to December 2026) had a starter log, saved loaves, a ready-by planner and step-by-step instructions. Its loaf is converted to grams on first opening (`fromV1`). Its log and saved loaves are no longer shown, and stay in the browser until a reset.

## Deploying

A Cloudflare Pages project with `apps/bread` as the root, build command `npm ci && npm run build`, output `dist`. Deployed automatically to the `bread` project by `.github/workflows/web-apps.yml` on a push to `main`.
