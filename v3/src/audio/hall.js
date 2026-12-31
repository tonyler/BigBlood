import { herald, speaks } from './sound.js'

// The voices of the Town Howl in this browser: the microphone on its way to the referee, and everybody who
// speaks there on the way to the ears. Both run on the audio thread, see thread.js.
const FILE = () => new URL('./thread.js', import.meta.url).href + new URL(import.meta.url).search
let loads = null, ready = false
// If the line broke it is tried again a little later.
const thread = ctx => loads ??= (ctx?.audioWorklet?.addModule(FILE()) ?? Promise.reject()).then(() => { ready = true }, () => { setTimeout(() => { loads = null }, 5000) })

export class Voicebox {
  // `send(bytes)`: a packet for the referee.
  constructor(send) { this.send = send; this.all = new Map(); this.teller = null; this.stream = null; this.open = false }
  // Somebody came in: what is needed to hear is fetched before the first word.
  wakes() { const ctx = speaks(this.open); if (ctx) thread(ctx) }
  // The right to speak and the microphone together. A new stream takes the place of the old one.
  async speak(stream, open) {
    if (open === this.open && (!open || stream === this.stream)) return
    if (stream !== this.stream) this.shuts()
    this.open = open; this.stream = stream
    const ctx = speaks(open)
    if (open && !this.teller) {
      await thread(ctx)
      // It may be over before it began.
      if (!ready || !this.open || this.stream !== stream || this.teller) { if (!ready) this.open = false; return }
      const from = ctx.createMediaStreamSource(stream), to = new AudioWorkletNode(ctx, 'teller', { numberOfOutputs: 0, channelCount: 1, channelCountMode: 'explicit' })
      to.port.onmessage = ({ data }) => { if (this.open) this.send(data) }
      from.connect(to); this.teller = { from, to }
    }
    this.teller?.to.port.postMessage(open)
  }
  shuts() { this.teller?.from.disconnect(); this.teller = null }
  // A packet of somebody's voice.
  hears(id, bytes, volume = 1) {
    let one = this.all.get(id)
    if (!one) {
      let node
      const sound = herald(id, ctx => {
        if (!ready) { thread(ctx); return [ctx.createGain(), () => {}] }
        node = new AudioWorkletNode(ctx, 'listener', { numberOfInputs: 0, outputChannelCount: [1] })
        return [node, () => node.port.postMessage(null)]
      })
      if (!node) { sound?.stop(); return }
      this.all.set(id, one = { node, sound })
    }
    one.sound.volume = volume
    one.node.port.postMessage(bytes, [bytes.buffer])
  }
  // Only these may still be heard.
  keeps(ids) { for (const [id, { sound }] of this.all) if (!ids.includes(id)) { sound.stop(); this.all.delete(id) } }
  speaking(id) { return !!this.all.get(id)?.sound.speaking }
}
