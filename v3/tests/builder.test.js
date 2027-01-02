import test from 'node:test'
import assert from 'node:assert/strict'
import { createServer } from 'node:http'
import { builds, MODELS } from '../src/builder.js'
import { piece, weigh } from '../src/game/works.js'
import { SAMPLES } from '../src/world/samples.js'

// Somebody who answers like Anthropic's computers, with the lines a test gives; nothing here asks the real ones.
async function stand(answers) {
  const heard = [], s = createServer(async (q, r) => {
    let body = ''; for await (const c of q) body += c
    heard.push({ key: q.headers.authorization ?? q.headers['x-api-key'], direct: q.headers['anthropic-dangerous-direct-browser-access'], url: q.url, beta: q.headers['anthropic-beta'], ...JSON.parse(body) })
    const a = answers[heard.length - 1]
    if (a.status) { r.writeHead(a.status, { 'content-type': 'application/json', 'x-should-retry': 'false' }); r.end(JSON.stringify({ type: 'error', error: { type: a.type, message: a.message ?? a.type } })); return }
    r.writeHead(200, { 'content-type': 'text/event-stream' })
    const e = (type, more) => r.write(`event: ${type}\ndata: ${JSON.stringify({ type, ...more })}\n\n`)
    e('message_start', { message: { id: 'm', type: 'message', role: 'assistant', model: 'x', content: [], stop_reason: null, stop_sequence: null, usage: { input_tokens: 1000, cache_read_input_tokens: 10000, cache_creation_input_tokens: 0, output_tokens: 1 } } })
    // What it looks up first: blocks as they are, `input` in parts.
    const first = a.first ?? []
    first.forEach(({ input, ...b }, index) => {
      e('content_block_start', { index, content_block: input ? { ...b, input: {} } : b })
      if (input) for (const partial_json of JSON.stringify(input).match(/.{1,7}/g)) e('content_block_delta', { index, delta: { type: 'input_json_delta', partial_json } })
      e('content_block_stop', { index })
    })
    const index = first.length, ends = (stop, more) => { e('message_delta', { delta: { stop_reason: stop, stop_sequence: null }, usage: { output_tokens: 2000, ...more } }); e('message_stop', {}); r.end() }
    if (a.text === undefined) { ends(a.stop, a.usage); return }
    e('content_block_start', { index, content_block: { type: 'text', text: '' } })
    // Cut in the middle of lines, as it really comes.
    for (let i = 0; i < a.text.length; i += 37) e('content_block_delta', { index, delta: { type: 'text_delta', text: a.text.slice(i, i + 37) } })
    if (a.hangs) return
    e('content_block_stop', { index }); ends(a.stop ?? 'end_turn', a.usage)
  })
  await new Promise(y => s.listen(0, '127.0.0.1', y))
  return { heard, base: `http://127.0.0.1:${s.address().port}`, close() { s.closeAllConnections(); s.close() } }
}
const site = { size: [6, 5, 6], room: 9000, walls: 450, ground: [[0, 0, 0], [0, 0.1, 0], [0.2, 0.3, 0.2]], zone: 'a plot for a home', near: '' }
const box = (x, more = {}) => ({ do: 'box', at: [x, 0, 0], size: [1, 1, 1], paint: 'planks a87a4c', ...more }), words = (...l) => l.map(p => JSON.stringify(p)).join('\n')
const run = async (answers, more = {}) => { const s = await stand(answers), seen = []; try { return { ...await builds({ key: 'k', model: 'claude-opus-5-6', wish: 'a hut', site, base: s.base, said: x => seen.push(x), ...more }), heard: s.heard, seen } } finally { s.close() } }

