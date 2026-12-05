export const configFiles = ['balance','characters','monsters','bosses','swords','artifacts','formations','stages','stories','skills','combos','drops','gifts','buildings','items','tasks','combat-arts','monster-arts','encounters'];

export async function loadConfig() {
  const embedded = document.getElementById('embedded-config');
  if (embedded) return JSON.parse(embedded.textContent);
  const entries = await Promise.all(configFiles.map(async name => {
    const url = 'data/' + name + '.json';
    const response = await fetch(url);
    if (!response.ok) throw new Error('读取配置失败：' + name);
    return [name, await response.json()];
  }));
  return Object.fromEntries(entries);
}

export const byId = (items, id) => items.find(item => item.id === id);
export const clamp = (value, low, high) => Math.max(low, Math.min(high, value));
export const pick = items => items[Math.floor(Math.random() * items.length)];
export const range = ([min, max]) => min + Math.random() * (max - min);
export const format = value => Math.floor(value).toLocaleString('zh-CN');
export const copy = value => JSON.parse(JSON.stringify(value));
export function localDay(now = new Date()) {
  return [now.getFullYear(), now.getMonth() + 1, now.getDate()].join('-');
}

let embeddedAssets;
export function assetUrl(path) {
  embeddedAssets ??= JSON.parse(document.getElementById('embedded-assets')?.textContent ?? '{}');
  return embeddedAssets[path] ?? path;
}
