/**
 * Jest-заглушка MMKV: in-memory key-value для тестов, где нужен контейнер приложения.
 */
const store = new Map();

const kv = {
  set: (key, value) => {
    store.set(key, value);
  },
  getNumber: key => (typeof store.get(key) === 'number' ? store.get(key) : undefined),
  getString: key => (typeof store.get(key) === 'string' ? store.get(key) : undefined),
};

module.exports = {
  createMMKV: () => kv,
};
