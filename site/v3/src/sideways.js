// Sunvale is played sideways. On a phone held upright the whole page lies on its side from the start
// (the styles in index.html do that), and the player just tilts the phone. Where a page may, it also
// fills the screen and has the phone keep it sideways; iPhones do not allow that, nor do browsers inside other apps.
// Everything that asks for the size of the page or the place of a finger asks here.
const upright = matchMedia('(pointer:coarse) and (orientation:portrait)')
const canTurn = !!(document.fullscreenEnabled && screen.orientation?.lock) && !matchMedia('(pointer:fine)').matches
let asked = false

// Where one writes, and a keyboard may lie over the page.
export const WRITES = 'textarea,input:not([type=range]):not([type=checkbox])'
export const page = {
  get laid() { return upright.matches },
  get wide() { return page.laid ? innerHeight : innerWidth },
  get high() { return page.laid ? innerWidth : innerHeight },
  // The page's top is then the right edge of the screen, its left edge the top.
  at: a => page.laid ? [a.clientY, innerWidth - a.clientX] : [a.clientX, a.clientY],
  left: box => page.laid ? box.top : box.left,
  // Only a touch of the player may ask for it, and once is enough.
  fills() {
    if (!canTurn || asked) return
    asked = true
    document.documentElement.requestFullscreen({ navigationUI: 'hide' }).then(() => screen.orientation.lock('landscape')).catch(() => {})
  },
  turned(tell) { upright.addEventListener('change', tell) }
}
// Safari leaves the page pushed aside after a turn or the keyboard.
const home = () => { if (!document.activeElement?.matches?.(WRITES) && (scrollX || scrollY)) scrollTo(0, 0) }
addEventListener('resize', home)
addEventListener('focusout', () => setTimeout(home, 60))
