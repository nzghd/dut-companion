const paths = {
  bell: 'M18 8a6 6 0 0 0-12 0c0 6-3 7-3 9h18c0-2-3-3-3-9M10 21a3 3 0 0 0 4 0',
  directory: 'M3 9h18M5 18v-6m5 6v-6m4 6v-6m5 6v-6M2 21h20M3 6l9-4 9 4',
  update: 'M20 10a8 8 0 0 0-14-4L3 9m0-6v6h6M4 14a8 8 0 0 0 14 4l3-3m0 6v-6h-6',
  search: 'M17 17l5 5M19 10.5a8.5 8.5 0 1 1-17 0 8.5 8.5 0 0 1 17 0Z',
  filter: 'M3 5h8m4 0h6M3 12h3m4 0h11M3 19h11m4 0h3M13 3v4M8 10v4M16 17v4',
  star: 'M6 3h12a1 1 0 0 1 1 1v17l-7-4-7 4V4a1 1 0 0 1 1-1Z',
  clock: 'M12 7v5l4 2M22 12a10 10 0 1 1-20 0 10 10 0 0 1 20 0Z',
  right: 'm9 6 6 6-6 6',
  close: 'M6 6l12 12M18 6 6 18',
  external: 'M14 3h7v7M21 3 10 14M9 5H4a1 1 0 0 0-1 1v14a1 1 0 0 0 1 1h14a1 1 0 0 0 1-1v-5',
  check: 'M4 12l5 5L20 6',
  plus: 'M12 4v16M4 12h16',
  calendar:
    'M3 7a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2v13a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1ZM8 3v4m8-4v4M3 10h18M8 14h2m4 0h2m-8 3h2',
  book: 'M12 6v15M2 4q4-2 10 2 6-4 10-2v15c-4-1-7 0-10 2Q7 18 2 19Z',
  inbox: 'M3 14 6 4h12l3 10v6H3ZM3 14h5l2 3h4l2-3h5',
  menu: 'M4 6h16M4 12h16M4 18h16',
};
export function icon(name: keyof typeof paths, size = 18, fill = false) {
  return (
    '<svg viewBox="0 0 24 24" width="' +
    size +
    '" height="' +
    size +
    '" fill="' +
    (fill ? 'currentColor' : 'none') +
    '" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round" stroke-width="1.8" aria-hidden="true"><path d="' +
    paths[name] +
    '"/></svg>'
  );
}
