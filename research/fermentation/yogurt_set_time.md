# Yogurt set time: evidence and limits (2026-12-31)

What the estimate in `packages/calc/src/lib/yogurtReady.ts`, shown on the yogurt web page, rests on. The Android app still uses the older `yogurtCalculations.ts`.

**What it is.** Hours from adding the starter until the milk sets, at about pH 4.6, where casein gels. It was fitted to timed batches from papers, not checked against anyone's home yogurt. The person's own timed batch replaces the baseline as soon as there is one.

## What each input does

All baselines are for the usual dose, 30 g of yogurt a litre, which is what the page fills in.

| Input | What the model does | Status |
|---|---|---|
| Baseline, warm culture from a last batch | 5 h at 42 °C | **Fitted** to the timed batches below. Nearly all of them used commercial cultures, so applying it to a home batch is a **judgement**. |
| Temperature, 36 to 44 °C | 1.85 times longer to set for every 10 °C cooler | **Fitted**. Within 10 % of each of the five batches used in the fit. |
| Temperature, 30 to 36 °C | The same rule carried on, marked as a guess | **Extrapolated** |
| 44 to 46 °C | No faster than at 44 °C, marked as less certain | **Judgement**: growth in broth changes little from 40 to 46 °C |
| Below 30 °C or above 46 °C (warm) | No time | Upper limit from UC Davis (above 115 °F can kill the culture). Lower limit is **judgement**, on safety grounds. |
| Starter amount | Each doubling saves 10 % of the time, between 5 and 100 g a litre. Outside that the nearer end is used, and the page says so. | **Worked out**, see below |
| Dried sachet, warm | 10 h at 42 °C, likely 8 to 12 | One supplier's figure for its [Bulgarian](https://freshlyfermented.co.uk/product/organic-bulgarian-yoghurt-starter/), Greek, Russian, skyr and soya cultures at 40 to 44 °C. Not measured. (Its overview page says 6 to 12.) |
| Room-temperature culture | 24 h at 22 °C, likely 12 to 48; 15 to 30 °C only | **Judgement**. The same supplier says 8–24 h (viili), 12–24 (filmjölk, piimä), 12–48 (Caspian Sea) and 24–48 (amasi). The temperature rule is borrowed from warm cultures. |
| Own timed batch | Scales estimates for yogurt-started batches of the same kind of culture by actual ÷ estimated. Never applied to a sachet. Ignored outside 0.4 to 3 times. | Arithmetic; the limits are **judgement** |
| Likely range | −25 % to +50 % for a warm last batch, ±20 % with an own timing, the supplier's range otherwise | **Judgement** |
| Throw-away time | See Safety | **Judgement**, adapted from producers' guidance |
| Fat | Not modelled | Small, and the two studies disagree |
| Protein, milk solids | Not modelled | They may lengthen it: a trend in Dairy 2025, and the review [PMC5302305](https://pmc.ncbi.nlm.nih.gov/articles/PMC5302305) says so for milk solids. Other studies found the opposite with added whey. No size to use. |
| Pre-heating, kind of milk | Not modelled | Small or inconsistent |
| Soya | No separate figure | **Unknown** |
| How sour after more hours | Not estimated: the person types the extra hours, 48 at most | **Unknown** beyond one test-kitchen batch |

## Timed batches

| Kept at | Hours | To pH | In the fit | Source |
|---|---|---|---|---|
| 44 °C | about 4.5 | 4.6 | yes | [Dairy 2025, 6(4):41](https://ddd.uab.cat/pub/artpub/2025/319138/dairy-06-00041-v2.pdf), 1 to 3 % of a thawed commercial culture in milk |
| 36 °C | about 7 | 4.6 | yes | the same |
| 43 °C | 5 | 4.5 | yes | [FoodBalt 2014, pp. 266–270](https://llufb.llu.lv/conference/foodbalt/2014/FoodBalt_Proceedings_2014-266-270.pdf), commercial cultures, dose as their maker advises (not stated) |
| 40 °C | 6 | 4.5 | yes | the same |
| 38 °C | 7 | 4.5 | yes | the same |
| about 43 °C | about 5 | 4.6 | no | [UC Davis copy of the National Center for Home Food Preservation guide](https://ucfoodsafety.ucdavis.edu/sites/g/files/dgvnsk7366/files/inline-files/295482.pdf): one test-kitchen batch from bought yogurt, roughly 50 to 60 g a litre. The model gives about 4.3 h. The guide's general range is 4 to 7 h. |
| 37 °C | about 12 | 4.6 | no | [PMC6411250](https://pmc.ncbi.nlm.nih.gov/articles/PMC6411250), 0.04 % of a dried warm culture. The model gives about 7 h for a last batch and 14 h for a sachet. |
| 22 °C | about 27 | 4.6 | no | the same warm culture, far below the page's limit for one. Not evidence about room-temperature cultures. |

- **The slope rests on two studies.** Across its whole range each gives 1.74 and 1.96 times per 10 °C; single steps in FoodBalt give up to 2.2, but its times are whole hours, the same for three cultures, so they look rounded. Read 1.85 as "somewhere from 1.7 to 2.2". It describes time to set in these batches and is not a general growth or reaction rate. The older engine used 2.5.
- FoodBalt stopped at pH 4.5, a little past the pH 4.6 meant by "set" here.
- **The baseline is the weak point.** The 2019 culture took about 1.7 times longer at 37 °C than the fit suggests. Cultures and doses differ that much, which is why the own-batch figure matters more than any refinement of the curve.
- Published growth curves were tried and not used. In [PMC9943998](https://pmc.ncbi.nlm.nih.gov/articles/PMC9943998/), the two bacteria in broth stay within about 10 % of their fastest from 40 to 46 °C (worked out from its fitted values), while the time to set keeps falling to 44 °C.

## Milk fat
Two direct comparisons, which point in opposite directions, both small:
- From nearly no fat to 3.6 % fat took 11 min **longer** to reach pH 4.8, and coagulation started later ([2021, 10.1016/j.fbp.2020.07.020](https://doi.org/10.1016/j.fbp.2020.07.020), abstract only).
- Milk with 2.8 % fat reached pH 4.7 in 5.4 h against 5.9 h with 0.5 %, so half an hour **shorter** ([PMC12155354](https://pmc.ncbi.nlm.nih.gov/articles/PMC12155354), untreated controls at 42 °C).

Either is well inside the likely range, so the page does not ask. Fat changes how thick and creamy the yogurt is, not when it sets.

## Starter amount
- [Peng, Horne & Lucey 2009](https://doi.org/10.3168/jds.2008-1221) moved the time to pH 4.6 from 250 to 500 min at 40 °C by changing the amount of culture alone. Only the abstract was read, and it does not give the amounts, so this shows that the effect is real and not its size.
- The 10 % per doubling is an argument, not a measurement. Twice the bacteria is a head start of one doubling, which gives the logarithmic shape. The step of about half an hour at 42 °C is a round figure inside the 15 to 45 minutes that published growth rates suggest.
- The Dairy 2025 paper contradicts itself: one paragraph says more starter was faster, the next that in this study it was slower.
- Cooling of the milk by a fridge-cold starter (about 1 °C for 30 g a litre) is not counted, and neither is any delay while cold bacteria recover.

## Thickness
Not part of the time. The page's tips rest on:
- Holding milk at 85 °C for 20 to 30 min gives a large increase in firmness: review, [PMC5302305](https://pmc.ncbi.nlm.nih.gov/articles/PMC5302305). The same review says more milk solids give a firmer yogurt.
- A cooler set gives a firmer gel that loses less whey: Lee & Lucey 2004 and 2006, abstracts only.
- Not scraping a scorched pan, the double boiler, and whey separating after a long incubation: the UC Davis copy above.

## Safety
- [BC CDC guidance for producers](https://www.bccdc.ca/resource-gallery/Documents/Educational%20Materials/EH/FPS/Food/Fermented/Fermented%20Foods%20Guidance%20-%203.6%20Yogurt.pdf) discards a batch not at pH 4.6 within 2 h of the culture maker's time.
- **The page is looser than that until there is a timed batch.** It adds the 2 h to the end of the likely range: about 9.5 h for the default batch, where a literal reading would give 7. The reason is that 5 h is not a maker's figure for this starter, and a normal slow starter would be thrown away. Once the person has timed a batch, it is 2 h past their own time, or the end of the likely range if that is later.
- For room-temperature cultures it is twice the estimate, 48 h by default, the longest time the supplier gives. That is a **judgement**.
- The same guidance does not recommend that producers start from their last batch. Home suppliers do. The page says to use plain yogurt less than a week old (the supplier's figure is about 7 days) and to start again when it slows down or tastes wrong.
- No measured lower temperature limit for safety was found, so 30 °C is a cautious choice and nothing more.

## What would improve it
A few home batches with the temperature, the starter in grams, and the hour it first moved as one mass.
