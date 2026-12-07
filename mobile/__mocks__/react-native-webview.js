/**
 * Стаб для Jest: нативного `RNCWebViewModule` в тестовом окружении нет.
 * Рендерит обычный `View`, чтобы компонент с WebView можно было смонтировать.
 */
const React = require('react');
const {View} = require('react-native');

const WebView = props => React.createElement(View, props);

module.exports = {WebView};
