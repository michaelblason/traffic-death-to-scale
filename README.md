# Traffic Deaths, Shown to Scale

Each icon is one person who died in the United States in 2024. Scroll right to
go from a single death up to all motor-vehicle crash deaths, one full-height
column of people at a time.

A static site — plain HTML, CSS, and canvas, no build step and no dependencies.

## Data

All counts are 2024, from federal sources:

- Motor vehicle, pedestrian, bicyclist, motorcyclist, and large-truck deaths —
  [NHTSA FARS](https://www.nhtsa.gov/research-data/fatality-analysis-reporting-system-fars),
  standardized by [IIHS Fatality Facts](https://www.iihs.org/research-areas/fatality-statistics/detail/yearly-snapshot)
- Railroad deaths — [FRA safety data](https://safetydata.fra.dot.gov/OfficeofSafety/), compiled by [BTS](https://www.bts.gov/)
- Public transit deaths — [FTA National Transit Database](https://www.transit.dot.gov/ntd), compiled by [BTS](https://www.bts.gov/)
- Tornado deaths — [NOAA Storm Prediction Center](https://www.spc.noaa.gov/wcm/)
- Homicides — [CDC NCHS / NVSS](https://www.cdc.gov/nchs/nvss/index.htm) provisional counts

## Run locally

Any static server works:

```sh
python3 -m http.server 8000
```

Then open <http://localhost:8000>.

## Deploy

Hosted with Firebase Hosting (project `traffic-death-to-scale`):

```sh
firebase deploy --only hosting
```
