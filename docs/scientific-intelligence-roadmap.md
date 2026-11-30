# Scientific intelligence — staged implementation
## Delivered in this branch
Local AR(1) least-squares fits with chronological holdout and matched previous-hour/day baselines for nine qualified weather variables; temperature-shift exposure sensitivity; conditional equipment options in Advanced Metrics, PDF and CSV. No external calls, model downloads, training telemetry, extra database operations or billing.
## Source review and remaining development
Use original implementations of scientific methods, not textbook text, illustrations, licensed tables or code. Confirm editions and chapters before claiming exact provenance.
- Climate/time series: Pruscha, Statistical Analysis of Climate Series (2013), chapters 2 and 4: seasonal components, serial dependence and forward-only prediction. Extend to rolling-origin validation, harmonic seasonality, ARIMA and multivariate models using genuine chronological observations; compare to persistence and seasonal baselines.
- Woodward et al., Time Series for Data Science; Time Series Analysis; Forecast Time Series notes: lag selection, residual diagnostics, model comparison and calibration.
- Bayesian Statistical Methods and Applied Stochastic Modelling: probabilistic models, transition matrices and block-resampled uncertainty, with calibrated out-of-sample intervals. Do not infer climate return periods or forecast future years from TMY.
- All of Statistics: regularization, cross-validation, robust statistics, PCA, clustering and inference; avoid treating hourly observations as independent. Validate on held-out stations and climate groups. 
- Principles of HVAC, Analysis and Design of HVAC Systems, ASHRAE Commercial Guide and Energy Consumption: component/system screening, sensible and latent loads, pressure-aware psychrometrics, equipment curves, load duration and energy models. Exact equipment selection needs building load, schedules, design weather, utilities, manufacturer curves, refrigerant and local code.
- ASHRAE Natural Ventilation Guide (2021): wind and stack driven ventilation, air quality and moisture constraints; require geometry for flow estimates.
- Fundamentals of Water Systems and Design/Control of Central Chilled-Water Plants: pump head, plant staging, chilled-water reset, tower approach, water-side economizer, part-load performance; require flow, load and equipment data.
- Building Operation, Maintenance and Management: sequencing, maintenance, controls and verification.
- Physical Geography, Climate Change, Global Climate Change: A Primer, and Impact of Climate Change on Water Resources: climate context, heat and moisture, water availability, hazards and adaptation. Use official multiyear climate and hazard datasets for forecasts and risks.
## Gates
1. Review complete relevant chapters and cite source/method/assumptions; implement all applicable EPW fields and coverage checks, including qualified precipitation, sky and radiation, visibility and illuminance; do not treat circular wind direction as a linear variable.
2. Add robust feature extraction, cross-variable and compound-event analysis, model benchmarks and held-out station tests. No shared learning or uploads by default. For opt-in shared learning define consent, data minimization, deduplication, quotas and versioned model releases first.
3. Add optional browser LLM with capability and memory checks, explicit model download, evidence IDs and deterministic fallback. Never permit generated numerical values or fabricated citations.
4. Add genuine historical time-series forecasting, weather-source provenance and calibrated uncertainty only when chronological input is available; long-term climate scenarios require appropriate ensemble data.
5. Expand equipment alternatives and load duration, plant/coil/heat-pump performance, LCC and energy comparison with project data. Do not report catalog selection or annual savings from weather alone.
6. Improve existing chart groups, dashboard and paginated scientific report, maintain units and CSV consistency; add browser and PDF visual tests.
7. Preserve static hosting, Firebase auth, original tabs and all exports. No paid services, no new shared storage until explicitly approved.

## Second increment — advanced science
- Local lagged regression and small trained neural network use 60/20/20 chronological model selection and testing against hourly and daily persistence; report matched sample count, RMSE and descriptive residual spread. Calendar features are not a future projection.
- Beta(1,1) posterior mean for hourly event persistence; dependent observations and typical-year month joins limit interpretation.
- Complete-case standardized PCA (first component) and three-group k-means for coincident temperature, humidity ratio and irradiation. No climate zone inference.
- 200 reproducible within-month seven-day block resamples quantify conditional thermal exposure variability, not multiyear confidence.
- Separate user-confirmed actual daily CSV supports experimental one-day forecast with persistence, seven-day mean and AR(1), model selection and empirical residual range.
- Optional browser Prompt API selects existing evidence IDs only, with keyword fallback and no cloud calls. User-triggered download may be required on compatible browsers. See https://developer.chrome.com/docs/ai/prompt-api .
- Voluntary JSON research export only; no automatic shared learning or Firebase writes. Shared model training requires deployed and tested consent, access control, quotas, dataset licensing and independent validation.
- Expanded conditional equipment options in dashboard, PDF and CSV. Actual load, equipment curves, geometry, tariffs and project input remain required for sizing and life-cycle optimization.
- Remaining: complete chapter-by-chapter literature review; genuine multiyear climate projection integration, advanced SARIMA and probabilistic calibration, comprehensive all-field multivariate analysis, equipment performance curve import and optimization, cross-user learning infrastructure. No copyrighted source text included.

