# WoHiAt · 1 January control maps

Diagonal hatching marks a selected military occupation or control area. The underlying state boundary is a geographic reference. These overlays do not assert sovereignty or recognition. The year refers to 1 January, so a change later in the year first appears on the following map. Other regions still use the nearest available historical basemaps and colour fades.

## Upper Silesia and the Polish Corridor

The 1920 and 1938 Historical Basemaps truncate southern East Prussia. WoHiAt uses the [1930 reference](https://github.com/aourednik/historical-basemaps/blob/master/geojson/world_1930.geojson) to align both sides of the German–Polish border in those frames and retain Danzig separately. East Prussia remained [part of Germany](https://rcin.org.pl/Content/63180/PDF/WA51_82926_r2017-t90-no3_G-Polonica-Eberhardt.pdf#page=4). The [Free City of Danzig](https://encyclopedia.ushmm.org/content/en/article/danzig) had its own status.

The plebiscite perimeter and partition line are approximate readings of the [League of Nations map on printed page 165](https://deriv.nls.uk/dcn23/1946/8295/194682959.23.pdf#page=171). The January 1921 and 1922 views show [Inter-Allied administration](https://digitallibrary.un.org/record/858224/files/A_C.4_351-EN.pdf#page=27). The [handover in 1922](https://pamiecpolski.archiwa.gov.pl/akt-pamiatkowy-objecia-gornego-slaska-przez-rzad-rp/) first appears on the 1 January 1923 view. The earlier postwar reference is schematic. The reconstruction omits village-level adjustments.

## Ukraine

Contains information from VIINA, which is made available here under the [Open Database License (ODbL) v1.0](https://opendatacommons.org/licenses/odbl/1-0/). The separate derived database in [ukraine.js](ukraine.js) is offered under the same licence. Individual contents are available under the [Database Contents License](https://opendatacommons.org/licenses/dbcl/1-0/).

- Zhukov, Yuri and Natalie Ayers (2023). [VIINA 2.0, Violent Incident Information from News Articles on the 2022 Russian Invasion of Ukraine](https://github.com/zhukovyuri/VIINA). Georgetown University, Washington, DC. Accessed 27 December 2026.
- Zhukov, Yuri (2023). [Near-Real Time Analysis of War and Economic Activity during Russia’s Invasion of Ukraine](https://doi.org/10.1016/j.jce.2023.06.003). Journal of Comparative Economics 51 (4), 1232–1243.
- UN General Assembly resolutions [68/262](https://mandates.un.org/mandate/A/RES/68/262) and [ES-11/4](https://mandates.un.org/mandate/A/RES/ES-11/4) provide context on the international border.

For 2023 through 2026, the map takes the majority status on 1 January. It joins the GeoNames settlement cells classified RU, excludes contested cells and generalizes the outlines. The resulting lines are estimates. The application does not depict daily movements or Ukrainian control within Russia.

VIINA's series begins on 23 February 2022. The 2016 through 2022 views reuse that pre-invasion line as an approximation for Crimea and the Russian-backed separatist areas in the Donbas. For January 2015 a schematic adjustment excludes the Debaltseve salient. Local changes in the grey zone are unresolved. See [the OSCE's December 2021 monitoring map](https://www.osce.org/sites/default/files/2021-12-04%20Daily%20Report_ENG.pdf), [DFRLab on changes in 2017](https://dfrlab.org/2017/12/03/changes-in-the-line-of-contact-in-the-donbas/) and [ISW on the February 2015 fighting](https://understandingwar.org/wp-content/uploads/2025/04/Ukraine20SITREP20mock-up_V6.pdf).

To rebuild, obtain gn_UA_tess.geojson and control_latest_YYYY.zip for 2022–2026 from VIINA's Data directory, saving them as tess.json and YYYY.zip in one directory. Run `python3 scripts/ukraine.py /path/to/directory` with Python and Shapely 2. Remove cached daily CSV files before rebuilding with a newer version.

## Europe

The atlas clips hand-drawn, generalized front lines to the [Historical Basemaps](https://github.com/aourednik/historical-basemaps) polygons with `python3 scripts/fronts.py`. This is a selection of fronts, not a reconstruction of every occupied country, enclave or day. The base uses 1914 through January 1918, the pre-Anschluss geometry for January 1938, the late 1938 map from January 1939 through January 1945 and the postwar 1945 file from January 1946. Unrelated territories may be out of date.

- The [Western Front](https://encyclopedia.1914-1918-online.net/article/western-front/) includes a schematic line through northern France for January 1915–1918 and the 1917 withdrawal to the [Hindenburg Line](https://encyclopedia.1914-1918-online.net/article/operation-alberich/).
- The [partition of Poland](https://encyclopedia.ushmm.org/content/en/article/invasion-of-poland-fall-1939) appears in 1940 and 1941. German occupation extends over the former eastern zone from 1942. The [January 1945 front](https://encyclopedia.ushmm.org/content/en/article/poland-in-1945) separates the German-held west and Soviet-held east before Warsaw fell. Poland continued to have a government in exile.
- The [French demarcation line](https://www.cheminsdememoire.gouv.fr/fr/la-ligne-de-demarcation-0) separates the German-occupied zone and Vichy France in 1941 and 1942. The [November 1942 occupation](https://encyclopedia.ushmm.org/content/en/article/france) extends into the southern zone from 1943. Small Atlantic pockets and the Colmar pocket in 1945 are omitted.
- [Mussolini](https://encyclopedia.ushmm.org/content/en/article/benito-mussolini-1) became prime minister in October 1922 and lost power in July 1943. The atlas changes Italy’s colour on the 1923 map. The January 1944 and 1945 maps distinguish the German-backed Italian Social Republic from the south. The front is schematic.

## American Civil War

The January 1861 map shows South Carolina’s secession before the Confederacy formed. The 1862–65 hatching estimates Confederate control inside the eleven seceding states. The Union colour underneath returns as federal forces advance. The January 1866 view follows the major surrenders. Blue-green areas around the Mississippi represent a schematic corridor, with its width exaggerated for legibility. Sherman’s route is not treated as permanent occupation.

These are editorial reconstructions. They omit contested border-state campaigns, Indian Territory, many garrisons and local changes between annual dates. The Virginia outline uses modern West Virginia as a rough exclusion for the northwest. Unhatched areas do not imply continuous Union military presence.

- [National Park Service, South Carolina operations](https://www.nps.gov/civilwar/southcarolina.htm) and [Vicksburg](https://www.nps.gov/civilwar/search-battles-detail.htm?battleCode=MS011)
- [Library of Congress, tracing Sherman’s march](https://blogs.loc.gov/maps/2023/09/tracing-general-shermans-march-to-the-sea/)
- [National Archives guide to Civil War maps](https://www.archives.gov/files/publications/general-info-leaflets/guide-to-civil-war-maps.pdf)
- To rebuild, run `python3 scripts/civil-war.py states.json` with Shapely 2 and [Natural Earth 1:50m states and provinces](https://raw.githubusercontent.com/nvkelso/natural-earth-vector/master/geojson/ne_50m_admin_1_states_provinces.geojson) saved as states.json.
