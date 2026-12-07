/**
 * Jest-заглушка op-sqlite: в тестах нативное хранилище недоступно.
 * Репозиторий проверяется отдельно с внедрёнными фейками.
 */
const db = {
  execute: async () => ({rows: []}),
  executeBatch: async () => ({}),
};

module.exports = {
  open: () => db,
};
