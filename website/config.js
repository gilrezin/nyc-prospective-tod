// Story configuration, in the spirit of the Mapbox Storytelling template (config.js + chapters).
// The map runs on MapLibre GL with a CARTO basemap, so no access token is needed. To use a Mapbox style
// instead, set accessToken and point `style` at a mapbox:// style (app.js passes the token through).
const config = {
  accessToken: "",
  style: "https://basemaps.cartocdn.com/gl/positron-nolabels-gl-style/style.json",
  title: "700,000 Units",
  subtitle: "Finding NYC's Missing Housing using Transit-Oriented Development",
  byline: "Gil Rezin · MUSA 5500, University of Pennsylvania · December 8, 2026",
  // data layers added from data/data.js (TOD_DATA); each chapter sets their opacity
  layers: ["walksheds", "stations", "parks", "reserved", "historic", "airport", "ridership"],

  chapters: [
    {
      id: "cover",
      navTitle: "Title",
      bullet: ["", "paper"],
      alignment: "full",
      background: "images/hero_nyc_night.jpg",
      location: { center: [-73.95, 40.72], zoom: 10.3, pitch: 0, bearing: 0 },
      layers: {},
    },
    {
      id: "problem",
      navTitle: "The problem",
      bullet: ["1", "red"],
      alignment: "center",
      background: "images/subway-elevated.jpg",
      location: { center: [-73.96, 40.77], zoom: 12.5, pitch: 45, bearing: -20 },
      layers: {},
      text: [
        "New York City needs about 700,000 new homes over the next decade, roughly double its current pace of construction. In 2025, the city completed about 38,700 homes, the most in a single year since 1965 — and still not nearly enough.",
        "The zoning code outside Manhattan keeps most of the city at low to medium density. Yet the city's greatest asset is already built: 493 rail stations across the five boroughs, with underused land around nearly all of them. Could transit-oriented development alone close the gap?",
      ],
    },
    {
      id: "walksheds",
      navTitle: "A 15-minute walk from every station",
      bullet: ["2", "red"],
      alignment: "left",
      location: { center: [-73.93, 40.70], zoom: 10.2, pitch: 0, bearing: 0 },
      layers: { walksheds: 0.45, stations: 1 },
      text: [
        "Following the guidance of State Assembly Bill A05137, I examined all land within a half-mile of each station. To add granularity, every station gets an isochrone: the land actually reachable in a 15-minute walk along the street network at two miles an hour, with the blocks between reached streets filled in.",
        "Stops in the same subway complex are merged, which leaves 493 walksheds. Together they cover 112.7 square miles, 37 per cent of the city's land, including all of Manhattan.",
      ],
      popout: {
        title: "Isochrones with pandana",
        figure: "images/fig_walksheds.png",
        caption: "Fifteen-minute walking isochrones around every rail station, coloured by system (notebook, Step 2).",
        // optional: paragraphs shown under the caption, in the same body style as the chapter card
        text: [
          "The walking network comes from OpenStreetMap via osmnx: 374,391 nodes and 581,288 edges, 17,460 miles of footway, sidewalk and street. Each station snaps to its nearest node and the pandana library returns every node within 2,640 feet of network distance from every valid station.",
          "A circle of the same radius would cover 503 acres; the median isochrone covers 337, because rivers, rail yards and long blocks get in the way. The 200-foot buffer around reached edges fills in the block interiors.",
          "it's worth noting that NYC actually has two separate walking networks: Staten Island and the other 4 boroughs. This is because the only road link from Staten Island to the rest of NYC, the Verrazano-Narrows bridge, has no pedestrian pathway. To fix this, osmnx's retain_all=True parameter is utilized."
        ],
        code: `WALK_SPEED_MPH = 2.0
TRIP_MINUTES = 15
WALK_RADIUS_FT = WALK_SPEED_MPH * 5280 / 60 * TRIP_MINUTES   # 2,640 ft network distance
EDGE_BUFFER_FT = 200       # ~half a short NYC block face

net = pdna.Network(walk_nodes.geometry.x, walk_nodes.geometry.y,
                   walk_edges["u"], walk_edges["v"], walk_edges[["length_ft"]], twoway=True)
net.precompute(WALK_RADIUS_FT + 1)
stn["node_id"] = net.get_node_ids(stn.geometry.x, stn.geometry.y).values
reach = net.nodes_in_range(stn["node_id"].unique(), WALK_RADIUS_FT)

edge_buf = walk_edges.geometry.buffer(EDGE_BUFFER_FT)
iso_polys = {}
for node_id, grp in reach.groupby("source"):
    reached = np.append(grp["destination"].to_numpy(), node_id)
    mask = np.isin(u, reached) & np.isin(v, reached)
    iso_polys[node_id] = fill_holes(edge_buf[mask].union_all())`,
      },
    },
    {
      id: "carve",
      navTitle: "Non-Zoneable Land",
      bullet: ["3", "red"],
      alignment: "right",
      location: { center: [-73.962, 40.661], zoom: 13.6, pitch: 0, bearing: 0 },
      layers: { walksheds: 0.35, parks: 0.85, reserved: 0.85, stations: 1 },
      text: [
        "Housing cannot go in a park, a cemetery, a hospital, nor built on the streets themselves. All of these are cut out of every walkshed, using the streets at their mapped width.",
        "What remains is 41,187 developable acres. Dividing 700,000 homes by that land gives 17 homes per acre, or about 27,000 more people per square mile: This seems like a lot, until you see what it means across all applicable buildings.",
      ],
      popout: {
        title: "Carving out non-zoneable land",
        figure: "images/fig_carve_prospect_park.png",
        caption: "Prospect Park station before and after the carve-out. Blue is developable; lilac is developable but inside a historic district.",
        text: [
          "Parks, cemeteries, places of worship, universities and hospitals come from NYC Open Data and OpenStreetMap, 4,240 polygons in all. Streets are buffered to their mapped right-of-way width using the \"streetwidt\" variable in NYCOpenData's street network dataset, with 60 feet assumed where the width is missing.",
          "Land inside a historic district is kept separate rather than removed, since the Landmarks Preservation Commission reviews rather than forbids new construction there.",
        ],
        code: `def carve(geom, layer, sidx):
    # geom minus every polygon in layer that touches it
    idx = sidx.query(geom, predicate="intersects")
    return geom if len(idx) == 0 else geom.difference(layer.geometry.iloc[idx].union_all())


for key, geom in zip(walksheds["station_key"], walksheds.geometry):
    dev = carve(geom, removal, removal_sidx)              # minus parks, reserved land, streets
    hist = keep(dev, historic_sp, historic_sidx)          # developable land inside historic districts
    rows.append((key, "developable", dev.difference(hist)))
    rows.append((key, "historic", hist))

crude_units_per_acre = HOUSING_SHORTAGE_UNITS / total_dev_acres     # 700,000 / 41,187 = 17.0`,
      },
    },
    {
      id: "airports",
      navTitle: "Flight obstruction zones",
      bullet: ["4", "green"],
      alignment: "right",
      location: { center: [-73.83, 40.72], zoom: 11.2, pitch: 40, bearing: -25 },
      layers: { walksheds: 0.25, airport: 0.55, stations: 1 },
      text: [
        "Near LaGuardia, JFK and the closed Floyd Bennett Field, the FAA and the zoning resolution cap building heights: a 150 ft surface around each airfield, a cone rising outward, and low trapezoids off the end of every runway.",
        "182 of the 493 walksheds fall under one of these surfaces; the lowest limit is 69 ft at Howard Beach. At 700,000 homes the plan stays below every cap, so none of them actually binds.",
      ],
      popout: {
        title: "The most restrictive surface over a walkshed",
        figure: "images/fig_airports.png",
        caption: "Walksheds under the airport height districts, shaded by their height limit (notebook, Step 4a).",
        text: [
          "Airport obstruction zone restrictions were obtained from these two NYC zoning codes:",
          "https://zr.planning.nyc.gov/article-vi/chapter-1#61-30",
          "https://zr.planning.nyc.gov/article-vi/chapter-1/61-41",
          "where each code specifies runway approach path and circling geometry, creating these geometric shapes that extend outward from LaGuardia Airport, JFK Airport, and the (now unused) Floyd Bennett Field. Note that Newark Airport does not apply as it is in neighboring Newark, New Jersey, as are its runway and circling areas.",
          "The code also specifies a minimum floor for building heights such that buildings directly directly under the runway's path can still be built at a single-story height. However, this restriction was never encountered in my testing despite its implementation.",
          "The runway dataset was similarly not available on NYC Open Data; in QGIS, I had to manually specify edge points for every applicable runway in the city."
        ],
        code: `def airport_height_limit(geom):
    best = (np.inf, None, None)
    # circling district: the limit only depends on the distance to the nearest runway
    for name, spec in AIRPORTS.items():
        d = geom.distance(runway_union[name])
        if d >= spec["conical_ft"]:
            continue
        limit = HORIZONTAL_SURFACE_FT + max(0.0, d - spec["horiz_ft"]) / CONICAL_SLOPE
        if limit < best[0]:
            best = (limit, name, "circling")
    # approach district: the plane rises with distance along the runway axis
    for i in approach_sidx.query(geom, predicate="intersects"):
        limit = approach_limit(geom, approach.iloc[i])
        if limit is not None and limit < best[0]:
            best = (limit, approach.iloc[i].airport, "approach")
    if np.isfinite(best[0]) and best[0] < MIN_HEIGHT_FT:
        best = (MIN_HEIGHT_FT, best[1], "30 ft minimum")
    return best`,
      },
    },
    {
      id: "historic",
      navTitle: "Historic districts",
      bullet: ["5", "green"],
      alignment: "right",
      location: { center: [-73.995, 40.735], zoom: 13.2, pitch: 0, bearing: 0 },
      layers: { walksheds: 0.25, historic: 0.4, stations: 1 },
      text: [
        "In the Landmarks Preservation Commission's 141 historic districts every new building needs the commission's approval. Growth there will be slower and smaller, so developable land inside a district counts at a quarter of the density of the rest of its walkshed.",
        "236 walksheds touch a district, affecting 41,689 acres of TOD land. With that weight the required added density settles at 16.8 homes per acre.",
      ],
      popout: {
        title: "A 25 per cent density weight",
        figure: "images/map_historic.png",
        caption: "Historic districts and the share of each walkshed's developable land they cover.",
        text: [
          "Historic District boundaries were obtained from NYC Open Data. This variable's impact is crude: we don't know the actual decisions that each Landmark Preservation Commission might make, but they tend to restrict development and increase costs to developers to preserve an area's character. As such, I believed that they would likely reject most new development, while scaling down the rest, leaving 25% of proposed units intact.",
          "A walkshed that has any part of its polygon intersecting a historical zone gets flagged as such. However, the development penalty only applies to land that the historical zones intersect with to give the most accurate answer possible in the final calculations."
        ],
        code: `HISTORIC_WEIGHT = 0.25     # historic-district land counts at 25% of the density of the rest of the walkshed
walksheds["eff_acres"] = walksheds["dev_acres"] + HISTORIC_WEIGHT * walksheds["hist_acres"]
total_eff_acres = total_dev_acres + HISTORIC_WEIGHT * total_hist_acres
units_per_acre = HOUSING_SHORTAGE_UNITS / total_eff_acres          # 16.8 units / acre`,
      },
    },
    {
      id: "model",
      navTitle: "A ridership model",
      bullet: ["6", "green"],
      alignment: "left",
      background: "images/fig_model_3d.png",
      location: { center: [-73.98, 40.75], zoom: 11.5, pitch: 0, bearing: 0 },
      layers: {},
      text: [
        "How would 700,000 homes change the subway? A spatial lag regression model explains each station's annual ridership by the population and jobs within its walkshed, plus the ridership of its eight nearest neighbors, since walksheds overlap and riders spill between stations along a line.",
        "Fitted in log-transformations on 426 subway and Staten Island Railway complexes, the model explains 62 per cent of the variation: a 10 per cent rise in a walkshed's population lifts its ridership by about 3 per cent directly, and 6 per cent once the spillovers settle.",
      ],
      popout: {
        title: "Spatial lag model (spreg.ML_Lag)",
        figure: "images/fig_model_3d.png",
        caption: "Station complexes at their walkshed's population, jobs and 2025 ridership, with the model's long-run plane (notebook, Step 5c).",
        text: [
          "Data used in this model was obtained from the US Census Bureau, with population statistics from the American Community Survey (ACS) and employment data from LEHD Origin-Destination Employment Statistics (LODES).",
          "Ridership data was obtained from the MTA. The Staten Island Railway does not have annual ridership metrics per station. To account for this, the weekly per-station ridership that is available is extrapolated to create an annual statistic. Other rail systems, such as PATH, the Long Island Railroad, and Metro-North, lack any per-station statistics and were thus excluded from this model.",
          "Because of the ridership variance across the whole system (100k to 60M yearly) and because of heteroskedasticity present in the OLS residuals, all variables are log-transformed.",
          "Both spatial lag, spatial error, and traditional OLS regression methods were compared for performance, with spatial lag returning the best model performance. This is likely due to nearby stations serving similar riders from overlapping walksheds.",
          "This model is far from perfect, with an R² of 0.62. The residuals likely arise from spillover effects in unaccounted variables, such as major transportation hubs and transfers from other subway or rail lines, plus station anomalies such as sports stadiums and airports located far from areas of high employment or population."
        ],
        code: `KNN_K = 8
w = weights.KNN.from_array(np.c_[train["station_x"], train["station_y"]], k=KNN_K, silence_warnings=True)
w.transform = "r"                              # row-standardised: W y = mean ridership of the 8 nearest stations

X_log, y_log = np.log1p(train[FEATURES].to_numpy(float)), np.log(train[["annual_ridership"]].to_numpy(float))
lag_log = spreg.ML_Lag(y_log, X_log, w=w, method="ord", name_x=log_names, name_y="log ridership")

b0, b_pop, b_jobs = lag_log.betas[:3].ravel()
rho = float(lag_log.rho)
# log(ridership) = 2.05 + 0.298 log(population) + 0.197 log(jobs) + 0.518 W log(ridership);  pseudo-R2 = 0.617`,
      },
    },
    {
      id: "projection",
      navTitle: "Half a million more riders",
      bullet: ["7", "purple"],
      alignment: "left",
      location: { center: [-73.93, 40.70], zoom: 10.2, pitch: 0, bearing: 0 },
      layers: { ridership: 0.8, stations: 0.6 },
      text: [
        "Each walkshed's new homes become new residents, and the model turns that into ridership: a 14 per cent rise across the subway, about 507,000 extra riders a day, once the spillovers between neighboring stations are counted.",
        "The largest absolute gains land at the Midtown interchanges; the largest percentage gains are at the quiet outer stations in the Rockaways, eastern Queens, the north Bronx and Staten Island.",
      ],
      popout: {
        title: "Projecting ridership after the upzoning",
        figure: "images/map_ridership_change.png",
        caption: "Projected change in annual ridership by walkshed (notebook, Step 5d).",
        text: [
          "With a trained model, we run predictions on future ridership assuming the total increase of 700,000 units is spread evenly across all the TOD-applicable land, before accounting for aforementioned land restrictions. However, spread across a half-mile radius translates to only 8 feet of extra height across all residential buildings in the TOD area.",
          "This is a change of approximately 1.76 million more people. Accounting for spatial spillovers, the model estimates an annual ridership total of 1.48 billion riders, an increase of 14.3%.",
          "Because some areas have a lot less population density, their relative increase translates to significantly higher ridership in less dense neighborhoods compared to already high-density ones. However, the biggest overall increases in ridership were from Midtown Manhattan due to the highest increase in population overall - higher apartment buildings result in more units than higher duplexes!"
        ],
        code: `walksheds["change_in_population"] = walksheds["new_units"] * walksheds["hh_size"]
walksheds["new_population"] = walksheds["population"] + walksheds["change_in_population"]

d_logpop = np.log1p(new_population) - np.log1p(population)
direct = b_pop * d_logpop                                               # own growth only
total = spsolve((sps.identity(w.n) - rho * w.sparse).tocsc(), direct)  # plus spillovers through the lag
walksheds.loc[sub, "ridership_change"] = walksheds.loc[sub, "annual_ridership"] * (np.exp(total) - 1)
walksheds["ridership_change_pct"] = 100 * walksheds["ridership_change"] / walksheds["annual_ridership"]
# subway ridership: 1,297 M -> 1,482 M a year (+14.3%, about 507 k extra riders a day)`,
      },
    },
    {
      id: "close",
      navTitle: "Single story more would fix it",
      bullet: ["A", "blue"],
      alignment: "center",
      location: { center: [-73.97, 40.73], zoom: 11.6, pitch: 55, bearing: 20 },
      layers: { walksheds: 0.3, stations: 1 },
      text: [
        "Spread over the buildings that already stand on the developable land, 700,000 homes come to about eight extra feet on the typical walkshed: less than one story. The land is there, the airspace is there, and the subway is there.",
        "The question that remains is not geographic but rather political. Is New York City ready to build?",
      ],
      links: [
        { label: "Explore every building in 3D", href: "dashboard/index.html" },
        { label: "Notebook on GitHub", href: "https://github.com/gilrezin/nyc-prospective-tod" },
      ],
      popout: {
        title: "Height added to existing buildings",
        figure: "images/map_added_height.png",
        caption: "Height the upzoning adds to the existing buildings of each walkshed (notebook, Step 6a).",
        code: `added_gsf = walksheds["change_in_population"] / walksheds["hh_size"] * UNIT_GSF        # = new_units x 1,000 sq ft
walksheds["added_height_ft"] = (added_gsf / walksheds["eff_footprint_sqft"] * FLOOR_HEIGHT_FT).fillna(0)
walksheds["added_floors"] = walksheds["added_height_ft"] / FLOOR_HEIGHT_FT
# median walkshed: 8 ft (0.7 floors); max 67 ft at Mets-Willets Point`,
      },
    },
  ],
};
