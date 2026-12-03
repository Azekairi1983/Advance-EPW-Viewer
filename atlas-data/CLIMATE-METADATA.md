# Homepage climate metadata
Coordinates are the default; the existing station snapshot loads without engineering metadata. The first non-coordinate selection loads the reviewed sidecar once per page in a display worker. No engineering calculations or weather downloads run in the browser. Exact archive path joins, newest known period first; no cross-period mixing. Missing data stays missing.

Version 1 records: archive, HTTPS source, elevation (m), hdd (hddBaseC:18), cdd (cddBaseC:10), heating and cooling (designBasis:published-99-1), cz with zoneSystem:ASHRAE HOF and four-digit zoneEdition. Additional backend-computed fields: standardPressure kPa, standardDensity kg/m³, designRange °C, maxDaylight/minDaylight geometric hours. Cooling design psychrometric values require verified same-station DDY annual 1% DB and coincident MWB, DDY pressure, matching dry bulb, ddySource and psychrometricBasis: DDY annual cooling 1% DB / coincident MWB / DDY pressure. These are design states, not annual means.

Only publish provider-approved data. The private importer retains raw fields, fingerprints source content and caches calculations. Public records omit raw source material. Provider permission and real source coverage must be verified before publication. Empty records are intentionally unavailable; no placeholders. Beams are screen-space presentation with fixed capped scales. Mobile timing and visual accessibility require device verification.


## Factual display activation
Version 2 manifest binds six compact data shards to the SHA-256 of the exact existing station snapshot. The public payload contains elevation, published HDD18/CDD10 and independently calculated reference pressure, density and geometric daylight; no raw KML, design conditions, zone classifications or DDY tables. Data source: Climate.OneBuilding.org, Lawrie and Crawley; https://climate.onebuilding.org/sources/default.html. Source-specific reuse permission remains unresolved for restricted design data. Metadata is fetched once on first climate selection, not on initial coordinates load. A mismatched snapshot or missing shard fails closed.

## Independent NOAA observed hot-weather layers
NOAA NCEI Global Hourly ISD, 2024, https://registry.opendata.aws/noaa-isd/. First bounded batch: 120 attempted stations, 46 qualified. Matched six-digit USAF identifier and coordinates within 2 km. Deduplicated UTC hours, quality flags 1/5, at least 5,000 coincident hours and 250 per month. Representative coincident observation: median dew point among hottest 1% of valid hourly observations. Not an EPW typical-year statistic or ASHRAE/DDY design value. Original observations and source hashes retained privately. Derived numeric display values only are published with snapshot identity, actual coverage, and source year. Missing stations are not estimated. No weather downloads or engineering calculations occur in the public browser.

## NASA POWER fallback (2024)

The compact globe catalogue uses the NASA POWER MERRA-2 hourly UTC archive for
2024. Each Atlas coordinate is matched to its nearest native 0.5° × 0.625°
grid cell. Cells shared by multiple locations are processed once. Shards contain
only Atlas row IDs and two tuples of derived values. The manifest pins the Atlas
snapshot and checksums each shard.

Temperature statistics use hourly dry bulb and require at least 6,500 valid hours.
The six psychrometric values use the median-dew-point hour among the hottest 1%
of coincident valid hours, with at least 5,000 coincident hours. Both groups
require at least 250 qualifying hours in every month. The public worker uses
NOAA station values first and fills missing groups with NASA grid estimates.
These globe values describe 2024 only. The Atlas's 75% gate applies to each
indicator after combining sources.