## Reference ingestion register — 40 identified source items, November 30, 2026
The following register identifies the 20 newly supplied documents and 20 earlier library matches. It is a review queue and traceability record, NOT evidence of complete textbook training. Duplicate upload copies are not separate books. The precise title/edition of filename-only entries must be confirmed. No book text, tables, figures or proprietary sequences are included in the public repository. Original algorithms use general engineering principles. Standards and design guides require adopted-edition and project applicability checks. Sources with only title or table-of-contents review remain pending.

| Source | Application / review scope | Status |
|---|---|---|
| Hensen & Lamberts, Building Performance Simulation for Design and Operation (2011) | Ch. 3 weather provenance, typical vs design/actual year; load and indoor/environment simulation | Relevant weather excerpts reviewed; rest pending |
| Vallero & Brasier, Sustainable Design (2008) | Multi-objective sustainability and environmental boundaries | Identified; detailed review pending |
| Porteous & MacGregor, Solar Architecture in Cool Climates (2005) | Solar orientation, thermal mass, overheating | Targeted search/contents; further review pending |
| de Brito & Gomes, Building Thermal Envelope (2020) | Glazing, envelope heat and moisture; article-specific attribution | Identified; detailed review pending |
| ASHRAE Smart Grid Application Guide (2020) | Grid interaction, storage and demand response; actual tariffs and loads required | Identified; detailed review pending |
| ASHRAE Guideline 36-2021 | §3.1.4, §3.1.6.3, §5.16.12, §5.18.4/11: reset, economizer and freeze safeguards | Relevant excerpts reviewed; conditional reset checks implemented, not a G36 compliant sequence generator |
| Finkelstein, Avoiding 101 Serious HVAC System Design Mistakes (2009) | Equipment and control failure checks | Targeted search; detailed review pending |
| Pita, Air Conditioning Principles and Systems, 4th ed. (2002) | Loads, equipment, psychrometrics | Identified; supplied text is short/incomplete relative to full book |
| Honeywell Engineering Manual of Automatic Control (1997) | Control loops, sequences and sensor validation | Identified; detailed review pending |
| Grimm & Rosaler, HVAC Systems and Components Handbook, 2nd ed. (1998) | Component application and performance | Identified; detailed review pending |
| Khazaii, Advanced Decision Making for HVAC Engineers (2016) | Multi-criteria decisions and sensitivity | Targeted search; detailed review pending |
| VA HVAC Design Manual (2017, revised 2023) | Healthcare-specific design criteria and redundancy, not universal mandates | Identified; detailed review pending |
| Angel, HVAC Design Sourcebook (2012) | System application and plant design | Targeted search; detailed review pending |
| NSW/AIRAH HVAC Optimisation Guide (2015) | Opportunity 8: CHW, HHW, condenser water reset, fan/pump interactions | Relevant excerpts reviewed; conditional cooling/heating reset and heat rejection implemented |
| Hensley (ed.), Cooling Tower Fundamentals, 2nd ed. (2009) | I-E, I-H, V-K: range, approach, wet bulb, freeze protection, free cooling | Relevant heat rejection/approach excerpts reviewed; coincident DB/WB checks implemented |
| BSEEP Active Design (2013) | Tropical active systems and efficiency | Identified; detailed review pending |
| BSEEP Passive Design (2013) | Solar gain, shading, orientation and tropical enclosure | Targeted search; detailed review pending |
| Medved et al., Sustainable Technologies for Nearly Zero Energy Buildings (2019) | Renewable and passive systems, energy balance | Identified; detailed review pending |
| Nikolaou et al., Managing Indoor Environments and Energy in Buildings with Integrated Intelligent Systems (2015) | Intelligent controls, indoor conditions and energy | Identified; detailed review pending |
| Beausoleil-Morrison, Fundamentals of Building Performance Simulation | Ch. 8: weather boundary conditions and typical/actual weather limitations | Relevant excerpts reviewed; constrain weather-only findings |
| Principles of Heating, Ventilating, and Air Conditioning (ASHRAE, 2013) | Ch. 11–19; heat rejection, equipment family, psychrometric application | Relevant condenser excerpts and contents reviewed; rest pending |
| Fundamentals of Building Operation, Maintenance and Management | Maintenance and operation | Library match; detailed review pending |
| Exploring Physical Geography, 2nd ed. | Physical climatology | Library match; detailed review pending |
| ASHRAE D-90450 Commercial Guide (filename) | Commercial building design | Library match; detailed review pending |
| Climate Change (451212965 filename) | Climate projections, appropriate historical records | Library match; detailed review pending |
| Energy-comsumtion-Ashare (420513431 filename) | Energy calculation assumptions | Library match; detailed review pending |
| Impact of Climate Change on Water Resources | Water constraints, external data requirements | Library match; detailed review pending |
| Pilkey & Pilkey, Global Climate Change: A Primer (2011) | Climate context and limits | Library match; detailed review pending |
| Pruscha, Statistical Analysis of Climate Series (2013) | Serial dependence, chronology, benchmarks | Prior relevant excerpts reviewed; local tests implemented |
| Woodward et al., Time Series for Data Science | Forecasting, model validation | Library match; detailed review pending |
| Bayesian Statistical Methods (481953540 filename) | Prior/posterior and uncertainty calibration | Library match; detailed review pending |
| Time Series Analysis Book (617233930 filename) | Forecasting, autocorrelation and seasonal models | Library match; detailed review pending |
| Forecast Time Series notes (351232818 filename) | Benchmarking and forecast evaluation | Library match; detailed review pending |
| Applied Stochastic Modelling, 2nd ed. | Event persistence and stochastic models | Library match; detailed review pending |
| Fundamentals of Design and Control of Central Chilled-Water Plants (364932262 filename) | Plant integration, chilled-water and condenser reset | Targeted search; detailed review pending |
| ASHRAE Fundamentals of Water Systems (397188772 filename) | Hydronics, pump and system curves | Library match; detailed review pending |
| ASHRAE Design Guide for Natural Ventilation (2021) | Moisture interlocks, night purge, ambient conditions vs indoor surfaces | Relevant excerpts reviewed; radiant/moisture and night-purge conditions implemented |
| Analysis and Design of Heating, Ventilating and Air Conditioning Systems (464503235 filename) | System selection, component design | Library match; detailed review pending |
| principles (387343122 filename) | Title and applicability not yet confirmed | Library match; detailed review pending |
| All of Statistics | Probability, statistical inference and model evaluation | Library match; detailed review pending |

