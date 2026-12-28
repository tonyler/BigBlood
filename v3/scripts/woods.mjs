// node scripts/woods.mjs : writes src/world/woods.bin, all trees of the lands. Run it again whenever
// flora.js, thickets.js, lands.js or terrain.js plant differently; tests/woods.test.js tells.
import { Worker, isMainThread, parentPort, workerData } from 'node:worker_threads'
import { availableParallelism } from 'node:os'
import { writeFile } from 'node:fs/promises'
if (isMainThread) {
  const many = Math.max(1, availableParallelism() - 1), trees = (await Promise.all(Array.from({ length: many }, (_, k) => new Promise((done, fail) => new Worker(new URL(import.meta.url), { workerData: [k, many] }).on('message', done).on('error', fail))))).flat()
  trees.sort((a, b) => a[1] - b[1] || a[3] - b[3])
  const { pack } = await import('../src/world/afar.js'), data = pack(trees)
  await writeFile(new URL('../src/world/woods.bin', import.meta.url), new Uint8Array(data.buffer))
  console.log(`${trees.length} trees, ${data.byteLength} bytes`)
} else {
  const { plot } = await import('../src/world/flora.js'), [k, many] = workerData, trees = []
  for (let i = -40; i < 40; i++) if ((i + 40) % many === k) for (let j = -40; j < 40; j++) plot(i, j, trees)
  parentPort.postMessage(trees)
}
