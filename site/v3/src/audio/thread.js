// What runs on the browser's own audio thread, where no picture that takes too long can make it stutter; see flow.js.
import { Listener, Teller } from './flow.js'

registerProcessor('teller', class extends AudioWorkletProcessor {
  constructor() {
    super()
    this.teller = new Teller(sampleRate, bytes => this.port.postMessage(bytes, [bytes.buffer]))
    this.port.onmessage = ({ data }) => this.teller.opens(data)
  }
  process([[sound]]) { if (sound) this.teller.feed(sound); return true }
})
registerProcessor('listener', class extends AudioWorkletProcessor {
  constructor() {
    super()
    this.listener = new Listener(sampleRate); this.over = false
    this.port.onmessage = ({ data }) => { if (data) this.listener.hears(data); else this.over = true }
  }
  process(_, [[out]]) { this.listener.plays(out); return !this.over }
})
