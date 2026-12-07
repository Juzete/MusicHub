module.exports = {
  preset: '@react-native/jest-preset',
  // `react-native-webview` (и часть тестовых пакетов) поставляются как ESM; пресет RN
  // по умолчанию снимает ignore только с `react-native`, поэтому явно добавляем их.
  transformIgnorePatterns: [
    'node_modules/(?!((jest-)?react-native|@react-native(-community)?|react-native-webview|@testing-library|test-renderer)/)',
  ],
  // Доменные тесты принадлежат Vitest (см. ADR-0006); Jest их не трогает.
  testPathIgnorePatterns: ['/node_modules/', '/src/domain/'],
  // В Jest нет нативного бинарника WebView; подменяем на безопасный стаб.
  moduleNameMapper: {
    '^react-native-webview$': '<rootDir>/__mocks__/react-native-webview.js',
    '^@op-engineering/op-sqlite$': '<rootDir>/__mocks__/op-sqlite.js',
    '^react-native-mmkv$': '<rootDir>/__mocks__/react-native-mmkv.js',
  },
};
