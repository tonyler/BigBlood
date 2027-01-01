// The sound module looks for a page as soon as it is read. Import this first where there is none.
globalThis.addEventListener ??= () => {}
globalThis.window ??= globalThis
globalThis.document ??= { addEventListener() {}, hidden: false, querySelector: () => null, body: { classList: { toggle() {} } } }
globalThis.localStorage ??= { getItem: () => null, setItem() {} }
globalThis.matchMedia ??= () => ({ matches: false, addEventListener() {} })
globalThis.fetch = async () => ({ ok: false })
