// The little drawings on the touch buttons: what a button does, without a word. White with an
// ink edge, on a square of 48. A button that deals with a thing shows that thing's own picture,
// and one of BADGES on it.
const both = (d, more = '') => `<g class="edge">${d}</g><g class="face">${d}</g>${more}`
const line = d => both(`<path d="${d}"/>`)
const svg = inside => `<svg viewBox="0 0 48 48" aria-hidden="true">${inside}</svg>`
const WHEEL = '<circle cx="24" cy="24" r="16"/><circle cx="24" cy="24" r="4"/><path d="M8.5 22H20M28 22h11.5M24 28v11.5"/>'
const CHUTE = '<path d="M7 24a17 16 0 0 1 34 0q-4-4-8.5 0-4-4-8.5 0-4-4-8.5 0-4-4-8.5 0zM8 25l14 15M40 25 26 40M24 25v13"/><path d="M20 39h8v4h-8z"/>'
const DOG = '<path d="M13 22 9 8q8 1 12 8h6q4-7 12-8l-4 14q2 6-2 11-4 5-9 5t-9-5q-4-5-2-11z"/>'

export const GLYPHS = {
  jump: line('M24 34V9M13 20 24 9l11 11M12 41h24'),
  // A dog flat in the air.
  dive: line('M9 17q10-9 22 1l8 7M29 28l10-3 0-10M8 28h11M6 36h9'),
  chute: both(CHUTE),
  // The two pedals of a car.
  gas: both('<rect x="14" y="5" width="20" height="38" rx="6"/><path d="M20 14h8M20 21.5h8M20 29h8"/>'),
  brake: both('<rect x="6" y="11" width="36" height="25" rx="6"/><path d="M15.5 19v9M24 19v9M32.5 19v9"/>'),
  turn: line('M15 14 5 24l10 10M33 14l10 10-10 10M5 24h13M43 24H30'),
  low: line('M12 11l12 12 12-12M24 23V6M12 32h24M12 40h24'),
  boost: line('M12 25 24 13l12 12M12 38l12-12 12 12'),
  use: both('<path d="M15 25V12a3 3 0 0 1 6 0v10V8a3 3 0 0 1 6 0v14V11a3 3 0 0 1 6 0v15q0 14-11 14-6 0-10-7l-5-8q3-3 8 0z"/>'),
  talk: both('<path d="M9 11h30v20H24l-9 8v-8H9z"/><path d="M17 21h.1M24 21h.1M31 21h.1"/>'),
  radio: both('<path d="M14 20h20v21H14zM19 20V7"/><path d="M20 27h8M20 33h8M28 14a7 7 0 0 1 5-6M35 16a4 4 0 0 1 3-4"/>'),
  sit: line('M15 7v20h18M15 27v13M33 27v13M15 17h0'),
  rise: line('M24 32V9M14 19 24 9l10 10M10 40h28'),
  drive: both(WHEEL),
  ride: both(DOG),
  fly: both('<path d="M24 5q4 5 3.5 13L43 27v5l-15.5-4-1 9 5 4v3L24 42l-7.5 2v-3l5-4-1-9L5 32v-5l15.5-9Q20 10 24 5z"/>'),
  out: line('M26 8H10v32h16M20 24h20M32 15l9 9-9 9'),
  parcel: both('<path d="M10 17 24 11l14 6v17l-14 7-14-7z"/><path d="M10 17l14 7 14-7M24 24v17M17 14l14 7v6"/>'),
  flag: both('<path d="M13 42V7M13 8h23l-6 8 6 8H13"/>'),
  dance: both('<path d="M18 36V11l19-4v25M18 18l19-4"/><circle cx="13.5" cy="36" r="4.5"/><circle cx="32.5" cy="32" r="4.5"/>'),
  stop: both('<path d="M14 14h20v20H14z"/>'),
  climb: line('M24 5v38M24 12l-9 5M24 21l9 5M24 30l-9 5M35 14V5M31 9l4-4 4 4'),
  bite: line('M6 13q18-9 36 0M6 35q18 9 36 0M13 11l4 7 4-9M27 9l4 9 4-7M13 37l4-7 4 9M27 39l4-9 4 7M3 24h42'),
  loose: line('M24 5v16M24 27v14M16 33l8 8 8-8'),
  dress: both('<path d="M17 9q7 6 14 0l11 7-5 9-5-3v18H16V22l-5 3-5-9z"/>'),
  eat: both('<path d="M39 17A17 17 0 1 0 41 27q-5 1-6-3-5 0-4-5 2-4 8-2z"/><path d="M19 19h.1M17 29h.1M27 32h.1"/>'),
  look: both('<path d="M5 24q19-24 38 0-19 24-38 0z"/><circle cx="24" cy="24" r="5"/>'),
  away: line('M5 20q19 18 38 0M12 27l-4 6M24 30v7M36 27l4 6'),
  flame: both('<path d="M25 5q2 9 8 14 5 5 4 12-2 11-13 11T11 32q-1-7 5-12 1 4 4 5Q18 13 25 5z"/>'),
  smoke: line('M14 42h20M24 34q-8-5 0-11t0-15'),
  pull: line('M40 24H12M22 13 11 24l11 11'),
  horn: both('<path d="M8 19h8l14-9v28l-14-9H8zM36 18q4 6 0 12"/>'),
  again: line('M38 24A14 14 0 1 1 33 13M34 4v10H24'),
  slide: both('<path d="M14 40c0-9 14-9 14-18S16 14 18 7M23 41c0-9 14-9 14-18S27 15 28 8"/>'),
  splat: both('<path d="M24 8q3 7 9 4 4-1 3 4-1 5 5 7 5 3-1 6-6 2-3 8 2 6-4 5-5-1-7 1-4 5-6-1-1-6-7-5-6 1-4-5 3-5-2-8-3-5 3-6 7 0 7-6 1-6 5-4z"/>'),
  load: line('M38 20A15 15 0 0 0 11 18M10 28a15 15 0 0 0 27 2M10 9v10h10M38 39V29H28'),
  ball: both('<circle cx="24" cy="24" r="17"/><path d="M8 19q16 9 32 0M24 7v34"/>'),
  take: line('M14 22v-8M20 20V9M27 20V9M34 23V13M14 22c-5-3-7 1-4 5l6 9q3 5 9 5 10 0 10-11v-7'),
  start: both('<path d="M15 9l24 15-24 15z"/>'),
  put: line('M9 24l4 17h22l4-17zM24 5v13M18 12l6 6 6-6'),
  // A paw over a plate.
  press: both('<path d="M24 16q7 0 8 7 0 5-8 4-8 1-8-4 1-7 8-7zM9 35h30v6H9z"/><circle cx="12.5" cy="16" r="3.2"/><circle cx="19.5" cy="9" r="3.2"/><circle cx="28.5" cy="9" r="3.2"/><circle cx="35.5" cy="16" r="3.2"/>'),
  read: both('<path d="M24 13q-8-5-17-3v26q9-2 17 3 8-5 17-3V10q-9-2-17 3zM24 13v26"/>'),
  // A rod drawn back, one with a fish under its line, and a reel with its handle.
  cast: both('<path d="M7 42 30 12"/><path d="M30 12q12-4 11 14M41 26v6M37 34a4 4 0 0 0 8 0"/>'),
  hook: both('<path d="M24 5v19a8 8 0 1 1-14-5M10 19l-3 6M10 19l5 4M24 5h.1"/><path d="M38 40V16M31 23l7-7 7 7"/>'),
  reel: both('<circle cx="21" cy="27" r="14"/><circle cx="21" cy="27" r="4"/><path d="M24 24 37 11M33 7l8 8"/>'),
  // A piece of land, and a flag on it.
  plot: both('<path d="M5 33l19-10 19 10-19 10z"/><path d="M24 33V6M24 7h14l-4 5 4 5H24"/>')
}
// Which drawing belongs to which word of the game, see action() and the words in kinds.js.
export const DRAWS = {
  'Talk': 'talk', 'Ask': 'talk', 'Change clothes': 'dress', 'Sit': 'sit', 'Go up': 'radio', 'Go on stage': 'radio', 'Get up': 'rise', 'Drive': 'drive', 'Ride': 'drive', 'Ride along': 'ride', 'Fly': 'fly', 'Get out': 'out', 'To flag': 'flag',
  'Let down': 'put', 'Pull up': 'pull', 'Cast': 'cast', 'Hook': 'hook', 'Reel in': 'reel',
  'Dance': 'dance', 'Stop': 'stop', 'Climb': 'climb', 'Let go': 'loose', 'Bite': 'bite', 'Take back': 'again', 'Put in': 'put', 'Press': 'press', 'Read': 'read', 'See the plots': 'plot', 'See this plot': 'plot',
  'Eat': 'eat', 'Look': 'look', 'Aim': 'splat', 'Lower': 'away', 'Light': 'flame', 'Put out': 'smoke', 'Pull': 'pull', 'Horn': 'horn',
  'Pick a map': 'flag', 'Pick a track': 'flag', 'Pick a run': 'flag', 'Pick an arena': 'flag', 'Pick a court': 'flag', 'Pick a pitch': 'flag', 'Pick a round': 'flag', 'Shoot': 'splat', 'Reload': 'load', 'Restart': 'again', 'Start': 'start', 'Join': 'start', 'Next': 'start', 'Winners': 'flag', 'Play': 'start', 'Sniff': 'look', 'Work': 'press', 'Bark': 'talk', 'Vote': 'press', 'Nobody': 'stop', 'Accuse': 'talk', 'Turn': 'again'
}
const BADGES = {
  take: '<path d="M9 14V7M5.5 10.5 9 7l3.5 3.5"/>', drop: '<path d="M9 5v7M5.5 8.5 9 12l3.5-3.5"/>', throw: '<path d="M4 13q3-7 9-7M9.5 3.5 13 6l-2.5 3.5"/>'
}
export const glyph = name => svg(GLYPHS[name] ?? GLYPHS.use)
export const thing = (picture, badge) => `<img src="${picture}" alt="" draggable="false"><svg class="badge" viewBox="0 0 18 18" aria-hidden="true"><circle cx="9" cy="9" r="8.4"/>${BADGES[badge]}</svg>`
