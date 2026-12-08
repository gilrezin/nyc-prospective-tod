# 700,000 Units: Finding NYC's Missing Housing using Transit-Oriented Development

**View the project: https://gilrezin.github.io/nyc-prospective-tod/website/**

A prospective analysis of rail-based transit-oriented development (TOD) across New York City, by Gil Rezin. Created for MUSA 5500: Geospatial Data Science in Python at the University of Pennsylvania.

## Intent

New York City needs roughly 700,000 new homes over the next decade, about double its current pace of construction. Bills in the New York State legislature have proposed upzoning the land within a half mile of every rail station. This project asks:

> Can high-density transit-oriented development along existing transit corridors address New York City's housing shortage?

To answer it, the analysis:

1. **Draws a walkshed around every rail station.** A 15-minute walking isochrone along the street network is built for every NYC Subway, Staten Island Railway, LIRR, Metro-North and PATH station inside the city (493 walksheds).
2. **Removes land that cannot be built on.** Water, parks, cemeteries, places of worship, universities, hospitals and street right-of-way are carved out. Historic districts are kept at a reduced density.
3. **Applies height limits near airports.** Flight obstruction surfaces around LaGuardia, JFK and Floyd Bennett Field cap building heights, and the shortfall is re-spread to other walksheds.
4. **Converts the housing need into added density and building height** on the remaining developable land.
5. **Projects the effect on subway ridership.** A spatial lag regression of station ridership on the population and jobs in each walkshed estimates how many riders the new residents would add.
6. **Visualizes the result** as a scrolling story map and a 3D dashboard of every building in the city.

The headline finding: spread over the buildings already standing on developable land near stations, 700,000 homes come to only *eight extra feet* on the typical walkshed, which is less than one story. The model projects a rise in subway ridership of about 14 per cent.

The original project proposal is located in [proposal.md](proposal.md).

## How to use

### View the results online

- **Story map:** https://gilrezin.github.io/nyc-prospective-tod/website/

  Scroll through the chapters, or open the menu in the corner to jump to one. Chapters with a pop-out button show the figure and the Python code behind that step.

- **3D dashboard:** https://gilrezin.github.io/nyc-prospective-tod/website/dashboard/

  Every building in NYC is extruded to its real height. Use the **Upzoning** switch to add the extra height each building would need, click a walkshed outline or any building inside one to see its new homes, residents and riders, and toggle the layers for stations, airport surfaces, historic districts, non-zoneable land and parks. The dashboard loads about 54 MB of building data, so allow a moment for it to appear.

### View the site locally

The site is static and needs no build step. Clone the repository and open `website/index.html` in a browser, or serve the folder:

```bash
git clone https://github.com/gilrezin/nyc-prospective-tod.git
cd nyc-prospective-tod
python -m http.server 8000
# then open http://localhost:8000/website/
```

An internet connection is needed for the basemap tiles and the JavaScript libraries, which load from CDNs.

### Re-run the analysis

The full analysis is in [nyc-tod.ipynb](nyc-tod.ipynb). The notebook is saved with its outputs, so it can be read on GitHub without running it.

To run it yourself:

1. Create a Python environment with the packages the notebook imports:

   ```bash
   pip install geopandas osmnx pandana pygris libpysal esda spreg scikit-learn scipy shapely pandas numpy matplotlib requests python-dotenv pyarrow jupyter
   ```

   `pandana` is often easier to install from conda-forge.

2. Get a free [Census API key](https://api.census.gov/data/key_signup.html) and put it in a `.env` file in the repository root:

   ```
   CENSUS_API_KEY=your_key_here
   ```

3. Open the notebook from the repository root and run the cells in order.

Notes on running the notebook:

- **Most data is downloaded for you.** The notebook fetches its inputs from NYC OpenData, NY OpenData, OpenStreetMap and the Census, and caches each one as a `.parquet` file in `data/`. The first run is slow and frequently fails: it downloads the city's pedestrian network and about 1.08 million building footprints. Allow reruns to account for network errors when downloading this much data, particularly with the Overpass API.
- **Four inputs cannot be rebuilt by the notebook** and are included in [data/](data/) (see the table below).
- **The notebook writes the dashboard to a `dashboard/` folder in the repository root**, with the buildings in a single `buildings.js` file. The published copy in `website/dashboard/` was moved there afterwards and has the building data split into `buildings.0.js` and `buildings.1.js`. A fresh run does not update the published site on its own.

## Repository structure

```
nyc-prospective-tod/
├── nyc-tod.ipynb        The full analysis, Steps 1 to 6
├── proposal.md          Original project proposal
├── data/                Inputs the notebook cannot download for itself
└── website/             The published site (GitHub Pages)
    ├── index.html       Story map page
    ├── app.js           Story map logic (MapLibre GL + Scrollama)
    ├── config.js        Chapter text, map views, figures and code excerpts
    ├── style.css
    ├── data/data.js     Map layers as GeoJSON (walksheds, stations, parks, ...)
    ├── images/          Figures from the notebook and photographs (see credits.txt)
    └── dashboard/       3D building dashboard (MapLibre GL + deck.gl)
        ├── index.html
        ├── data.js      Map layers and summary figures
        └── buildings.0.js, buildings.1.js   All building footprints as binary arrays
```

### Files in `data/`

| File | Contents |
|---|---|
| `2025_mta_subway_annual_ridership.csv` | MTA 2025 annual ridership per subway station complex |
| `rac.csv` | LEHD LODES Residence Area Characteristics: employed residents by home census block |
| `wac.csv` | LEHD LODES Workplace Area Characteristics: jobs by work census block |
| `nyc_runways.geojson` | Runway centerlines used to build the airport approach surfaces |

### Notebook steps

| Step | What it does |
|---|---|
| 1 | Downloads stations, streets, parks, historic districts and reserved land uses |
| 2 | Builds the pedestrian network and the 15-minute walksheds with `osmnx` and `pandana` |
| 3 | Carves out non-zoneable land and computes the density needed for 700,000 units |
| 4 | Adds airport height limits and historic districts, and converts density to building height |
| 5 | Fits the ridership model and projects ridership after the upzoning |
| 6 | Computes per-building added height and writes the dashboard |

A table of every modelling assumption is at the end of the notebook.

## Data sources

- [NYC OpenData](https://opendata.cityofnewyork.us/): street centerlines, PATH stations, parks, historic districts, borough boundaries, building footprints
- [NY OpenData](https://data.ny.gov/): MTA subway and regional rail stations, MTA hourly subway ridership
- [OpenStreetMap](https://www.openstreetmap.org/): pedestrian network, cemeteries, places of worship, universities, hospitals
- [US Census Bureau](https://www.census.gov/): TIGER/Line census blocks, 2020 Decennial population, ACS 2023 household size, LEHD LODES jobs
- MTA: 2025 annual subway ridership

Photo credits are listed in [website/images/credits.txt](website/images/credits.txt).
