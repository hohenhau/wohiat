// Offline adapter. Resolve the requested time slices before the paint loop.
// All descriptions and geometries are independent of camera and UI state.
const atlasData = {
  features,
  people,
  geography: { svg: atlasSVG, rivers: riverData, plates, iceFields, earthImage, worldDepth, northDepth },
  territories: territoryStore(
    snapshotDates(),
    (date) => homelandRows(snapshotRows(date), date),
    (date) => islandLinks[baseMapYear(date)] ?? {},
    (rows, date) => {
      const joined = rhineRows(coastRows(rows, date), date)
      return islandLabelRows(joined, date, islandHistory.groups)
    },
  ),
}
