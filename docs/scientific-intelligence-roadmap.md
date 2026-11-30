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
