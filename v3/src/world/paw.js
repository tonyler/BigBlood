// A paw of metal on a wall, or lying on something.
export function paw(k, x, y, z, size, colour) {
  for (const [a, b, r] of [[0, -0.1, 0.4], [-0.48, 0.42, 0.18], [-0.17, 0.64, 0.19], [0.17, 0.64, 0.19], [0.48, 0.42, 0.18]]) k.lathe(x + a * size, y + b * size, z, [[0, 0.03], [r * size, 0.02], [r * size, 0]].reverse(), colour, { sides: 10, tip: 90 })
}
