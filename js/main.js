import { loadConfig } from './core/GameConfig.js';
import { GameEngine } from './core/GameEngine.js';
import { UIManager } from './ui/UIManager.js';
import { mountBattleScene } from './battle/BattleScene.js';

async function claimBrowserLock() {
  if (!navigator.locks) return true;
  return new Promise((resolve,reject) => {
    navigator.locks.request('WanjianXianjie-save-writer',{ ifAvailable:true },lock => {
      resolve(Boolean(lock));
      if (lock) return new Promise(() => {});
    }).catch(reject);
  });
}

async function start() {
  try {
    if (!await claimBrowserLock()) throw new Error('另一标签页正在运行游戏。关闭原页面后，刷新本页即可继续。');
    if (!window.Phaser) throw new Error('Phaser 加载失败，请检查本地 assets/vendor 目录。');
    const engine = new GameEngine(await loadConfig());
    await engine.initialize();
    new UIManager(engine);
    mountBattleScene(engine,document.getElementById('game-canvas'),() => engine.run());
  } catch (error) {
    console.error(error);
    const node = document.getElementById('save-state');
    node.textContent = error.message;
    const banner = document.getElementById('arena-banner');
    banner.textContent = error.message;
    banner.hidden = false;
  }
}

start();
