# Event coverage and sources

The atlas places an event in the calendar year in which it happened. The date on an area of control is **1 January**. Thus Vicksburg appears as a siege in 1863 and the open Mississippi corridor appears in the 1864 reconstruction. Full dates in the panel describe the evidence. The time slider still advances by years.

Event significance is an editorial choice from individual (1), local (2), regional or national (3), continental (4) to global (5). The score affects visibility and can be revised independently of the size of the marker, the date precision or the available evidence. Location circles illustrate a vicinity. Their radius does not measure positional uncertainty.

## Gallic Wars

[Campaign chronology](https://www.historyofwar.org/articles/wars_gallic.html), [Caesar’s account and its limitations](https://www.livius.org/sources/about/caesar-s-gallic-war) and [MuséoParc Alésia](https://alesia.com/histoire-du-site/) inform these entries. The campaign browser includes consolidation in 50 BCE. It locates selected operations, sometimes by a representative point within a broad region.

The five sectors are editorial sketches. Green masks premature expansion in the underlying fade between 100 and 1 BCE. Purple hatching indicates a broad estimate of Roman influence following campaigns. It does not imply continuous occupation, unanimous submission or precise tribal boundaries. Resistance, including the revolt of 52 BCE, appears as events. The sectors do not reconstruct every temporary loss of control. The hatching ends in the consolidation view. The Rhine and British expeditions have no territorial transfer.

## American Civil War

See [the reconstruction notes](control-sources.md#american-civil-war) for geographic coverage. The event cards link to the National Park Service, Library of Congress and National Archives. The war ends in 1865. The first annual map after the surrenders is 1866.

## First World War

The 1914 map precedes the outbreak of war. The 1915–1918 views show selected control estimates. The overlays end in 1919 when the atlas uses its 1920 reference map. This does not resolve 1919 occupations or peace negotiations.

- [Western Front](https://encyclopedia.1914-1918-online.net/article/western-front/?format=pdf) covers selected German occupations in France, Belgium and Luxembourg.
- [East Central Europe](https://encyclopedia.1914-1918-online.net/article/warfare-1914-1918-east-central-europe/?format=pdf) and [Baltic states](https://encyclopedia.1914-1918-online.net/wp-content/uploads/2023/01/ams/959476/pdf/1914-1918-Online-baltic_states_and_finland-2014-10-08.pdf) inform selected Central Powers advances within the 1914 Russian Empire. Coverage ends near 50° N and omits the southern theatre and Russian advances into other states.
- [Italian Front](https://encyclopedia.1914-1918-online.net/wp-content/uploads/2023/01/ams/959256/pdf/1914-1918-Online-italian_front-2014-10-08.pdf) and [Palestine campaign](https://nzhistory.govt.nz/page/palestine-campaign) inform the January 1918 Piave and Jerusalem sectors.
- [East Africa](https://www.nam.ac.uk/explore/east-africa-campaign) includes selected event locations only.

The sectors use hand-drawn limits informed by these accounts. They are illustrative, with no measured error bounds. To regenerate them run `python3 scripts/campaigns.py` with Shapely 2. WWI sectors are clipped to Historical Basemaps polygons, then to the atlas coastline at display time.
