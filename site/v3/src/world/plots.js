// Written by docs/zoning/build.mjs from docs/zoning/sunvale.json; change it there. Every plot of land that can
// have an owner: where it lies (x0, z0, x1, z1), its gate, how high one may build above its floor, and what the
// game asks for it, to keep or for a day, in tokens. All other land belongs to everybody and is never for sale.
export const PLOTS = [
  { id: 'sunvale-r-001', name: 'Village 1', zone: 'residential', at: [23,71,39,87], gate: [31,87], floor: 1, high: 6, buy: 380, day: 8 },
  { id: 'sunvale-r-002', name: 'Village 2', zone: 'residential', at: [43,71,59,87], gate: [51,87], floor: 1, high: 6, buy: 380, day: 8 },
  { id: 'sunvale-r-003', name: 'Village 3', zone: 'residential', at: [-70,130,-54,146], gate: [-62,130], floor: 1.13, high: 6, buy: 380, day: 8 },
  { id: 'sunvale-r-004', name: 'East Gate 1', zone: 'residential', at: [312,50,328,66], gate: [328,58], floor: 4.64, high: 8, buy: 200, day: 4 },
  { id: 'sunvale-r-005', name: 'East Gate 2', zone: 'residential', at: [312,26,332,46], gate: [332,36], floor: 4.44, high: 8, buy: 320, day: 6 },
  { id: 'sunvale-r-006', name: 'East Gate 3', zone: 'residential', at: [312,2,332,22], gate: [332,12], floor: 5.25, high: 8, buy: 320, day: 6 },
  { id: 'sunvale-r-007', name: 'East Gate 4', zone: 'residential', at: [312,-22,332,-2], gate: [332,-12], floor: 5.43, high: 8, buy: 320, day: 6 },
  { id: 'sunvale-r-008', name: 'East Gate 5', zone: 'residential', at: [352,46,372,66], gate: [352,56], floor: 3.36, high: 8, buy: 320, day: 6 },
  { id: 'sunvale-r-009', name: 'East Gate 6', zone: 'residential', at: [378,44,396,62], gate: [387,44], floor: 2.3, high: 8, buy: 260, day: 5 },
  { id: 'sunvale-r-010', name: 'East Gate 7', zone: 'residential', at: [352,-32,372,-12], gate: [352,-22], floor: 3.36, high: 8, buy: 320, day: 6 },
  { id: 'sunvale-r-011', name: 'East Gate 8', zone: 'residential', at: [378,-36,396,-18], gate: [387,-18], floor: 1.96, high: 8, buy: 260, day: 5 },
  { id: 'sunvale-r-012', name: 'West Gate 1', zone: 'residential', at: [-390,38,-370,58], gate: [-390,48], floor: 7.99, high: 8, buy: 320, day: 6 },
  { id: 'sunvale-r-013', name: 'West Gate 2', zone: 'residential', at: [-344,50,-324,70], gate: [-334,70], floor: 6.09, high: 8, buy: 320, day: 6 },
  { id: 'sunvale-r-014', name: 'West Gate 3', zone: 'residential', at: [-408,66,-388,86], gate: [-398,86], floor: 10.55, high: 8, buy: 320, day: 6 },
  { id: 'sunvale-r-015', name: 'West Gate 4', zone: 'residential', at: [-418,112,-398,132], gate: [-408,112], floor: 12.82, high: 8, buy: 320, day: 6 },
  { id: 'sunvale-r-016', name: 'West Gate 5', zone: 'residential', at: [-446,108,-426,128], gate: [-432,108], floor: 13.52, high: 8, buy: 320, day: 6 },
  { id: 'sunvale-c-001', name: 'East Gate 9', zone: 'commercial', at: [316,120,340,144], gate: [328,120], floor: 4.16, high: 12, buy: 580, day: 12 },
  { id: 'sunvale-c-002', name: 'East Gate 10', zone: 'commercial', at: [346,121,370,145], gate: [358,121], floor: 3.37, high: 12, buy: 580, day: 12 },
  { id: 'sunvale-c-003', name: 'East Gate 11', zone: 'commercial', at: [352,74,374,98], gate: [363,98], floor: 3.46, high: 10, buy: 530, day: 11 },
  { id: 'sunvale-c-004', name: 'East Gate 12', zone: 'commercial', at: [378,66,398,86], gate: [388,86], floor: 2.3, high: 10, buy: 400, day: 8 },
  { id: 'sunvale-c-005', name: 'West Gate 6', zone: 'commercial', at: [-342,138,-318,162], gate: [-330,138], floor: 3.66, high: 12, buy: 580, day: 12 },
  { id: 'sunvale-c-006', name: 'West Gate 7', zone: 'commercial', at: [-352,84,-328,108], gate: [-340,108], floor: 8.23, high: 12, buy: 580, day: 12 },
  { id: 'sunvale-c-007', name: 'West Gate 8', zone: 'commercial', at: [-384,74,-360,98], gate: [-372,98], floor: 9.51, high: 12, buy: 580, day: 12 },
  { id: 'sunvale-h-001', name: 'East Gate 13', zone: 'community', at: [324,152,372,200], gate: [343,152], floor: 3.98, high: 18, buy: 1150, day: 23 },
  { id: 'sunvale-h-002', name: 'East Gate 14', zone: 'community', at: [352,-4,396,40], gate: [352,18], floor: 3.34, high: 14, buy: 970, day: 19 },
  { id: 'sunvale-h-003', name: 'West Gate 9', zone: 'community', at: [-350,170,-310,212], gate: [-330,170], floor: 2.84, high: 18, buy: 840, day: 17 },
  { id: 'sunvale-h-004', name: 'West Gate 10', zone: 'community', at: [-426,150,-386,190], gate: [-406,150], floor: 12.37, high: 18, buy: 800, day: 16 }
]
