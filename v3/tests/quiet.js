// The sound module looks for a page as soon as it is read. Import this first where there is none.
globalThis.addEventListener ??= () => {}
globalThis.window ??= globalThis
globalThis.document ??= { addEventListener() {}, hidden: false, querySelector: () => null }
globalThis.localStorage ??= { getItem: () => null, setItem() {} }
globalThis.fetch = async () => ({ ok: false })
