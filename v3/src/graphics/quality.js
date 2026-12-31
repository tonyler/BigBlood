// How much is drawn, and how finely. Metres, dots and counts. `plants`: how far out they are drawn one
// by one; `woods`: from there on trees are cards, up to here, where everything has turned into haze.
// `haze`: where the mist ends that lies closer on phones, see haze.js; 0: none. `rooms`: from how near
// one sees into the houses. `close`: how far off things are still drawn finely, 1 being all the way.
// `signs`: how large the sheet is for the signs close by, see closer.js.
// `prep`: how much of the time to get things ready ahead may be used in one frame.
const ALL = { haze: 0, rooms: 46, close: 1, prep: 1 }
export const QUALITY = {
  high: { ...ALL, shadow: 2048, reach: 42, taps: 7, mirror: 768, samples: 4, pixels: 3.6e6, least: 1.25, sharp: 8, signs: 2048, blades: 9, grass: 1.25, folk: 260, split: 1.6, plants: 290, woods: 1450 },
  mid: { ...ALL, shadow: 2048, reach: 36, taps: 5, mirror: 640, samples: 4, pixels: 1.9e6, least: 1, sharp: 4, signs: 2048, blades: 8, grass: 1.1, folk: 210, split: 1.3, plants: 230, woods: 1400 },
  low: { ...ALL, shadow: 1024, reach: 30, taps: 4, mirror: 480, samples: 2, pixels: 1.1e6, least: 1, sharp: 2, signs: 1024, blades: 6.5, grass: 0.95, folk: 170, split: 1.1, plants: 180, woods: 1300 },
  // Phones: a good one, and one that is modest or some years old.
  phone: { shadow: 1024, reach: 30, taps: 4, mirror: 400, samples: 2, pixels: 1.4e6, least: 1, sharp: 2, signs: 1024, blades: 6.5, grass: 0.95, folk: 130, split: 1.1, plants: 150, woods: 640, haze: 640, rooms: 32, close: 0.7, prep: 0.5 },
  pocket: { shadow: 1024, reach: 26, taps: 3, mirror: 0, samples: 2, pixels: 0.8e6, least: 1, sharp: 2, signs: 1024, blades: 5, grass: 0.85, folk: 100, split: 0.95, plants: 110, woods: 440, haze: 440, rooms: 26, close: 0.55, prep: 0.4 }
}
const BELOW = { high: 'mid', mid: 'low', low: 'pocket', phone: 'pocket' }, ABOVE = { pocket: 'phone', low: 'mid', mid: 'high' }

// Chips in phones that are strong enough for `phone`, by the name the browser gives them: the big
// ones of the last years. Of iPhones only "Apple GPU" is told.
const strong = name => {
  const adreno = +/adreno\D*(\d{3})\b/.exec(name)?.[1]
  return adreno >= 725 && adreno !== 810 || /immortalis|mali-g7\d\d|mali-g1\b|xclipse 9|apple (a1[5-9]|a[2-9]\d|m\d)/.test(name)
}
// Chips known to be modest, whatever else the phone has.
const modest = name => /adreno|mali|xclipse|powervr (rogue|ge|gm)/.test(name) && !strong(name)

// Which of them suits a device. gpu: what its graphics chip calls itself, as far as the browser tells;
// some browsers give false numbers for cores and memory, so a known name counts for more.
export function grade({ fine = true, hand = !fine, cores = 4, memory = 8, gpu = '' }) {
  const name = gpu.toLowerCase(), told = /\b(rtx|gtx|geforce|quadro|radeon (rx|pro)|apple m\d|arc\b)/.test(name)
  // No graphics chip at work at all: the least there is.
  if (/swiftshader|llvmpipe|software|basic render/.test(name)) return 'pocket'
  if (hand) return strong(name) || !modest(name) && cores >= (/apple/.test(name) ? 6 : 8) && memory >= 6 ? 'phone' : 'pocket'
  if (told) return cores >= 4 ? 'high' : 'mid'
  if (/intel|uhd|iris|mali|adreno|vega|radeon\(tm\) graphics|radeon graphics/.test(name)) return 'mid'
  return cores >= 8 && memory >= 8 ? 'high' : cores >= 4 ? 'mid' : 'low'
}
export const lower = name => BELOW[name] ?? name
export const higher = name => ABOVE[name] ?? name

// What the game learned by itself on this device: { could, grade, at, no }. A visit that was too much
// makes the next one plainer, one that went easily all along makes it finer, one step at most; `no` is
// what was tried and was too much. After two weeks it is forgotten, for the phone may have been hot.
const WEEKS = 14 * 864e5
const kept = (notes, could, now) => notes?.could === could && notes.at <= now && now - notes.at < WEEKS && (notes.fell ? notes.grade in QUALITY : [lower(could), could, higher(could)].includes(notes.grade)) ? notes : null
// The chip gave up in the middle of a visit, see lost.js: a step plainer, also below what is usual.
export const fell = (could, grade, now) => ({ could, grade: lower(grade), no: grade, at: now, fell: 1 })
export const recall = (notes, could, now) => kept(notes, could, now)?.grade ?? could
// `pace` as in pace.js, `t` milliseconds since the start. The new notes, or null when nothing is new.
export function learn(notes, { could, grade, pace, t, now }) {
  if (t < 40000 || !pace) return null
  const old = kept(notes, could, now), trying = grade !== could && grade === higher(could)
  // What was only tried because the last visit went well has to go well, too.
  if (pace.beaten || trying && pace.step >= 4) {
    const next = lower(grade)
    return next === grade || next === old?.grade || grade === lower(could) ? null : { could, grade: next, no: grade, at: now }
  }
  const next = grade !== could && grade === lower(could) ? could : higher(grade)
  return pace.easy < 60 || trying || next === grade || next === old?.no || next === old?.grade ? null : { could, grade: next, at: now }
}

// What this device is, asked once on a canvas that is thrown away.
export function machine(fine) {
  let gpu = ''
  try {
    const gl = document.createElement('canvas').getContext('webgl'), info = gl.getExtension('WEBGL_debug_renderer_info')
    gpu = String(gl.getParameter(info ? info.UNMASKED_RENDERER_WEBGL : gl.RENDERER))
    gl.getExtension('WEBGL_lose_context')?.loseContext()
  } catch { /* it does not say */ }
  // A phone with a mouse is still a phone, and an iPad calls itself a Mac.
  const { userAgent = '', maxTouchPoints = 0 } = navigator, hand = !fine || /android|iphone|ipad|ipod/i.test(userAgent) || /macintosh/i.test(userAgent) && maxTouchPoints > 1
  return { fine, hand, gpu, cores: navigator.hardwareConcurrency ?? 4, memory: navigator.deviceMemory ?? 8 }
}
