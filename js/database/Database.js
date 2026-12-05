export const stores = ['player','characters','inventory','artifacts','skills','formations','sect','cave','stages','achievements','battleLogs','settings','saveMeta'];

export class Database {
  async open() {
    this.connection = await new Promise((resolve, reject) => {
      const request = indexedDB.open('WanjianXianjieDB', 1);
      request.onupgradeneeded = () => {
        for (const name of stores) {
          if (!request.result.objectStoreNames.contains(name)) request.result.createObjectStore(name);
        }
      };
      request.onsuccess = () => resolve(request.result);
      request.onerror = () => reject(request.error);
      request.onblocked = () => reject(new Error('本地存档暂被其他窗口占用'));
    });
    this.connection.onversionchange = () => this.connection.close();
  }

  read(key = 'current') {
    return new Promise((resolve, reject) => {
      const transaction = this.connection.transaction(stores, 'readonly');
      const result = {};
      for (const name of stores) {
        const request = transaction.objectStore(name).get(key);
        request.onsuccess = () => { result[name] = request.result; };
      }
      transaction.oncomplete = () => resolve(result.saveMeta ? result : null);
      transaction.onabort = () => reject(transaction.error);
    });
  }

  write(state, backup) {
    return new Promise((resolve, reject) => {
      const transaction = this.connection.transaction(stores, 'readwrite');
      for (const name of stores) {
        const store = transaction.objectStore(name);
        if (backup) store.put(backup[name], 'backup');
        store.put(state[name], 'current');
      }
      transaction.oncomplete = resolve;
      transaction.onabort = () => reject(transaction.error);
    });
  }
}
