# WoHiAt · World Historic Atlas

Double-click a point on the globe to centre it and zoom in 2×. City names fade in between 4× and 5×. City markers stay selectable at every zoom level.

Open **index.html** in a browser with WebGL 2. Everything loads locally, including the maps. No API key, server or build step is required. For static hosting, serve the repository root.

![The globe at 100 CE with Roman and Parthian territory](preview.jpg)

## Share a view

Choose **Share view** next to Search. A hosted copy offers a link. The local file offers a portable code that leaves out your file path. Paste a code or link into **Share view** on another copy and choose **Open view**. This restores the epoch, date, time scale, centre, zoom, layers and selected biography or campaign. The view uses the receiving copy’s data. It does not include edits or a historical data revision.

## Capture the current view

Click the camera to copy a PNG with the heads-up display (HUD). The adjacent arrow offers clipboard and download actions, each with or without the HUD. Map labels, people and rivers follow the current layer settings. The HUD includes the timeline and any open detail card. If the browser denies clipboard access, the same PNG is available to download. Each capture plays a short local shutter sound. Opening the menu stays silent. The PNG is created at the display canvas resolution even if the browser blocks audio.

## Physical map

The default map is a layered SVG. **Terrain** starts off. Enable it to add relief to plain land, sea and lakes. **Satellite** switches to the photographic alternative. The **Borders** switch controls political colours, control zones and outlines independently of **Terrain** and **Satellite**. Geological reconstructions older than 100,000 BP use the separate plate model.

The SVG is embedded as text in `data/atlas.js` for offline use. On camera changes, vectors.js projects SVG rings with D3 Geo and draws them at viewport resolution using Canvas Path2D. WebGL samples these layers in screen coordinates. Zooming preserves sharp edges up to the detail of the source. Terrain includes elevation bands, deserts, tundra and glacier outlines. These are modern physical references, not reconstructed past environments. Small landforms and shallow boundaries are generalized.