test('all samples can be built as they are', () => {
  for (const { title, size, list, says } of SAMPLES) { const w = weigh(list, size); assert.deepEqual(w.wrong, [], title); assert.ok(says && w.triangles < 12000, title); assert.deepEqual(w.pieces, list.map(p => piece(p)), title) }
})
test('an answer becomes a list, piece by piece', async () => {
  const r = await run([{ text: '```json\n' + words({ do: 'title', text: 'Hut' }, box(-1), box(1)) + '\n```' }])
  assert.equal(r.title, 'Hut'); assert.deepEqual(r.list, [piece(box(-1)), piece(box(1))]); assert.deepEqual(r.wrong, []); assert.equal(r.cut, null)
  assert.deepEqual(r.seen.map(s => s.list.length), [0, 1, 2])
  assert.ok(Math.abs(r.dollars - (1000 * 4 + 10000 * 4 * 0.05 + 2000 * 20) / 1e6) < 1e-9)
  const [q] = r.heard; assert.match(q.key, /^(Bearer )?k$/); assert.equal(q.model, 'claude-opus-5-6'); assert.equal(q.stream, true); assert.match(q.messages[0].content, /a hut/); assert.match(q.url, /\/v1\/messages/)
})
test('what cannot be built goes back once more, with the reason', async () => {
  const r = await run([{ text: words(box(0), box(9), { do: 'box', at: [0, 0], size: [1, 1, 1], paint: 'x' }) + '\n{"do":"box",' }, { text: words(box(2)) }])
  assert.deepEqual(r.list, [piece(box(0)), piece(box(2))]); assert.equal(r.heard.length, 2)
  const [, a, b] = r.heard[1].messages; assert.equal(a.role, 'assistant'); assert.match(b.content, /reaches from x 8\.50/); assert.match(b.content, /no JSON/); assert.match(b.content, /three numbers/)
})
test('a change drops lines and adds others; too much is made less', async () => {
  const list = [piece(box(-2)), piece(box(0)), piece(box(2))]
  const r = await run([{ text: words({ do: 'drop', lines: [2] }, box(0, { size: [2, 1, 1] })) }], { list })
  assert.deepEqual(r.list, [list[0], list[2], piece(box(0, { size: [2, 1, 1] }))]); assert.match(r.heard[0].messages[0].content, /\n2 \{"do":"box","at":\[0,0,0\]/)
  const many = { do: 'group', at: [-2, 0, 0], n: 200, step: [0.02, 0, 0], of: [box(0, { size: [0.1, 1, 0.1] })] }
  const t = await run([{ text: words(box(0), many) }, { text: words({ do: 'drop', lines: [2] }) }], { site: { ...site, room: 5000 } })
  assert.deepEqual(t.list, [piece(box(0))]); assert.deepEqual(t.wrong, []); assert.match(t.heard[1].messages[2].content, /there is room for 5000/)
})
test('a no stays a no, and what stood there stays', async () => {
  const list = [piece(box(0))], r = await run([{ text: words({ do: 'no', why: 'Not here.' }) }], { list }); assert.equal(r.no, 'Not here.'); assert.deepEqual(r.list, list); assert.equal(r.heard.length, 1)
  const s = await run([{ text: '', stop: 'refusal' }], { list }); assert.equal(s.cut, 'refused'); assert.deepEqual(s.list, list)
})
test('whoever stops it keeps what is there already', async () => {
  const go = new AbortController(), r = await run([{ text: words(box(-1), box(1)) + '\n', hangs: true }], { signal: go.signal, said: ({ list }) => { if (list.length === 2) go.abort() } })
  assert.equal(r.cut, 'stopped'); assert.equal(r.list.length, 2); assert.ok(r.dollars > 0)
})
test('every trouble has its word', async () => {
  for (const [status, type, word] of [[401, 'authentication_error', 'key'], [403, 'permission_error', 'may not'], [404, 'not_found_error', 'model'], [402, 'billing_error', 'money'], [400, 'invalid_request_error', 'broken']]) assert.equal((await run([{ status, type }])).cut, word)
  assert.equal((await run([], { base: 'http://127.0.0.1:9' })).cut, 'line')
  assert.ok(Object.values(MODELS).every(m => m.reads < m.writes))
})

const asks = (name, input, id = 't1') => ({ type: 'tool_use', id, name, input }), photo = { title: 'Himeji castle', page: 'https://commons.wikimedia.org/wiki/File:Himeji.jpg', type: 'image/jpeg', data: 'AAAA' }
test('it looks at pictures first, and builds then', async () => {
  const looked = [], find = async words => { looked.push(words); return [photo] }
  const r = await run([{ first: [asks('find_pictures', { words: 'Himeji castle' }), asks('look_at_picture', { url: 'https://a.example/b.jpg' }, 't2'), asks('look_at_picture', { url: 'http://10.0.0.1/x' }, 't3')], stop: 'tool_use' }, { text: words(box(0)) }], { find })
  assert.deepEqual(looked, ['Himeji castle']); assert.deepEqual(r.list, [piece(box(0))]); assert.equal(r.cut, null); assert.equal(r.heard.length, 2)
  const { messages, tools } = r.heard[1]; assert.deepEqual(tools, r.heard[0].tools); assert.deepEqual(tools.map(t => t.name), ['web_search', 'web_fetch', 'find_pictures', 'look_at_picture'])
  assert.equal(messages[1].content[0].input.words, 'Himeji castle'); const [a, b, c] = messages[2].content
  assert.deepEqual(a.content[1], { type: 'image', source: { type: 'base64', media_type: 'image/jpeg', data: 'AAAA' } }); assert.equal(a.tool_use_id, 't1'); assert.equal(b.content[0].source.url, 'https://a.example/b.jpg'); assert.equal(c.is_error, true)
  assert.ok(r.seen.some(s => s.looks === 'Himeji castle')); assert.ok(r.looks.some(l => l.page === photo.page))
  assert.ok(Math.abs(r.dollars - 2 * (1000 * 4 + 10000 * 4 * 0.05 + 2000 * 20) / 1e6) < 1e-9, 'both answers are counted')
})
test('a search of the web may take a break, and costs a cent', async () => {
  const search = [{ type: 'server_tool_use', id: 's1', name: 'web_search', input: { query: 'stave church' } }, { type: 'web_search_tool_result', tool_use_id: 's1', content: [] }], [one, two] = [JSON.stringify(box(-1)), JSON.stringify(box(1))]
  const r = await run([{ first: search, text: one.slice(0, 20), stop: 'pause_turn', usage: { server_tool_use: { web_search_requests: 1, web_fetch_requests: 0 } } }, { text: one.slice(20) + '\n' + two }])
  assert.deepEqual(r.list, [piece(box(-1)), piece(box(1))], 'a line goes on after the break'); assert.deepEqual(r.heard[1].messages.map(m => m.role), ['user', 'assistant'])
  assert.ok(Math.abs(r.dollars - 0.01 - 2 * (1000 * 4 + 10000 * 4 * 0.05 + 2000 * 20) / 1e6) < 1e-9); assert.ok(r.seen.some(s => s.looks === 'stave church'))
})
test('without the web, or without a picture, it builds all the same', async () => {
  const r = await run([{ status: 400, type: 'invalid_request_error', message: 'Web search is not enabled for this organization.' }, { text: words(box(0)) }])
  assert.equal(r.cut, null); assert.equal(r.list.length, 1); assert.deepEqual(r.heard[1].tools.map(t => t.name), ['find_pictures', 'look_at_picture'])
  const s = await run([{ first: [asks('look_at_picture', { url: 'https://a.example/gone.jpg' })], stop: 'tool_use' }, { status: 400, type: 'invalid_request_error', message: 'Unable to download the file.' }, { text: words(box(0)) }])
  assert.equal(s.cut, null); assert.equal(s.list.length, 1); assert.match(s.heard[2].messages[2].content[0].content, /could not be loaded/)
  const t = await run([{ status: 400, type: 'invalid_request_error', message: 'Something else.' }]); assert.equal(t.cut, 'broken')
})
test('it does not look for ever', async () => {
  let n = 0; const r = await run(Array.from({ length: 20 }, (_, i) => ({ first: [asks('find_pictures', { words: 'a' }, 't' + i)], stop: 'tool_use' })), { find: async () => { n++; return [] } })
  assert.equal(n, 6); assert.equal(r.cut, 'long'); assert.ok(r.heard.length <= 17); assert.match(r.heard.at(-1).messages.at(-1).content[0].content, /enough pictures/)
})
test('pictures of the player go along with the wish', async () => {
  const r = await run([{ text: words(box(0)) }], { pictures: [photo] }), [{ content }] = r.heard[0].messages
  assert.equal(content[0].source.data, 'AAAA'); assert.match(content[1].text, /brought this picture along[^]*a hut/)
})
