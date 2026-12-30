# Sunvale planet atlas — planning snapshot

- [Machine-readable atlas](sunvale.json) · [visual map and village detail](sunvale.svg).
- Source world: V3 main at `11e8321d929cc5425d53e3c581ba2d3d002410c7`. Regenerate the data after terrain changes; these files do not affect the game.
- Every 50 m cell of the 3,200 × 3,200 m world is indexed (64 × 64 = 4,096). A **draft study rectangle** around the existing village, X −150 to 150 and Z 25 to 225, also has 2,400 cells at 5 m resolution. This is a review envelope, not approved land for rent.
- X east, Z south, Y elevation, metres; wrap horizontally to [−1600, 1600). Cell boundaries are exact, half-open. Terrain elevations/water and path proximity are sampled at the spacing specified in JSON. Feature positions, plan dimensions, cave reserves and arena anchors come from the game code; the broad landmark bounds are conservative plan extents, not surveyed mesh footprints.
- Outside the study rectangle, all land stays public (including oceans, trails, caves, puzzles, treasure hunts, landmarks and neutral exploration). Inside, orange cells flag water/paths/known features for protection; green cells are **unapproved** areas for further survey. This atlas approves no plot. The decided plots are in [the land registry](../zoning/README.md), which came after this study: the village turned out to be almost full, so most plots lie outside the study rectangle, where the east and west roads leave the hills. The atlas is a planning tool, not a collision test or on-chain registry.

## Choosing parcels

Select contiguous 5 m cells only within a deliberately approved village district. Check actual terrain, slope, water, street access, existing geometry/clearances, protected underground and sky layers, and proposal overlaps before publishing any boundary. Keep routes and landmark buffers public. Commercial, residential and group estates can use different sizes, not necessarily whole terrain tiles.

Parcels are stored separately from this regenerable atlas, in [docs/zoning](../zoning/README.md), with immutable `planetId`, `plotId`, exact X/Z boundary polygon or non-overlapping cell union, allowed vertical extent, permitted use, rights status, owner wallet/team and independent edit roles. The server validates exact ownership, footprint and overlap for every Studio action. A future planet receives its own ID, topology, coordinate domain and atlas; never silently change issued parcel coordinates. No rights or economic transactions are implemented here.

## Data

`grid.rowFields` and `villageStudy.rowFields` define every compact row. Feature bounds are [minX,minZ,maxX,maxZ]. All feature records are public; cave render-plan extents are catalogued but excluded from the planning screen, which instead uses the explicit cave-region reserves. Physical geography uses the original game tuples: islands [x,z,radius,height,optional flattened radius,height], river [x,z] polyline, lakes [x0,z0,x1,z1,radius], cave passages [x,z,floor,half-width,height], mountain path [x,z,height]. Arena anchors are actual high-altitude [x,y,z] positions from the map definitions, not surface parcels.

Generate with `cd v3 && npm ci && cd .. && node docs/atlas/generate.mjs`. The SVG is a visual rendering of this snapshot. No new runtime dependencies.
