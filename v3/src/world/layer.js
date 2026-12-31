import { lays } from './masonry.js'
onmessage = async ({ data: [n, id, works] }) => {
  try { const made = await lays(id, works); postMessage([n, made], [...Object.values(made.lists), made.veils, made.bare].map(l => l.buffer)) } catch (e) { postMessage([n, null, e.message]) }
}
