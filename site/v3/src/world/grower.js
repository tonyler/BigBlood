// Plants the squares of flora.js in a thread of its own, so that flying over the woods never stutters.
import { plot } from './flora.js'
onmessage = ({ data: [i, j] }) => {
  const one = plot(i, j)
  postMessage([i, j, one], one.walls.buffer ? [one.v.buffer, one.walls.buffer] : [one.v.buffer])
}
