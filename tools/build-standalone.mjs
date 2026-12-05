import { readFile, readdir, writeFile, mkdtemp, rm, rmdir } from 'node:fs/promises';
import { execFileSync } from 'node:child_process';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { Script } from 'node:vm';
import { configFiles } from '../js/core/GameConfig.js';

const root = fileURLToPath(new URL('../', import.meta.url));
const work = await mkdtemp(join(tmpdir(), 'wanjian-build-'));
const bundle = join(work, 'game.js');
const esbuild = process.argv[2];

async function read(file) {
  return (await readFile(join(root,file),'utf8')).replace(/^\uFEFF/,'');
}

async function inline(file) {
  const extension = file.split('.').pop();
  const mime = { webp:'image/webp', svg:'image/svg+xml' }[extension];
  const raw = await readFile(join(root,file));
  return 'data:' + mime + ';base64,' + raw.toString('base64');
}

function inScript(id,value) {
  return '<script type="application/json" id="' + id + '">' + JSON.stringify(value).replace(/</g,'\\u003c') + '</script>';
}

function js(content) {
  return '<script>\n' + content.replace(/<\/script/gi,'<\\/script') + '\n</script>';
}

try {
  if (!esbuild) throw new Error('Pass the path of an esbuild executable.');
  execFileSync(resolve(esbuild),['js/main.js','--bundle','--format=iife','--target=es2022','--charset=utf8','--minify','--outfile=' + bundle],{ cwd:root,stdio:'inherit' });
  const assets = {};
  for (const directory of ['characters','monsters','bosses','swords','artifacts','effects']) {
    for (const file of await readdir(join(root,'assets',directory))) {
      const path = 'assets/' + directory + '/' + file;
      if (file.endsWith('.webp')) assets[path] = await inline(path);
    }
  }
  const settings = Object.fromEntries(await Promise.all(configFiles.map(async name => [name, JSON.parse(await read('data/' + name + '.json'))])));
  const sheetNames = ['main','battle','panels','mobile-art'];
  const sheets = [];
  for (const name of sheetNames) {
    let css = await read('css/' + name + '.css');
    for (const [,path] of css.matchAll(/url\("\.\.\/([^"]+)"\)/g)) {
      css = css.replaceAll('url("../' + path + '")','url("' + await inline(path) + '")');
    }
    sheets.push(css);
  }
  let html = await read('index.html');
  html = html.replace('  <link rel="stylesheet" href="css/main.css">', () => '<style>\n' + sheets.join('\n') + '\n</style>');
  for (const name of sheetNames.slice(1)) html = html.replace('  <link rel="stylesheet" href="css/' + name + '.css">','');
  html = html.replaceAll('assets/mark.svg',await inline('assets/mark.svg'));
  const license = await read('assets/vendor/PHASER-LICENSE.md');
  html = html.replace('  <script defer src="assets/vendor/phaser.min.js"></script>', () => '<!--\nPhaser 3.90.0\n' + license.replaceAll('--', '—') + '\n-->');
  const inlineScripts = inScript('embedded-config',settings) + inScript('embedded-assets',assets) +
    js(await read('assets/vendor/phaser.min.js')) + js(await readFile(bundle,'utf8'));
  html = html.replace('  <script type="module" src="js/main.js"></script>', () => inlineScripts);
  const scripts = [...html.matchAll(/<script>([\s\S]*?)<\/script>/gi)];
  if (scripts.length !== 2) throw new Error('Standalone file must contain the Phaser and game scripts.');
  for (const [, source] of scripts) new Script(source);
  await writeFile(join(root,'万剑仙劫.html'),html);
} finally {
  try { await rm(bundle); } catch (error) { if (error.code !== 'ENOENT') throw error; }
  await rmdir(work);
}
