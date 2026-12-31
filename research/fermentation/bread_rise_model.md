# Bread rise model: evidence and limits (2026-12-31)

What the rise estimate in `packages/calc/src/lib/calculations.ts` rests on.

**What it is.** A pace index: a chosen 4 h, scaled up or down for the dough in front of you. It is not a measured rise model, and nothing here was checked against a home sourdough loaf. "Ready to shape" is a matter of how the dough feels and holds gas, and the model does not calculate that. The dough decides, not the clock.

**The 4 h** applies to a white-flour dough held at 26 °C, with 70 % hydration, 2 % salt, and starter weighing 20 % of the flour. Percentages are of all the flour, the starter's included. So the page's default loaf (500 g flour, 350 g water, 100 g starter at 100 %, 10 g salt) counts as 18.2 % starter, 72.7 % hydration and 1.8 % salt.

## What each input does

| Input | What the model does | Status |
|---|---|---|
| Baseline | 4 h under the conditions above | **Judgement** |
| Dough temperature | Mean of two growth curves, a sourdough yeast (fastest 27 °C) and a sourdough bacterium (32 °C), set to 1 at 26 °C. Fastest at 28.6 °C. | Curves **measured** in broth. Their use for rise, and the plain mean, are **judgement**. |
| Warming to the room | Closes 63 % of the gap to room temperature in 2 h per 1 kg, scaled by the cube root of the weight | **Worked out** from heat capacity and surface, not measured. Shape and cover change it. |
| Salt | Gas = 1 − 0.021 × (salt %)² of an unsalted dough, then divided by its value at 2 %. Pace: 1.09 at 0 %, 1.04 at 1.5 %, 1 at 2 %, 0.89 at 3 %. | **Fitted** to measured gas from baker's yeast at 0, 1.5 and 3 %. The 2 % value is interpolated. |
| Starter amount | Pace follows the square root of the amount from 20 % up, and is proportional to it below 10 % | **Judgement**, set to match one pizzeria's dough. A large effect: with the default loaf at 22 °C, 50 g of starter gives 12 h, 100 g 6.5 h and 200 g 5 h. |
| Hydration | (hydration / 70) to the power 0.6 | **Judgement** |
| Flour | A factor per flour (rye, wholemeal and spelt faster than white) | **Judgement**, not kinetics |
| Starter age | A triangle: best at 6 h after feeding, 0.65 after a day | **Judgement**. Phone app only; the web page does not use it. |
| Shaping to baking | 0.6 of the rise time | **Judgement**. Practice runs from about 0.25 to 1. |
| Oil, butter | No direct effect on pace. Butter's water (16 %) counts as hydration, and the weight slows warming. | **Unknown** above a few tenths of a percent |
| Water hardness | No effect | **Unknown**: no controlled measurement found |
| Stiff or liquid starter | Its flour and water count. No difference in its own pace. | **Unknown** |

There is also a floor of 2 h divided by the starter-amount pace (that pace taken as at least 0.5), so between about 1 and 4 h. It rarely matters.

## Temperature
Source: Gänzle, Ehmann & Hammes 1998, *Appl. Environ. Microbiol.* 64:2616, Table 2 ([PMC106434](https://pmc.ncbi.nlm.nih.gov/articles/PMC106434)).

- They measured growth rate in broth, for one yeast (*C. milleri*) and the bacterium *L. sanfranciscensis*. That is not gas and not rise. Acid, salt and alcohol also change growth in a real dough, and the model leaves those out. The authors themselves ask for validation in dough.
- Below 26 °C the paper found that yeast and bacterium respond to temperature in the same way, so how the two are averaged matters little there. Above it, the choice matters a lot.
- `b` and `c` are from the paper's model 1a, which used a maximum of 36 °C for the yeast. The code's 35.9 °C is the model 1b estimate. The difference is negligible.
- **Hot end (above about 34 °C): do not trust the times.** Past 35.9 °C the yeast term is zero and only the bacterium is left, so the pace falls to 0.50 at 36 °C, 0.28 at 38 °C and 0.05 at 40 °C. The long but finite times that gives (14 h at 38 °C, 83 h at 40 °C) come from the formula, not from evidence.
- At 41 °C neither curve grows, so the model gives no time. That means "no growth in this model", not "no dough rises at 41 °C": baker's yeast tolerates more heat than *C. milleri*.
- **Cold end (below about 10 °C): rough.** The authors call model 1a a poor estimate near the minimum temperature. Their model 1b puts the yeast's minimum at 8 °C and the bacterium's at 3 °C. The model's 4 °C pace is 5 % of its 22 °C pace. The starter model's fridge factor (6 %) is a separate hard-coded number and does not confirm it.
- Between 20 and 26 °C the pace rises 1.88 times, against 1.73 times for the ×2.5 per 10 °C rule it replaced. Being close to an old rule of thumb is not validation.

## Salt
Two studies, both with baker's yeast. Salt is given here as % of flour.

| Study | Salt | Total gas | Gas kept in the dough |
|---|---|---|---|
| Carcea et al. 2020, *Foods* 9(7):952 ([PMC7404662](https://pmc.ncbi.nlm.nih.gov/articles/PMC7404662)), two flours, 3 h | 1.5 % | −2 %, −4 % | +2 %, −2 % |
| | 3 % | −16 %, −22 % | −8 %, −14 % |
| Belz et al. 2017, *Foods* 6:66 ([PMC5575641](https://pmc.ncbi.nlm.nih.gov/articles/PMC5575641)), 30 °C | 1.72 % | −29 % | −7 % |
| | 2.87 % | −56 % | −34 % |

- The model uses Carcea's **total** gas. Salt also helps dough hold gas, so the effect on the rise itself is probably smaller than the model says.
- Belz's salt levels are printed as % of the dough (1.04 and 1.73 %); its Table 1 gives the flour percentages used above. An earlier version of this note read 1.73 % as a flour percentage and concluded that unsalted dough would rise more than twice as fast. That was wrong. At 2.87 % salt, bread volume per gram fell 19 %.
- The two studies still disagree on size. Belz's methods section says the gas test ran 90 min, its table says 3 h, and its water was adjusted with the salt.
- Neither used sourdough. In broth, salt holds back *L. sanfranciscensis* far more than *C. milleri* (Gänzle 1998), so a sourdough may respond differently.

## Fat
Mousia et al. 2007 saw no significant effect of fat on when gas retention is lost, but only up to 0.2 % fat. More than that is unknown, not zero. The old 8 % and 15 % slowdowns had no source and were removed.

## Not modelled
Gas retention, gluten strength, acidity, over-proofing, a lag before the starter gets going, heat from mixing, and the dough's centre warming later than its edge. Very salty, very fatty and gluten-free doughs are the furthest from the evidence.

## Known faults in the code
- A dough mixed at 41 °C or more gets no time even when the room would soon cool it.
- A cool dough in a room at 41 °C or more usually gets no time either, even though it would rise for a while first.
- The 36 to 41 °C times described above.

## Would settle the most
1. Logged real loaves: room, water and dough temperature, weights, time to ready.
2. A thermometer in a rising dough, for the 2 h warming figure.
3. The same dough with different amounts of starter. It is the largest effect here with no measurement behind it.
4. The same dough at 0, 1.5, 2 and 3 % salt.