### Integrated equipment and controls release
One ranked equipment-screen function is authoritative for dashboard/PDF/CSV. Combined cooling fraction = (sensible cooling + latent removal)/(sensible heating + sensible cooling + latent removal). Heating fraction is complementary. Thresholds are editable screening assumptions, not book-prescribed criteria. Reject recommendations requiring incomplete data. Cold-climate capacity requires material heating dominance and low-ambient hours; in cooling-led climates ordinary seasonal heating is secondary. Direct evaporative cooling requires complete paired psychrometrics and qualifying supply moisture/temperature. Indirect pre-cooling is distinguished from standalone supply. Heat rejection screening uses the median coincident dry/wet-bulb depression and separate warm-hour P95 DB/WB, not a fabricated design coincidence. Reset recommendations count qualified cooling/moisture hours using the pressure-aware indoor reference humidity ratio; outdoor weather alone cannot authorize a setpoint. Radiant cooling needs measured indoor dew point and actual surface temperature. Heating reset uses P95 temperature lift, not a prescribed supply-water schedule. Night purge requires qualified warm-day/night-hour evidence. These are conditional candidate strategies, not equipment sizing, manufacturer performance, certified savings or complete standards sequences. Standalone AI, local-learning storage, research contribution and extra-file upload controls were removed from the normal workspace per user feedback.

