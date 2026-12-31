// A voice on the stage of the Town Howl on its way through the referee: small packets of sound, each of them good by
// itself, so whoever comes in later understands the next one. Every sample is told in four bits: how far it is from the one before,
// in steps that grow and shrink with the voice (IMA ADPCM, an open and very old way). No library, and the same everywhere.
const { max, min, abs } = Math
export const SOUND = 5                  // the first byte, beside STEPS, PICTURE and the others
export const RATE = 24000               // samples a second: all of a voice, and no more
export const SAMPLES = 1440             // in one packet: 60 thousandths of a second
export const HEAD = 6                   // kind, whose voice, whether it is the last one for now, the step, where the sound begins (2)
export const BYTES = HEAD + SAMPLES / 2
const MOVE = [-1, -1, -1, -1, 2, 4, 6, 8]
const STEPS = Int16Array.of(7, 8, 9, 10, 11, 12, 13, 14, 16, 17, 19, 21, 23, 25, 28, 31, 34, 37, 41, 45, 50, 55, 60, 66, 73, 80, 88, 97, 107, 118, 130, 143, 157, 173, 190, 209, 230, 253, 279, 307, 337, 371, 408, 449, 494, 544, 598, 658,
  724, 796, 876, 963, 1060, 1166, 1282, 1411, 1552, 1707, 1878, 2066, 2272, 2499, 2749, 3024, 3327, 3660, 4026, 4428, 4871, 5358, 5894, 6484, 7132, 7845, 8630, 9493, 10442, 11487, 12635, 13899, 15289, 16818, 18500, 20350, 22385, 24623, 27086, 29794, 32767)

// What four bits do to the sound, for whoever packs and whoever unpacks.
function follow(s, code) {
  const step = STEPS[s.step], far = (step >> 3) + (code & 4 ? step : 0) + (code & 2 ? step >> 1 : 0) + (code & 1 ? step >> 2 : 0)
  s.at = max(-32768, min(32767, code & 8 ? s.at - far : s.at + far)); s.step = max(0, min(88, s.step + MOVE[code & 7]))
}
// `sound`: samples from -1 to 1. `s`: { at, step } goes from packet to packet, so the first sample of each is right already.
export function pack(sound, s, last = false) {
  const bytes = new Uint8Array(BYTES)
  bytes[0] = SOUND; bytes[2] = last ? 1 : 0; bytes[3] = s.step; bytes[4] = s.at & 255; bytes[5] = s.at >> 8 & 255
  for (let i = 0; i < SAMPLES; i++) {
    const step = STEPS[s.step], gap = Math.round(max(-1, min(1, sound[i] || 0)) * 32767) - s.at, code = (gap < 0 ? 8 : 0) | min(7, abs(gap) * 4 / step | 0)
    follow(s, code); bytes[HEAD + (i >> 1)] |= i & 1 ? code << 4 : code
  }
  return bytes
}
export const sounds = bytes => bytes.length === BYTES && bytes[0] === SOUND && bytes[2] < 2 && bytes[3] < STEPS.length
// Null for what is no packet.
export function unpack(bytes, sound = new Float32Array(SAMPLES)) {
  if (!sounds(bytes)) return null
  const s = { at: (bytes[4] | bytes[5] << 8) << 16 >> 16, step: bytes[3] }
  for (let i = 0; i < SAMPLES; i++) { follow(s, bytes[HEAD + (i >> 1)] >> (i & 1) * 4 & 15); sound[i] = s.at / 32768 }
  return { no: bytes[1], last: bytes[2] === 1, sound }
}
