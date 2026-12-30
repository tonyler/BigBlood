// Some of the game's files look for a page as soon as they are read. Here is none.
globalThis.addEventListener ??= () => {}
globalThis.window ??= globalThis
globalThis.document ??= { addEventListener() {}, hidden: false, querySelector: () => null }
globalThis.localStorage ??= { getItem: () => null, setItem() {} }
