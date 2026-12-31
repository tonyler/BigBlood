// Sunvale is played sideways. A phone held upright shows how to turn it, but many phones will
// not turn: the owner locked the rotation, or the page is open inside another app. There a tap
// lays the whole page on its side instead, and the player just tilts the phone.
// Everything that asks for the size of the page or the place of a finger asks here.
const upright = matchMedia('(pointer:coarse) and (orientation:portrait)')
let laid = false

// Where one writes, and a keyboard may lie over the page.
export const WRITES = 'textarea,input:not([type=range]):not([type=checkbox])'
export const page = {
  get upright() { return upright.matches },
  get laid() { return laid && upright.matches },
  // Held upright and not laid on its side: nothing to play yet.
  get waits() { return upright.matches && !laid },
  get wide() { return page.laid ? innerHeight : innerWidth },
  get high() { return page.laid ? innerWidth : innerHeight },
  // The page's top is then the right edge of the screen, its left edge the top.
  at: a => page.laid ? [a.clientY, innerWidth - a.clientX] : [a.clientX, a.clientY],
  left: box => page.laid ? box.top : box.left,
  lay() { laid = true; document.body.classList.add('laid') },
  turned(tell) { upright.addEventListener('change', tell) }
}
// Safari leaves the page pushed aside after a turn or the keyboard.
const home = () => { if (!document.activeElement?.matches?.(WRITES) && (scrollX || scrollY)) scrollTo(0, 0) }
addEventListener('resize', home)
addEventListener('focusout', () => setTimeout(home, 60))
