// Sews clothes in a thread of its own, see wardrobe.js, so that nobody new in sight makes the game stutter.
import { order } from './wardrobe.js'
onmessage = ({ data }) => {
  const done = order(...data)
  // The lists of numbers are sent as copies: the next piece may need them once more.
  postMessage(done)
}
