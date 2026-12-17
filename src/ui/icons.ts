// Small two-tone and shaded pictograms, shared across the HUD and menus.
const art = {
  basket:
    '<path stroke="#894732" stroke-width="2.8" d="M5 13V8l4-5h6l4 5v5"/><path fill="#68a043" d="m9 11-5-1-2-5 6 1z"/><path fill="#dc563d" d="M10 13V9l3-2h4l2 2v4z"/><path fill="#e69b48" d="M2 11h20l-3 10H5z"/><path stroke="#ffe19a" d="M4 13h16M6 17h12M9 14v5m6-5v5"/>',
  phone:
    '<path fill="#477363" d="M5 1h14v22H5z"/><path fill="#e0f6c5" d="M7 4h10v14H7z"/><path stroke="#517541" stroke-width="2" d="M12 15v-5H9V8h3v3h2V8h1"/><path stroke="#fff1bb" d="M11 20h2"/>',
  lens: '<path fill="#bd783a" d="m13 16 3-3 6 6-3 3z"/><circle cx="10" cy="10" r="8" fill="#ebbf62"/><circle cx="10" cy="10" r="6" fill="#a7dfdf"/><path stroke="#fff" stroke-width="2" d="M7 10V8h2V7h2"/>',
  house:
    '<path fill="#7592a4" d="M4 11h16v10H4z"/><path fill="#fcce57" d="M10 13h5v8h-5z"/><path fill="#bd6741" d="M1 11 12 2l11 9h-4l-7-6-7 6z"/><path stroke="#fff" d="M7 13v4"/>',
  shed: '<path fill="#c55543" d="M3 9h18v12H3z"/><path fill="#835346" d="m1 10 3-6 8-3 8 3 3 6h-3l-2-4-6-2-6 2-2 4z"/><path stroke="#ffeccd" d="M8 21V10h8v11M8 10l8 11m-8 0 8-11"/>',
  sprout:
    '<path fill="#77ac42" d="M11 14v-4H7V9H5V7H4V4h5v1h2v2h1v3h1V7h1V5h2V4h5v4h-1v2h-2v1h-5v4"/><path fill="#ef9251" d="M6 14h12v3h-1v4H8v-4H6z"/><path d="M7 17h10"/><path stroke="#ffe097" d="M9 15h5"/>',
  folder:
    '<path fill="#d98841" d="M2 5h8v2h10v12H2z"/><path fill="#fff9d6" d="M5 8h13v8H5z"/><path fill="#ffc95c" d="M2 19l3-8h17l-3 8z"/><path stroke="#fff0a5" d="M7 12h12"/>',
  flower:
    '<path fill="#70ac4a" d="M12 20v-5h3v-2h5v4h-2v1h-4v2zM11 18H7v-1H5v-4h4v2h2z"/><path fill="#ffac98" d="M10 2h4v3h4v5h-3v3H9v-3H6V5h4z"/><path fill="#ffcb47" d="M10 6h4v4h-4z"/>',
  gear: '<path fill="#a7b4be" d="M9 2h6v3l2 1 2-1 3 5-3 2v1l3 2-3 5-3-2-1 1v3H9v-3l-2-1-2 2-3-5 3-2v-2L2 9l3-5 3 2 1-1z"/><path fill="#fff0c4" d="M10 9h4v1h1v4h-1v1h-4v-1H9v-4h1z"/>',
  fullscreen: '<path fill="none" stroke-width="2.4" d="M4 10V4h6m4 0h6v6m0 4v6h-6m-4 0H4v-6"/>',
  close: '<path stroke-width="3" d="M5 5l14 14M19 5 5 19"/>',
  coin: '<path fill="#e89722" d="M8 3h8v2h3v3h2v8h-2v3h-3v2H8v-2H5v-3H3V8h2V5h3z"/><path fill="#ffd741" stroke="#fff19b" d="M9 6h6v1h2v2h1v6h-2v2H9v-1H7v-2H6V9h1V7h2z"/><path stroke="#d68423" d="M11 9h2v6h-2z"/>',
  sun: '<path stroke="#af6828" stroke-width="2" d="M12 0v3m0 18v3M0 12h3m18 0h3M3 3l3 3m12 12 3 3M3 21l3-3M18 6l3-3"/><path fill="#ffcf35" stroke="#cf7723" d="M9 5h6v2h2v2h2v6h-2v2h-2v2H9v-2H7v-2H5V9h2V7h2z"/><path stroke="#fff8a7" d="M8 12V9h2V8h3"/>',
  moon: '<path fill="#ffe690" d="M14 2H9v1H7v2H5v2H3v9h2v2h2v2h3v1h6v-1h2v-2h2v-3h-3v-1h-4v-2h-2V9h-1V6h2V4h2z"/><path stroke="#fff5ab" stroke-width="2" d="M18 4v6m-3-3h6"/>',
  book: '<path fill="#a85e35" d="M4 3h16v18H4z"/><path fill="#fff3c1" d="M6 18h14v3H6z"/><path stroke="#58352e" d="M7 4v13"/><path fill="#95c65e" d="M11 13V9h2V7h4v4h-2v2z"/><path stroke="#ffb252" d="M15 18v5"/>',
  computer:
    '<path fill="#cfb692" d="M4 2h16v14H4zM4 17h16l2 4H2z"/><path fill="#355546" d="M7 5h10v8H7z"/><path stroke="#adf179" d="M9 8h2v2H9m4 0h2"/><path stroke="#fff4d8" d="M6 3h12M6 19h12"/>',
  shovel:
    '<path fill="#cc8141" d="M8 14 18 3h2l1 2-11 11z"/><path fill="#e9ecda" d="m3 21 1-6 4-4 6 6-4 4z"/><path stroke="#8796a7" d="m5 19 5-5"/><path stroke="#ffe397" d="m14 9 5-5"/>',
  seeds:
    '<path fill="#ffedac" d="M5 2h14v20H5z"/><path stroke="#ac5a36" d="M6 5h12M6 19h12"/><path fill="#78b73c" d="M12 11H8V7h3l1 2 2-2h2v3h-2l-2 2z"/><path fill="#ec5550" d="M10 11h4v1h1v3h-2v2h-2v-1H9v-4h1z"/>',
  rain: '<path fill="#d9f4ff" stroke="#3c5969" d="M4 14v-2H2V8h3V6h2V4h7v2h3v2h4v5h-2v1z"/><path stroke="#3880b1" stroke-width="2.2" d="M7 16l-2 4m8-4-3 6m9-6-2 4"/>',
  water:
    '<path fill="#7babb8" d="M17 10V7h5v7h-5v-2h3V9h-2v3zM8 10h10v10H8v-4l-6-6 1-2 5 4zM9 10V6h2V4h4v2h2v4h-2V7h-4v3z"/><path stroke="#e0f5e8" d="M10 12h6m-6 1v5"/>',
  menu: '<path stroke-width="2.6" d="M4 6h16M4 12h16M4 18h16"/>',
  check: '<path fill="none" stroke-width="3" d="m4 12 5 5L20 6"/>',
  save: '<path fill="#6699ac" d="M3 3h15l3 3v15H3z"/><path fill="#ffefc5" d="M7 3h8v6H7zM6 13h12v8H6z"/><path d="M12 4v4m-3 8h6"/>',
}
export type Icon = keyof typeof art
export function icon(key: Icon) {
  return `<svg aria-hidden="true" viewBox="0 0 24 24" width="24" height="24" class="icon ${key}" fill="none" stroke="#422b2a" stroke-width="1.35" stroke-linejoin="round">${art[key]}</svg>`
}
