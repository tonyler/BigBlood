// Planes things down in a thread of its own, see plain.js, so that walking past a house never stutters.
import { plain } from './plain.js'
onmessage = ({ data: [n, lists, cell, written, bare] }) => {
  const out = plain(lists, cell, written, bare)
  postMessage([n, out], Object.values(out).map(list => list.buffer))
}
