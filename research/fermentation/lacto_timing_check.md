# Vegetable ferment timing: calculator against measurements (2026-12-31)

What the review of the ferment calculator found, for the timing rework that is still to do.
Times marked "between samples" are interpolated between the days a study sampled.

| Ferment | Measured | Calculator (days shown) |
|---|---|---|
| Shredded cabbage, 15 °C | pH 4.6 at about 4.3 d, 4.0 at about 6.7 d, 3.5 at about a month (Tlais 2022, PMC9430578; between samples) | 19.4 |
| Kimchi, 20 °C | pH 4.43 on day 2, 3.83 on day 10 (Kim 2020, PMC7465714) | 3.8 |
| Kimchi, 10 °C | about pH 4.2 in 7 to 10 d (PMC7465714, PMC10926072) | 35 |
| Kimchi, 5 °C | about pH 4.2 in 20 d (PMC7465714) | no date |
| Carrot, 19 °C | pH 3.8 in about 40 h, acid still rising at 4 weeks (Valence 2025, doi 10.24072/pcjournal.553) | 8.6 |
| Beetroot slices, 25 °C | pH 5.05 on day 2, 4.2 on day 4, so 4.6 at about 3 d (PMC10453225; between samples) | 3.0 |
| Beetroot, 15 °C | pH 4.65 on day 6, 4.11 on day 14 (same study) | 11.1 |
| Whole cucumbers, 21 to 24 °C | 3 to 4 weeks to ferment fully (NCHFP guidance) | 7 |

No measured time to a pH was found for salted fruit or onion, and none for whole garlic cloves.

## What follows from it

- The pH falls well before much acid has built up, so "low enough to be safe" and "tastes sour"
  are two different times. One curve with one end point cannot give both.
- The temperature curve is that of *L. plantarum* alone. It is about right for full sourness and
  far too slow for the first souring in the cold, which *Leuconostoc* does.
- The per-vegetable speed factors are not supported by these measurements.

## Changed on 2026-12-31

- No text gives a safe day any more. The old tip said beetroot at 25 °C was safe by day 1 to 2.
  Safety is a measured pH of 4.6 or lower all through. The 4.2 aim for paper strips is this
  project's own margin, not an official figure.
- The "tastes ready around pH 4.7" line for cool rooms is gone: it came from kimchi and is above 4.6.
- No schedule for a jar that is too cold or too warm.
- A forecast above 34 °C was turned into the cool temperature with the same speed (40 °C read as
  21.7 °C, 45 °C as "too cold"). Fixed.

## Still to do

1. Two separate dates: when to start testing, and when it should taste sour.
2. Refit the timing: an early stage that works in the cold, groups graded by evidence, wide
   ranges, and tests against the table above. The fridge "stall" rule contradicts the 5 °C kimchi row.
3. Show the salt both as a share of the brine and of the whole jar.
4. Own jars: record the pH reading and the "tastes sour" day separately.
