import { assetUrl } from '../core/GameConfig.js';

const giftArt = {
  sword:'assets/swords/sword-0.webp',
  flag:'assets/artifacts/array.webp',
  beast:'assets/artifacts/beast.webp',
  ultimate:'assets/artifacts/twin.webp'
};

const paths = {
  sword:'<path d="m4 20 4-4m-2-2 4 4m-1-3L19 4l2-1-1 4-9 9M3 21l2-2"/>',
  blades:'<path d="m4 3 3 1 12 12-3 3L4 7 4 3zm16 0-3 1-5 5m-3 3-5 5 3 3 5-5M3 21l3-3m12 0 3 3m-6-1 5-5M4 15l5 5"/>',
  users:'<path d="M3 20v-2a4 4 0 0 1 4-4h5a4 4 0 0 1 4 4v2M17 14a4 4 0 0 1 4 4v2"/><circle cx="9" cy="7" r="3"/><path d="M16 4a3 3 0 1 1 0 6"/>',
  crystal:'<path d="m12 2 7 6v8l-7 6-7-6V8l7-6zM12 2v20M5 8l7 4 7-4M5 16l7-4 7 4"/>',
  relic:'<path d="M12 2 21 7v10l-9 5-9-5V7l9-5zM3 7l9 5 9-5m-9 5v10M7.5 4.5l9 5v5.5"/>',
  cave:'<path d="m2 19 5-9 3 4L15 4l7 15H2zm11-11 2 2 2-2m-7 11 4-5 3 5"/>',
  bag:'<path d="M8 7 6 3h12l-2 4 4 6 1 4a4 4 0 0 1-4 4H7a4 4 0 0 1-4-4l1-4 4-6zm0 0h8m-4 5v5m-2-2h4"/>',
  scroll:'<path d="M6 3h12a3 3 0 0 1 3 3v2h-4V6a3 3 0 0 1 1-3M6 3a3 3 0 0 0-3 3v2h4M7 6v12a3 3 0 0 0 3 3h8a3 3 0 0 0 3-3v-1H10v1a3 3 0 0 1-1 2m1-12h5m-5 4h6"/>',
  book:'<path d="M12 6 9 4H3v15h6l3 2 3-2h6V4h-6l-3 2zm0 0v15M6 8h3m-3 4h3m6-4h3m-3 4h3"/>',
  settings:'<path d="M10 2h4l1 3 2 .9 3-1 2 3-2 2v3l2 2-2 3-3-1-2 1-1 3h-4l-1-3-2-1-3 1-2-3 2-2v-3L2 8l2-3 3 1 2-1 1-3z"/><circle cx="12" cy="12" r="3"/>',
  realm:'<path d="M12 2 3 8l9 5 9-5-9-6zM3 12l9 5 9-5M3 16l9 5 9-5"/>',
  qi:'<path d="M13 2c0 6 5 6 5 12a6 6 0 1 1-12 0c0-4 3-6 7-12zm-1 11c.2 2 2 2 2 4a2 2 0 0 1-4 0c0-1.6 1.3-2.8 2-4z"/>',
  flag:'<path d="M5 22V3m0 1c4-4 9 4 15 0v10c-6 4-11-4-15 0"/>',
  spark:'<path d="M12 2c1 6 4 9 10 10-6 1-9 4-10 10C11 16 8 13 2 12c6-1 9-4 10-10zM4 3v5M2 5h5m12 12v5m-2-2h5"/>',
  trophy:'<path d="M7 3h10v8a5 5 0 0 1-10 0V3zm0 3H3v3a4 4 0 0 0 4 4m10-7h4v3a4 4 0 0 1-4 4m-5 3v5m-4 0h8"/>',
  chat:'<path d="M21 5H3v12h5l4 4 4-4h5V5zM7 11h.1m4.9 0h.1m4.9 0h.1"/>',
  gift:'<path d="M3 8h18v4H3zm2 4v9h14v-9M12 8v13m0-13C8 9 5 6 7 4c2-2 5 0 5 4zm0 0c4 1 7-2 5-4-2-2-5 0-5 4z"/>',
  potion:'<path d="M9 3h6m-5 0v6l-5 5a4 4 0 0 0 3 7h8a4 4 0 0 0 3-7l-5-5V3m-6 12h8m-5 3h2"/>',
  pause:'<path d="M8 5h2v14H8zM14 5h2v14h-2z"/>',
  play:'<path d="m8 4 12 8-12 8V4z"/>',
  formation:'<circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="4"/><path d="M12 1v3m0 16v3M1 12h3m16 0h3M4 4l2 2m12 12 2 2M4 20l2-2M18 6l2-2"/>',
  leaf:'<path d="M20 3c0 9-2 14-9 15-5 1-8-3-7-7C5 5 14 6 20 3zM3 21l10-10"/>',
  beast:'<path d="M12 12c3 0 7 4 7 7 0 2-2 2-4 1s-4-1-6 0-4 1-4-1c0-3 4-7 7-7z"/><ellipse cx="5" cy="8" rx="2" ry="2.5"/><ellipse cx="10" cy="5" rx="2" ry="2.5"/><ellipse cx="15" cy="5" rx="2" ry="2.5"/><ellipse cx="20" cy="8" rx="2" ry="2.5"/>',
  shield:'<path d="M12 2 4 6v6c0 5 4 7 8 10 4-3 8-5 8-10V6l-8-4zM8 12l3 3 5-6"/>',
  clock:'<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>',
  close:'<path d="m6 6 12 12M18 6 6 18"/>',
  pelt:'<path d="M8 3c1 3 7 3 8 0l4 5-3 4 2 7-4 2-3-4-3 4-4-2 2-7-3-4zM9 9l3 3 3-3"/>',
  scale:'<path d="M12 2C7 6 4 10 4 14a8 8 0 0 0 16 0c0-4-3-8-8-12zM7 13c4 0 6 2 9 4m-5-10c0 3 4 5 7 6"/>',
  jade:'<path d="m11 2 7 5 3 9-7 6-9-2-3-6 4-8zM6 6l7 4 5-3m-5 3 1 12m-1-12-8 10"/>',
  flame:'<path d="M12 2c2 5 8 8 8 14a8 6 0 0 1-16 0c0-3 2-6 4-8 0 4 2 4 3 3 2-2 0-5 1-9zM9 18c0-2 2-3 3-5 0 3 3 3 3 5a3 3 0 0 1-6 0z"/>',
  branch:'<path d="M3 21 19 5m-10 9-1-7m5 3 6-1m-6 6 7 1M15 7l-1-4m5 1 2-2"/>',
  pearl:'<circle cx="12" cy="12" r="8"/><path d="M6 3 3 6m15 15 3-3M9 12c0-2 1-3 3-3m3 6h.1"/>',
  check:'<path d="m4 12 5 5L20 6"/>'
};

