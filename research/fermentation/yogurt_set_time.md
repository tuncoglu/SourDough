# Yogurt set time: evidence and limits (2026-12-31)

What the estimate in `packages/calc/src/lib/yogurtReady.ts`, shown on the yogurt web page, rests on. The Android app still uses the older `yogurtCalculations.ts`.

**What it is.** Hours from adding the starter until the milk sets, at about pH 4.6, where casein gels. It was checked against timed batches from papers, not against anyone's home yogurt. The person's own timed batch replaces the baseline as soon as there is one.

## What each input does

| Input | What the model does | Status |
|---|---|---|
| Baseline, warm culture | 5.3 h at 42 °C with 20 g of starter per litre | **Fitted** to the timed batches below |
| Temperature, 36 to 44 °C | 1.85 times longer for every 10 °C cooler | **Fitted**. Within 12 % of every timed batch in the table. |
| Temperature, 30 to 36 °C | The same rule carried on, marked as a guess | **Extrapolated** |
| 44 to 46 °C | No faster than at 44 °C | **Judgement**: growth curves are nearly flat here |
| Below 30 °C or above 46 °C (warm) | No time | Upper limit from UC Davis (above 115 °F can kill the culture). Lower limit is **judgement**, on safety grounds. |
| Starter amount | Each doubling saves 10 % of the time, between 5 and 100 g a litre | **Worked out**, see below |
| Dried sachet | 8 h at 42 °C | **Judgement**, from one supplier's 6 to 12 h |
| Room-temperature culture | 18 h at 22 °C, 15 to 30 °C only | **Judgement**: middle of one supplier's 12 to 24 h. The temperature rule is borrowed from warm cultures. |
| Own timed batch | Scales everything by actual ÷ estimated. Ignored outside 0.4 to 3 times. | Arithmetic; the limits are **judgement** |
| Likely range | −25 % to +50 %, or ±20 % with an own batch | **Judgement** |
| Throw-away time | 2 h past the end of the likely range | **Adapted** from BC CDC guidance for producers (2 h past the culture maker's time) |
| Milk type, fat, protein, pre-heating | No effect on time | Found small, or the studies disagree |
| Soya | No separate figure | **Unknown** |
| How sour after more hours | Not estimated: the person types the extra hours | **Unknown** beyond one test-kitchen batch |

## Timed batches

| Kept at | Hours | To pH | Source |
|---|---|---|---|
| 44 °C | about 4.5 | 4.6 | [Dairy 2025, 6(4):41](https://ddd.uab.cat/pub/artpub/2025/319138/dairy-06-00041-v2.pdf), 1 to 3 % starter |
| 36 °C | about 7 | 4.6 | the same |
| 43 °C | 5 | 4.5 | [FoodBalt 2014, pp. 266–270](https://llufb.llu.lv/conference/foodbalt/2014/FoodBalt_Proceedings_2014-266-270.pdf), dose as the culture maker advises |
| 40 °C | 6 | 4.5 | the same |
| 38 °C | 7 | 4.5 | the same |
| about 43 °C | about 5 | 4.6 | [UC Davis copy of the National Center for Home Food Preservation guide](https://ucfoodsafety.ucdavis.edu/sites/g/files/dgvnsk7366/files/inline-files/295482.pdf): one test-kitchen batch, starter from bought yogurt. It gives 4 to 7 h as the general range. |
| 37 °C | about 12 | 4.6 | [PMC6411250](https://pmc.ncbi.nlm.nih.gov/articles/PMC6411250), not used in the fit |
| 22 °C | about 27 | 4.6 | the same, not used in the fit |

- Within each study, 10 °C cooler took 1.72 to 1.96 times as long. The older engine used 2.5.
- The last study is about 1.7 times slower at 37 °C than the others suggest. Cultures and doses differ that much, which is why the own-batch figure matters more than any refinement of the curve.
- Published growth curves were tried and not used: they miss the timed batches in both directions. In [PMC9943998](https://pmc.ncbi.nlm.nih.gov/articles/PMC9943998/) growth in broth is nearly flat from 37 to 46 °C, while the time to set is not.

## Milk fat
Two direct comparisons, which point in opposite directions, both small:
- From nearly no fat to 3.6 % fat took 11 min **longer** to reach pH 4.8, and coagulation started later ([2021, 10.1016/j.fbp.2020.07.020](https://doi.org/10.1016/j.fbp.2020.07.020), abstract only).
- Milk with 2.8 % fat reached pH 4.7 in 5.4 h against 5.9 h with 0.5 %, so half an hour **shorter** ([PMC12155354](https://pmc.ncbi.nlm.nih.gov/articles/PMC12155354), untreated controls at 42 °C).

Either is well inside the likely range, so the page does not ask. Fat changes how thick and creamy the yogurt is, not when it sets.

## Starter amount
- [Peng, Horne & Lucey 2009](https://doi.org/10.3168/jds.2008-1221) moved the time to pH 4.6 from 250 to 500 min at 40 °C by changing the amount of culture alone. Only the abstract was read, and it does not give the amounts, so this shows that the effect is real and not its size.
- The 10 % per doubling is an argument, not a measurement. Twice the bacteria is a head start of one doubling, which gives the logarithmic shape. The step of about half an hour at 42 °C is a round figure inside the 15 to 45 minutes that published growth rates suggest.
- The Dairy 2025 paper contradicts itself on whether more starter is faster or slower.
- Cooling of the milk by a fridge-cold starter (about 1 °C for 30 g a litre) is not counted, and neither is any delay while cold bacteria recover.

## Thickness
Not part of the time. The page's tips rest on:
- Holding milk at 85 °C for 20 to 30 min gives a large increase in firmness: review, [PMC5302305](https://pmc.ncbi.nlm.nih.gov/articles/PMC5302305). The same review says more milk solids give a firmer yogurt.
- A cooler set gives a firmer gel that loses less whey: Lee & Lucey 2004 and 2006, abstracts only.
- Not scraping a scorched pan, the double boiler, and whey separating after a long incubation: the UC Davis copy above.

## Safety
[BC CDC guidance for producers](https://www.bccdc.ca/resource-gallery/Documents/Educational%20Materials/EH/FPS/Food/Fermented/Fermented%20Foods%20Guidance%20-%203.6%20Yogurt.pdf) discards a batch not at pH 4.6 within 2 h of the culture maker's time, and does not recommend starting from the last batch. Home guides do allow the last batch. No measured lower temperature limit for safety was found, so 30 °C is a cautious choice and nothing more.

## What would improve it
A few home batches with the temperature, the starter in grams, and the hour it first moved as one mass.
