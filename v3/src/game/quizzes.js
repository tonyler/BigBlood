// What a quiz is made of, for whoever writes one (src/host.js) and for the referee, who believes no page (server/quiz.js).
export const QUIZZES = {
  title: 40, asked: 100, answer: 40,   // letters
  many: 30, least: 2, most: 4,         // questions in a quiz, and answers to one
  times: [10, 20, 30, 60],             // seconds to answer
  kept: 30                             // quizzes in one browser
}
// Words of strangers are shown, never read as anything else: on one line, without letters nobody sees.
export const tidy = (text, most) => typeof text === 'string' && text.length <= most * 8 ? [...text.normalize('NFC').replace(/[\p{C}\p{Z}]+/gu, ' ').trim()].slice(0, most).join('').trim() : ''
// A question as it may be asked, or nothing.
export function whole(m) {
  const q = tidy(m?.q, QUIZZES.asked), a = Array.isArray(m?.a) && m.a.length <= QUIZZES.most ? m.a.map(t => tidy(t, QUIZZES.answer)) : []
  return q && a.length >= QUIZZES.least && a.every(Boolean) && new Set(a).size === a.length && Number.isInteger(m.right) && m.right >= 0 && m.right < a.length ? { q, a, right: m.right } : null
}
// What is still missing from a question somebody writes, in words, or nothing. Empty places for answers may stay empty.
export function missing({ q, a, right }) {
  const full = a.map(t => tidy(t, QUIZZES.answer)), some = full.filter(Boolean)
  return !tidy(q, QUIZZES.asked) ? 'has no words yet' : some.length < QUIZZES.least ? 'needs at least two answers' : new Set(some).size < some.length ? 'has the same answer twice' : !full[right] ? 'needs its right answer marked' : ''
}
// The same without the empty places, ready to be sent.
export function ready({ q, a, right }) { const some = a.map((t, i) => [tidy(t, QUIZZES.answer), i === right]).filter(([t]) => t); return { q: tidy(q, QUIZZES.asked), a: some.map(([t]) => t), right: some.findIndex(([, is]) => is) } }
// Why a quiz cannot be played yet, or nothing.
export function lacks(z) {
  if (!tidy(z.title, QUIZZES.title)) return 'The quiz has no name yet.'
  const i = z.list.findIndex(missing)
  return i < 0 ? '' : `Question ${i + 1} ${missing(z.list[i])}.`
}
