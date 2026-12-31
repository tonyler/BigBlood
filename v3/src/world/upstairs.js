import { pane } from './walls.js'

// The second storeys around the round square. They are flats: whoever walks by sees curtains and
// flower boxes, and nobody can walk in. Rooms upstairs with stairs to them are in quarter.js.
// The same words as in village.js; what is not said here is as on the ground floor.
const row = (xs, w, low, high, more) => xs.map(x => pane(x, w, low, high, more))
export const UPSTAIRS = {
  club: {
    high: 2.4, closed: null, drapes: 'cloth c05a9a',
    front: row([-4.4, -1.5, 1.5, 4.4], 1.3, 0.6, 1.9), left: row([-3.4, 3.4], 1.2, 0.6, 1.9), right: row([-3.4, 3.4], 1.2, 0.6, 1.9)
  },
  cinema: {
    high: 2.5, closed: null, drapes: 'cloth 9a2a3c',
    front: row([-3.3, -1.1, 1.1, 3.3, 5], 1.05, 0.45, 2.0), left: row([-4.2, 0, 4.2], 1.1, 0.45, 2.0), right: row([-4.2, 0, 4.2], 1.1, 0.45, 2.0)
  },
  grocer: {
    high: 2.4, closed: null, wall: 'plaster f6e8c4', over: 'wood', drapes: 'cloth fff3e0',
    front: row([-3.3, 0, 3.3], 1.3, 0.6, 1.85, { shut: 'grain 4f8a5a', box: true }), left: row([-2.6, 2.6], 1.2, 0.6, 1.85, { shut: 'grain 4f8a5a' }), right: row([-2.6, 2.6], 1.2, 0.6, 1.85, { shut: 'grain 4f8a5a' })
  },
  cafe: {
    high: 2.4, closed: null, drapes: 'cloth fff3e0',
    front: row([-2.9, 0, 2.9], 1.2, 0.6, 1.85, { shut: 'grain 5a8a86', box: true }), left: row([-2, 2], 1.1, 0.6, 1.85, { shut: 'grain 5a8a86' }), right: row([-2, 2], 1.1, 0.6, 1.85, { shut: 'grain 5a8a86' })
  },
  tailor: {
    high: 2.4, closed: null, drapes: 'cloth b08fd0',
    front: row([-2.9, 0, 2.9], 1.2, 0.6, 1.85, { shut: 'grain 8a5fb0', box: true }), left: row([-2, 2], 1.1, 0.6, 1.85, { shut: 'grain 8a5fb0' }), right: row([-2, 2], 1.1, 0.6, 1.85, { shut: 'grain 8a5fb0' })
  }
}
