// How much is drawn, and how finely. Metres, dots and counts. `plants`: how far out they are drawn one
// by one; `woods`: from there on trees are cards, up to here, where everything has turned into haze.
export const QUALITY = {
  high: { shadow: 2048, reach: 42, taps: 7, mirror: 768, samples: 4, pixels: 3.6e6, least: 1.25, sharp: 8, blades: 9, grass: 1.25, folk: 260, split: 1.6, plants: 290, woods: 1450 },
  mid: { shadow: 2048, reach: 36, taps: 5, mirror: 640, samples: 4, pixels: 1.9e6, least: 1, sharp: 4, blades: 8, grass: 1.1, folk: 210, split: 1.3, plants: 230, woods: 1400 },
  low: { shadow: 1024, reach: 30, taps: 4, mirror: 480, samples: 2, pixels: 1.1e6, least: 1, sharp: 2, blades: 6.5, grass: 0.95, folk: 170, split: 1.1, plants: 180, woods: 1300 }
}
const ORDER = ['low', 'mid', 'high']

// Which of them suits a computer. gpu: what its graphics chip calls itself, as far as the browser tells.
export function grade({ fine = true, cores = 4, memory = 8, gpu = '' }) {
  const name = gpu.toLowerCase(), told = /\b(rtx|gtx|geforce|quadro|radeon (rx|pro)|apple m\d|arc\b)/.test(name)
  if (/swiftshader|llvmpipe|software|basic render/.test(name)) return 'low'
  if (!fine) return cores >= 8 && memory >= 6 || /apple (a1[5-9]|a[2-9]\d|gpu)/.test(name) && cores >= 6 ? 'mid' : 'low'
  if (told) return cores >= 4 ? 'high' : 'mid'
  if (/intel|uhd|iris|mali|adreno|vega|radeon\(tm\) graphics|radeon graphics/.test(name)) return 'mid'
  return cores >= 8 && memory >= 8 ? 'high' : cores >= 4 ? 'mid' : 'low'
}
export const lower = name => ORDER[Math.max(0, ORDER.indexOf(name) - 1)]
// What this computer is, asked once on a canvas that is thrown away.
export function machine(fine) {
  let gpu = ''
  try {
    const gl = document.createElement('canvas').getContext('webgl'), info = gl.getExtension('WEBGL_debug_renderer_info')
    gpu = String(gl.getParameter(info ? info.UNMASKED_RENDERER_WEBGL : gl.RENDERER))
    gl.getExtension('WEBGL_lose_context')?.loseContext()
  } catch { /* it does not say */ }
  return { fine, gpu, cores: navigator.hardwareConcurrency ?? 4, memory: navigator.deviceMemory ?? 8 }
}
