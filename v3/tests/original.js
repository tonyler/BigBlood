// Runs the published Blood build beside the port, so both can be compared number for number.
import { readFile } from 'node:fs/promises'

const { instance } = await WebAssembly.instantiate(await readFile(new URL('../../site/walk.wasm', import.meta.url)))
export const wasm = instance.exports
wasm.__wasm_call_ctors?.()

export class Block {
  constructor(Type, length) {
    this.Type = Type; this.length = length
    this.ptr = Number(wasm.blood_alloc(length * Type.BYTES_PER_ELEMENT, 16))
  }
  // Views are made fresh, because growing the memory detaches old ones.
  get view() { return new this.Type(wasm.memory.buffer, this.ptr, this.length) }
}
export const floats = n => new Block(Float32Array, n)
export const SOURCE = 1440000
