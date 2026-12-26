# wohiat · World Historic Atlas

Open **index.html** in a browser with WebGL 2. Everything loads locally, including the maps. No API key, server or build step is required. For static hosting, serve the repository root.

![The globe at 100 CE with Roman and Parthian territory](preview.jpg)

## Explore

Drag to rotate, scroll or pinch to zoom, and select a region or marker for details. The crosshair resets the view. Scroll over the timeline or drag the ruler to change dates. Its plus and minus buttons adjust the time scale. Click the date to jump to a year. Negative years are BCE. Left and right arrows step through time.

Press **/** to search. Try Roman Empire, Franz Ferdinand, Battle of the Somme, Hiroshima or Darwin. Search can move to another year and turn on a hidden layer. Play advances in increments based on the ruler scale, so use the finest scale to see single-year events.

| View | Span | What changes |
| --- | --- | --- |
| Human history | 10,000 BCE to 2026 CE | Annual selection with 53 nearest-date historical maps through 2010. The corner readout gives the actual map year. |
| Ice age | 100,000 BP to present | 100-year controls over an illustrative model. Selected ice and shelf polygons scale around an assumed peak at 21,000 BP. |
| Deep time | 250 Ma to present | 26 GPlates frames, spaced 10 million years apart. These rotate modern coastline fragments, so gaps and overlaps are possible. |

This prototype does not cover Earth's entire history. BP denotes years before present, conventionally 1950. Ma denotes millions of years ago. Human dates skip year zero. The views have independent time selections. The terrain in human and ice views is modern. The ice shapes are sketches, not a reconstruction of actual ice volumes or sea levels. The world-scale resolution is unsuitable for street or property boundaries.

## Add data

- **features.js** defines signed-year vertices [longitude, latitude, year] and features with inclusive start and end dates. A point has a single vertex. An area uses a center marker followed by a perimeter closed by the renderer. A route uses chronological milestones. Only known steps up to the selected year appear. Use the event and person helpers for new examples.
- **data/boundaries.js** stores snapshots keyed by year. Each record contains a name, border precision, label position and a list of polygons. Each polygon has one outer ring and optional holes. All vertices inherit the snapshot date. Early maps include cultural groups as well as states. Colors distinguish entries. Translucent fills can overlap, with a blurred edge for low precision. This is a visual convention, not a probability estimate.
- **globe.js** paints the geographic layers onto a longitude–latitude texture. A shader projects it onto a sphere. The labels and hit testing use the same camera coordinates. **app.js** owns search, time scales, layer visibility and input.
- The city ranges, people and event examples are editorial samples. City ranges describe selected coverage. Route lines connect milestones, not known paths. The Somme and Hiroshima circles are orientation aids, not measured battle or damage boundaries. Conflict coverage is limited to selected battles and campaigns.

Run the included data checks with Node 20 or newer using `node --test tests/data.test.cjs`. For a browser check, open the file, switch through all three views, search for the Somme, select 44 BCE, then step forward to 43 BCE.

## Data sources and terms

- [Historical Basemaps](https://github.com/aourednik/historical-basemaps) by André Ourednik and contributors. The adapted boundary data retains [GPL-3.0](data/history.LICENSE). Named polygons were filtered, simplified, rounded and assigned label points. Verify disputed dates and borders independently.
- [Müller et al. (2019), A Global Plate Model Including Lithospheric Deformation Along Major Rifts and Orogens Since the Triassic](https://doi.org/10.1029/2018TC005462), via [GPlates Web Service](https://gws.gplates.org/) and [EarthByte](https://www.earthbyte.org/update-to-the-muller-et-al-2019-plate-reconstructions/). Simplified and rounded coastline derivatives in data/plates.js retain [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/).
- [NASA Blue Marble Next Generation with topography and bathymetry](https://science.nasa.gov/earth/earth-observatory/blue-marble-next-generation/base-topography-bathymetry/), July 2004, NASA Earth Observatory, Reto Stöckli and team. The 5400 × 2700 JPEG is embedded in data/earth.js. Lighting and color are adjusted during display.
- [Three.js r160](https://github.com/mrdoob/three.js/tree/r160), [MIT](vendor/three.LICENSE).

### Rebuild the geographic assets

The static application needs no Python installation. To regenerate the three data scripts, install Shapely 2 in a Python environment, then run `python3 scripts/prepare.py /path/to/inputs`. The inputs directory should contain the following.

1. The Historical Basemaps index.json as years.json, and its GeoJSON files from 10000 BCE onward in history/ with upstream filenames.
2. GPlates GeoJSON responses in plates/ named 0, 10, 20, …, 250 without extensions. Substitute each age for 200 in [this request](https://gws.gplates.org/reconstruct/coastlines/?time=200&model=MULLER2019).
3. [The July NASA reference image](https://assets.science.nasa.gov/content/dam/science/esd/eo/images/bmng/bmng-topography-bathymetry/july/world.topo.bathy.200407.3x5400x2700.jpg) as nasa.jpg.

The upstream datasets can change. Keep the original inputs for repeatable builds.
