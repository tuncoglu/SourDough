# Yogurt Calculator

Lives at https://yogurt.sourdoughcalculator.uk. One question: how long until the yogurt is set? Temperature and starter in, a time out, and a second time for those who like it sourer. **Guidance, not guarantee.**

Offline-first, mobile-first PWA in the same family as the bread app: Vite + React, static files with relative paths, a service worker written at build time, no backend, no accounts, no analytics. State and settings live in `localStorage` on this device. It makes no network calls of its own and never asks for your location.

The maths is `@sourdough/calc/lib/yogurtReady` (`../../packages/calc`). The phone app still runs the older `yogurtPlan`, so the two give different times. The look is `@sourdough/ui`, and settings, storage and the offline build are `@sourdough/core`. There is no npm workspace: the aliases are in `vite.config.ts` and `tsconfig.json`.

## Run

```sh
npm install
npm run dev        # dev server (the service worker is only registered in production builds)
npm test           # this app, plus the tests of packages/core and packages/ui
npm run build      # type-check + static files in dist/
npm run preview    # serve dist/ to try the PWA and offline mode
npm run icons      # regenerate public/icons (no dependencies)
```

## Layout

| Path | What |
| --- | --- |
| `src/Calculator.tsx` | The page: the answer on top, then temperature, starter, your last batch, sourness, tips, and how the estimate is made |
| `src/App.tsx` | Tabs, the clock (starter in, set, in the fridge) and saving |
| `src/state.ts` | What is remembered, its validation, and the move from the first version's form |
| `src/store.ts` | Storage keys |
| `scripts/make-icons.mjs` | The jar icon, drawn without dependencies |

## Behaviour worth knowing

- It calculates live: there is no Calculate button, so a result is never out of date.
- There are two kinds of culture, not ten: nothing was found to tell Bulgarian from Greek or skyr by their time. The milk is not asked about for the same reason.
- "It has just set" stores the hours, temperature and starter of that batch, and later estimates are scaled to it. A time that cannot be right is ignored. While the clock runs, the kind of culture and starter cannot be switched, and the page says the numbers belong to that batch, so the stored conditions are the right ones.
- A sachet uses its own figure and ignores your timed batch, which was made with live yogurt.
- The temperature field takes nearly any number on purpose. A figure it refused would leave the usual temperature in use, and a wrong time on the page.
- No time is given for a warm culture below 30 °C or above 46 °C, or a room-temperature one outside 15 to 30 °C.
- How much sourer it gets per hour is not estimated. The person types the extra hours they like.
- Sources, and what is judgement: `research/fermentation/yogurt_set_time.md`.

## Deploying

A Cloudflare Pages project with `apps/yogurt` as the root, build command `npm ci && npm run build`, output `dist`. `public/_headers` sets the cache rules. Deployed automatically to the `yogurt` project by `.github/workflows/web-apps.yml` on a push to `main`.