To regenerate, run `scripts/atlas.py` with Python, shapely, Pillow, numpy and contourpy from the folder containing the zoom 4 Mapzen tiles described below. Save the [Natural Earth 10m land](https://raw.githubusercontent.com/nvkelso/natural-earth-vector/master/geojson/ne_10m_land.geojson) file as land.json, and the [Natural Earth GeoJSON](https://github.com/nvkelso/natural-earth-vector/tree/master/geojson) ne_50m_lakes, ne_50m_glaciated_areas and ne_50m_geography_regions_polys files as lakes.json, glaciated_areas.json and geography_regions_polys.json. Natural Earth data is public domain. The terrain contours use [Mapzen elevation tiles](https://registry.opendata.aws/terrain-tiles/) with [these credits](data/terrain-credits.md).

The 1945 Events layer includes Hiroshima and [Nagasaki](https://nagasakipeace.jp/ruins.html). The 2 km circles show the approximate locations for orientation only. They do not model damage or exposure.

## Rivers

**Rivers** toggles a blue SVG layer above territories and below markers and labels in the Human Epoch. Courses are modern references throughout that epoch. The viewer samples linked river courses once and shares their immutable coordinates with both banks. Other rivers use splines fitted to visible points. Turning off Rivers hides only the blue stroke.

`data/river-borders.js` defines named reaches by their river and endpoint coordinates, plus dated links to polygon rings. Each bank can traverse a reach in either direction. A leading minus sign reverses it. A `keep` pair retains the indicated span of the original ring. For a paired group, all banks must match the source frame and be eligible for a precise border. Independent or disputed claims retain their own geometry. The viewer compiles these records before projection. It performs no nearest-river search while panning.

The linked sections cover the Rhine and the Danube from the 1945 reference map and the Rio Grande from the 1994 reference map. These dates describe atlas coverage. The modern courses are visual approximations and do not reconstruct earlier channels, treaty lines, or the ownership of river islands. See the Danube commission’s descriptions of the [Iron Gate](https://www.icpdr.org/sites/default/files/nodes/documents/icpdr_facts_figures.pdf#page=7) and [Timok–Silistra reaches](https://www.icpdr.org/sites/default/files/SOCIO-ECONOMIC_ANALYSIS-SUMMARY_REPORT.pdf#page=22) and the [International Boundary and Water Commission](https://www.ibwc.gov/about-us/) for the Rio Grande.

The 100 rivers are ranked by summed mapped length in [Natural Earth 1:10m rivers and lake centerlines](https://www.naturalearthdata.com/downloads/10m-physical-vectors/10m-rivers-lake-centerlines/) (public domain). The build groups alternate names and connected sections by river number, includes mapped branches and lake crossings, and measures spherical distances before simplifying. Generalization, missing reaches and branching affect rank. This is a selection from the dataset, not an official ranking by discharge or source-to-mouth distance.

To rebuild with Python and Shapely, download the [source GeoJSON](https://raw.githubusercontent.com/nvkelso/natural-earth-vector/master/geojson/ne_10m_rivers_lake_centerlines.geojson) and run `python3 scripts/rivers.py /path/to/ne_10m_rivers_lake_centerlines.geojson`.

## Island affiliations

Each named Region links to a Territory with a shared palette colour. A region can retain a local name, such as French Polynesia, while sharing France’s colour. Click an island to inspect the affiliation. The dated links in `data/islands.js` reuse the physical SVG shore rings, so they also work for islands too small to appear in the political file. The renderer replaces partial coverage inside the island, preventing a second translucent fill. Island colours also remain visible with Terrain off.

To rebuild, install Shapely 2 and NumPy, download [Natural Earth 1:10m countries](https://raw.githubusercontent.com/nvkelso/natural-earth-vector/master/geojson/ne_10m_admin_0_countries.geojson) and run `python3 scripts/islands.py countries.json /path/to/source-root > island-coverage.csv` after rebuilding the atlas or boundaries. IDs depend on SVG ring order. The source root contains the same years.json and history/ files used by prepare.py. The build compares shore rings smaller than 50 square degrees with unsimplified historical polygons. A single mapped territory must cover at least half the ring, without a second territory covering more than one percent. From 1878, rings of 50 to under 700 square degrees also qualify if one source territory covers at least 95% without a competing claim above one percent. Greenland retains its local name when the source includes it in Denmark. Unassigned nearby Greenland rings require both a dated mainland link and at least 95% administrative coverage, and are marked as estimates. The report counts linked, estimated, conflicting and unlinked rings on each date. An unlinked ring can still have partial or divided political coverage. It supplements them with [Natural Earth country data](https://www.naturalearthdata.com/downloads/10m-cultural-vectors/10m-admin-0-countries/) for recent maps and selected dated groups including [Alaska](https://history.state.gov/milestones/1866-1898/alaska-purchase) and [Hawaii](https://history.state.gov/countries/hawaii). Two remote islets use locations from [GeoNames](https://www.geonames.org/4032413/niuatoputapu-island.html) and [Getty TGN](https://www.getty.edu/vow/TGNFullDisplay?english=Y&find=&nation=vietnam&place=&subjectid=1009437).

For snapshots from 1994 onward, rings between 2 and 50 square degrees qualify for a modern link when one administration covers at least 95% of the island and no significant competing coverage exists. This includes [Severnaya Zemlya](https://science.nasa.gov/earth/earth-observatory/severnaya-zemlya-archipelago-92827/). Missing Soviet Arctic links from 1930 through 1960 are flagged as estimates. A final check for tiny unmatched islets considers a single shore within about 25 km, with no competitor within 45 km, correcting for latitude. These estimates do not propagate to other islands.

When a date has no owner, the build checks whether the adjacent maps agree within a 200-year span. For small islands it also checks for a unique nearby historical coastline within 0.35 degrees, or agreement among larger mapped islands in the same modern group within 0.6 degrees. For islands between 0.25 and 0.5 square degrees, a proximity estimate requires both checks to agree. These geographic thresholds are approximations. The lookup marks inferred links with `|~` and the detail panel identifies them as estimates. Inferred links cannot seed further estimates. No proximity search runs during interaction. Unresolved or divided islands retain the original coverage.

Island metadata is separate from the renderer. `scripts/island-snapshots.json` records corrections to specific source maps. Bounds identify groups within a known administration and never define a drawn border. `data/island-history.js` supplies dated island transfers and labels for dependencies bundled under a single source name. Keep the object literal valid JSON so the offline build can also read it. Transfer intervals include both endpoints. `data/periods.js` holds the exceptions to colonial shading, including [Greenland’s change of status](https://denmark.dk/people-and-culture/greenland).

The dated group rules supplement gaps in the Mediterranean. Selected transfers override the colour fade using 1 January of the selected year. References include the [Spanish Army Museum on Menorca](https://ejercito.defensa.gob.es/museo/HECHOS_HISTORICOS/HECHOS_HISTORICOS/02.05_FEBRERO._LA_TOMA_DE_MENORCA.html), [French rule on Menorca](https://menorca.es/en/Dominacion_Francesa/12655), [the Corsican Republic](https://www.mountvernon.org/library/digitalhistory/digital-encyclopedia/article/corsican-republic-and-pasquale-paoli), [the Anglo-Corsican Kingdom](https://www.assemblee-nationale.fr/15/pdf/rapports/r1137-t1.pdf#page=213) and [the Order of St John on Malta](https://judiciary.mt/en/history/). Other changes follow the available maps.

### East Indies

WoHiAt uses Dutch East Indies as the display name for [several English names for the same colony](https://pure.uva.nl/ws/files/2806113/174461_00_Front_matter_1_.pdf#page=11). The [1815 source](https://github.com/aourednik/historical-basemaps/blob/master/geojson/world_1815.geojson) omits names on six features that still identify the East Indies by abbreviation and affiliation. A separate polygon with the same name lies in the [Cape Colony](https://gldc.ukzn.ac.za/wp-content/uploads/2022/06/47-History-of-South-Africa-Chronology-of-important-events.pdf#page=29). Run `python3 scripts/restore.py /path/to/history/world_1815.geojson` before rebuilding the island links and coastal joins. Where all identifying fields are empty, as in southern Borneo, the build leaves the attribution open.

[British administration of Java](https://searcharchives.bl.uk/catalog/040-002360253) ran from 1811 to 1816. The 1 January views for 1812 through 1816 show Java separately in both contributing maps. Elsewhere the maps generalise colonial claims. They cannot establish control of every island for each year.

## Reading historical boundaries

Some source maps give Indigenous homelands in North America and Australia the same precision code as surveyed boundaries. For selected records in `data/homelands.js`, WoHiAt preserves the source geometry and shows the approximate extent with feathered edges. These areas could overlap or shift. Uncoloured areas can reflect gaps in documentation. See [AIATSIS on interpreting maps of Indigenous Australia](https://aiatsis.gov.au/explore/map-indigenous-australia) and [Native Land Digital on interpreting territory maps](https://native-land.ca/about/what-we-map).

## Political colours

Both stripe patterns are anchored to longitude and latitude so they move with the globe. Fine dark lines slope down to the right for colonies and down to the left for military occupation near the centre of the globe. Both use the same spacing and leave a clear margin along political boundaries, coasts and lakes. Colonies retain their own outlines, labels and click targets. The dated links in `data/affiliations.js` come from Historical Basemaps’ SUBJECTO field and selected corrections for missing or inconsistent ties. Coverage of colonies, protectorates and dependencies varies by map. Colour changes between source dates are illustrative. To regenerate, run `python3 scripts/affiliations.py /path/to/source-folder` with the same years.json and history directory as the boundary build.

The Russian mainland retains a single fill through the [1917 revolution](https://history.state.gov/countries/russia). The atlas uses Russia for the transitional year, Soviet Russia for 1918–1921, and USSR from [the union’s formation in 1922](https://www.history.com/this-day-in-history/december-30/ussr-established). This simplifies the civil war. The 1920 source contains an additional mainland polygon identical to the 1938 geometry. The renderer excludes this duplicate and treats the 1930 continental records labelled White Russia as the USSR. The separate 1920 White Russia region remains distinct.

Select a territory to see its date range and open **Source** for the contributing map files and period references. The date range follows the identity shown on the card. Modern start years may represent independence, unification or a constitutional change. Where the dates are unverified, **Map coverage** gives the consecutive snapshots with that name. A single year means one observation. The period records live in `data/periods.js` and the display rules in `territory-info.js`.

WoHiAt identifies the early maps’ Congo around Mbanza Kongo as the [Kingdom of Kongo](https://sahistory.org.za/article/kingdom-kongo-1390-1914). It drops the inconsistent French affiliation on the 1878 and 1880 records before blending them with the surrounding maps.

## Explore

Drag to rotate, scroll or pinch to zoom, and select a region or marker for details. The crosshair resets the view. Scroll over the timeline or drag the ruler to change dates. Its plus and minus buttons adjust the time scale. Click the date to jump to a year. Negative years are BCE. Click or hold the single, double or triple chevrons to move by 1, 10 or 100 years in either direction. The keyboard arrows step by one year.

Press **/** to search. Try Roman Empire, Franz Ferdinand, Battle of the Somme, Hiroshima, Nagasaki or Darwin. Search can move to another year and turn on a hidden layer. Play advances in increments based on the ruler scale, so use the finest scale to see single-year events.

| View | Span | What changes |
| --- | --- | --- |
| Human Epoch | 10,000 BCE to 2026 CE | Annual selection, with animated shapes between 53 historical maps. |
| Geological Time | 250 Ma to present | 10-million-year plate frames through 10 Ma, then a recent model starting at 100,000 BP. Navigation steps fall to 1,000, 100 and finally 10 years. |

Select **Geological Time → Doggerland** and press play to see the North Sea flood. Search for Pangaea to jump to 200 million years ago. Geological date entry accepts years before present. The ruler changes scale toward the present. The camera stays fixed while the two map styles crossfade. The gap between 10 Ma and 100,000 BP has no intermediate maps.

The [UK offshore environmental assessment](https://assets.publishing.service.gov.uk/government/uploads/system/uploads/attachment_data/file/504569/OESEA3_A1i_Cultural_heritage.pdf) places Britain's separation around 9,000–8,500 years ago. The illustrative curve in time.js puts sea level 30 m below present at 8,750 BP, approximately the connecting depth in this grid. The shader exposes modern seabed shallower than the selected depth. It omits isostatic rebound, sediment transport, connectivity to open water and regional variations. Ice fields are schematic. The displayed precision supports animation and does not indicate dating accuracy.

The Human Epoch uses modern terrain. All political transitions use complementary colour fades between cached map geometries. Only one snapshot supplies outlines, labels and picking at a time. Outlines soften at the midpoint. This avoids moving frontiers through unrelated regions. Dates in the gaps remain estimates. The base maps end in 2010. Selected annual control maps extend through 2026. The timeline skips year zero.

### South Sudan

[South Sudan became independent on 9 July 2011 and joined the UN on 14 July](https://www.un.org/en/about-us/member-states/south-sudan). The 1 January 2011 map still shows a united Sudan. A derived frame from 1 January 2012 splits the 2010 outline along the [Natural Earth](https://www.naturalearthdata.com/downloads/10m-cultural-vectors/10m-admin-0-countries/) boundary. The line is approximate, particularly around [disputed Abyei](https://www.un.org/en/node/230751). The other countries and island affiliations retain their 2010 reference data. To regenerate this frame, run `python3 scripts/sudan.py countries.json` with the same Natural Earth input used for island affiliations.

### Interwar Germany and Poland

East Prussia retains its local label and shares Germany’s colour. The Polish Corridor separates it from the rest of Germany. The viewer uses one shared frontier across the 1920, 1930 and 1938 reference maps. The 1921 and 1922 January views show the area under Inter-Allied administration before the Upper Silesian handover. See [sources and geographic limitations](data/control-sources.md#upper-silesia-and-the-polish-corridor). Regenerate with `python3 scripts/interwar.py` before rebuilding the fronts and neighbour colours.

### Annual control and occupations

Diagonal hatching identifies selected areas of military control on 1 January. Click the hatching for details. Try 1916 around Lille, 1940 in Poland, 1941 near Vichy, 1944 in Italy or 2023–2026 in Ukraine. See [coverage, limitations and rebuild instructions](data/control-sources.md). The Ukraine overlay contains information from [VIINA](https://github.com/zhukovyuri/VIINA), made available under the [Open Database License 1.0](https://opendatacommons.org/licenses/odbl/1-0/). The 2015–2022 overlays are estimates based on the line before the full-scale invasion.

## Add data

### Dates and geometry

**temporal.js** provides Temporal, SpaceTimeCoordinate, BoundarySegment, Border and Region. The Human Epoch uses signed calendar years, with both endpoints included. A single-year event and an instant in that year share the same timeline position. Day-level descriptions stay in the notes.

| Coordinate input in features.js | Meaning |
| --- | --- |
| `[lon, lat]` | Inherit the enclosing interval |
| `[lon, lat, 1914]` | A single observation, equivalent to equal start and end times |
| `[lon, lat, 1842, 1882]` | A recorded interval |
| `[lon, lat, 1842, null]` | Open-ended, subject to the parent interval |

Named coordinate objects accept `longitude`, `latitude`, `startTime`, `endTime` and `uncertaintyKm`. Omit either time field to inherit it. Intervals are intersected when traversing the hierarchy. A shared segment can therefore be used in opposite directions by two borders with independent dates. A border needs a continuous closed loop of active segments.

```js
const river = new BoundarySegment({
  id: 'river', type: 'river',
  coordinates: [[7, 48], [7.2, 48.5], [7.4, 49]]
})
const frontier = new Border({
  id: 'example',
  segments: [
    { segment: river, reversed: true },
    { segment: new BoundarySegment({ id: 'inland', coordinates: [[7, 48], [6, 48], [7.4, 49]] }) }
  ]
})
const region = new Region({ id: 'example', startTime: 1800, endTime: 1850, borders: [frontier] })
region.ringsAt(1820) // one closed outline, final vertex implicit
region.ringsAt(1851) // []
```

**features.js** provides the event and person helpers. A point uses one coordinate. An area uses a center marker followed by a perimeter. Routes use ordered, non-overlapping intervals. A hollow marker indicates the last observation during a gap. For example, compare Darwin in 1833 with his [Down House residence](https://www.english-heritage.org.uk/visit/places/home-of-charles-darwin-down-house/history) from 1842 to 1882. Each person has a single life path. The residence is attached to the move milestone as separate context. Darwin’s move and death are distinct observations. The years between them do not assume he stayed continuously at home. Click dated stops to navigate the life path. The People layer starts enabled. During each recorded lifespan the previous journey is solid and the next is dotted. Selecting a person shows the complete route with the same time distinction. The Beagle links use selected [voyage waypoints](https://darwin-online.org.uk/content/contentblock?basepage=1&itemID=A27b&viewtype=text), grouped by the arrival year of the associated milestone. They are schematic, not reconstructed sailing tracks. Only use the optional final Feature argument `'linear'` for routes where the evidence supports estimated movement. It interpolates from the end of one stay to the next arrival. Existing biographies use recorded observations.

### Data and rendering

The offline adapter in **atlas-data.js** gives the UI access to features, biographies, geography and dated territories. **data/people.js** holds stable biography IDs, observations, residences and journey waypoints. **features.js** validates them and builds the life paths. The palette lives in **person-style.js** so a name change or a translation keeps its colour. **journeys.js** projects and draws the routes.

**territories.js** prepares up to four recent snapshots. An exterior edge can be shared if exactly two precise records traverse the same endpoints in opposite directions within that snapshot. The neighbours then reference one immutable segment. The original source rows remain intact. Geometric agreement alone cannot establish historical accuracy.

For an alternative reconstruction, append an optional fifth field to the source row. For example, `{ "source": "Survey A, sheet 7", "disputed": true }` preserves that outline independently and marks a precise dispute with a dashed line. Use `uncertain: true` for an approximate edge, or `independent: true` to exempt an outline from sharing and automatic display cleanup. These flags currently apply to an entire row. Separate competing geometries into their own rows. The atlas cannot infer every dispute from the imported maps. Military control remains a separate overlay.

**spatial.js** indexes spherical bounds in 10° cells on the first close view. The projector requests a margin of at least 160 pixels for small pans. The grid handles wrapped longitudes and views across a pole. Wide views use the whole snapshot. The renderer retains the full record list for island colours, labels and hit testing.

- **data/boundaries.js** stores snapshots keyed by year. Each record contains a name, border precision, label position and a list of polygons. Each polygon has one outer ring and optional holes. All vertices inherit the snapshot date. Early maps include cultural groups as well as states. Colors distinguish entries. Translucent fills can overlap, with a blurred edge for low precision. This is a visual convention, not a probability estimate.
- **globe.js** combines screen-projected vector layers with geographic textures for satellite imagery and geological reconstructions. The labels and hit testing use the same camera coordinates. The browser opens these scripts directly from `index.html`, with no build or local server.
- **app.js** coordinates startup, epochs, destinations and layer visibility. **search.js** resolves a result to a date, camera position and scale before the globe redraws. **details.js** follows a selected person or conflict as the date changes.
- **time.js** supplies the calendar and geological scales. **timeline.js** draws the ruler, life arcs and names. **navigation.js** handles playback, dragging, keyboard controls and globe gestures. Drawing and pointer input share the same scale, including the step from 1 BCE to 1.
- **morph.js** manages snapshot fades and political colours. The former distance-field renderer lives in `tests/support/field-morph.js`. Only regression tests load its raster coast mask.
- The city ranges, people and event examples are editorial samples. City ranges describe selected coverage. Route lines connect milestones, not known paths. The Somme and Hiroshima circles are orientation aids, not measured battle or damage boundaries. Conflict coverage is limited to selected battles and campaigns.

Run the model, geometry and layout tests with Node 20 or newer using `node --test tests/*.cjs`. For an optional browser check, install Python Playwright and its Chromium browser, then run `python3 scripts/check-browser.py`. It opens the local HTML file, searches for Darwin, visits dated stops, checks responsive layouts, switches epochs and exercises playback. For a browser check, open the file, switch through both views, search for the Somme, select 44 BCE, then step forward to 43 BCE.

### A future reviewed database

The current release runs entirely offline. For collaborative editing, give each observation or claim a stable ID, validity interval, source citation, licence and revision history. Keep observation dates separate from edit dates. Reviewers should be able to compare geometries, accept multiple supported interpretations and revert individual revisions. Snap only the edges that the reviewed records agree to share.

Publish approved revisions as immutable, compressed snapshots behind a small versioned manifest. Start with whole dated maps. As coverage grows, subdivide dense maps into geographic cells with shared edge IDs. Load both surrounding dates, prefetch neighbouring cells and dates, and keep the last complete view while requests finish. Cancel stale requests during rapid scrubbing. A browser cache can serve repeated visits. Keep database and network access outside the drawing loop. Add a revision to shared links when the service supports pinned releases.

## Data sources and terms

- [Historical Basemaps](https://github.com/aourednik/historical-basemaps) by André Ourednik and contributors. The adapted boundary data retains [GPL-3.0](data/history.LICENSE). Named polygons were filtered, simplified, rounded and assigned label points. Verify disputed dates and borders independently.
- [Müller et al. (2019), A Global Plate Model Including Lithospheric Deformation Along Major Rifts and Orogens Since the Triassic](https://doi.org/10.1029/2018TC005462), via [GPlates Web Service](https://gws.gplates.org/) and [EarthByte](https://www.earthbyte.org/update-to-the-muller-et-al-2019-plate-reconstructions/). Simplified and rounded coastline derivatives in data/plates.js retain [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/).
- [NASA Blue Marble Next Generation with topography and bathymetry](https://science.nasa.gov/earth/earth-observatory/blue-marble-next-generation/base-topography-bathymetry/), July 2004, NASA Earth Observatory, Reto Stöckli and team. Used only for the optional Satellite view. The 5400 × 2700 JPEG is embedded in data/earth.js. Lighting and color are adjusted during display.
- [Mapzen Terrain Tiles](https://registry.opendata.aws/terrain-tiles/), [source acknowledgements and licenses](data/terrain-credits.md). In the sea-level model, submerged depths are rounded up to meters and capped at 160 m. The global grid uses zoom 4 and the North Sea inset uses zoom 8. To rebuild data/depth.js, run `python3 scripts/depths.py` from a folder with Terrarium PNGs under tiles/z/x/y.png, with NumPy and Pillow installed. For zoom 4 include all tiles, and for zoom 8 include x 119–136 and y 74–89.
- [Clipper JS 6.4.2](https://www.npmjs.com/package/clipper-lib), [Boost Software License](vendor/clipper.LICENSE).
- [Three.js r160](https://github.com/mrdoob/three.js/tree/r160), [MIT](vendor/three.LICENSE).

### Rebuild the geographic assets

The static application needs no Python installation. To regenerate the three data scripts, install Shapely 2 in a Python environment, then run `python3 scripts/prepare.py /path/to/inputs`. The inputs directory should contain the following.

1. The Historical Basemaps index.json as years.json, and its GeoJSON files from 10000 BCE onward in history/ with upstream filenames.
2. GPlates GeoJSON responses in plates/ named 0, 10, 20, …, 250 without extensions. Substitute each age for 200 in [this request](https://gws.gplates.org/reconstruct/coastlines/?time=200&model=MULLER2019).
3. [The July NASA reference image](https://assets.science.nasa.gov/content/dam/science/esd/eo/images/bmng/bmng-topography-bathymetry/july/world.topo.bathy.200407.3x5400x2700.jpg) as nasa.jpg.

The upstream datasets can change. Keep the original inputs for repeatable builds.

### Political identity and borders

Political changes are dated separately in `politicalChanges` in morph.js. Try 1922 → 1923 in Italy. The political fill changes while the underlying region remains in place. The source maps are held across selected wartime intervals so postwar partitions do not appear prematurely.

The 1815 Central European replacement uses the higher-detail input, restores the unnamed Netherlands record via its abbreviation, resolves small enclaves before larger polygons, fills enclosed slivers and simplifies adjacent frontiers together. Rebuild with Shapely 2.1 or later using `python3 scripts/central.py /path/to/history/world_1815.geojson`. Historical accuracy remains limited by the source, particularly for very small states.

The atlas treats a change in the system of government as a reason to change color. Routine elections and transfers between governing parties keep the same color. These editorial choices are explicit in the political timeline. For instance, Rome, Roman Republic and Roman Empire refer to one polity. The atlas uses [Augustus’s accession in 27 BCE](https://www.metmuseum.org/essays/the-year-one) as the conventional imperial transition. [Julius Caesar’s dictatorship and assassination](https://www.metmuseum.org/essays/the-roman-republic) preceded it. Search for Augustus and step back one year to compare the colors.

### Coastlines in the Human Epoch

The build repairs narrow seams in geographic coordinates and stores the changes in `data/shorelines.js`. Run `python3 scripts/shorelines.py` with Shapely 2, NumPy and Node after rebuilding island links or changing boundary frames. The viewer applies the edits once per cached snapshot. Moving the camera never reassigns land.

The build skips disputed, cultural and low-precision outlines. It trims small slivers where precise territories overlap and assigns narrow gaps to the neighbour with the longest shared edge if the entire gap is within 0.22° of that neighbour. For coastal gaps touching one territory, the tolerance is 0.32° before 1878 and 0.517° from 1878. The build splits invalid batches into smaller sets of changes so one bad inlet cannot discard every repair on a long coastline. Identical coordinate spans are stored once across all dates. The SVG coastline clips the fills. These are cartographic approximations. Narrow neutral zones may be obscured and ambiguous or wider gaps can remain.

Where two political areas share matching edges, short bends use matching quadratic Bézier curves. Junctions, long edges and sharp corners stay fixed. Picking follows these paths. The fifth row field may set `territoryType` independently of `boundaryPrecision`. Selected historical polities in West and Central Africa use a narrow fade on schematic maps. Indigenous homelands and cultural regions with low precision have a wider blend. Level 3 retains a crisp outline. These are editorial readings of the source geometry. Gradient width is a display convention, not a measured error range. Selection uses the underlying boundary within the gradient.

Political fills, outlines and picking share the projected SVG shoreline and lake paths. The old distance-field morphing and land mask are retained for regression comparisons only. They are not used to animate political geometry.


### Camera motion and country colours

Drag, pinch and wheel inputs share one update per animation frame. The same paths are used throughout a drag and after release. `outlines.js` indexes physical rings on the sphere and skips off-screen sections. Small visible rings use a direct orthographic rotation when the projected curve error is below a quarter pixel. Other rings use D3 clipping with subpixel detail reduced according to zoom. The island layer reuses the projected shore paths. The old screen-space joins and Clipper are retained for comparison tests only.

Run `python3 scripts/neighbours.py` with Shapely 2 and Node after changing boundaries or affiliations. It considers the union of neighbouring owners across all base dates, including near misses up to 0.075 degrees. It preserves designated colours, chooses alternatives for similar neighbours and checks for exact collisions. This checks base colours. Geographic overlays, terrain and colour fades can affect visual contrast.

Search for **American Civil War** to start in January 1861. Step through 1866 to see secession, estimated Confederate control, and the end of the war. See [sources and limits](data/control-sources.md).

### Exploring campaigns

Open search and select **Gallic Wars**, **American Civil War** or **First World War**. Select a year to keep the camera fixed or follow a child event to focus the globe. Zooming closer and narrowing the timeline reveal less prominent events. Search always includes the full catalogue. The gold dots above the ruler mark start years. See [coverage, precision and sources](data/campaign-sources.md).

In `campaigns.js`, `record` links dated Feature objects to parents, participants, sources and consequences. The significance threshold combines map zoom and ruler scale. Conflict and theatre coordinates are camera targets. Only events and campaigns with locations create markers. Estimated territorial control uses separate geometry.

`ControlLedger.set` records a sector, its effective January, related event, previous controller, new controller, geometry and display metadata. Each revision supersedes only that sector. A null controller retires the overlay. `ledger.at(year)` selects and caches active revisions for forward and backward navigation. Geometry is still stored as whole sector outlines. The 53 reference maps, WWII and Ukraine retain their existing renderers.

### Journeys and infrastructure

With **People** enabled, select a name above the ruler to centre the globe and open that life. Press Enter or Space on a focused name to do the same. Select it again to close the details. The current year stays fixed if the person was alive. Otherwise the viewer jumps to a residence or a middle stop. Selecting a person preserves the ruler increment. Unselected people each have their own colour. The selected route runs from blue to coral in stop order. Match each stop to its colour on the time ruler and in the dated list. The palette gives each stop an equal share of the gradient so short journeys remain distinguishable. The ruler spaces the colours by date. Narrow screens can use a second row. Closely spaced observations merge visually at broad time scales. Search for a person and choose a dated stop in the detail panel to see individual observations.

The atlas currently includes Darwin, Einstein, Leonardo da Vinci and Alexander the Great. `data/people.js` stores illustrative land and sea waypoints between each pair of milestones. They are cartographic guides, including inferred port transfers. Only dated stops are biographical observations. The renderer projects cubic Hermite splines around the date line and clips strokes against the physical shoreline and lakes. Run `python3 scripts/check-routes.py` from the repository with Shapely 2 and Node after changing the coastline or travel data. The check compares sampled routes to the modern atlas, including for ancient journeys.

Under **Layers → Infrastructure**, Metro areas is an optional grey 2002–03 reference on any date. [Natural Earth urban areas](https://www.naturalearthdata.com/downloads/50m-cultural-vectors/50m-urban-areas/) show dense settlement, distinct from administrative metropolitan boundaries. Canals are blue and appear in the opening year. [Natural Earth river and lake centrelines](https://www.naturalearthdata.com/downloads/10m-physical-vectors/10m-rivers-lake-centerlines/) provide Suez and Panama. The [Erie](https://www.canals.ny.gov/About/History), Kiel and Corinth corridors are hand-drawn approximations. Rebuild the static layers with `python3 scripts/infrastructure.py ne_50m_urban_areas.geojson ne_10m_rivers_lake_centerlines.geojson` using [Natural Earth public domain GeoJSON](https://github.com/nvkelso/natural-earth-vector/tree/master/geojson). Search canal names to centre the globe and enable their layer.

### Gaps in conflict coverage

The reference maps at 1800 and 1815 miss intervening Napoleonic territorial changes. The Thirty Years’ War, Seven Years’ War, Crimean War, Franco-Prussian War, Korean War and Vietnam War also lack dedicated annual control series. A colour fade between base maps indicates interpolation.

For the Napoleonic period, use the [Duchy of Warsaw](https://www.napoleon.org/en/history-of-the-two-empires/close-up/a-close-up-on-the-duchy-of-warsaw/) as a test case. Its creation in July 1807 belongs in the 1807 events, then in the January 1808 map. Record sovereignty separately from alliance and occupation. Check each sector against dated maps such as the [Fondation Napoléon 1812 map](https://www.napoleon.org/wp-content/uploads/2019/10/carte-de-leurope-en-1812-fondation-napoleon-2019-correction-2.pdf). Those sources are references only. [CShapes 2.0](https://icr.ethz.ch/data/cshapes/) begins in 1816 for Europe, 1886 globally. Its noncommercial share-alike terms require review before distributing derived data. No CShapes geometry is bundled.

### Reading the globe and time scale

The multiplier between the zoom buttons measures globe magnification relative to the default 1× view. In the Human Epoch, faded ticks and dates extend past the browser’s current calendar year for context. The slider, date input and playback stop at that year. The underlying data still has its own coverage dates.

The 1994, 2000 and 2010 source files have identical unnamed mainland polygons covering Switzerland. Rebuild the supplemental row with `python3 scripts/modern.py /path/to/history` using the same Historical Basemaps files as the main import.
