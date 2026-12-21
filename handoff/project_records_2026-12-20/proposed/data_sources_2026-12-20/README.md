# Data sources Austin named on 20 Dec 2026 (UTC; 19 Dec evening ET)

Status: notes, not a proposal to change a tool. Read live 20 Dec in the built-in browser. The container's proxy refuses linc.osbm.nc.gov; the browser reaches it.

## WZDx (Austin, 01:37 UTC: "Make sure you acknowledge and note the WZDx API spec")
Full note: `proposed/truck_clearance_2026-12-20/README.md`, section "WZDx"; ways-of-working rule 28.
- Feed: `https://www.drivenc.gov/api/wzdx`, listed on `https://www.drivenc.gov/developers/doc` (read). It answers HTTP 400 "Invalid Key" without a DriveNC developer key (run).
- Spec: USDOT Work Zone Data Exchange, current version 4.2, `github.com/usdot-jpo-ode/wzdx` (read). It has work zone and detour road events, restrictions with a type, value and unit, lane closures and mileposts.
- Applied (L116): the workbench 1.9.12, incident log and detour-planner skill 20a truck answers say temporary work zone limits are not read.

## LINC (Austin, 01:48 UTC: "linc.osbm.nc.gov/api (301) → linc.osbm.nc.gov/api/explore/v2.1/swagger.json (200)")
- What it is (read): Log Into North Carolina, from the NC Office of State Budget and Management. It runs on Opendatasoft's Explore API v2.1. Only GET is supported, it needs no key, queries use ODSQL, and `records` is capped while `exports` (csv, parquet, json and others) is not.
- Paths (read from the swagger): `/catalog/datasets`, `/catalog/datasets/{id}/records`, `/exports/{format}`, `/facets`, `/attachments`, plus catalog exports.
- Catalog (run): 117 datasets, mostly county or state statistics by year. The transportation ones are:
  - `nc-transportation-linc`: 79,300 rows by county and year, 1985 to 2024. Its variables include traffic accidents, fatalities, persons injured, alcohol-related and speed-related accidents, pedestrian, bicyclist and motorcyclist injuries and fatalities, school bus accidents, paved, unpaved, primary and secondary highway mileage, registrations and vehicles inspected. Counties are given by FIPS code in `geo_id` (e.g. 37121 Mitchell).
  - `vehicle-registration`: monthly county counts by fuel type (gas, diesel, electric, hybrid, plug-in hybrid), from 2023.
  - `acs-means-of-transportation-to-work`, `census-transportation-linc`, `state-comparisons-transportation`.
- What it can and cannot do (inferred): it has no road, RouteID, milepost or location below the county, so it cannot place, route or check a detour. It could give county context in a report, such as a county's yearly crash count or its secondary-road mileage. No tool uses it now, and nothing in the apps has been changed for it.
