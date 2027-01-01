const i = (d: string) => `<svg viewBox="0 0 24 24" aria-hidden="true">${d}</svg>`;
const s = 'fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"';
export const ICON = {
  coin: i('<circle cx="12" cy="12" r="10" fill="#e79a14"/><circle cx="12" cy="11.4" r="8.6" fill="#ffd23f"/><path d="M12 6.4l1.5 3.2 3.5.4-2.6 2.4.7 3.5-3.1-1.8-3.1 1.8.7-3.5L7 10l3.5-.4z" fill="#e79a14"/>'),
  star: i('<path d="M12 2l3 6.4 7 .9-5.1 4.8 1.3 7L12 17.7 5.800 21.100l1.300-7L2 9.300l7-.9z" fill="currentColor"/>'),
  pause: i('<rect x="5" y="4" width="5" height="16" rx="2" fill="currentColor"/><rect x="14" y="4" width="5" height="16" rx="2" fill="currentColor"/>'),
  clock: i(`<circle cx="12" cy="13" r="8.500" ${s}/><path d="M12 8.500V13l3 2M9.500 2h5" ${s}/>`),
  moves: i(`<path d="M12 3v18M3 12h18M9 6l3-3 3 3M9 18l3 3 3-3M6 9l-3 3 3 3M18 9l3 3-3 3" ${s} stroke-width="2"/>`),
  wand: i(`<path d="M4 20L15 9" ${s} stroke-width="3.500"/><path d="M17 2l1 3 3 1-3 1-1 3-1-3-3-1 3-1zM7 3l.7 2 2 .7-2 .7L7 8.400l-.7-2-2-.7 2-.7z" fill="currentColor"/>`),
  freeze: i(`<path d="M12 2v20M3.300 7l17.400 10M20.700 7L3.300 17M9 3.500l3 3 3-3M9 20.500l3-3 3 3" ${s} stroke-width="2.200"/>`),
  shuffle: i(`<path d="M3 7h4l10 10h4M3 17h4l3-3M14 10l3-3h4M18 4l3 3-3 3M18 14l3 3-3 3" ${s}/>`),
  undo: i(`<path d="M8 4L3.500 8.500 8 13M4 8.500h10a6 6 0 010 12H9" ${s}/>`),
  hint: i(`<path d="M9 18h6M10 21.500h4M12 2.500a6.500 6.500 0 00-3.800 11.800c.6.500.8 1 .8 1.700h6c0-.7.200-1.200.8-1.700A6.500 6.500 0 0012 2.500z" ${s} stroke-width="2.200"/>`),
  shelf: i(`<path d="M3 4v17M21 4v17M3 9h18M3 18h18M12 11.500v4M10 13.500h4" ${s} stroke-width="2.300"/>`),
  gear: i(`<circle cx="12" cy="12" r="3.400" ${s}/><path d="M12 2.500v3M12 18.500v3M2.500 12h3M18.500 12h3M5.300 5.300l2.100 2.100M16.600 16.600l2.100 2.100M18.700 5.300l-2.100 2.100M7.400 16.600l-2.100 2.100" ${s} stroke-width="3"/>`),
  map: i(`<rect x="3" y="3" width="7.500" height="7.500" rx="2" fill="currentColor"/><rect x="13.500" y="3" width="7.500" height="7.500" rx="2" fill="currentColor"/><rect x="3" y="13.500" width="7.500" height="7.500" rx="2" fill="currentColor"/><rect x="13.500" y="13.500" width="7.500" height="7.500" rx="2" fill="currentColor"/>`),
  store: i(`<path d="M4 10v11h16V10M2.500 9l2-6h15l2 6c0 3-4.500 3-4.750 0 0 3-4.500 3-4.750 0 0 3-4.500 3-4.750 0 0 3-4.750 3-4.750 0zM10 21v-6h4v6" ${s} stroke-width="2"/>`),
  user: i(`<circle cx="12" cy="8" r="4.500" ${s}/><path d="M3.500 21c1-5 4-7 8.500-7s7.500 2 8.500 7" ${s}/>`),
  home: i(`<path d="M3 11.500L12 3l9 8.500M5.500 10v11h13V10" ${s}/>`), lock: i(`<rect x="4.500" y="10.500" width="15" height="10.500" rx="3" fill="currentColor"/><path d="M8 10V7.500a4 4 0 018 0V10" ${s}/>`),
  games: i(`<path d="M7.500 6.500h9a5 5 0 015 5.500l-.6 4.500a2.600 2.600 0 01-4.600 1.200L14.500 15.500h-5l-1.800 2.200a2.600 2.600 0 01-4.600-1.200L2.500 12a5 5 0 015-5.500zM8 9v4M6 11h4M15.500 12.500h.01M17.800 9.800h.01" ${s} stroke-width="2.200"/>`),
  close: i(`<path d="M5 5l14 14M19 5L5 19" ${s} stroke-width="3.500"/>`),
};
