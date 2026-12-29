// Draws the map of the village (see chart in plan.js) in a thread of its own, while the page builds the houses.
import { chart } from './plan.js'
onmessage = ({ data }) => { const map = chart(data); postMessage(map, [map.buffer]) }
