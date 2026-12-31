# Bread rise model: evidence and limits (2026-12-31)

What the rise estimate in `packages/calc/src/lib/calculations.ts` rests on. It is an estimate: nothing here was measured on a home sourdough loaf.

| Input | What the model does | Basis |
|---|---|---|
| Dough temperature | Mean of the measured growth curves of a sourdough yeast (fastest 27 °C, none at 36 °C) and a sourdough bacterium (32 °C, 41 °C), set to 1 at 26 °C. Peak 28.6 °C, no rise at 41 °C. | Gänzle, Ehmann & Hammes 1998, *Appl. Environ. Microbiol.* 64:2616, Table 2, model 1a ([PMC106434](https://pmc.ncbi.nlm.nih.gov/articles/PMC106434)) |
| Warming to the room | Dough closes 63 % of the gap to room temperature in 2 h per 1 kg, scaled by the cube root of its weight. | Worked out from heat capacity and surface. **Not measured.** |
| Salt | Gas falls by 0.021 × (salt %)², relative to a 2 % dough. | Carcea et al. 2020, *Foods* 9(7):952 ([PMC7404662](https://pmc.ncbi.nlm.nih.gov/articles/PMC7404662)): total gas 1518 / 1487 / 1272 mL and 1584 / 1519 / 1242 mL at 0 / 1.5 / 3 % salt |
| Oil, butter | Weight, and butter's water (16 %), count. No effect on time. | No usable figure found. Mousia et al. 2007 saw no significant effect on when gas retention is lost, but only up to 0.2 % fat. |
| Water hardness | No effect on time. | No controlled measurement found; baking guides disagree on the direction. |
| Stiff or liquid starter | Its flour and water count. No difference in its own pace. | No usable figure found. |

## Limits
- Growth is used as a stand-in for gas and rise. The plain mean of the two curves is a judgement. A starter whose yeast is *Saccharomyces* copes better with heat than the *C. milleri* measured.
- The paper says its curve is poor near the minimum temperature, so below about 10 °C the times are rough. At 4 °C it gives 5 % of the 22 °C pace; the starter model uses 6 %.
- Salt was measured with baker's yeast over 3 h. Belz et al. 2017 ([PMC5575641](https://pmc.ncbi.nlm.nih.gov/articles/PMC5575641)) found a much larger drop (-56 % at 1.73 %), which would make unsalted dough rise more than twice as fast. Not used, because it disagrees with Carcea and with a 9 % drop at 1.5 % quoted by [Cargill](https://www.cargill.com/salt-in-perspective/salt-in-bread-dough).
- Fat above a few percent is unknown, not zero. The old 8 % and 15 % slowdowns had no source and were removed.
- The 4 h at 26 °C baseline, the starter-amount and hydration exponents, the flour factors and the 2 h floor were not reviewed.

## Would settle the most
A thermometer in a rising dough (the 2 h warming figure), and logged real loaves (room, water and dough temperature, weights, time to ready).
