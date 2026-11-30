DISCLAIMER:
This analysis is based on typical meteorological year data and should be
supplemented with local building codes, standards, and professional design expertise.
For research applications, consider consulting peer-reviewed climate studies
and local meteorological authorities for site-specific validation.

## KlimaKoIQ analysis engine

The existing Firebase-authenticated frontend is retained. `engine.js` is a shared,
dependency-free hourly EPW validation and calculation module. The quality-checked
dashboard works on static GitHub Pages without uploading files. For local frontend
and backend operation, use Node.js 20+:

```
node server.js
node --test engine.test.js
```

Open http://127.0.0.1:8080. Firebase may require localhost to be an authorized
domain. POST plain EPW text to `/api/analyze` for JSON results. This local-only
server does not store uploads and is not configured for public deployment.

The shared engine verifies a full ordered 8760/8784-hour calendar, excludes invalid
core field values, groups days by calendar date, and withholds incomplete totals.
Legacy charts and exports are enabled only for complete non-leap files with valid
core fields and hourly precipitation. The legacy classification and outdoor comfort
rules are screening approximations, not verified ASHRAE compliance or design data.

EPW reference: https://bigladdersoftware.com/epx/docs/23-1/auxiliary-programs/energyplus-weather-file-epw-data-dictionary.html

## Climate analytics charts

The quality-checked dashboard includes monthly temperature percentile box plots,
monthly hourly average profiles, solar component energy totals, hourly calendar
heatmaps and annual/monthly wind roses. Chart units can be toggled independently.
Heatmap color scaling can use the 2nd–98th percentiles without modifying the raw
values; missing samples remain blank. Wind frequencies share a valid-hour denominator
and exclude calm hours from directional bins. Empirical heating/cooling percentiles
are explicitly not certified ASHRAE design conditions. Zero recorded precipitation
is not evidence that a location received no rain; EPW precipitation coverage varies.

For numerical regression checks, run `node validate-samples.js /path/to/epw-directory`.

## Fast dashboard (2.1)

The app now starts without loading Plotly or Chart.js. Browser analysis runs in
a web worker, with a synchronous fallback if workers are unavailable. Immediate
summary cards and a native SVG temperature trend require no external chart library.
Interactive plots load on request, one selected chart group at a time. Detailed
legacy tools and reports are explicitly opened when needed, instead of generating
every engineering chart after each upload. Firebase authentication is unchanged.

## Professional workspace (2.2)

The product site and workspace have an original editorial climate-science design.
Weather-file intake uses native Blob text, ArrayBuffer and FileReader fallbacks,
with an explicit local-file recovery message and optional pasted EPW text. A
second EPW can be compared against the primary file without an upload to a server.
Supplementary sky cover and illuminance fields are validated independently of the
core fields, so missing optional data does not falsely invalidate the main analysis.

The climate briefing is deterministic and evidence-bound. Daily extremes, exposure
screening, sunshine, wind, and valid sample coverage are derived from the loaded
file. A user-defined temperature shift is sensitivity analysis, not an actual
CMIP6 scenario. Envelope conduction is a steady-state proxy, not energy simulation.
The numeric engine remains authoritative; any future model integration should be
advisory-only, consume validated aggregate evidence, and never generate calculations.

Sun paths use NOAA's general solar-position approximation at hourly interval
midpoints in local standard time. Vertical façade irradiation uses an isotropic
sky and ground-reflection screening model with fixed albedo 0.2. No shading or
anisotropic sky effects are simulated; this is not a PV or building load model.
References:
- https://www.gml.noaa.gov/grad/solcalc/solareqns.PDF
- NREL, Best Practices Handbook for the Collection and Use of Solar Resource Data,
  4th edition, equations 2-3 through 2-6 (2024).

## Full engineering workspace (2.3)

The original engineering tabs and download controls remain visible and load
automatically after a valid EPW is selected. The climate overview is integrated
inside Climate Analysis and deeper statistics inside Advanced Metrics, with no new tab.
Charts use the available page width. Legacy rainfall
totals are marked unavailable if accumulation coverage is incomplete, without
blocking the other complete core data. The all-parameter exporter reuses each
series once rather than repeatedly rebuilding arrays. An independent statistical
study adds empirical distributions, pairwise correlation, regression, RMSE,
lag-one correlation, and month/hour-adjusted associations. These descriptive
relationships do not establish causality, long-term climate trends, or IID
confidence intervals. The application is independent of any external ERP.

## Design interpretation

The dashboard and report explain measured exposure, seasonal timing, alternative comparisons and engineering implications using the shared climate study. Screening assumptions are editable; conclusions are conditional on data coverage. Weather-data and scientific-method citations remain applicable.


## Jurisdiction-aware classification

The existing ASHRAE station references and local licensed imports remain separate
from regulatory zone maps. For US weather stations, the browser requests the
DOE/PNNL-attributed county climate-zone polygon layer (edition not independently
confirmed); for California it additionally requests the public California Energy
Commission Title 24 climate-zone polygon layer. Only the station coordinates
are sent to those public GIS services, never the weather file. No unique result,
ambiguous boundaries, missing coordinates or network errors are shown explicitly.
The shared study provides the classifications to the dashboard, PDF and CSV.
Canadian NECB HDD18 results remain preliminary typical-year screening, not official
climate normals. The station is not necessarily the project address. Verify
adopted editions, local amendments and address-based classifications with the AHJ.

Sources:
- https://data.ca.gov/@california-energy-commission/california-building-climate-zones
- https://services2.arcgis.com/LYMgRMwHfrWWEg3s/ArcGIS/rest/services/IECC_Climate_Zones_Detailed/FeatureServer/0

Other national code maps and a comprehensive licensed ASHRAE station database
are not bundled. The existing permitted station imports remain available.