## Integrated engineering decision framework — reference review increment
The product ranks opportunities for engineering investigation, not a list of allowed equipment. ASHRAE 90.1 baseline rules and adopted-code checks are separate from proposed-system design exploration. A climate-only ranking cannot prove the optimal building system. Scores are screening priorities, not measured efficiency, probability, or lifecycle performance. Unhighlighted systems are not prohibited.
### Reviewed excerpts / implemented connections
- ASHRAE Principles of Heating, Ventilating, and Air Conditioning (2013), §11.13 and ch. 13–19: plant alternatives, dry/evaporative/hybrid heat rejection, heat recovery, water treatment and equipment dependencies. Reviewed sections and contents; not all chapters.
- Cooling Tower Fundamentals (SPX, 2009), I-D/E and free-cooling discussion: coincident wet-bulb/dry-bulb evidence, tower approach and separated heat exchanger; no assumed water availability or net plant savings.
- HVAC Optimisation Guide (NSW, 2015), temperature reset: total plant/fan/pump power, latent limits and manufacturer operating constraints. No generic energy saving percentage encoded.
- ASHRAE Guideline 36-2021 §§3.1.4, 3.1.6, 5.16 and 5.18: demand feedback, economizer limits, freeze protection, commissioning; principles applied, not a complete or certified sequence.
- ASHRAE Natural Ventilation Guide (2021), pp. 317–318 and night-purge discussion: indoor dew point and cold-surface interlocks, controlled night cooling and building-specific verification.
- ASHRAE Smart Grid Application Guide (2020), §4.6 and storage discussion: conditional peak shifting with load/tariff constraints.
- HVAC Systems and Components Handbook (1998), heat-recovery chiller discussion: reversible plant and recovery options require independent coincident thermal loads.
- BSEEP Active Design (2013), ch. 1: sensible/latent distinction; tropical humidity control. Passive Design guide, Solar Architecture in Cool Climates and Building Thermal Envelope: source excerpts reviewed for climate-dependent glazing/shading and passive design; detailed assembly modelling remains project-specific.
- Hensen & Lamberts (2011), ch. 3, and Beausoleil-Morrison (2020), ch. 8: TMY for representative annual exposure; design robustness and actual savings need appropriate extreme/design/actual data.
- Sustainable Technologies for Nearly Zero Energy Buildings (2019): primary-energy and system performance context; no net-zero claim from weather.
- Honeywell Engineering Manual of Automatic Control (1997): outdoor/return-air economizer comparison, control constraints.
- Managing Indoor Environments and Energy in Buildings with Integrated Intelligent Systems (2015): integrated envelope, HVAC, renewable, controls and comfort trade-offs.
- Pita (2002), VA HVAC Design Manual (2023), HVAC Design Sourcebook, Avoiding 101 Serious HVAC System Design Mistakes, Advanced Decision Making for HVAC Engineers, Sustainable Design: relevant source inventory and/or excerpts; detailed implementation audit outstanding. VA-specific criteria must not be applied universally.
### New quantitative method
Compute normalized outdoor-air cooling component per hour from dry-bulb, pressure-dependent indoor reference humidity ratio, and sensible/latent contributions. Divide exposure in qualified equipment screening windows by total cooling exposure. This is coincidence, not savings. Direct and indirect evaporative screens are distinct, as are air-side and water-side economizers. Storage screening uses daily P95/mean and EPW hour-ending afternoon share with explicit exploratory thresholds. Conditional desiccant, heat-recovery plant, ground-source and absorption options do not assert missing regeneration heat, building-load coincidence, geology, water, capacity or utility data.
### Review status
This is a staged synthesis of the earlier collection and 20 newly supplied sources. It does not constitute full ingestion, model training, full chapter-by-chapter extraction, or implementation of every formula in the 40-book collection. Track future methods by source/section, equations and units, required inputs, applicability and exclusion tests, independent benchmarks and report provenance. Do not commit source books or copied protected content. The browser remains local-first; detached assistant, research, and learning panels were removed from normal workflow.

### Local multi-model engineering review (experimental)
The scientific engine, literature-derived applicability rules and numerical validation remain the authoritative automatic path for every device. A single browser-local preference in the existing account area authorizes model downloads; no separate AI assistant or analysis tab. The default is the engineering engine, because downloading multiple GB of weights without consent is inappropriate. After approval, the model review starts automatically on qualified analyses; no per-file AI activation.
- Advanced: Qwen3.5 9B (fallback 4B), then Phi-4 Mini (fallback Gemma 4 E2B). Standard: Qwen3.5 4B (fallback 2B), then Gemma 4 E2B (fallback Phi-4 Mini). Lightweight: Qwen3.5 0.8B, one model, no independent agreement claim.
- WebLLM 0.2.89 is pinned for the experimental module-worker runtime. Model IDs are checked against its actual supported registry; WebGPU and shader-f16 are required. Models run sequentially, unloading before the next. Slow/data-saver connections skip review; timeout/failure leaves scientific analysis intact.
- Only compact validated equipment evidence is supplied to the local inference runtime; no raw EPW, account ID, station or personal metadata. Model weight/runtime downloads use third-party distribution hosts, not remote inference. Review JSON must reference known equipment IDs and enumerated verification categories. Two distinct model outputs must agree on an item/category before a consensus priority is shown; the displayed verification text is from the deterministic engine, not unconstrained model output. Agreement is not proof of engineering correctness. No generated numbers, equipment candidates, sources or changes to rankings are accepted.
- This is a constrained technical review layer, not a trained 40-book LLM. Complete source review and a local engineering evaluation corpus are still required to rank model quality. No claim that any candidate is the best without benchmark data. Confirm dependency provenance/integrity, model licenses, download/storage requirements, real browser and mobile behavior before broad release. Model review currently appears in the existing dashboard brief; PDF/CSV remain reproducible deterministic outputs and do not wait for language model inference.