export function icon(name) {
  return '<svg class="icon" viewBox="0 0 24 24" aria-hidden="true">' + (paths[name] ?? paths.spark) + '</svg>';
}

export function escape(value) {
  return String(value ?? '').replace(/[&<>"']/g, char => ({ '&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;' })[char]);
}

export const meter = (n, label = '') => '<div class="meter" role="meter" aria-label="' + escape(label) + '" aria-valuemin="0" aria-valuemax="100" aria-valuenow="' + Math.round(n) + '"><span style="width:' + Math.min(100,Math.max(0,n)) + '%"></span></div>';

export function button(label, action, id = '', detail = '', style = 'secondary', disabled = false) {
  return '<button class="' + style + '" data-action="' + action + '" data-id="' + escape(id) + '" data-detail="' + escape(detail) + '"' + (disabled ? ' disabled' : '') + '>' + escape(label) + '</button>';
}

export function select(label, group, id, choices, selected) {
  return '<label>' + escape(label) + '<select data-select="' + group + '" data-id="' + escape(id) + '">' +
    choices.map(([value,name]) => '<option value="' + escape(value) + '"' + (String(value) === String(selected) ? ' selected' : '') + '>' + escape(name) + '</option>').join('') + '</select></label>';
}

export function giftGlyph(gift) {
  const path=giftArt[gift.id];
  return path ? '<img class="gift-art" src="'+assetUrl(path)+'" alt="" width="26" height="26">' : icon(gift.icon);
}
