// Panel chrome for the floating RPG HUD: styles for the Classic, System and
// Gray Fog skins plus the HTML builders for the top of the panel (header,
// info box, bars, stats), the tab strip, and the list renderers that mirror
// the original SillyTavern extension.

export const esc = (value) => String(value ?? '').replace(/[&<>"']/g, (char) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[char]);

export const TABS = [
  ['party', 'Party'], ['bonds', 'Bonds'], ['timers', 'Timers'], ['inventory', 'Items'], ['skills', 'Skills'],
  ['passives', 'Passive'], ['mastery', 'Mastery'], ['quests', 'Quest'], ['env', 'Environment'], ['log', 'Log'], ['lore', 'Lore'], ['notes', 'Notes'],
];

export const SKINS = [['classic', 'Classic panel'], ['system', 'System window'], ['fog', 'Gray Fog'], ['sao', 'SAO overlay']];
export const normalizeSkin = (value) => (['classic', 'system', 'fog', 'sao'].includes(value) ? value : 'classic');

// ---- SAO skin: alternate bar styles, fonts -------------------------------
export const SAO_BAR_STYLES = [['sao', 'Aincrad (SAO)'], ['alo', 'ALfheim (Classic)'], ['blk', 'ALfheim (New)']];
export const normalizeSaoBarStyle = (value) => (['sao', 'alo', 'blk'].includes(value) ? value : 'sao');

export const SAO_FONT_OPTIONS = [
  ['sans', 'System sans'], ['squarish', 'Squarish'], ['saira', 'Saira (ALfheim)'],
  ['teko', 'Teko'], ['exo', 'Exo 2 (Aincrad)'], ['custom', 'Custom Google Font…'],
];
export const normalizeSaoFont = (value) => (SAO_FONT_OPTIONS.some(([id]) => id === value) ? value : 'exo');

const SAO_FONTS = {
  sans: "'Segoe UI',system-ui,-apple-system,'Helvetica Neue',Arial,sans-serif",
  squarish: "'Rajdhani','Bahnschrift','DIN Alternate','Avenir Next Condensed','Futura','Century Gothic','Segoe UI',sans-serif",
  saira: "'Saira Condensed','Rajdhani','Bahnschrift','DIN Alternate','Avenir Next Condensed','Segoe UI',sans-serif",
  teko: "'Teko','Saira Condensed','Rajdhani','Bahnschrift','Avenir Next Condensed','Segoe UI',sans-serif",
  exo: "'Exo 2','Rajdhani','Segoe UI',system-ui,sans-serif",
};
// What each web font needs fetched from Google Fonts; families with no entry
// here (the system sans, and a custom font with nothing typed yet) need no fetch.
const SAO_WEBFONTS = {
  squarish: 'Rajdhani:wght@500;600;700',
  saira: 'Saira+Condensed:wght@500;600;700',
  teko: 'Teko:wght@400;500;600',
  exo: 'Exo+2:wght@500;600;700',
};

export function saoCustomFontName(raw) {
  return String(raw || '').replace(/[^A-Za-z0-9 ]/g, '').replace(/\s+/g, ' ').trim().slice(0, 40);
}

export function saoFontStack(font, customFont) {
  if (font === 'custom') {
    const name = saoCustomFontName(customFont);
    return name ? `'${name}',${SAO_FONTS.squarish}` : SAO_FONTS.squarish;
  }
  return SAO_FONTS[font] || SAO_FONTS.sans;
}

/** The Google Fonts stylesheet URL to fetch for this font choice, or null if nothing
 * needs fetching (the system sans, or "custom" with no name typed in yet). */
export function saoWebfontHref(font, customFont) {
  let family = SAO_WEBFONTS[font];
  if (font === 'custom') {
    const name = saoCustomFontName(customFont);
    family = name ? name.replace(/ /g, '+') : null;
  }
  return family ? `https://fonts.googleapis.com/css2?family=${family}&display=swap` : null;
}

// ---- Gray Fog decoration: a handful of small inline SVGs standing in for the
// original's hand-traced corner flourishes, star scatter and woven sigil. Kept
// much simpler than the original's procedural weave, but same visual idea:
// a faint 8-point star/ring watermark behind the title, a scatter of tiny
// stars in the background, and pewter corner brackets on the frame.
const svgUrl = (svg) => `url("data:image/svg+xml,${encodeURIComponent(svg)}")`;

const fogCorner = (t) => svgUrl(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 30 30" fill="none" stroke="#d3d5de" stroke-linecap="round"><g transform="${t}"><path d="M3 22 V3 H22" stroke-opacity=".55" stroke-width="1"/><path d="M7 15 V7 H15" stroke-opacity=".45" stroke-width=".9"/><path d="M7 7 L11 11" stroke-opacity=".6" stroke-width=".9"/><path d="M3 3 L6 6" stroke-opacity=".6" stroke-width=".9"/><path d="M11 11 l2.2 -2.2 l2.2 2.2 l-2.2 2.2 Z" fill="#d3d5de" fill-opacity=".55" stroke-opacity=".7" stroke-width=".7" transform="translate(-1 1)"/><path d="M3 22 q0 4 3 5" stroke-opacity=".45" stroke-width=".9"/><path d="M22 3 q4 0 5 3" stroke-opacity=".45" stroke-width=".9"/></g></svg>`);
export const FOG_CORNER_TL = fogCorner('');
export const FOG_CORNER_TR = fogCorner('translate(30 0) scale(-1 1)');
export const FOG_CORNER_BL = fogCorner('translate(0 30) scale(1 -1)');
export const FOG_CORNER_BR = fogCorner('translate(30 30) scale(-1 -1)');

const fogStarDot = (x, y, r, o) => `<path d="M${x} ${y - r} L${x + r * .22} ${y - r * .22} L${x + r} ${y} L${x + r * .22} ${y + r * .22} L${x} ${y + r} L${x - r * .22} ${y + r * .22} L${x - r} ${y} L${x - r * .22} ${y - r * .22} Z" fill="#fff" fill-opacity="${o}"/>`;
export const FOG_STARS_BG = svgUrl(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 300 600" preserveAspectRatio="none">${fogStarDot(38, 70, 5, .55)}${fogStarDot(262, 46, 4, .5)}${fogStarDot(214, 132, 3, .45)}${fogStarDot(70, 188, 2.5, .35)}${fogStarDot(280, 250, 3.5, .35)}${fogStarDot(22, 330, 3, .3)}${fogStarDot(246, 420, 2.5, .3)}${fogStarDot(120, 22, 2.5, .4)}<circle cx="160" cy="92" r="1" fill="#fff" fill-opacity=".5"/><circle cx="96" cy="120" r=".8" fill="#fff" fill-opacity=".4"/><circle cx="232" cy="208" r=".9" fill="#fff" fill-opacity=".35"/><circle cx="48" cy="262" r=".8" fill="#fff" fill-opacity=".3"/></svg>`);

// a simple 8-point star inside a ring, standing in for the original's full woven sigil
export const FOG_SIGIL_BG = svgUrl(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 200 200" fill="none" stroke="#e6e8ef" stroke-width="2" stroke-linejoin="round" opacity=".27"><circle cx="100" cy="100" r="58"/><path d="M100 18 L112 82 L176 100 L112 118 L100 182 L88 118 L24 100 L88 82 Z"/></svg>`);

// The original's builtin "Star" emblem sigil is produced by a procedural line-intersection
// weave algorithm (fogStarSvgBody() in the source extension, ~120 lines, parameterless). That
// algorithm was run standalone once and its static output captured here verbatim, rather than
// porting the live geometry engine -- since it always produces the exact same markup, baking
// in the result gives pixel-perfect fidelity to the original's builtin sigil asset for a
// fraction of the code and no maintenance burden.
const FOG_SIGIL_BODY = `<defs><mask id="m-K1" maskUnits="userSpaceOnUse" x="0" y="0" width="200" height="200"><rect width="200" height="200" fill="#fff" stroke="none"/><path d="M124.69 125.09 L128.49 120.84 L126.58 117.43 L122.77 121.69 Z" fill="#000" stroke="none"/><path d="M73.42 117.43 L77.23 121.69 L75.31 125.09 L71.51 120.84 Z" fill="#000" stroke="none"/><circle cx="100.00" cy="96.40" r="23.61" fill="#000" stroke="none"/></mask><mask id="m-H" maskUnits="userSpaceOnUse" x="0" y="0" width="200" height="200"><rect width="200" height="200" fill="#fff" stroke="none"/><path d="M92.22 85.36 L82.89 88.29 L76.45 86.44 L85.78 83.51 Z" fill="#000" stroke="none"/><path d="M123.55 86.44 L114.22 83.51 L107.78 85.36 L117.11 88.29 Z" fill="#000" stroke="none"/><path d="M149.61 98.53 L143.95 96.75 L146.66 93.72 L152.31 95.50 Z" fill="#000" stroke="none"/><path d="M107.71 137.24 L118.11 133.72 L123.12 128.11 L112.73 131.64 Z" fill="#000" stroke="none"/><path d="M53.34 93.72 L47.69 95.50 L50.39 98.53 L56.05 96.75 Z" fill="#000" stroke="none"/><path d="M76.88 128.11 L87.27 131.64 L92.29 137.24 L81.89 133.72 Z" fill="#000" stroke="none"/><path d="M150.47 122.76 L157.07 120.53 L158.74 116.05 L152.14 118.29 Z" fill="#000" stroke="none"/><path d="M41.26 116.05 L47.86 118.29 L49.53 122.76 L42.93 120.53 Z" fill="#000" stroke="none"/><circle cx="100.00" cy="96.40" r="23.61" fill="#000" stroke="none"/></mask><mask id="m-K2" maskUnits="userSpaceOnUse" x="0" y="0" width="200" height="200"><rect width="200" height="200" fill="#fff" stroke="none"/><path d="M96.05 86.45 L93.33 91.29 L89.68 90.24 L92.40 85.41 Z" fill="#000" stroke="none"/><path d="M110.32 90.24 L107.60 85.41 L103.95 86.45 L106.67 91.29 Z" fill="#000" stroke="none"/><path d="M100.88 77.86 L97.02 84.74 L91.86 86.36 L95.72 79.48 Z" fill="#000" stroke="none"/><path d="M108.14 86.36 L104.28 79.48 L99.12 77.86 L102.98 84.74 Z" fill="#000" stroke="none"/><path d="M128.95 130.95 L126.26 126.16 L129.82 124.95 L132.52 129.74 Z" fill="#000" stroke="none"/><path d="M70.18 124.95 L67.48 129.74 L71.05 130.95 L73.74 126.16 Z" fill="#000" stroke="none"/><path d="M61.95 139.59 L59.25 144.39 L62.12 146.85 L64.81 142.05 Z" fill="#000" stroke="none"/><path d="M137.88 146.85 L135.19 142.05 L138.05 139.59 L140.75 144.39 Z" fill="#000" stroke="none"/><circle cx="100.00" cy="96.40" r="23.61" fill="#000" stroke="none"/></mask><mask id="m-spike" maskUnits="userSpaceOnUse" x="0" y="0" width="200" height="200"><rect width="200" height="200" fill="#fff" stroke="none"/><circle cx="100.00" cy="98.97" r="57.15" fill="#000" stroke="none"/></mask><mask id="m-inner" maskUnits="userSpaceOnUse" x="0" y="0" width="200" height="200"><rect width="200" height="200" fill="#fff" stroke="none"/><circle cx="100.00" cy="96.40" r="23.61" fill="#000" stroke="none"/><path d="M28.32 70.97 L100.00 91.55 L171.68 70.97 L240.27 342.47 L-40.27 342.47 Z" fill="#000" stroke="none"/></mask><mask id="m-circle" maskUnits="userSpaceOnUse" x="0" y="0" width="200" height="200"><rect width="200" height="200" fill="#fff" stroke="none"/><path d="M43.60 95.90 L43.63 101.55 L39.80 102.76 L39.77 97.11 Z" fill="#000" stroke="none"/><path d="M160.20 102.76 L160.23 97.11 L156.40 95.90 L156.37 101.55 Z" fill="#000" stroke="none"/><path d="M126.38 149.04 L132.45 145.07 L137.53 146.43 L131.47 150.40 Z" fill="#000" stroke="none"/><path d="M112.87 158.07 L119.64 155.97 L121.67 151.24 L114.89 153.34 Z" fill="#000" stroke="none"/><path d="M78.33 151.24 L85.11 153.34 L87.13 158.07 L80.36 155.97 Z" fill="#000" stroke="none"/><path d="M62.47 146.43 L68.53 150.40 L73.62 149.04 L67.55 145.07 Z" fill="#000" stroke="none"/><path d="M86.55 43.98 L100.00 5.00 L113.45 43.98 Z" fill="#000" stroke="none"/><path d="M28.32 69.82 L100.00 90.40 L171.68 69.82 L100.00 149.90 Z" fill="#000" stroke="none"/><path d="M78.56 144.93 L100.00 195.00 L121.44 144.93 Z" fill="#000" stroke="#000" stroke-width="2.3" stroke-linejoin="miter"/></mask></defs>    <g opacity=".27" stroke-width="2.3">      <circle cx="100.00" cy="98.97" r="58.30" mask="url(#m-circle)"/>      <path d="M28.32 69.82 L100.00 90.40 L171.68 69.82 L100.00 149.90 Z" mask="url(#m-K1)"/><path d="M12.89 108.40 L100.00 80.97 L187.11 108.40 L100.00 137.90 Z" mask="url(#m-H)"/><path d="M57.99 150.42 L100.00 75.65 L142.01 150.42 L121.44 144.93 L100.00 195.00 L78.56 144.93 Z" mask="url(#m-K2)"/><path d="M86.55 43.98 L100.00 5.00 L113.45 43.98" mask="url(#m-spike)"/><path d="M76.20 83.57 L100.00 16.32 L123.80 83.57" mask="url(#m-inner)"/>      <circle cx="100.00" cy="96.40" r="19.21" stroke-width="2.1"/>    </g>`;
export const FOG_SIGIL_FULL = svgUrl(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 200 200" fill="none" stroke="#e6e8ef" stroke-linejoin="miter" stroke-miterlimit="20">${FOG_SIGIL_BODY}</svg>`);

// ---- Emblem system: a per-skin, multi-layer, image-based decorative crest shown
// behind the character name/title (System/Fog only). Ported scope (per explicit
// product decisions): built-in sigil or URL image sources only (no file upload),
// multiple stacked layers, and a live drag/pinch/rotate gesture editor -- all
// mirroring the original's data model and interaction, minus the upload path.
export const EMBLEM_MAX = 6;
export const EMBLEM_LAYER_DEFAULT = { src: 'url', url: '', size: 55, x: 0, y: 0, rot: 0, op: 60, shape: 'none', soft: false, tone: 'original', blend: 'normal' };
export const EMBLEM_BUILTIN_DEFAULT = { src: 'builtin', url: '', size: 77, x: 0, y: -13, rot: 0, op: 100, shape: 'none', soft: false, tone: 'original', blend: 'normal' };
export const EMBLEM_SRC_LABEL = { builtin: 'Star', url: 'Link' };
export const EMBLEM_SHAPES = {
  circle: 'circle(50%)', rounded: 'inset(0 round 16%)',
  diamond: 'polygon(50% 0, 100% 50%, 50% 100%, 0 50%)',
  hexagon: 'polygon(25% 4%, 75% 4%, 100% 50%, 75% 96%, 25% 96%, 0 50%)',
};
export const EMBLEM_SLIDERS = [
  ['size', 'Size', 10, 200, '%'], ['x', 'Left / right', -60, 60, ''], ['y', 'Up / down', -60, 140, ''],
  ['rot', 'Rotate', -180, 180, '°'], ['op', 'Opacity', 5, 100, '%'],
];
// a CSS url() that can't be broken out of, whatever the link contains
const cssUrl = (u) => `url("${String(u).replace(/["\\\n\r]/g, (c) => '\\' + c.charCodeAt(0).toString(16) + ' ')}")`;
export function emblemBackground(layer) {
  if (layer.src === 'builtin') return FOG_SIGIL_FULL;
  if (layer.src === 'url') return /^https?:\/\/\S+$/i.test(String(layer.url).trim()) ? cssUrl(layer.url.trim()) : '';
  return '';
}
/** The absolutely-positioned, initially-hidden backdrop divs each emblem layer paints into. */
export function emblemLayersHtml(layers) {
  return layers.map((_, i) => `<div class="sys-emblem" data-layer="${i}"></div>`).join('');
}

/** Gray Fog's four-pointed star, used for the minimized orb and the status mark. */
export function fogStarGlyph(fill) {
  return `<path d="M12 2.5 L13.6 10.4 L21.5 12 L13.6 13.6 L12 21.5 L10.4 13.6 L2.5 12 L10.4 10.4 Z" fill="${fill}"/><circle cx="12" cy="12" r="6.3" fill="none" stroke="${fill}" stroke-width="1" opacity=".5"/>`;
}

// ---- System/Fog stat icons: the small SVG glyph that sits beside every bar
// and stat label (a cup for HP, a sparkle for the energy meter, a moon for
// SDEF, a pentacle for coin, etc). Gray Fog swaps a handful for tarot-flavored
// variants; everything else falls back to the plain System set. Path data
// carried over as-is from the source extension's SYS_ICON_PATHS/FOG_ICON_PATHS.
const SYS_ICON_PATHS = {
  hp: '<path d="M8 3v10M3 8h10" stroke-width="2.4"/>',
  mp: '<path d="M8 2.5c2.6 3.2 4 5.3 4 7.1a4 4 0 0 1-8 0c0-1.8 1.4-3.9 4-7.1z"/>',
  bond: '<path d="M8 13.2S2.5 9.8 2.5 6.2A2.9 2.9 0 0 1 8 4.9a2.9 2.9 0 0 1 5.5 1.3c0 3.6-5.5 7-5.5 7z"/>',
  meter: '<path d="M2.8 11.5a5.5 5.5 0 1 1 10.4 0"/><path d="M8 10l2.8-2.8"/>',
  atk: '<g transform="rotate(45 8 8)"><path d="M8 .6l1.25 2V10h-2.5V2.6z"/><path d="M8 3.4v5.4" stroke-width="1"/><path d="M4.4 10.3h7.2" stroke-width="1.8"/><path d="M8 10.6v3"/><circle cx="8" cy="14.5" r=".9"/></g>',
  matk: '<path d="M2.8 13.2L9.6 6.4"/><path d="M12 1.8v4.4M9.8 4h4.4"/>',
  def: '<path d="M8 2l5 2v4c0 3-2.2 5-5 6-2.8-1-5-3-5-6V4z"/>',
  satk: '<path d="M8 14c-2.6 0-4.3-1.8-4.3-4.1 0-2.6 2.3-3.7 2.6-6.4 1.6 1 2.6 2.4 2.6 4 .7-.4 1.2-1.2 1.3-2 1.4 1.2 2.1 2.7 2.1 4.4C12.3 12.2 10.6 14 8 14z"/>',
  sdef: '<path d="M8 2l5 2v4c0 3-2.2 5-5 6-2.8-1-5-3-5-6V4z"/><path d="M8 5.6v4.8M5.6 8h4.8"/>',
  coin: '<circle cx="8" cy="8" r="5.6"/><circle cx="8" cy="8" r="2.8"/>',
  gear: '<path d="M6.94 3.42L7.08 1.46L8.92 1.46L9.06 3.42L10.49 4.01L11.97 2.73L13.27 4.03L11.99 5.51L12.58 6.94L14.54 7.08L14.54 8.92L12.58 9.06L11.99 10.49L13.27 11.97L11.97 13.27L10.49 11.99L9.06 12.58L8.92 14.54L7.08 14.54L6.94 12.58L5.51 11.99L4.03 13.27L2.73 11.97L4.01 10.49L3.42 9.06L1.46 8.92L1.46 7.08L3.42 6.94L4.01 5.51L2.73 4.03L4.03 2.73L5.51 4.01z" stroke-width="1.3"/><circle cx="8" cy="8" r="2.1"/>',
  log: '<path d="M4.5 2.5h6.5a1.5 1.5 0 0 1 1.5 1.5v8.5a1.5 1.5 0 0 1-1.5 1.5H4.5a1.5 1.5 0 0 1-1.5-1.5V4a1.5 1.5 0 0 1 1.5-1.5z"/><path d="M5.8 6h4.4M5.8 8.5h4.4M5.8 11h2.6"/>',
  help: '<circle cx="8" cy="8" r="6"/><path d="M6.3 6.2a1.8 1.8 0 1 1 2.5 1.7c-.5.2-.8.6-.8 1.1v.4M8 11.6v.1"/>',
  pencil: '<path d="M10.8 2.7l2.5 2.5-7.6 7.6-3.2.7.7-3.2z"/><path d="M9.3 4.2l2.5 2.5"/>',
};
// Gray Fog swaps a few for tarot-flavored ones: a cup for health, a star for
// spirituality/energy, a crescent for SDEF and a pentacle for coin.
const FOG_ICON_PATHS = {
  hp: '<path d="M4.3 2.5h7.4c0 3.8-1.5 5.8-3.7 5.8S4.3 6.3 4.3 2.5z"/><path d="M8 8.3v4M5.4 13.6h5.2"/>',
  mp: '<path d="M8 1.6l1.35 5.05L14.4 8l-5.05 1.35L8 14.4l-1.35-5.05L1.6 8l5.05-1.35z"/>',
  sdef: '<path d="M11.2 2.2a6 6 0 1 0 2.7 11A4.1 4.1 0 0 1 11.2 2.2z" fill="currentColor" fill-opacity=".3" stroke-width="1.5"/>',
  atk: '<path d="M8 .8l1.3 2.1v7.6H6.7V2.9z" fill="currentColor" fill-opacity=".18"/><path d="M8 3.4v6.4" stroke-width=".8"/><path d="M3.9 10.6h8.2M3.9 10.6l-.6-.9M12.1 10.6l.6-.9" stroke-width="1.4"/><path d="M8 11v2.4"/><path d="M8 13.3l1 1-1 1-1-1z" fill="currentColor"/>',
  matk: '<path d="M2.3 13.1L9 6.4l1.1 1.1-6.7 6.7z" fill="currentColor" fill-opacity=".18"/><path d="M4.3 10.1l1.1 1.1M6.3 8.1l1.1 1.1" stroke-width=".9"/><path d="M12.2 1.4l.8 2.6 2.6.8-2.6.8-.8 2.6-.8-2.6-2.6-.8 2.6-.8z" fill="currentColor" fill-opacity=".35"/><path d="M14.4 8.6v1.6M13.6 9.4h1.6M8.6 1.6v1.2M8 2.2h1.2" stroke-width=".8"/>',
  coin: '<circle cx="8" cy="8" r="6"/><path d="M8 3.4 L10.7 11.72 L3.63 6.58 L12.37 6.58 L5.3 11.72 Z" stroke-width="1"/>',
};

/** The little SVG beside a System/Fog bar or stat label. */
export function sysIcon(key, skin) {
  const body = (skin === 'fog' && FOG_ICON_PATHS[key]) || SYS_ICON_PATHS[key] || '';
  return `<svg class="sys-svg" viewBox="0 0 16 16" aria-hidden="true">${body}</svg>`;
}

/** 1-3999 -> roman numerals, for the day-of-month flourish under Gray Fog's title. */
export function toRoman(n) {
  const num = Math.round(Number(n));
  if (!Number.isFinite(num) || num <= 0 || num > 3999) return '';
  const table = [[1000, 'M'], [900, 'CM'], [500, 'D'], [400, 'CD'], [100, 'C'], [90, 'XC'], [50, 'L'], [40, 'XL'], [10, 'X'], [9, 'IX'], [5, 'V'], [4, 'IV'], [1, 'I']];
  let left = num, out = '';
  for (const [value, sym] of table) { while (left >= value) { out += sym; left -= value; } }
  return out;
}

/** A single System/Fog bar row: icon, label, current/max, the capsule track. */
function sysBarRow(icon, label, curr, max, skin, extra = {}) {
  const p = extra.pct ?? pct(curr, max);
  const cls = (extra.tint ? 'tint' : (extra.lowWarn && p <= 25 ? 'low' : '')) + (extra.cls ? ` ${extra.cls}` : '');
  return `<div class="sys-bar"><div class="sys-bar-lab">${sysIcon(icon, skin)}<span>${esc(label)}</span><span class="sys-bar-num">${extra.numHtml ?? `${esc(curr)} / ${esc(max)}`}</span></div><div class="sys-cap ${cls}"${extra.tint ? ` style="--mc:${esc(extra.tint)}"` : ''}><i style="width:${p}%"></i></div></div>`;
}

/** "210 (160+50+0)" -> the headline value, with the math tucked into a collapsible details. */
function inlineValue(raw) {
  const text = String(raw ?? '');
  const parts = text.match(/^(.+?)\s*\((.*)\)$/);
  return parts
    ? `<details><summary>${esc(parts[1])} <span style="font-size:.7em;opacity:.7">▼</span></summary><div class="math">(${esc(parts[2])})</div></details>`
    : esc(text);
}

/** A single System/Fog stat tile: icon, label, bold value (math collapsed, as in Classic). */
function sysStatTile(icon, label, raw, skin) {
  const has = raw !== undefined && raw !== null && String(raw).trim() !== '';
  return `<div class="sys-stat">${sysIcon(icon, skin)}<span>${esc(label)}</span><b>${has ? inlineValue(raw) : '—'}</b></div>`;
}

/** The boxed bars + stats panels System/Fog use in place of Classic's plain rows. */
export function sysPanelsHtml(vm) {
  let bars = sysBarRow('hp', vm.hpLabel, vm.hp.curr, vm.hp.max, vm.skin, { lowWarn: true });
  bars += sysBarRow('mp', vm.skin === 'fog' && vm.energy.label === 'MP' ? 'SPIRITUALITY' : vm.energy.label, vm.energy.curr, vm.energy.max, vm.skin, { cls: 'mp' });
  if (vm.bond !== null && vm.bond !== undefined) {
    const value = Math.min(101, Number(vm.bond) || 0);
    bars += sysBarRow('bond', 'BOND', 0, 0, vm.skin, { pct: value >= 101 ? 100 : Math.min(100, Math.abs(value)), numHtml: `${value >= 101 ? '∞' : esc(value)} / 100`, tint: value < 0 ? '#ff6b6b' : '#f48fb1' });
  }
  for (const meter of vm.meters || []) {
    bars += sysBarRow('meter', String(meter.name || 'Meter').toUpperCase(), meter.curr, meter.max, vm.skin, { tint: '#7e57c2' });
  }
  const st = vm.stats || {};
  const hasStats = ['atk', 'def', 'matk', 'sdef', 'satk'].some((k) => st[k] !== undefined && st[k] !== null && String(st[k]).trim() !== '');
  const stats = !hasStats ? '' : sysStatTile('atk', 'ATK', st.atk, vm.skin) + sysStatTile('def', 'DEF', st.def, vm.skin)
    + sysStatTile('matk', 'MATK', st.matk, vm.skin) + sysStatTile('sdef', 'SDEF', st.sdef, vm.skin)
    + sysStatTile('satk', 'SATK', st.satk, vm.skin) + sysStatTile('coin', 'COIN', vm.coin, vm.skin);
  return `<div class="sys-panels"><div class="sys-box">${bars}</div>${stats ? `<div class="sys-box sys-stats">${stats}</div>` : ''}</div>`;
}

/** The floating "Background images…" editor: layer chips, per-layer controls, drag/gesture hint. */
export function emblemEditorHtml({ layers, sel, min }) {
  const l = layers[sel];
  const opt = (v, t, cur) => `<option value="${v}"${cur === v ? ' selected' : ''}>${t}</option>`;
  const selFld = (id, label, cur, opts) => `<label class="em-row"><span>${esc(label)}</span><select id="${id}">${opts.map(([v, t]) => opt(v, t, cur)).join('')}</select></label>`;
  const chips = layers.map((x, i) => `<button type="button" class="em-chip${i === sel ? ' on' : ''}" data-i="${i}" title="Layer ${i + 1}">${i + 1} · ${esc(EMBLEM_SRC_LABEL[x.src] || x.src)}</button>`).join('');
  const tools = `<div class="em-row em-layers">${chips || `<span class="em-none">No images.</span>`}
      ${layers.length < EMBLEM_MAX ? `<button type="button" id="em-add" title="Add a layer on top">+ Add</button>` : ''}</div>`;
  const head = `<div class="em-head"><span>BACKGROUND IMAGES</span><span class="em-headbtns">
      <button type="button" id="em-fold" title="${min ? 'Show the controls' : 'Fold the controls down to see the panel'}">${min ? '▴' : '▾'}</button><button type="button" id="em-done">Done</button></span></div>`;
  if (min) return `<div id="rpg-emblem-ed" class="rpg-emblem-ed min">${head}${l ? tools : ''}
      <p class="em-hint">Drag the panel to move layer ${sel + 1}; pinch or scroll to resize, twist or Shift+scroll to rotate.</p></div>`;
  if (!l) return `<div id="rpg-emblem-ed" class="rpg-emblem-ed">
      ${head}${tools}
      <p class="em-hint">Add a layer to use the star, or a picture from a link. Layers stack bottom to top.</p></div>`;
  return `<div id="rpg-emblem-ed" class="rpg-emblem-ed">
      ${head}
      ${tools}
      <div class="em-row em-btns">
        <button type="button" id="em-down" ${sel === 0 ? 'disabled' : ''} title="Move this layer down">◀ Lower</button>
        <button type="button" id="em-up" ${sel >= layers.length - 1 ? 'disabled' : ''} title="Move this layer up">Raise ▶</button>
        <button type="button" id="em-remove" title="Remove this layer">✕ Remove</button>
      </div>
      ${selFld('em-src', 'Image', l.src, [['builtin', 'Star (built in)'], ['url', 'From a link']])}
      ${l.src === 'url' ? `<div class="em-row"><input id="em-url" type="url" inputmode="url" placeholder="https://example.com/image.png" value="${esc(l.url)}"><button type="button" id="em-url-go">Use</button></div>` : ''}
      ${EMBLEM_SLIDERS.map(([k, label, min2, max2, unit]) => `<label class="em-row"><span>${esc(label)}</span>
        <input type="range" class="em-slide" data-k="${k}" data-unit="${unit}" min="${min2}" max="${max2}" step="1" value="${l[k]}"><b>${l[k]}${unit}</b></label>`).join('')}
      ${selFld('em-shape', 'Shape', l.shape, [['none', 'As it is'], ['circle', 'Circle'], ['rounded', 'Rounded square'], ['diamond', 'Diamond'], ['hexagon', 'Hexagon']])}
      ${selFld('em-soft', 'Edges', l.soft ? 'soft' : 'hard', [['hard', 'Sharp'], ['soft', 'Fade out']])}
      ${selFld('em-tone', 'Colour', l.tone, [['original', 'Original'], ['silver', 'Silver (greyscale)'], ['dim', 'Dimmed']])}
      ${selFld('em-blend', 'Blend', l.blend, [['normal', 'Normal'], ['screen', 'Glow (dark parts vanish)'], ['soft', 'Soft light']])}
      <div class="em-row em-btns"><button type="button" id="em-reset">Reset this layer's position and look</button></div>
      <p class="em-hint">Drag on the panel above to move this layer; pinch or scroll to resize, twist or Shift+scroll to rotate. Fold the controls (▾) to see more. Layers stack bottom to top. ${l.src === 'url' ? 'Any public image link; some sites block showing their images elsewhere. ' : ''}Glow suits a light picture on a black background.</p>
    </div>`;
}

/** Gray Fog's day-of-month-as-roman-numeral flourish, under the STATUS plate. */
export function fogNumberHtml(vm) {
  if (vm.skin !== 'fog') return '';
  const roman = toRoman(vm.time?.day);
  return roman ? `<div class="fog-num">— ${roman} —</div>` : '';
}

/** A simple analog clock face, for System/Fog's optional "Big slot: Clock" display mode
 * (in place of the big character-name heading). Ported from the source extension's
 * sysClockSvg() -- the plain clock variant, not its ornate hat-clock/pocket-watch skins. */
export function sysClockSvg(clock) {
  const m = String(clock || '').match(/(\d{1,2})\s*[:.h]\s*(\d{2})(?:\s*([ap])\.?\s*m\.?)?/i);
  let h = 0, mi = 0;
  const ok = Boolean(m);
  if (m) {
    h = Number(m[1]); mi = Math.min(59, Number(m[2]));
    if (m[3]) { const pm = /p/i.test(m[3]); if (h === 12) h = 0; if (pm) h += 12; }
  }
  const ha = ((h % 12) + mi / 60) * 30, ma = mi * 6;
  let ticks = '';
  for (let i = 0; i < 12; i++) {
    const major = i % 3 === 0;
    ticks += `<line x1="50" y1="${major ? 9 : 11}" x2="50" y2="${major ? 17 : 15}" stroke="currentColor" stroke-width="${major ? 3 : 1.6}" stroke-linecap="round" transform="rotate(${i * 30} 50 50)"/>`;
  }
  const hand = '#f4fbff';
  return `<svg viewBox="0 0 100 100" aria-label="${esc(ok ? `Time ${clock}` : 'Time unknown')}" role="img">
    <circle cx="50" cy="50" r="47" style="fill:rgba(8,20,38,.6)" stroke="currentColor" stroke-width="2"/>
    <circle cx="50" cy="50" r="41" fill="none" stroke="currentColor" stroke-opacity=".35" stroke-width="1"/>
    ${ticks}
    <text x="50" y="74" text-anchor="middle" font-size="11" letter-spacing="1" style="font-family:inherit; fill:#a9cbe8">${ok ? (h >= 12 ? 'PM' : 'AM') : '?'}</text>
    ${ok ? `<line x1="50" y1="53" x2="50" y2="28" style="stroke:${hand}" stroke-width="4.5" stroke-linecap="round" transform="rotate(${ha.toFixed(1)} 50 50)"/>
    <line x1="50" y1="56" x2="50" y2="16" style="stroke:${hand}" stroke-width="2.6" stroke-linecap="round" transform="rotate(${ma} 50 50)"/>` : ''}
    <circle cx="50" cy="50" r="3.6" style="fill:${hand}"/>
  </svg>`;
}

/** SAO overlay skin -- v1 scope: the blue-glass visual language plus three
 * independently-draggable pieces (vitals card, clock, and the console -- the
 * existing tabbed panel, reused unchanged). No alternate bar styles, custom
 * webfonts, or bar-tween animation yet; those were explicitly deferred. */
export function saoVitalsHtml(vm, state) {
  const name = esc(vm.ent?.name || state?.name || 'Unknown');
  const noJump = () => '';
  const party = miniUnits(state?.party || [], { title: 'PARTY', cls: 'party', emptyText: 'No party members', indexOf: noJump, skin: vm.skin, keyPrefix: 'vitals:' });
  const npcs = miniUnits(state?.npcs || [], { title: 'NPCS', cls: 'npc', emptyText: 'No NPCs present', indexOf: noJump, skin: vm.skin, keyPrefix: 'vitals:' });
  const foes = vm.combat?.active ? hostiles(state?.enemies || [], noJump, vm.skin, 'vitals:') : '';
  return `<div class="sao-vitals" data-drag>
    <div class="sao-name">${name}</div>
    <div class="sao-bars">${barsHtml(vm, 'vitals:')}</div>
    <div class="sao-roster">${party}${npcs}</div>
    ${foes}
  </div>`;
}

// The original's own SAO clock is actually this plain digital readout (a
// status dot, the weather glyph, and the time stacked over the date, with no
// backing box at all -- it assumes a custom full-bleed background behind
// it). The analog face above is this port's own addition for skins that
// don't have one; "digital" is offered alongside it as the faithful option.
export function saoClockDigitalHtml(vm) {
  return `<div class="sao-clock sao-clock-digital" data-drag>
    <span class="sao-clock-dot" style="background:${vm.indicatorColor}" title="${esc(vm.indicatorTitle || '')}"></span>
    <span class="sao-clock-glyph">${esc(vm.weatherEmoji || '')}</span>
    <span class="sao-clock-stack">
      <span class="hhmm">${esc(vm.time?.clock ?? '??:??')}</span>
      <span class="date">${esc(vm.weekday ? `${vm.weekday} ` : '')}${esc(vm.time?.month ?? '')} ${esc(vm.time?.day ?? '')} ${esc(vm.time?.year ?? '')}</span>
    </span>
  </div>`;
}
export function saoClockHtml(vm, style) {
  if (style === 'digital') return saoClockDigitalHtml(vm);
  return `<div class="sao-clock" data-drag><div class="sao-clock-face">${sysClockSvg(vm.time?.clock)}</div><div class="sao-clock-date">${esc(vm.weekday ? `${vm.weekday}, ` : '')}${esc(vm.time?.month ?? '')} ${esc(vm.time?.day ?? '')}</div></div>`;
}

// ---- SAO skin: "Console" as an orb rail + popout panel ---------------------
// The original doesn't skin the Console as a tabbed box at all under SAO --
// it replaces it entirely with a vertical rail of circular icon buttons
// ("orbs"), each toggling a floating popout panel anchored to the rail via a
// triangular notch. This mirrors that structure (see frontend.ts's
// saoConsoleHtml/saoRailHtml/saoPopoutHtml, which call these builders) while
// reusing this port's existing tab content (bonds/quests/env/items/etc.)
// inside the popout bodies rather than rebuilding them.
export const SAO_ORBS = [
  ['status', 'Status'], ['bonds', 'Bonds'], ['quests', 'Quests'],
  ['env', 'Location'], ['lore', 'Lore'], ['notes', 'Notes'], ['gear', 'Settings'],
];
const SAO_ORB_SVGS = {
  status: '<circle cx="12" cy="7.6" r="3.6"/><path d="M4.6 20.6c0-4.1 3.3-6.7 7.4-6.7s7.4 2.6 7.4 6.7z"/>',
  bonds: '<circle cx="8.3" cy="7.9" r="3.3"/><path d="M2 20.4c0-3.6 2.8-5.9 6.3-5.9s6.3 2.3 6.3 5.9z"/><circle cx="17.3" cy="9.3" r="2.5"/><path d="M12.8 20.4c0-2.6 2.1-4.3 4.6-4.3s4.6 1.7 4.6 4.3z"/>',
  quests: '<rect x="3" y="4.2" width="14.6" height="12.4" rx="1.8"/><path d="M6 8.4h8.6M6 11.3h8.6M6 14.2h5.4" stroke="#0c1724" stroke-width="1.3" stroke-linecap="round"/><path d="M6.4 16.6h4v3.8l-4-2.1z"/>',
  env: '<path d="M12 2c-3.5 0-6.3 2.7-6.3 6.2 0 4.5 6.3 10.8 6.3 10.8s6.3-6.3 6.3-10.8C18.3 4.7 15.5 2 12 2zm0 8.5a2.3 2.3 0 110-4.6 2.3 2.3 0 010 4.6z"/>',
  lore: '<path d="M5 3.6c0-1 .9-1.8 1.9-1.8h11.7V15H6.8c-.7 0-1.2.5-1.2 1s.5 1 1.2 1h11.8v1.5H6.9c-1 0-1.9-.8-1.9-1.8z"/>',
  notes: '<path d="M6 2.5h8l4 4v13.5H6z"/><path d="M14 2.5V6.5H18" fill="none" stroke="#0c1724" stroke-width="1.1"/><path d="M8.4 10h7.2M8.4 12.8h7.2M8.4 15.6h4.6" stroke="#0c1724" stroke-width="1.2" stroke-linecap="round"/>',
  gear: '<path d="M12 8.6a3.4 3.4 0 100 6.8 3.4 3.4 0 000-6.8zm8.6 2.2l-1.9-.33a6.9 6.9 0 00-.58-1.4l1.1-1.56a.5.5 0 00-.06-.65l-1.58-1.58a.5.5 0 00-.65-.06l-1.56 1.1a6.9 6.9 0 00-1.4-.58L13.6 4a.5.5 0 00-.5-.42h-2.2a.5.5 0 00-.5.42l-.33 1.8a6.9 6.9 0 00-1.4.58l-1.56-1.1a.5.5 0 00-.65.06L4.88 7.34a.5.5 0 00-.06.65l1.1 1.56a6.9 6.9 0 00-.58 1.4l-1.8.33a.5.5 0 00-.42.5v2.2c0 .25.18.46.42.5l1.8.33c.14.49.34.96.58 1.4l-1.1 1.56a.5.5 0 00.06.65l1.58 1.58c.18.18.47.21.65.06l1.56-1.1c.44.24.91.44 1.4.58l.33 1.8c.04.24.25.42.5.42h2.2c.25 0 .46-.18.5-.42l.33-1.8a6.9 6.9 0 001.4-.58l1.56 1.1c.18.15.47.12.65-.06l1.58-1.58a.5.5 0 00.06-.65l-1.1-1.56c.24-.44.44-.91.58-1.4l1.9-.33a.5.5 0 00.42-.5v-2.2a.5.5 0 00-.42-.5z"/>',
};
export function saoOrbIcon(id) {
  return `<svg viewBox="0 0 24 24" aria-hidden="true">${SAO_ORB_SVGS[id] || ''}</svg>`;
}
/** The vertical rail of orb buttons that replaces the Console's tab strip under
 * SAO. `active` is the currently-open popout's orb id (or null); `statusDotClass`
 * mirrors the original's status-colored dot on the "minimize" orb. The minimize
 * button reuses id="hud-min" so the existing minimize handler in frontend.ts's
 * bindPanel() just works without any SAO-specific wiring. */
export function saoRailHtml(orbs, active, indicatorHtml) {
  return `<div class="sao-rail" data-drag><div class="sao-rail-inner">
    ${orbs.map(([id, label]) => `<button type="button" class="sao-orb${active === id ? ' on' : ''}" data-sao-orb="${id}" title="${esc(label)}">${saoOrbIcon(id)}</button>`).join('')}
    <div class="sao-rule"></div>
    <button type="button" id="hud-min" class="sao-orb sao-orb-min" title="Minimize">${indicatorHtml}</button>
  </div></div>`;
}
/** The floating popout a rail click opens, with a notch pointing back at the
 * rail and jump-to-top/bottom buttons in its corner (both ported from the
 * original's saoPlacePanel()/saoBindJumps()). */
export function saoPopoutHtml(title, bodyHtml) {
  return `<div class="sao-popoutwrap"><div class="sao-notch"></div><div class="sao-popout">
    <h2>${esc(title)}</h2>
    <div class="sao-popout-body">${bodyHtml}</div>
  </div>
    <div class="sao-jumps">
      <button type="button" class="sao-jumpto" data-sao-jump="up" title="Back to the top"><svg viewBox="0 0 12 12"><path d="M2.5 7.5L6 4l3.5 3.5" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"/></svg></button>
      <button type="button" class="sao-jumpto" data-sao-jump="down" title="To the bottom"><svg viewBox="0 0 12 12"><path d="M2.5 4.5L6 8l3.5-3.5" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"/></svg></button>
    </div>
  </div>`;
}

export const PANEL_CSS = `
.rpg-hud { --hud-accent:#C0A040; --hud-bg:rgba(10,10,15,.95); --hud-border:#C0A040; --hud-text:#E0E0E0; --hud-muted:#aaa; --hud-line:#333; --hud-hp:#d32f2f; --hud-mp:#1976d2; --hud-btn:#333; --hud-btn-border:#777;
  position:relative; box-sizing:border-box; width:100%; color:var(--hud-text); background:var(--hud-bg); border:2px solid var(--hud-border); padding:10px 10px 46px; font:.9em/1.4 'Courier New',Courier,monospace; box-shadow:0 0 10px #000; overflow:hidden; text-align:left; }
.rpg-hud * { box-sizing:border-box; }
.rpg-hud button { font:inherit; color:inherit; background:var(--hud-btn); border:1px solid var(--hud-btn-border); border-radius:3px; padding:3px 8px; cursor:pointer; }
.rpg-hud button:disabled { opacity:.45; cursor:default; }
.rpg-hud input:not([type=checkbox]), .rpg-hud textarea, .rpg-hud select { font:inherit; color:inherit; background:#111; border:1px solid #555; border-radius:3px; padding:5px; width:100%; }
.rpg-hud input[type=checkbox] { width:auto; }
.rpg-hud h2, .rpg-hud h3 { margin:0 0 6px; color:var(--hud-accent); font-size:1em; }
.rpg-hud h2 { display:flex; justify-content:space-between; align-items:center; gap:8px; }
.rpg-hud .muted, .rpg-hud small { color:var(--hud-muted); opacity:.85; }
.rpg-hud p { margin:4px 0; }
.rpg-hud label { display:flex; align-items:center; gap:7px; }
.rpg-hud ul { margin:4px 0 0; padding-left:18px; }

.hud-head { display:flex; justify-content:space-between; align-items:center; gap:6px; margin-bottom:5px; padding-bottom:5px; border-bottom:1px solid var(--hud-line); min-height:26px; cursor:grab; }
.hud-head .who { display:flex; align-items:center; gap:6px; min-width:0; }
.hud-head select { width:auto; max-width:170px; background:transparent; border:none; color:var(--hud-accent); font-weight:bold; font-size:1em; cursor:pointer; padding:0; }
.hud-head select option { background:#15151a; color:#ddd; }
.hud-head .ctl { display:flex; align-items:center; gap:6px; }
.hud-dot { display:inline-block; width:11px; height:11px; border-radius:50%; box-shadow:0 0 0 2px rgba(0,0,0,.65); cursor:pointer; }
#hud-min { width:36px; height:20px; padding:0; line-height:18px; font-weight:bold; }
.hud-info { background:rgba(255,255,255,.05); padding:5px; border-radius:4px; margin-bottom:5px; font-size:.85em; text-align:center; }
.hud-info .loc { color:#fff; font-weight:bold; }
.hud-info .when { color:#aaa; font-size:.92em; }
.hud-info .combat { color:#ff5252; font-weight:bold; margin-top:3px; }
.hud-status { font-size:.8em; text-align:right; margin-bottom:2px; }
.hud-status .bad { color:#ff5252; font-weight:bold; } .hud-status .ok { color:#69f0ae; }
.hud-line { display:flex; justify-content:space-between; font-size:.8em; align-items:center; }
.hud-bar { width:100%; background:#333; height:8px; margin-bottom:4px; border-radius:4px; overflow:hidden; }
.hud-bar i { display:block; height:100%; transition:width .5s; }
.hud-bar.thin { height:4px; border-radius:2px; margin:2px 0 6px; }
.hud-stats { background:rgba(255,255,255,.05); padding:5px; border-radius:4px; margin:6px 0 8px; }
.hud-stats .row3 { display:grid; grid-template-columns:1fr 1fr 1fr; gap:2px; text-align:center; margin-bottom:5px; }
.hud-stats .row2 { display:grid; grid-template-columns:1fr 1fr; gap:2px; text-align:center; }
.hud-stats .k { font-size:.7em; color:#aaa; }
.hud-stats details summary { list-style:none; cursor:pointer; font-weight:bold; outline:none; }
.hud-stats details .math { font-size:.72em; opacity:.8; }
.hud-adjust { margin:0 0 8px; font-size:.8em; }
.hud-adjust summary { cursor:pointer; color:var(--hud-muted); }

.hud-tabs { display:flex; overflow-x:auto; white-space:nowrap; gap:2px; border-bottom:1px solid #555; margin-bottom:5px; padding-bottom:2px; scrollbar-width:thin; }
.hud-tab { flex:0 0 auto; min-width:56px; text-align:center; cursor:pointer; padding:5px 8px; font-size:.8em; border-radius:3px; user-select:none; background:transparent; color:#ddd; }
.hud-tab.on { background:var(--hud-accent); color:#000; font-weight:bold; }
.hud-body { overflow-y:auto; font-size:.8em; padding:5px; background:rgba(0,0,0,.35); border:1px solid #2a2a2a; }
.hud-body .li { padding:4px 0; border-bottom:1px solid #333; }
.hud-body .li .sub { font-size:.75em; margin-left:8px; opacity:.9; line-height:1.2; }
.hud-body .empty { opacity:.5; font-style:italic; }
.hud-unit { margin-bottom:8px; }
.hud-unit .top { display:flex; justify-content:space-between; color:#aaa; font-size:.85em; gap:8px; }
.hud-sec { font-weight:bold; margin:2px 0 4px; color:var(--hud-accent); }
.hud-sec.foe { color:#ff5252; } .hud-sec.npc { color:#00e5ff; }
.rpg-jump { cursor:pointer; text-decoration:underline; text-decoration-color:#555; }
.hud-foes { border-top:1px solid #b71c1c; margin-top:6px; padding-top:5px; font-size:.75em; }
.hud-foot { position:absolute; left:10px; bottom:8px; display:flex; gap:6px; }
.hud-foot button { width:34px; height:26px; padding:0; display:flex; align-items:center; justify-content:center; }
.hud-coin { position:absolute; right:10px; bottom:10px; font-size:.8em; color:#FFD700; }
.hud-resize { position:absolute; right:0; bottom:0; width:16px; height:16px; cursor:nwse-resize; z-index:5; touch-action:none; display:flex; align-items:flex-end; justify-content:flex-end; opacity:.6; }
.hud-notices > section { margin:4px 0; }
.hud-notice { font-size:.78em; margin:3px 0; padding:4px 6px; border-left:3px solid var(--hud-accent); background:rgba(255,255,255,.05); }
.hud-embed main { background:transparent !important; padding:2px !important; font:inherit !important; color:inherit !important; }
.hud-embed main h2, .hud-embed main h3 { font-size:1em; }

.rpg-hud section { border:1px solid rgba(192,160,64,.35); border-radius:4px; padding:8px; margin:8px 0; }
.rpg-hud .grid, .rpg-hud .rpg-grid { display:grid; grid-template-columns:repeat(auto-fit,minmax(120px,1fr)); gap:8px; align-items:end; }
.rpg-hud .bar { height:7px; background:#343434; border-radius:6px; overflow:hidden; margin-top:4px; }
.rpg-hud .bar i { display:block; height:100%; background:var(--hud-hp); }
.rpg-hud .rpg-field { display:flex; flex-direction:column; align-items:stretch; gap:4px; margin:7px 0; }
.rpg-hud .rpg-actions, .rpg-hud .status-actions { display:flex; flex-wrap:wrap; align-items:center; gap:6px; margin-top:8px; }
.rpg-hud .rpg-pill { display:inline-block; border:1px solid #777; border-radius:12px; padding:1px 7px; margin:2px; font-size:.9em; }
.rpg-hud .timer-row, .rpg-hud .bond-row { display:grid; grid-template-columns:minmax(0,1fr) auto; gap:4px 12px; align-items:center; padding:8px 0; border-bottom:1px solid #444; }
.rpg-hud .timer-row:last-child, .rpg-hud .bond-row:last-child { border-bottom:0; }
.rpg-hud .timer-actions { display:flex; flex-wrap:wrap; align-items:center; gap:4px; }
.rpg-hud .timer-meta { display:flex; flex-wrap:wrap; gap:5px; align-items:center; }
.rpg-hud .timer-track { grid-column:1/-1; height:5px; background:#343434; border-radius:5px; overflow:hidden; }
.rpg-hud .timer-track i { display:block; height:100%; background:var(--hud-accent); }
.rpg-hud .bond-main { display:grid; grid-template-columns:minmax(0,1fr) auto auto; gap:4px 8px; align-items:center; }
.rpg-hud .bond-main .timer-track { grid-column:1/-1; width:100%; }
.rpg-hud .status-add { display:flex; gap:6px; align-items:center; flex:1 1 200px; }
.rpg-hud .status-add input { min-width:0; }
.rpg-hud .meter-row { display:grid; grid-template-columns:minmax(0,1fr) auto; gap:4px 10px; align-items:center; padding:4px 0; }
.rpg-hud .meter-row .bar { grid-column:1/-1; }
.rpg-hud.compact { font-size:.82em; }
.rpg-hud.compact section { padding:6px; margin:5px 0; }

/* ---------- System window ---------- */
.rpg-hud[data-skin=system] { --hud-accent:#8fd0ff; --hud-border:#8fd0ff; --hud-text:#e4f3ff; --hud-muted:#8fb6d8; --hud-line:rgba(143,208,255,.25); --hud-btn:rgba(10,26,48,.9); --hud-btn-border:rgba(143,208,255,.55); --hud-mp:#2f9bff; --sg:rgba(90,180,255,.55);
  --hud-bg:repeating-linear-gradient(115deg, rgba(140,200,255,.045) 0 1px, transparent 1px 13px), radial-gradient(120% 60% at 20% 0%, rgba(50,120,210,.22), transparent 60%), rgba(4,9,18,.94);
  border-width:1px; font-family:'Exo 2','Rajdhani','Segoe UI',system-ui,sans-serif; box-shadow:0 0 0 1px rgba(0,0,0,.55), 0 0 16px var(--sg), inset 0 0 0 3px rgba(4,9,18,.85), inset 0 0 0 4px rgba(143,208,255,.28), inset 0 0 26px rgba(60,140,230,.14); }
.rpg-hud[data-skin=system] .hud-tab { text-transform:uppercase; letter-spacing:.1em; font-size:.74em; border:1px solid transparent; color:#8fb6d8; }
.rpg-hud[data-skin=system] .hud-tab.on { background:rgba(90,170,255,.16); color:#fff; border-color:var(--hud-accent); text-shadow:0 0 6px var(--sg); box-shadow:inset 0 0 6px var(--sg); font-weight:normal; }
.rpg-hud[data-skin=system] .hud-body { background:rgba(4,12,24,.55); border-color:rgba(143,208,255,.22); }
.rpg-hud[data-skin=system] .hud-head { cursor:grab; }
/* plain angle-bracket corner marks, System only -- Fog replaces these with its own
   hand-traced corner flourish (further down, on ::before/::after too). */
.rpg-hud[data-skin=system]::before, .rpg-hud[data-skin=system]::after { content:""; position:absolute; width:14px; height:14px; pointer-events:none;
  border:0 solid var(--hud-accent); filter:drop-shadow(0 0 3px var(--sg)); z-index:1; }
.rpg-hud[data-skin=system]::before { top:5px; left:5px; border-top-width:2px; border-left-width:2px; }
.rpg-hud[data-skin=system]::after { bottom:5px; right:5px; border-bottom-width:2px; border-right-width:2px; }
.rpg-hud[data-skin=system] .sys-hero.clock, .rpg-hud[data-skin=fog] .sys-hero.clock { display:flex; align-items:center; gap:12px; text-align:left; }
.rpg-hud[data-skin=system] .sys-clock, .rpg-hud[data-skin=fog] .sys-clock { flex:0 0 auto; width:64px; height:64px; color:var(--hud-accent); filter:drop-shadow(0 0 4px var(--sg)); }
.rpg-hud[data-skin=system] .sys-clock svg, .rpg-hud[data-skin=fog] .sys-clock svg { display:block; width:100%; height:100%; }
.rpg-hud[data-skin=system] .sys-hero.clock .sys-info, .rpg-hud[data-skin=fog] .sys-hero.clock .sys-info { flex:1; min-width:0; }
.rpg-hud[data-skin=system] .sys-info .v select.sys-nameval, .rpg-hud[data-skin=fog] .sys-info .v select.sys-nameval { background:transparent; border:0; padding:0; color:inherit; font:inherit; font-weight:inherit; cursor:pointer; }
.rpg-hud[data-skin=system] .hud-tabs { border-color:rgba(143,208,255,.35); }
.rpg-hud[data-skin=system] section { border-color:rgba(143,208,255,.3); border-left:2px solid var(--hud-accent); }
.rpg-hud[data-skin=system] .hud-info, .rpg-hud[data-skin=system] .hud-stats { background:rgba(90,170,255,.06); border:1px solid rgba(143,208,255,.22); border-radius:0; }
.rpg-hud[data-skin=system] .hud-bar { border-radius:999px; height:10px; background:rgba(10,26,48,.9); border:1px solid rgba(143,208,255,.35); }
.rpg-hud[data-skin=system] .hud-bar i { background:linear-gradient(90deg,#b71c1c,#ff6b6b); box-shadow:0 0 6px rgba(255,80,80,.5); }
.rpg-hud[data-skin=system] .hud-bar.mp i { background:linear-gradient(90deg,#1565c0,#4fc3f7); box-shadow:0 0 6px var(--sg); }
.rpg-hud[data-skin=system] .sys-plate, .rpg-hud[data-skin=fog] .sys-plate { border:1px solid var(--hud-accent); padding:3px 18px 2px; font-size:1.15em; font-weight:600; letter-spacing:.22em; color:var(--hud-text); text-shadow:0 0 8px var(--sg); background:rgba(90,90,110,.12); box-shadow:0 0 10px var(--sg), inset 0 0 10px rgba(90,170,255,.1); }
.rpg-hud[data-skin=system] .sys-kind, .rpg-hud[data-skin=fog] .sys-kind { font-size:.62em; letter-spacing:.16em; color:var(--hud-accent); text-shadow:0 0 6px var(--sg); min-width:56px; }
.rpg-hud[data-skin=system] .sys-hero, .rpg-hud[data-skin=fog] .sys-hero { text-align:center; margin:6px 0 8px; }
.rpg-hud[data-skin=system] .sys-big, .rpg-hud[data-skin=fog] .sys-big { font-size:1.7em; font-weight:700; line-height:1.1; color:var(--hud-text); text-shadow:0 0 10px var(--sg); }
.rpg-hud[data-skin=system] .sys-big select, .rpg-hud[data-skin=fog] .sys-big select { font-size:1em; font-weight:700; color:inherit; text-align:center; max-width:100%; text-shadow:inherit; }
.rpg-hud[data-skin=system] .sys-rule, .rpg-hud[data-skin=fog] .sys-rule { height:1px; margin:6px 8%; background:linear-gradient(90deg,transparent,var(--hud-accent),transparent); opacity:.6; }
.rpg-hud[data-skin=system] .sys-info, .rpg-hud[data-skin=fog] .sys-info { display:grid; grid-template-columns:auto minmax(0,1fr); gap:1px 8px; font-size:.8em; text-align:left; align-items:baseline; }
.rpg-hud[data-skin=system] .sys-info .k, .rpg-hud[data-skin=fog] .sys-info .k { color:var(--hud-muted); letter-spacing:.08em; font-size:.82em; white-space:nowrap; }
.rpg-hud[data-skin=system] .sys-info .v, .rpg-hud[data-skin=fog] .sys-info .v { color:var(--hud-text); font-weight:600; overflow-wrap:anywhere; }
.rpg-hud[data-skin=system] .sys-info .v.bad, .rpg-hud[data-skin=fog] .sys-info .v.bad { color:#ff9a9a; } .rpg-hud[data-skin=system] .sys-info .v.ok, .rpg-hud[data-skin=fog] .sys-info .v.ok { color:#a6ecd0; }
.rpg-hud[data-skin=fog] .sys-plate { border-radius:2px 10px 2px 10px; }
.rpg-hud[data-skin=system] .hud-stats .row3, .rpg-hud[data-skin=system] .hud-stats .row2 { text-align:left; }
.rpg-hud[data-skin=system] .hud-stats .k { letter-spacing:.08em; color:#8fb6d8; }

/* ---------- Gray Fog ----------
   The original keeps this skin's panel square (no rounded box corners) and
   carries its "ornate" feel through decoration instead: hand-traced corner
   brackets, a faint woven sigil and star scatter behind the title, and a
   serif/blackletter type pairing (Cinzel for plates and labels, Grenze
   Gotisch for the character name) rather than a generic serif. The rounded
   box shape used here before didn't exist in the source extension. */
.rpg-hud[data-skin=fog] { --hud-accent:#cfd2dc; --hud-border:rgba(205,208,218,.5); --hud-text:#e7e6ec; --hud-muted:#a4a2b0; --hud-line:rgba(205,208,218,.2); --hud-btn:#25242b; --hud-btn-border:#777580; --hud-mp:#8a7fc0; --sg:rgba(200,205,225,.28);
  --hud-bg:${FOG_STARS_BG} 0 0 / 100% 600px no-repeat, radial-gradient(55% 30% at 50% 10%, rgba(214,218,232,.17), transparent 72%), radial-gradient(75% 35% at 12% 88%, rgba(150,150,166,.13), transparent 70%), radial-gradient(60% 40% at 92% 58%, rgba(112,92,152,.14), transparent 70%), linear-gradient(180deg,#2c2e35 0%,#1f2026 42%,#141418 100%);
  border-width:1px; border-radius:0; font-family:'EB Garamond','Cormorant Garamond',Georgia,'Times New Roman',serif; box-shadow:0 0 0 1px rgba(0,0,0,.6), 0 4px 22px rgba(0,0,0,.55), 0 0 12px var(--sg), inset 0 0 0 4px rgba(20,20,25,.85), inset 0 0 0 5px rgba(205,208,218,.3), inset 0 0 40px rgba(0,0,0,.35);
  position:relative; }
.rpg-hud[data-skin=fog]::before, .rpg-hud[data-skin=fog]::after { content:""; position:absolute; top:3px; bottom:3px; left:3px; right:3px; pointer-events:none; background-repeat:no-repeat; background-size:26px 26px; z-index:1; }
.rpg-hud[data-skin=fog]::before { background-image:${FOG_CORNER_TL},${FOG_CORNER_TR}; background-position:left top, right top; }
.rpg-hud[data-skin=fog]::after { background-image:${FOG_CORNER_BL},${FOG_CORNER_BR}; background-position:left bottom, right bottom; }
.rpg-hud[data-skin=fog] .hud-tab { text-transform:uppercase; letter-spacing:.08em; font-size:.72em; font-weight:400; color:#a4a2b0; font-family:Cinzel,serif; }
.rpg-hud[data-skin=fog] .hud-tab.on { background:rgba(205,208,218,.16); color:#f6f5f8; border-bottom:1px solid var(--hud-accent); font-weight:400; }
.rpg-hud[data-skin=fog] .hud-body { background:rgba(18,18,23,.55); border-color:rgba(205,208,218,.2); border-radius:0; }
.rpg-hud[data-skin=fog] .hud-info, .rpg-hud[data-skin=fog] .hud-stats { background:rgba(34,34,42,.6); border:1px solid rgba(205,208,218,.2); border-radius:0; }
.rpg-hud[data-skin=fog] .hud-bar { background:#36343b; border-radius:1px; }
.rpg-hud[data-skin=fog] .hud-bar i { background:linear-gradient(90deg,#8b3a42,#d0767c); }
.rpg-hud[data-skin=fog] .hud-bar.mp i { background:linear-gradient(90deg,#5d5890,#a79fd6); }
.rpg-hud[data-skin=fog] section { border-color:rgba(205,208,218,.2); border-radius:0; }
.rpg-hud[data-skin=fog] button { border-radius:0; }
.rpg-hud[data-skin=fog] h2, .rpg-hud[data-skin=fog] h3 { font-weight:400; letter-spacing:.06em; text-transform:uppercase; font-family:Cinzel,serif; }
.rpg-hud[data-skin=fog] .hud-foes { border-color:rgba(208,118,124,.5); }
.rpg-hud[data-skin=fog] .sys-plate { font-family:Cinzel,serif; font-weight:600; letter-spacing:.3em; border-radius:0; }
.rpg-hud[data-skin=fog] .sys-plate::before, .rpg-hud[data-skin=fog] .sys-plate::after { content:"✦"; font-size:.6em; opacity:.75; letter-spacing:0; vertical-align:.15em; }
.rpg-hud[data-skin=fog] .sys-plate::before { margin-right:.6em; }
.rpg-hud[data-skin=fog] .sys-plate::after { margin-left:.3em; }
.rpg-hud[data-skin=fog] .sys-kind { font-family:Cinzel,serif; letter-spacing:.2em; }
.rpg-hud[data-skin=fog] .sys-hero { position:relative; }
.rpg-hud[data-skin=fog] .sys-hero::before { content:""; position:absolute; inset:-6px -20px auto; top:-10px; height:90px; background:${FOG_SIGIL_BG} center/contain no-repeat; opacity:.35; pointer-events:none; z-index:-1; }
.rpg-hud[data-skin=fog] .sys-big { font-family:'Grenze Gotisch','UnifrakturMaguntia',Cinzel,serif; font-weight:500; letter-spacing:.03em; text-shadow:0 0 6px rgba(0,0,0,.9), 0 0 14px rgba(0,0,0,.6), 0 0 12px var(--sg); }
.rpg-hud[data-skin=fog] .sys-rule { background:linear-gradient(90deg,transparent,var(--hud-accent) 30%,var(--hud-accent) 70%,transparent); opacity:.45; }
.rpg-hud[data-skin=fog] .sys-info .k, .rpg-hud[data-skin=fog] .sys-sec { font-family:Cinzel,serif; }

/* ---------- System/Fog boxed bars & stats ----------
   The original doesn't reskin Classic's plain bar/stat rows for these two
   skins -- it renders a completely different layout: an icon beside every
   bar and stat label, and the bars grouped in one bordered box with the
   stats (also icon-led) in a second box beside it. */
.rpg-hud[data-skin=system] .sys-svg, .rpg-hud[data-skin=fog] .sys-svg, .rpg-hud[data-skin=sao] .sys-svg { fill:none; stroke:currentColor; stroke-width:1.6; stroke-linecap:round; stroke-linejoin:round; width:13px; height:13px; vertical-align:-.15em; flex:0 0 auto; }
.rpg-hud[data-skin=fog] .sys-svg { stroke-width:1.4; }
.rpg-hud[data-skin=system] .hud-foot .sys-svg, .rpg-hud[data-skin=fog] .hud-foot .sys-svg, .rpg-hud[data-skin=sao] .hud-foot .sys-svg { width:16px; height:16px; filter:drop-shadow(0 0 3px rgba(110,190,255,.6)); }
.rpg-hud[data-skin=system] .sys-panels, .rpg-hud[data-skin=fog] .sys-panels { display:grid; grid-template-columns:repeat(auto-fit,minmax(150px,1fr)); gap:8px; margin-bottom:8px; }
.rpg-hud[data-skin=system] .sys-box, .rpg-hud[data-skin=fog] .sys-box { border:1px solid rgba(143,208,255,.42); padding:7px 10px; background:rgba(90,170,255,.06); min-width:0; border-radius:0; }
.rpg-hud[data-skin=fog] .sys-box { border-color:rgba(205,208,218,.32); background:rgba(14,14,18,.38); }
.rpg-hud[data-skin=system] .sys-bar + .sys-bar, .rpg-hud[data-skin=fog] .sys-bar + .sys-bar { margin-top:6px; }
.rpg-hud[data-skin=system] .sys-bar-lab, .rpg-hud[data-skin=fog] .sys-bar-lab { display:flex; align-items:center; gap:5px; font-size:.72em; letter-spacing:.08em; color:var(--hud-muted); }
.rpg-hud[data-skin=system] .sys-bar-num, .rpg-hud[data-skin=fog] .sys-bar-num { margin-left:auto; color:var(--hud-text); font-size:1.02em; white-space:nowrap; }
.rpg-hud[data-skin=system] .sys-cap, .rpg-hud[data-skin=fog] .sys-cap { height:8px; margin-top:3px; border:1px solid rgba(190,230,255,.75); border-radius:6px; padding:1px; box-sizing:border-box; box-shadow:0 0 6px var(--sg); }
.rpg-hud[data-skin=system] .sys-cap i, .rpg-hud[data-skin=fog] .sys-cap i { display:block; height:100%; border-radius:4px; background:linear-gradient(90deg,#a9dcff,#f4fbff); box-shadow:0 0 6px rgba(190,230,255,.9); }
.rpg-hud[data-skin=system] .sys-cap.mp i, .rpg-hud[data-skin=fog] .sys-cap.mp i { background:linear-gradient(90deg,#1565c0,#4fc3f7); box-shadow:0 0 6px var(--sg); }
.rpg-hud[data-skin=system] .sys-cap.low i, .rpg-hud[data-skin=fog] .sys-cap.low i { background:linear-gradient(90deg,#ff6b6b,#ffb3b3); box-shadow:0 0 6px rgba(255,90,90,.9); }
.rpg-hud[data-skin=system] .sys-cap.tint i, .rpg-hud[data-skin=fog] .sys-cap.tint i { background:var(--mc); box-shadow:0 0 6px var(--mc); }
.rpg-hud[data-skin=system] .sys-stats, .rpg-hud[data-skin=fog] .sys-stats { display:grid; grid-template-columns:1fr 1fr; gap:6px 12px; align-content:center; }
.rpg-hud[data-skin=system] .sys-stat, .rpg-hud[data-skin=fog] .sys-stat { display:flex; align-items:center; gap:5px; font-size:.78em; color:var(--hud-muted); letter-spacing:.06em; min-width:0; }
.rpg-hud[data-skin=system] .sys-stat b, .rpg-hud[data-skin=fog] .sys-stat b { margin-left:auto; font-size:1.25em; color:var(--hud-text); text-shadow:0 0 8px var(--sg); font-weight:600; white-space:nowrap; }
.rpg-hud[data-skin=system] .sys-stat b details summary, .rpg-hud[data-skin=fog] .sys-stat b details summary { list-style:none; cursor:pointer; outline:none; }
.rpg-hud[data-skin=system] .sys-stat b .math, .rpg-hud[data-skin=fog] .sys-stat b .math { font-size:.6em; opacity:.8; font-weight:400; white-space:normal; text-shadow:none; }
.rpg-hud[data-skin=fog] .sys-cap { border-radius:1px; border-color:rgba(214,217,226,.6); }
.rpg-hud[data-skin=fog] .sys-cap i { background:linear-gradient(90deg,#8d8a9a,#eceaf2); box-shadow:0 0 5px rgba(225,225,235,.55); }
.rpg-hud[data-skin=fog] .sys-cap.mp i { background:linear-gradient(90deg,#5d4a8c,#b6a3dc); box-shadow:0 0 6px rgba(150,120,210,.6); }
.rpg-hud[data-skin=fog] .sys-cap.low i { background:linear-gradient(90deg,#7c1d29,#d4636c); box-shadow:0 0 6px rgba(190,50,60,.7); }
.rpg-hud[data-skin=fog] .sys-stat b { font-family:'EB Garamond',serif; font-weight:600; }
.rpg-hud[data-skin=fog] .sys-bar-lab { font-family:Cinzel,serif; }
/* the day-of-month roman numeral, under the STATUS plate */
.rpg-hud[data-skin=fog] .fog-num { font-family:Cinzel,serif; font-weight:600; text-align:center; font-size:.86em; letter-spacing:.3em; color:var(--hud-muted); margin:-2px 0 2px; }

/* ---------- Gray Fog's footer dock ----------
   The original doesn't show a flat row of footer buttons for Gray Fog -- it
   tucks them behind one centred circular button with a star that spins open,
   the same way the minimized orb does. */
.rpg-hud[data-skin=fog] .hud-foot.fog-dock { left:50%; transform:translateX(-50%); align-items:center; gap:7px; }
.rpg-hud[data-skin=fog] .hud-foot.fog-dock:not(.open) > button:not(#hud-fog-dock) { display:none; }
.rpg-hud[data-skin=fog] #hud-fog-dock { position:relative; width:32px; height:32px; border-radius:50%; padding:0; display:grid; place-items:center; color:#eceef3; background:radial-gradient(circle at 35% 28%,#4a4c56,#1b1b21 70%); border:1px solid rgba(214,217,226,.75); box-shadow:0 0 0 3px rgba(18,18,23,.8), 0 0 0 4px rgba(214,217,226,.28), 0 0 12px var(--sg); }
.rpg-hud[data-skin=fog] #hud-fog-dock .fog-dock-star { width:20px; height:20px; overflow:visible; }
.rpg-hud[data-skin=fog] .hud-foot.fog-dock.open #hud-fog-dock .fog-dock-star { animation:hudFogSpin 14s linear infinite; }
@media (prefers-reduced-motion: reduce) { .rpg-hud[data-skin=fog] .hud-foot.fog-dock.open #hud-fog-dock .fog-dock-star { animation:none; } }
/* the star itself holds a static turned/diamond pose while open, independent
   of the svg's own continuous spin, matching the original's two-layer effect */
.rpg-hud[data-skin=fog] #hud-fog-dock .fog-star { transform-origin:12px 12px; transition:transform .3s ease-out; }
.rpg-hud[data-skin=fog] .hud-foot.fog-dock.open #hud-fog-dock .fog-star { transform:rotate(45deg) scale(.9); }
/* the revealed buttons fan out from behind the centre button once, on the
   render right after a toggle -- left-side buttons slide in from the right,
   right-side buttons slide in from the left */
.rpg-hud[data-skin=fog] .hud-foot.fog-dock.open.anim > [data-open-settings],
.rpg-hud[data-skin=fog] .hud-foot.fog-dock.open.anim > [data-scan],
.rpg-hud[data-skin=fog] .hud-foot.fog-dock.open.anim > [data-edit] { animation:hudFogDockL .3s cubic-bezier(.2,.8,.3,1.2) both; }
.rpg-hud[data-skin=fog] .hud-foot.fog-dock.open.anim > [data-open-help],
.rpg-hud[data-skin=fog] .hud-foot.fog-dock.open.anim > [data-open-log] { animation:hudFogDockR .3s cubic-bezier(.2,.8,.3,1.2) both; }
@keyframes hudFogDockL { from { opacity:0; transform:translateX(24px) scale(.6); } to { opacity:1; transform:none; } }
@keyframes hudFogDockR { from { opacity:0; transform:translateX(-24px) scale(.6); } to { opacity:1; transform:none; } }
@media (prefers-reduced-motion: reduce) {
  .rpg-hud[data-skin=fog] .hud-foot.fog-dock.open.anim > [data-open-settings],
  .rpg-hud[data-skin=fog] .hud-foot.fog-dock.open.anim > [data-scan],
  .rpg-hud[data-skin=fog] .hud-foot.fog-dock.open.anim > [data-edit],
  .rpg-hud[data-skin=fog] .hud-foot.fog-dock.open.anim > [data-open-help],
  .rpg-hud[data-skin=fog] .hud-foot.fog-dock.open.anim > [data-open-log] { animation:none; }
}

/* ---------- Emblem system: background crest layers + its editor ----------
   z-index:-1 (as the source extension uses) only paints behind later siblings
   when some ancestor actually establishes a stacking context; .rpg-hud here
   is position:relative with no explicit z-index, so it doesn't, and a -1
   child would paint behind the panel's own background instead -- invisible.
   Leaving this at the implicit stacking level (painted in DOM order, so first
   and therefore furthest back among same-level boxes) gives the intended
   result: a faint watermark behind the header/bars text, in front of the
   panel's own background. */
.rpg-hud[data-skin=system] .sys-emblem, .rpg-hud[data-skin=fog] .sys-emblem { position:absolute; pointer-events:none; display:none; background-position:center; background-repeat:no-repeat; }
.rpg-emblem-ed { position:absolute; left:8px; right:8px; bottom:8px; max-height:60%; overflow:auto; z-index:100000; box-sizing:border-box;
  padding:8px 10px; font-size:.8em; color:var(--hud-text);
  background:rgba(8,10,16,.96); border:1px solid var(--hud-accent); box-shadow:0 0 12px var(--sg);
  transition:background .15s, border-color .15s, box-shadow .15s; }
.rpg-emblem-ed .em-head { display:flex; justify-content:space-between; align-items:center; letter-spacing:.18em; color:var(--hud-accent);
  margin-bottom:6px; text-shadow:0 0 6px var(--sg); }
.rpg-emblem-ed .em-row { display:flex; align-items:center; gap:8px; margin:5px 0; }
.rpg-emblem-ed .em-row > span { flex:0 0 78px; color:var(--hud-muted); }
.rpg-emblem-ed .em-row input[type=range] { flex:1; min-width:0; accent-color:var(--hud-accent); }
.rpg-emblem-ed .em-row b { flex:0 0 38px; text-align:right; font-weight:500; }
.rpg-emblem-ed select, .rpg-emblem-ed input[type=url] { flex:1; min-width:0; }
.rpg-emblem-ed button { white-space:nowrap; }
.rpg-emblem-ed .em-btns { justify-content:flex-end; flex-wrap:wrap; }
.rpg-emblem-ed .em-layers { flex-wrap:wrap; gap:5px; }
.rpg-emblem-ed .em-chip.on { border-color:var(--hud-accent); box-shadow:inset 0 0 6px var(--sg); color:#fff; }
.rpg-emblem-ed button:disabled { opacity:.35; cursor:default; }
.rpg-emblem-ed .em-none { color:var(--hud-muted); flex:1; }
.rpg-emblem-ed .em-hint { margin:6px 0 0; color:var(--hud-muted); font-size:.92em; line-height:1.35; }
.rpg-emblem-ed .em-headbtns { display:flex; gap:6px; }
.rpg-emblem-ed.min { max-height:none; }
.rpg-emblem-ed.min .em-hint { margin-top:4px; }
/* while holding a slider, the editor turns see-through except for that slider, so the picture behind can be seen */
.rpg-emblem-ed.peek { background:transparent; border-color:transparent; box-shadow:none; overflow:hidden; }
.rpg-emblem-ed.peek > *:not(.em-active) { opacity:0; transition:opacity .15s; }
.rpg-emblem-ed.peek .em-active { background:rgba(8,10,16,.88); outline:1px solid var(--hud-accent); padding:4px 6px; margin:0 -6px; }
#rpg-emblem-drag { position:absolute; inset:0; z-index:99998; cursor:move; touch-action:none; background:transparent; }
.rpg-hud[data-skin=system] .em-guide, .rpg-hud[data-skin=fog] .em-guide { position:absolute; z-index:99997; pointer-events:none; display:none; box-sizing:border-box;
  border:1px dashed var(--hud-accent); box-shadow:0 0 0 1px rgba(0,0,0,.5), 0 0 8px var(--sg); }

/* ---------- minimized ----------
   The original never shrinks to a plain circle for Classic/System -- it
   collapses to a narrow edge-docked tab (a rounded gold pill for Classic,
   a flat glowing rectangle for System). Only Gray Fog becomes a round
   orb, and its orb carries a slowly turning four-pointed star tinted by
   the current status colour, not a plain dot. */
.hud-orb { display:flex; align-items:center; justify-content:center; box-sizing:border-box; cursor:pointer; user-select:none; }
.hud-orb[data-skin=classic] { width:30px; height:56px; background:rgba(0,0,0,.82); border:2px solid #C0A040; border-radius:16px; box-shadow:0 0 10px #000; }
.hud-orb[data-skin=system] { width:26px; height:56px; background:rgba(5,12,24,.92); border:1px solid #8fd0ff; border-radius:0; box-shadow:0 0 10px rgba(90,180,255,.55), inset 0 0 8px rgba(90,180,255,.25); }
.hud-orb[data-skin=fog] { width:44px; height:44px; border-radius:50%; border:1px solid rgba(214,217,226,.75); background:radial-gradient(circle at 35% 28%,#4a4c56,#1b1b21 70%); box-shadow:0 0 0 3px rgba(18,18,23,.85), 0 0 0 4px rgba(214,217,226,.3), 0 2px 12px rgba(0,0,0,.6), 0 0 14px rgba(200,205,225,.25); transition:transform .15s; }
.hud-orb[data-skin=fog]:hover { transform:scale(1.06); }
.hud-orb .hud-dot { width:14px; height:14px; }
.hud-orb .fog-star-svg { width:26px; height:26px; overflow:visible; animation:hudFogSpin 14s linear infinite; }
@keyframes hudFogSpin { to { transform:rotate(360deg); } }
@media (prefers-reduced-motion: reduce) { .hud-orb .fog-star-svg { animation:none; } }

/* ---- SAO overlay skin: palette ported from the original's own defaults --
   saoPanelVars()'s stock warm-paper panel for the popout, and its optional
   "backing" treatment (rpg-sao-bk/rpg-sao-sh, off by default there since it
   assumes a custom full-bleed background image behind completely bare,
   lightly-shadowed text) for the Vitals/Clock cards, kept on here rather
   than left as a toggle since there's no such background to rely on. Not
   this port's earlier blue-glass invention, which belonged to System/Fog
   and never the original's SAO look. ---- */
:root {
  --sao-panel: hsl(44 10% 92%);
  --sao-ink: hsl(44 6% 20.6%);
  --sao-ink-dim: hsl(44 5% 42.6%);
  --sao-rule: hsl(44 7% 75%);
  --sao-chip: hsl(44 10% 85%);
  --sao-gold: #f2c141;
  --sao-gold-soft: #eeb52b;
  --sao-gold-dim: #b3903f;
}
.rpg-hud[data-skin=sao] { display:flex; flex-direction:row-reverse; align-items:flex-start; background:none; border:0; box-shadow:none; overflow:visible; color:var(--sao-ink); font-family:var(--sao-font,'Segoe UI',system-ui,sans-serif); }

/* The rail itself carries no box at all, same as the original's column --
   just the orbs, frosted glass over whatever sits behind the widget. */
.sao-rail { flex:0 0 auto; width:54px; box-sizing:border-box; padding:8px 0; background:none; border:0; box-shadow:none; }
.sao-rail-inner { display:flex; flex-direction:column; align-items:center; gap:7px; }
/* button.sao-orb (not plain .sao-orb): the orb is a <button>, and the base
   ".rpg-hud button" rule (one class + one element, matching the generic
   #hud-min/footer buttons elsewhere) outranks a single-class selector on
   specificity alone regardless of source order -- so without the "button"
   qualifier here, that rule's plain grey background/inherited color would
   silently win over the orb's own glass background and icon color. */
button.sao-orb { width:38px; height:38px; border-radius:50%; display:grid; place-items:center; padding:0; cursor:pointer;
  color:rgba(255,255,255,.92); background:radial-gradient(circle at 34% 28%, rgba(255,255,255,.26), rgba(255,255,255,.10));
  border:2px solid rgba(255,255,255,.62); box-shadow:0 2px 8px rgba(0,0,0,.35), inset 0 0 14px rgba(255,255,255,.14);
  backdrop-filter:blur(2px); transition:transform .16s, box-shadow .2s, border-color .2s; }
.sao-orb svg { width:48%; height:48%; fill:currentColor; filter:drop-shadow(0 1px 1px rgba(0,0,0,.5)); }
button.sao-orb:hover { transform:scale(1.07); }
.sao-orb.on { color:#4a3714; border-color:var(--sao-gold);
  background:radial-gradient(circle at 34% 28%, #fff6dc, var(--sao-gold-soft) 68%);
  box-shadow:0 0 18px rgba(242,193,65,.9), 0 0 40px rgba(242,193,65,.35), 0 2px 8px rgba(0,0,0,.45), inset 0 0 12px rgba(255,255,255,.5); }
.sao-orb.on svg { filter:none; }
.sao-rule { width:26px; height:1px; background:rgba(255,255,255,.4); margin:2px 0; }
.sao-orb-min { width:clamp(26px,5svh,38px); height:clamp(26px,5svh,38px); margin-top:2px; }
.sao-orb-min .hud-dot { width:10px; height:10px; border-radius:50%; display:block; box-shadow:0 0 6px currentColor, 0 1px 3px rgba(0,0,0,.8); }

/* The popout panel: a warm cream plate with dark ink text and a 4-sided
   bevel (its own light/dark border-color split, not hue-tinted) -- the
   original's actual rpg-sao-panel, not a recolored dark-glass stand-in. */
.sao-popoutwrap { position:relative; flex:0 0 auto; width:var(--sao-popout-w, 270px); margin-right:10px; display:flex; align-items:center; }
.sao-notch { position:absolute; right:-7px; top:50%; transform:translateY(-50%); width:0; height:0;
  border-top:8px solid transparent; border-bottom:8px solid transparent; border-left:8px solid var(--sao-panel);
  filter:drop-shadow(1px 1px 1px rgba(0,0,0,.35)); }
.sao-popout { width:100%; max-height:76vh; box-sizing:border-box; display:flex; flex-direction:column; background:var(--sao-panel); border-radius:10px;
  border:3px solid transparent; border-top-color:rgba(0,0,0,.22); border-right-color:rgba(0,0,0,.14); border-bottom-color:rgba(255,255,255,.16); border-left-color:rgba(255,255,255,.24);
  box-shadow:0 2px 6px rgba(0,0,0,.5), 0 14px 40px rgba(0,0,0,.6); color:var(--sao-ink); }
.sao-popout h2 { margin:0; padding:11px 16px 8px; font-size:.95em; font-weight:600; letter-spacing:1.2px; text-align:center; border-bottom:1px solid var(--sao-rule); }
.sao-popout-body { flex:1 1 auto; min-height:60px; max-height:62vh; overflow:auto; padding:11px 32px 36px 16px; font-size:.92em; }
.sao-popout-body .hud-sec { color:var(--sao-ink-dim); letter-spacing:.08em; text-transform:uppercase; font-size:.78em; margin:10px 0 4px; }
.sao-popout-body .hud-sec:first-child { margin-top:0; }
.sao-popout-body .empty, .sao-popout-body .muted { color:var(--sao-ink-dim); }
.sao-popout-body .hud-status .ok { color:#2f7a26; }
.sao-popout-body .hud-status .bad { color:#b23a2a; }
/* Underlined category tabs, the way the original's own Stats/Items/Skills
   strip reads, instead of pill-shaped chips. */
.sao-substrip { display:flex; gap:3px; margin-bottom:11px; border-bottom:1px solid var(--sao-rule); }
/* ".sao-popout-body .sao-substrip button", not the plainer ".sao-substrip
   button": that generic "style every button in the popout like a chip" rule
   below is also one class plus one element, so without the extra ancestor
   class here to outrank it on specificity, source order alone would decide
   (whichever rule happens to be written later), leaving these tabs looking
   like chip buttons instead of an underlined strip. */
.sao-popout-body .sao-substrip button { flex:1 1 auto; padding:5px 2px; text-align:center; font-size:.78em; font-weight:600;
  color:var(--sao-ink-dim); cursor:pointer; border:0; border-bottom:2px solid transparent; background:none; border-radius:0; }
.sao-popout-body .sao-substrip button.on { color:var(--sao-ink); border-bottom-color:var(--sao-gold-dim); }
/* Quiet until you reach for them: invisible until the popout is hovered (a CSS
   stand-in for the original's scroll-position-aware fade), at the same rest/
   hover opacities the original uses. */
.sao-jumps { position:absolute; right:10px; bottom:10px; display:flex; flex-direction:column; gap:5px;
  opacity:0; transform:scale(.85); pointer-events:none; transition:opacity .2s,transform .2s; }
.sao-popoutwrap:hover .sao-jumps { opacity:.42; transform:none; pointer-events:auto; }
button.sao-jumpto { width:24px; height:24px; border-radius:50%; display:grid; place-items:center; padding:0; color:#fff;
  background:rgba(40,40,44,.5); border:1px solid var(--sao-ink-dim); backdrop-filter:blur(1px); cursor:pointer; transition:opacity .2s,background .2s; }
button.sao-jumpto:hover { opacity:1 !important; background:rgba(40,40,44,.85); }
.sao-jumpto svg { width:10px; height:10px; display:block; }
.sao-popout-body .hud-bar.sao-svgbar { height:13px; background:none; border:0; overflow:visible; filter:drop-shadow(0 1px 3px rgba(0,0,0,.3)); }
.sao-popout-body .hud-bar.sao-svgbar.thin { height:8px; margin:2px 0; filter:none; }
.sao-popout-body .hud-bar.sao-svgbar svg { display:block; width:100%; height:100%; }
.sao-popout-body .hud-stats { margin-top:6px; }
.sao-popout-body .hud-coin { position:static; margin:8px 0 0; font-size:.9em; }
.sao-popout-body button, .sao-popout-body select, .sao-popout-body input:not([type=checkbox]), .sao-popout-body textarea {
  color:var(--sao-ink); background:var(--sao-chip); border:1px solid var(--sao-rule); }
.sao-popout-body input[type=checkbox] { accent-color:var(--sao-gold-dim); }
.sao-popout-body .bond-row, .sao-popout-body .timer-row { border-color:var(--sao-rule); }

/* No position:fixed here -- each lives inside its own host-positioned float-widget root
 * already (see saoPieceWidget in frontend.ts), so this just fills that root's content box. */
.sao-vitals, .sao-clock { width:100%; height:100%; box-sizing:border-box; background:rgba(13,15,19,.72); border:1px solid rgba(255,255,255,.14);
  box-shadow:0 2px 5px rgba(0,0,0,.35), 0 8px 22px rgba(0,0,0,.3); backdrop-filter:blur(2px); border-radius:8px;
  color:#f4f1e8; font-family:var(--sao-font,'Segoe UI',system-ui,sans-serif); padding:10px 12px; cursor:grab; user-select:none; overflow:auto; }
.sao-vitals:active, .sao-clock:active { cursor:grabbing; }
.sao-vitals .sao-name { font-weight:700; letter-spacing:.04em; color:#f4f1e8; margin-bottom:6px; }
.sao-vitals .hud-bar.sao-svgbar { height:15px; background:none; border:0; border-radius:0; overflow:visible; margin:2px 0 6px; filter:drop-shadow(0 1px 3px rgba(0,0,0,.4)); }
.sao-vitals .hud-bar.sao-svgbar.thin { height:9px; margin:2px 0; filter:none; }
.sao-vitals .hud-bar.sao-svgbar svg { display:block; width:100%; height:100%; }
.sao-vitals .hud-line { display:flex; justify-content:space-between; font-size:.86em; color:#ddd9ce; }
.sao-vitals .hud-sec { color:#cfcbc1; letter-spacing:.08em; text-transform:uppercase; font-size:.78em; margin:8px 0 3px; }
.sao-vitals .hud-unit { font-size:.86em; margin-bottom:4px; }
.sao-vitals .empty { font-size:.82em; opacity:.6; }
.sao-clock { width:116px; text-align:center; padding:8px; }
.sao-clock-face { width:72px; height:72px; margin:0 auto; color:#f2f0e8; filter:drop-shadow(0 1px 2px rgba(0,0,0,.6)); }
.sao-clock-face svg { width:100%; height:100%; }
.sao-clock-date { margin-top:4px; font-size:.78em; color:#cfcbc1; letter-spacing:.04em; }
/* Digital clock: the original floats this with no card at all, assuming a
 * custom full-bleed background sits behind it -- but Lumiverse has no such
 * backdrop to rely on, so (like the vitals card) it keeps the same dark
 * translucent backing as the analog face, just sized to fit its own
 * row-layout content instead of filling a fixed box. */
.sao-clock.sao-clock-digital { width:auto; height:auto; display:flex; align-items:center; gap:9px; text-align:left; cursor:grab; padding:9px 14px; }
.sao-clock-digital .sao-clock-dot { width:9px; height:9px; border-radius:50%; flex:0 0 auto; box-shadow:0 0 6px currentColor; }
.sao-clock-digital .sao-clock-glyph { font-size:1.3em; line-height:1; flex:0 0 auto; filter:drop-shadow(0 1px 2px rgba(0,0,0,.6)); }
.sao-clock-digital .sao-clock-stack { display:flex; flex-direction:column; line-height:1.15; }
.sao-clock-digital .hhmm { font-size:1.7em; font-weight:600; color:#f4f1e8; text-shadow:0 1px 3px rgba(0,0,0,.7); }
.sao-clock-digital .date { font-size:.7em; color:#cfcbc1; letter-spacing:.06em; text-shadow:0 1px 2px rgba(0,0,0,.7); }
`;

// ---- SAO bar engine --------------------------------------------------------
// Ported from the original's three SVG bar renderers (stepped "Aincrad" bars,
// flat arrow-ended "ALfheim" bars, and the newer "Blacksmith" flat bars with a
// light band near the tip). A bar's pixel size isn't known from a string
// template, so markup only ever emits an empty, percent/color-tagged
// container (see saoBarMarkup below); paintSaoBars() in frontend.ts measures
// each one after layout and fills it in via drawSaoBar(), optionally tweening
// from the bar's last known percentage (see saoTweenBar in frontend.ts).

export const SAO_PALETTE = { mp: ['#7fd4ff', '#2e8fd6'], meter: ['#d9b6f5', '#8d4fd1'], bondPos: ['#ff9fc4', '#d1427a'], bondNeg: ['#ff8a7a', '#c23b2e'] };

const saoClamp = (n, min, max) => Math.min(max, Math.max(min, n));

/** One hue sweep: green at full, yellow at half, red at empty -- used for HP bars
 * of every style unless the entity has its own fixed vehicle color. */
export function saoHpStops(p) {
  const h = saoClamp(p * 1.1, 0, 110);
  return [`hsl(${h},84%,64%)`, `hsl(${h},78%,42%)`];
}

/** Markup for one bar: an empty, measurement-pending container. cls carries the
 * caller's own styling hook (hp/mp/thin/...); data-pct/-c1/-c2 are the target
 * fill and its gradient; data-key (optional) lets paintSaoBars() tween this
 * bar's fill across re-renders instead of snapping straight to the new value. */
export function saoBarMarkup(cls, pctVal, c1, c2, key) {
  return `<div class="hud-bar sao-svgbar ${cls}" data-pct="${pctVal}" data-c1="${c1}" data-c2="${c2}"${key ? ` data-key="${esc(key)}"` : ''}></div>`;
}

let saoSvgUid = 0;

const SAO_SHAPE = { step: 0.60, slope: 2, drop: 0.50, tip: 4, tipy: 0 };
const SAO_RIM = { grey: '#53565e', greyW: 4, metalW: 2, hi: '#eceadf', lo: '#94918a', slantW: 4, tipSlope: 0.55 };
const SAO_WELL = 'rgba(36,39,46,0.82)';

// Outline of a closed polygon pushed out by r, corners mitred, except the one at
// tipIdx, which is cut square to its bisector at distance D from the vertex.
function saoOffsetPoly(pts, r, tipIdx, D = Infinity) {
  const n = pts.length;
  const rad = typeof r === 'function' ? r : () => r;
  const lines = pts.map((a, i) => {
    const b = pts[(i + 1) % n];
    let dx = b[0] - a[0], dy = b[1] - a[1];
    const L = Math.hypot(dx, dy) || 1; dx /= L; dy /= L;
    const ri = rad(i);
    return { px: a[0] + dy * ri, py: a[1] - dx * ri, dx, dy };
  });
  const meet = (l1, l2) => {
    const den = l1.dx * l2.dy - l1.dy * l2.dx;
    if (Math.abs(den) < 1e-9) return [l2.px, l2.py];
    const t = ((l2.px - l1.px) * l2.dy - (l2.py - l1.py) * l2.dx) / den;
    return [l1.px + l1.dx * t, l1.py + l1.dy * t];
  };
  const out = [];
  pts.forEach((V, i) => {
    const prev = lines[(i - 1 + n) % n], cur = lines[i];
    const A = meet(prev, cur);
    if (i === tipIdx) {
      let ux = A[0] - V[0], uy = A[1] - V[1];
      const dist = Math.hypot(ux, uy) || 1;
      if (dist > D) {
        ux /= dist; uy /= dist;
        const cut = { px: V[0] + ux * D, py: V[1] + uy * D, dx: -uy, dy: ux };
        out.push(meet(prev, cut), meet(cut, cur));
        return;
      }
    }
    out.push(A);
  });
  return out;
}

/** The default "Aincrad" style: a stepped bar with a sharp mitred tip and a
 * grey/metal bevel rim. */
function saoStepBarSvg(W, H, pctVal, c1, c2) {
  const m = Math.ceil(SAO_RIM.greyW / 2);
  const rTop = SAO_RIM.greyW / 2, rSlant = SAO_RIM.slantW / 2;
  const rise0 = Math.max(0.5, SAO_SHAPE.drop * (H - m * 2));
  const run0 = Math.min(SAO_SHAPE.tip, rise0 * SAO_RIM.tipSlope);
  const reach = (rSlant * Math.hypot(run0, rise0) + rTop * run0) / rise0;
  const mr = Math.ceil(reach) + 1;
  const x0 = m, y0 = m, w = W - m - mr, h = H - m * 2;
  if (w <= 2 || h <= 1) return '';

  const stepX = saoClamp(SAO_SHAPE.step * w, 1, w - 2);
  const slope = Math.min(SAO_SHAPE.slope, Math.max(0, w - stepX - 1));
  const dropY = y0 + SAO_SHAPE.drop * h;
  const tipY = y0 + SAO_SHAPE.tipy * h;
  const tip = Math.min(run0, Math.max(0, w - stepX - slope - 1));

  const pts = [[x0, y0], [x0 + w, y0]];
  if (tipY > y0 + 0.01) pts.push([x0 + w, tipY]);
  pts.push([x0 + w - tip, dropY], [x0 + stepX + slope, dropY], [x0 + stepX, y0 + h], [x0, y0 + h]);
  const tipIdx = tipY > y0 + 0.01 ? 2 : 1;
  const d = 'M' + pts.map((p) => `${p[0]} ${p[1]}`).join('L') + 'Z';

  const poly = (r) => saoOffsetPoly(pts, r, tipIdx).map((p) => `${p[0].toFixed(2)},${p[1].toFixed(2)}`).join(' ');
  const greyPoly = poly((i) => (i === tipIdx ? rSlant : rTop));
  const metalPoly = poly(SAO_RIM.metalW / 2);

  const id = 's' + (++saoSvgUid);
  const f = saoClamp(pctVal, 0, 100) / 100;
  const fx = x0 + w * f;
  const topX = fx + slope * f;
  const botX = Math.max(x0, fx - slope * (1 - f));
  const fillPoly = pctVal > 0
    ? `<polygon points="${x0},${y0} ${topX},${y0} ${botX},${y0 + h} ${x0},${y0 + h}" fill="url(#g${id})" clip-path="url(#c${id})"/>`
    : '';

  return `<svg viewBox="0 0 ${W} ${H}" width="${W}" height="${H}" preserveAspectRatio="none" shape-rendering="geometricPrecision" xmlns="http://www.w3.org/2000/svg">
    <defs>
      <linearGradient id="m${id}" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0" stop-color="${SAO_RIM.hi}"/><stop offset="1" stop-color="${SAO_RIM.lo}"/>
      </linearGradient>
      <linearGradient id="g${id}" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0" stop-color="${c1}"/><stop offset="1" stop-color="${c2}"/>
      </linearGradient>
      <clipPath id="c${id}"><path d="${d}"/></clipPath>
    </defs>
    <polygon points="${greyPoly}" fill="${SAO_RIM.grey}"/>
    <polygon points="${metalPoly}" fill="url(#m${id})"/>
    <path d="${d}" fill="${SAO_WELL}"/>
    ${fillPoly}
  </svg>`;
}

/** "ALfheim (Classic)": a flat bar with an arrowhead on the right, outlined in thin silver. */
function aloBarSvg(W, H, pctVal, c1, c2) {
  const m = 1;
  const x0 = m, y0 = m, w = W - m * 2, h = H - m * 2;
  if (w <= 4 || h <= 1) return '';
  const tip = Math.min(h * 0.75, w * 0.12);
  const d = `M${x0} ${y0}H${x0 + w - tip}L${x0 + w} ${y0 + h / 2}L${x0 + w - tip} ${y0 + h}H${x0}Z`;
  const id = 'a' + (++saoSvgUid);
  const fx = x0 + w * saoClamp(pctVal, 0, 100) / 100;
  return `<svg viewBox="0 0 ${W} ${H}" width="${W}" height="${H}" preserveAspectRatio="none" xmlns="http://www.w3.org/2000/svg">
    <defs>
      <linearGradient id="g${id}" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0" stop-color="${c1}"/><stop offset="1" stop-color="${c2}"/>
      </linearGradient>
      <clipPath id="c${id}"><path d="${d}"/></clipPath>
    </defs>
    <path d="${d}" fill="rgba(20,24,30,.62)"/>
    <rect x="${x0}" y="${y0}" width="${w}" height="${h}" fill="rgba(225,228,236,.2)" clip-path="url(#c${id})"/>
    ${pctVal > 0 ? `<rect x="${x0}" y="${y0}" width="${fx - x0}" height="${h}" fill="url(#g${id})" clip-path="url(#c${id})"/>` : ''}
    <path d="${d}" fill="none" stroke="rgba(236,236,240,.85)" stroke-width="1" stroke-linejoin="miter"/>
  </svg>`;
}

function blkShade(c, amt) {
  const str = String(c || '').trim();
  let m = str.match(/^hsl\(\s*([\d.]+)\s*,\s*([\d.]+)%\s*,\s*([\d.]+)%\s*\)$/i);
  if (m) return `hsl(${m[1]},${m[2]}%,${saoClamp(parseFloat(m[3]) + amt, 0, 100).toFixed(1)}%)`;
  m = str.match(/^#([0-9a-f]{6})$/i);
  if (m) {
    const n = parseInt(m[1], 16), t = amt >= 0 ? 255 : 0, k = Math.min(1, Math.abs(amt) / 100);
    const ch = (v) => Math.round(v + (t - v) * k).toString(16).padStart(2, '0');
    return `#${ch((n >> 16) & 255)}${ch((n >> 8) & 255)}${ch(n & 255)}`;
  }
  return str;
}

/** "ALfheim (New)": a flat solid fill with a lighter band near its end, a soft top
 * sheen, and a thin light outline. Square ends. */
function blkBarSvg(W, H, pctVal, c1, c2) {
  if (W < 4 || H < 2) return '';
  const id = 'k' + (++saoSvgUid);
  const fw = (W - 1) * saoClamp(pctVal, 0, 100) / 100;
  const base = blkShade(c2, 5), light = blkShade(base, 9);
  return `<svg viewBox="0 0 ${W} ${H}" width="${W}" height="${H}" preserveAspectRatio="none" xmlns="http://www.w3.org/2000/svg">
    <defs>
      <linearGradient id="f${id}" x1="0" y1="0" x2="1" y2="0">
        <stop offset="0" stop-color="${base}"/><stop offset=".72" stop-color="${base}"/>
        <stop offset=".725" stop-color="${light}"/><stop offset="1" stop-color="${light}"/></linearGradient>
      <linearGradient id="s${id}" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0" stop-color="rgba(255,255,255,.28)"/><stop offset=".5" stop-color="rgba(255,255,255,0)"/>
        <stop offset="1" stop-color="rgba(0,0,0,.12)"/></linearGradient>
    </defs>
    <rect x=".5" y=".5" width="${W - 1}" height="${H - 1}" fill="rgba(205,222,238,.12)"/>
    ${fw > 0 ? `<rect x=".5" y=".5" width="${fw}" height="${H - 1}" fill="url(#f${id})"/>
    <rect x=".5" y=".5" width="${fw}" height="${H - 1}" fill="url(#s${id})"/>` : ''}
    <rect x=".5" y=".5" width="${W - 1}" height="${H - 1}" fill="none" stroke="rgba(225,235,245,.42)" stroke-width="1"/>
  </svg>`;
}

/** Draws one bar's SVG at its real pixel size for the chosen style. Called from
 * frontend.ts's paintSaoBars() once each .sao-svgbar container has been measured. */
export function drawSaoBar(style, W, H, pctVal, c1, c2) {
  if (!W || !H) return '';
  if (style === 'alo') return aloBarSvg(W, H, pctVal, c1, c2);
  if (style === 'blk') return blkBarSvg(W, H, pctVal, c1, c2);
  return saoStepBarSvg(W, H, pctVal, c1, c2);
}

export function pct(curr, max) {
  const c = Number.parseFloat(curr), m = Number.parseFloat(max);
  if (String(curr).includes('∞') || String(max).includes('∞')) return 100;
  return Number.isFinite(c) && Number.isFinite(m) && m > 0 ? Math.max(0, Math.min(100, c / m * 100)) : 0;
}

/** "210 (160+50+0)" -> a collapsible value with its math, as in the original. */
export function statBox(label, raw) {
  const text = raw === undefined || raw === null || raw === '' ? '—' : String(raw);
  const parts = text.match(/^(.+?)\s*\((.*)\)$/);
  const inner = parts
    ? `<details><summary>${esc(parts[1])} <span style="font-size:.7em;opacity:.7">▼</span></summary><div class="math">(${esc(parts[2])})</div></details>`
    : esc(text);
  return `<div><div class="k">${esc(label)}</div>${inner}</div>`;
}

export function statsGrid(stats = {}) {
  return `<div class="hud-stats"><div class="row3">${statBox('ATK', stats.atk)}${statBox('MATK', stats.matk)}${statBox('DEF', stats.def)}</div><div class="row2">${statBox('SATK', stats.satk)}${statBox('SDEF', stats.sdef)}</div></div>`;
}

function bar(label, curr, max, cls = '', color = '', sao) {
  const p = pct(curr, max);
  const line = `<div class="hud-line"><span>${esc(label)}</span><span>${esc(curr)} / ${esc(max)}</span></div>`;
  if (sao) {
    const [c1, c2] = sao.stops || (color ? [color, color] : ['#7fd4ff', '#2e8fd6']);
    return `${line}${saoBarMarkup(cls, p, c1, c2, sao.key)}`;
  }
  // Classic's player HP/MP bars have no skin-specific CSS of their own (unlike System/Fog's
  // "sys-cap" bars, or the party/NPC/foe bars below, which both always pass an explicit
  // inline color) -- without one of those a plain `.hud-bar.hp`/`.hud-bar.mp` had no fill
  // color at all, so default to the same --hud-hp/--hud-mp variables the rest of the
  // Classic skin already defines.
  const fill = color || (cls === 'hp' ? 'var(--hud-hp)' : cls === 'mp' ? 'var(--hud-mp)' : '');
  return `${line}<div class="hud-bar ${cls}"><i style="width:${p}%;${fill ? `background:${fill};` : ''}"></i></div>`;
}

// keyPrefix keeps the Console's and the Vitals card's tween state independent: both
// show the same player's HP/MP (one widget each, with its own geometry), and a bar key
// is how paintSaoBars() in frontend.ts remembers a bar's last percentage across
// re-renders to tween from -- two different physical bars sharing one key would
// fight over that single piece of memory and starve each other's animation frames.
export function barsHtml(vm, keyPrefix = '') {
  const sao = vm.skin === 'sao';
  const name = vm.ent?.name || 'player';
  const hpColor = vm.vehicleColor || '';
  const hpStops = hpColor ? [hpColor, hpColor] : saoHpStops(pct(vm.hp.curr, vm.hp.max));
  let html = bar(vm.hpLabel, vm.hp.curr, vm.hp.max, 'hp', hpColor, sao && { stops: hpStops, key: `${keyPrefix}${name}:hp` });
  html += bar(vm.energy.label, vm.energy.curr, vm.energy.max, 'mp', '', sao && { stops: SAO_PALETTE.mp, key: `${keyPrefix}${name}:mp` });
  if (vm.bond !== null && vm.bond !== undefined) {
    const value = Math.min(101, Number(vm.bond) || 0);
    const negative = value < 0;
    const p = value >= 101 ? 100 : Math.min(100, Math.abs(value));
    const line = `<div class="hud-line"><span style="color:${negative ? '#ff5252' : '#f06292'}">❤ Bond</span><span>${value >= 101 ? '∞' : esc(value)}/100</span></div>`;
    html += sao
      ? `${line}${saoBarMarkup('thin', p, ...(negative ? SAO_PALETTE.bondNeg : SAO_PALETTE.bondPos), `${keyPrefix}${name}:bond`)}`
      : `${line}<div class="hud-bar thin"><i style="width:${p}%;background:${negative ? '#ff5252' : '#f06292'}"></i></div>`;
  }
  for (const meter of vm.meters || []) {
    const line = `<div class="hud-line"><span>${esc(meter.name)}</span><span>${esc(meter.curr)} / ${esc(meter.max)}</span></div>`;
    html += sao
      ? `${line}${saoBarMarkup('thin', pct(meter.curr, meter.max), ...SAO_PALETTE.meter, `${keyPrefix}${name}:meter:${meter.name}`)}`
      : `${line}<div class="hud-bar thin"><i style="width:${pct(meter.curr, meter.max)}%;background:#7e57c2"></i></div>`;
  }
  return html;
}

function infoBox(vm) {
  const t = vm.time || {};
  const date = `${vm.weekday ? `${esc(vm.weekday)}, ` : ''}${esc(t.month ?? '???')} ${esc(t.day ?? '')}${t.year ? `, ${esc(t.year)}` : ''}`;
  return `<div class="hud-info"><div class="loc">📍 ${esc(vm.location || 'Unknown')}</div><div class="when">📅 ${date} &nbsp;|&nbsp; ⏰ ${esc(t.clock || '??:??')} &nbsp;|&nbsp; ${esc(vm.weatherEmoji)} ${esc(t.weather || 'Unknown')}</div>${vm.combat?.active ? `<div class="combat">⚔️ Round ${esc(vm.combat.round ?? 1)}</div>` : ''}</div>`;
}

function statusLine(vm) {
  return `<div class="hud-status">${vm.status.length ? `<span class="bad">${vm.status.map(esc).join(', ')}</span>` : '<span class="ok">Healthy</span>'}</div>`;
}

const indicator = (vm) => `<span id="hud-indicator" title="${esc(vm.indicatorTitle || '')}" class="hud-dot" style="background:${vm.indicatorColor}"></span>`;

/** Just the draggable top strip: name/character picker, status dot, minimize button. No bars or stats. */
export function headHtml(vm) {
  if (vm.skin === 'system' || vm.skin === 'fog') {
    const kind = vm.isVehicle ? 'VEHICLE' : ({ player: 'PLAYER', party: 'PARTY', npc: 'NPC', enemy: 'ENEMY' }[vm.type] || '');
    return `<div class="hud-head" data-drag><span class="sys-kind">${kind}</span><div class="sys-plate">STATUS</div><div class="ctl">${indicator(vm)}<button type="button" id="hud-min" title="Minimize">_</button></div></div>`;
  }
  return `<div class="hud-head" data-drag><div class="who"><span style="font-size:1.2em">${vm.icon}</span><select id="hud-char" title="Switch character" style="color:${vm.headerColor}">${vm.charOptions}</select></div><div class="ctl">${indicator(vm)}<button type="button" id="hud-min" title="Minimize">_</button></div></div>`;
}

export function topHtml(vm) {
  if (vm.skin === 'system' || vm.skin === 'fog') {
    const clockMode = vm.bigSlot === 'clock';
    const t = vm.time || {};
    const rows = [];
    if (clockMode) rows.push(['NAME', `<select id="hud-char" class="sys-nameval" title="Switch character">${vm.charOptions}</select>`, '']);
    rows.push(['LOCATION', esc(vm.location || 'Unknown'), '']);
    rows.push(['TIME', `${vm.weekday ? `${esc(vm.weekday)}, ` : ''}${esc(t.month ?? '???')} ${esc(t.day ?? '')}${t.year ? `, ${esc(t.year)}` : ''} · ${esc(t.clock || '??:??')}`, '']);
    if (t.weather && !/^unknown$/i.test(String(t.weather))) rows.push(['WEATHER', esc(t.weather), '']);
    if (vm.combat?.active) rows.push(['COMBAT', `Round ${esc(vm.combat.round ?? 1)}`, 'bad']);
    rows.push(['CONDITION', vm.status.length ? vm.status.map(esc).join(', ') : 'Healthy', vm.status.length ? 'bad' : 'ok']);
    const info = `<div class="sys-info">${rows.map(([k, v, c]) => `<span class="k">${k}:</span><span class="v ${c}">${v}</span>`).join('')}</div>`;
    const hero = clockMode
      ? `<div class="sys-hero clock"><div class="sys-clock">${sysClockSvg(t.clock)}</div>${info}</div>`
      : `<div class="sys-hero name"><div class="sys-big"><select id="hud-char" title="Switch character">${vm.charOptions}</select></div><div class="sys-rule"></div>${info}</div>`;
    return `${headHtml(vm)}
      ${fogNumberHtml(vm)}
      ${hero}
      ${sysPanelsHtml(vm)}`;
  }
  return `${headHtml(vm)}
    ${infoBox(vm)}${statusLine(vm)}${barsHtml(vm)}${statsGrid(vm.stats)}`;
}

export function tabStrip(active, hasLore = true) {
  return `<div class="hud-tabs" id="hud-tabs">${TABS.filter(([id]) => hasLore || id !== 'lore').map(([id, label]) => `<div class="hud-tab${id === active ? ' on' : ''}" data-tab="${id}">${label}</div>`).join('')}</div>`;
}

/** Item/skill/passive lists. Entries are strings like "Iron Sword +10 ATK [X]" or objects with a name. */
export function itemList(items, emptyText) {
  const clean = (items || []).filter((item) => item && String(typeof item === 'object' ? item.name : item).trim() && String(typeof item === 'object' ? item.name : item).trim() !== '???');
  if (!clean.length) return `<div class="empty">${esc(emptyText)}</div>`;
  return clean.map((item) => {
    const raw = typeof item === 'object' ? String(item.name ?? '') : String(item);
    const equipped = /\[\s*x\s*\]\s*$/i.test(raw) || item.equipped;
    const text = raw.replace(/\s*\[\s*x?\s*\]\s*$/i, '');
    const progress = text.match(/:\s*(\d+)\s*\/\s*(\d+)/);
    const sub = progress ? `<div class="hud-bar thin" style="background:#444"><i style="width:${pct(progress[1], progress[2])}%;background:#7e57c2"></i></div>` : '';
    const detail = typeof item === 'object'
      ? [
          item.cost ? `<span style="color:#90caf9">${esc(item.cost)}</span>` : '',
          item.type ? `<span style="color:#aaa">${esc(item.type)}</span>` : '',
          item.effect ? `<span style="color:#bbb;font-style:italic">${esc(item.effect)}</span>` : '',
        ].filter(Boolean).join(' | ')
      : '';
    return `<div class="li">• ${equipped ? '<span style="color:#C0A040">★</span> ' : ''}${esc(text)}${detail ? `<div class="sub">${detail}</div>` : ''}${sub}</div>`;
  }).join('');
}

export function miniUnits(list, { title, cls = '', jumpType, emptyText, indexOf, skin, keyPrefix = '' }) {
  const sao = skin === 'sao';
  const rows = (list || []).map((unit, i) => {
    const t = unit?.vehicle?.active ? unit.vehicle : unit;
    const veh = ['car', 'ship'].includes(String(t.type || '').toLowerCase());
    const eLabel = veh ? 'EN' : 'MP';
    const eCurr = (veh ? t.en_curr ?? t.mp_curr : t.mp_curr ?? t.en_curr) ?? 0, eMax = (veh ? t.en_max ?? t.mp_max : t.mp_max ?? t.en_max) ?? 0;
    const hpColor = unit?.vehicle?.active ? '#AB47BC' : cls === 'foe' ? '#d32f2f' : '#4caf50';
    const key = `${keyPrefix}${cls || 'unit'}:${esc(t.name || unit.name || i)}`;
    const hpBar = sao
      ? saoBarMarkup('thin', pct(t.hp_curr, t.hp_max), ...(unit?.vehicle?.active ? SAO_PALETTE.vehicle : saoHpStops(pct(t.hp_curr, t.hp_max))), `${key}:hp`)
      : `<div class="hud-bar thin" style="margin:2px 0"><i style="width:${pct(t.hp_curr, t.hp_max)}%;background:${hpColor}"></i></div>`;
    const eBar = sao
      ? saoBarMarkup('thin', pct(eCurr, eMax), ...SAO_PALETTE.mp, `${key}:mp`)
      : `<div class="hud-bar thin" style="margin:2px 0"><i style="width:${pct(eCurr, eMax)}%;background:var(--hud-mp)"></i></div>`;
    return `<div class="hud-unit"><div class="top"><span class="rpg-jump" data-jump="${esc(indexOf(i))}">${esc(t.name || unit.name || 'Unit')}</span><span>HP ${esc(t.hp_curr ?? 0)}/${esc(t.hp_max ?? 0)} · ${eLabel} ${esc(eCurr)}/${esc(eMax)}</span></div>
      ${hpBar}
      ${eBar}</div>`;
  }).join('');
  return `<div class="hud-sec ${cls}">${esc(title)}</div>${rows || `<div class="empty">${esc(emptyText)}</div>`}`;
}

export function hostiles(enemies, indexOf, skin, keyPrefix = '') {
  if (!enemies?.length) return '';
  const sao = skin === 'sao';
  return `<div class="hud-foes"><div class="hud-sec foe">⚔️ Active Hostiles</div>${enemies.map((enemy, i) => {
    const t = enemy?.vehicle?.active ? enemy.vehicle : enemy;
    const hpBar = sao
      ? saoBarMarkup('thin', pct(t.hp_curr, t.hp_max), ...(enemy?.vehicle?.active ? SAO_PALETTE.vehicle : saoHpStops(pct(t.hp_curr, t.hp_max))), `${keyPrefix}foe:${esc(t.name || i)}:hp`)
      : `<div class="hud-bar thin" style="margin:2px 0"><i style="width:${pct(t.hp_curr, t.hp_max)}%;background:${enemy?.vehicle?.active ? '#AB47BC' : '#d32f2f'}"></i></div>`;
    return `<div style="margin-bottom:6px"><div style="display:flex;justify-content:space-between;color:#aaa"><span class="rpg-jump" data-jump="${esc(indexOf(i))}">${esc(t.name || 'Enemy')}</span><span>${esc(t.hp_curr ?? 0)}/${esc(t.hp_max ?? 0)}</span></div>${hpBar}</div>`;
  }).join('')}</div>`;
}
