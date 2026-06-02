/* icons.ts — dot/pixel icon family.
   Bold filled silhouettes, rounded corners, dot detailing.
   All 24x24, fill=currentColor. Access via ICON('name'). */
const S = (b: string) =>
  `<svg viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg">${b}</svg>`;
const f = 'fill="currentColor"';

export const ICONS: Record<string, string> = {
  /* ---- nav rail ---- */
  world: S(`<rect x="3" y="3" width="18" height="18" rx="4.5" ${f} opacity=".22"/>
    <rect x="6" y="6" width="5" height="5" rx="1.6" ${f}/><rect x="13" y="6" width="5" height="5" rx="1.6" ${f}/>
    <rect x="6" y="13" width="5" height="5" rx="1.6" ${f}/><rect x="13" y="13" width="5" height="5" rx="1.6" ${f}/>`),
  layers: S(`<path d="M12 3 21 8 12 13 3 8 12 3Z" ${f}/><path d="M3 12 12 17 21 12" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/><path d="M3 16 12 21 21 16" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" opacity=".5"/>`),
  chart: S(`<rect x="3" y="3" width="18" height="18" rx="4.5" ${f} opacity=".22"/><rect x="6.5" y="12" width="3" height="6" rx="1.2" ${f}/><rect x="10.5" y="8" width="3" height="10" rx="1.2" ${f}/><rect x="14.5" y="5.5" width="3" height="12.5" rx="1.2" ${f}/>`),
  grid3: S(`<rect x="3" y="3" width="7" height="7" rx="2" ${f}/><rect x="14" y="3" width="7" height="7" rx="2" ${f} opacity=".4"/><rect x="3" y="14" width="7" height="7" rx="2" ${f} opacity=".4"/><rect x="14" y="14" width="7" height="7" rx="2" ${f}/>`),
  settings: S(`<path d="M12 8.5a3.5 3.5 0 1 0 0 7 3.5 3.5 0 0 0 0-7Zm9 3.5-2-.6a7 7 0 0 0-.5-1.2l1-1.8-1.4-1.4-1.8 1a7 7 0 0 0-1.2-.5L14.5 3h-2l-.6 2a7 7 0 0 0-1.2.5l-1.8-1L7.5 5.9l1 1.8a7 7 0 0 0-.5 1.2l-2 .6v2l2 .6c.1.4.3.8.5 1.2l-1 1.8 1.4 1.4 1.8-1c.4.2.8.4 1.2.5l.6 2h2l.6-2c.4-.1.8-.3 1.2-.5l1.8 1 1.4-1.4-1-1.8c.2-.4.4-.8.5-1.2l2-.6v-2Z" ${f}/>`),
  bell: S(`<path d="M12 3a5.5 5.5 0 0 0-5.5 5.5c0 4-1.5 5.5-1.5 5.5h14s-1.5-1.5-1.5-5.5A5.5 5.5 0 0 0 12 3Z" ${f}/><circle cx="12" cy="19" r="2" ${f}/>`),

  /* ---- transport ---- */
  play: S(`<path d="M7 5.5v13l11-6.5L7 5.5Z" ${f}/>`),
  pause: S(`<rect x="6.5" y="5.5" width="4" height="13" rx="1.4" ${f}/><rect x="13.5" y="5.5" width="4" height="13" rx="1.4" ${f}/>`),
  step: S(`<path d="M6 5.5v13l9-6.5L6 5.5Z" ${f}/><rect x="16.5" y="5.5" width="3" height="13" rx="1.2" ${f}/>`),
  reset: S(`<path d="M12 5a7 7 0 1 1-6.6 4.7" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" fill="none"/><path d="M4 4.5v4.5h4.5L4 4.5Z" ${f}/>`),

  /* ---- view controls ---- */
  plus: S(`<rect x="11" y="5" width="2.4" height="14" rx="1.2" ${f}/><rect x="5" y="11" width="14" height="2.4" rx="1.2" ${f}/>`),
  minus: S(`<rect x="5" y="11" width="14" height="2.4" rx="1.2" ${f}/>`),
  target: S(`<circle cx="12" cy="12" r="3" ${f}/><circle cx="12" cy="12" r="7" stroke="currentColor" stroke-width="2" fill="none"/><rect x="11" y="2.5" width="2" height="4" rx="1" ${f}/><rect x="11" y="17.5" width="2" height="4" rx="1" ${f}/><rect x="2.5" y="11" width="4" height="2" rx="1" ${f}/><rect x="17.5" y="11" width="4" height="2" rx="1" ${f}/>`),
  cube: S(`<path d="M12 3 20 7.5v9L12 21 4 16.5v-9L12 3Z" ${f} opacity=".25"/><path d="M12 3 20 7.5 12 12 4 7.5 12 3Z" ${f}/><path d="M12 12v9" stroke="currentColor" stroke-width="2"/>`),

  /* ---- section heads ---- */
  visitors: S(`<circle cx="8.5" cy="8" r="2.6" ${f}/><circle cx="15.5" cy="8" r="2.6" ${f} opacity=".55"/><path d="M3.5 18c0-2.8 2.2-5 5-5s5 2.2 5 5v.5h-10V18Z" ${f}/><path d="M13.2 13.4c.7-.3 1.5-.4 2.3-.4 2.8 0 5 2.2 5 5v.5h-5" ${f} opacity=".55"/>`),
  spark: S(`<path d="M12 3l1.7 5.2 5.3.1-4.3 3.2 1.6 5.2L12 13.6 7.7 16.7l1.6-5.2L5 8.3l5.3-.1L12 3Z" ${f}/><circle cx="19" cy="5" r="1.6" ${f} opacity=".6"/><circle cx="5" cy="18" r="1.4" ${f} opacity=".5"/>`),
  sliders: S(`<rect x="3.5" y="6" width="13" height="2.2" rx="1.1" ${f}/><circle cx="18" cy="7.1" r="2.6" ${f}/><rect x="7.5" y="15.8" width="13" height="2.2" rx="1.1" ${f}/><circle cx="6" cy="16.9" r="2.6" ${f}/>`),
  eye: S(`<path d="M12 6c-5 0-8 6-8 6s3 6 8 6 8-6 8-6-3-6-8-6Z" ${f} opacity=".3"/><circle cx="12" cy="12" r="3.2" ${f}/>`),
  chip: S(`<rect x="6" y="6" width="12" height="12" rx="3" ${f}/><rect x="9.5" y="9.5" width="5" height="5" rx="1.3" fill="var(--bg-1)"/>
    <rect x="10.6" y="2.5" width="2" height="3" rx="1" ${f}/><rect x="13.4" y="2.5" width="0" height="0"/><rect x="10.6" y="18.5" width="2" height="3" rx="1" ${f}/><rect x="2.5" y="10.6" width="3" height="2" rx="1" ${f}/><rect x="18.5" y="10.6" width="3" height="2" rx="1" ${f}/>`),

  /* ---- misc ---- */
  check: S(`<path d="M5 12.5 10 17.5 19 7" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round" fill="none"/>`),
  calendar: S(`<rect x="3.5" y="5" width="17" height="15" rx="3.2" ${f} opacity=".25"/><rect x="3.5" y="5" width="17" height="5" rx="3.2" ${f}/><rect x="7" y="2.5" width="2" height="4" rx="1" ${f}/><rect x="15" y="2.5" width="2" height="4" rx="1" ${f}/><circle cx="8" cy="14" r="1.4" ${f}/><circle cx="12" cy="14" r="1.4" ${f}/><circle cx="16" cy="14" r="1.4" ${f}/>`),
  door: S(`<path d="M6 4h7a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2H6V4Z" ${f}/><rect x="15.5" y="10.5" width="5" height="2" rx="1" ${f} opacity=".6"/><path d="M19 8.5 21.5 11 19 13.5" stroke="currentColor" stroke-width="2" fill="none" stroke-linecap="round" stroke-linejoin="round" opacity=".6"/><circle cx="11" cy="12" r="1.2" fill="var(--bg-0)"/>`),
  booth: S(`<path d="M4 9h16l-1-4H5L4 9Z" ${f}/><rect x="5" y="9" width="14" height="11" rx="1.5" ${f} opacity=".3"/><rect x="9.5" y="13" width="5" height="7" rx="1" ${f}/>`),
  stack: S(`<rect x="5" y="14" width="14" height="5" rx="1.6" ${f}/><rect x="6.5" y="9" width="11" height="4.2" rx="1.5" ${f} opacity=".7"/><rect x="8" y="4.5" width="8" height="3.6" rx="1.4" ${f} opacity=".45"/>`),
  flame: S(`<path d="M12 3s5 4 5 9a5 5 0 0 1-10 0c0-2 1-3 1-3s0 2 1.5 2C11 13 10 9 12 3Z" ${f}/>`),
  route: S(`<circle cx="6" cy="6" r="2.6" ${f}/><circle cx="18" cy="18" r="2.6" ${f}/><path d="M6 9v4a4 4 0 0 0 4 4h5" stroke="currentColor" stroke-width="2" fill="none" stroke-linecap="round" stroke-dasharray="0.1 4"/>`),
  label: S(`<path d="M4 7a2 2 0 0 1 2-2h7l7 7-7 7H6a2 2 0 0 1-2-2V7Z" ${f}/><circle cx="9" cy="9.5" r="1.5" fill="var(--bg-1)"/>`),
  heat: S(`<rect x="4" y="4" width="6" height="6" rx="1.6" ${f}/><rect x="14" y="4" width="6" height="6" rx="1.6" ${f} opacity=".45"/><rect x="4" y="14" width="6" height="6" rx="1.6" ${f} opacity=".7"/><rect x="14" y="14" width="6" height="6" rx="1.6" ${f}/>`),
  dots: S(`<circle cx="7" cy="7" r="2" ${f}/><circle cx="14" cy="7" r="2" ${f} opacity=".55"/><circle cx="7" cy="14" r="2" ${f} opacity=".55"/><circle cx="17" cy="14" r="2" ${f}/><circle cx="11" cy="17" r="2" ${f} opacity=".7"/>`),
};

export const ICON = (name: string): string => ICONS[name] || '';
