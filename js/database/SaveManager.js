import { copy } from '../core/GameConfig.js';
import { newGame } from '../core/GameState.js';
import { Database } from './Database.js';
import { validateAndMigrate } from './DataMigration.js';

export class SaveManager {
  constructor(config, events) {
    this.config = config;
    this.events = events;
    this.database = new Database();
    this.queue = Promise.resolve();
    this.available = false;
    this.recovery = '';
  }

  async load() {
    try {
      await this.database.open();
      this.available = true;
      const current = await this.database.read();
      if (!current) return newGame(this.config);
      try { return validateAndMigrate(current, this.config); }
      catch (error) {
        const backup = await this.database.read('backup');
        if (backup) {
          try {
            const recovered = validateAndMigrate(backup, this.config);
            this.recovery = '当前存档异常，已读取上一次备份。';
            return recovered;
          } catch {}
        }
        this.recovery = '本地存档无法读取，已开启新存档。';
      }
    } catch {
      this.available = false;
      this.recovery = '浏览器无法写入本地存档，请用设置中的导出功能保留进度。';
    }
    return newGame(this.config);
  }

  save(state, backup) {
    if (!this.available) return Promise.resolve(false);
    state.saveMeta.savedAt = Date.now();
    const snapshot = copy(state);
    const previous = backup && copy(backup);
    const write = this.queue.catch(() => {}).then(() => this.database.write(snapshot, previous));
    this.queue = write;
    return write.then(() => {
      try { localStorage.setItem('wanjian-last-save', String(snapshot.saveMeta.savedAt)); } catch {}
      this.events.emit('save', snapshot.saveMeta.savedAt);
      return true;
    }, () => {
      this.events.emit('storageError', '本地保存失败，请导出存档。');
      return false;
    });
  }

  snapshot(state) {
    return JSON.stringify({ format: 'WanjianXianjie', version: 1, game: state }, null, 2);
  }

  parse(text) {
    const parsed = JSON.parse(text);
    if (parsed.format && parsed.format !== 'WanjianXianjie') throw new Error('存档来源不符');
    return validateAndMigrate(parsed, this.config);
  }
}
