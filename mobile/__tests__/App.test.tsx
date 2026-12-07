/**
 * @format
 */

import React from 'react';
import ReactTestRenderer from 'react-test-renderer';
import App from '../App';

test('renders correctly', async () => {
  let tree: ReactTestRenderer.ReactTestRenderer | undefined;
  await ReactTestRenderer.act(async () => {
    tree = ReactTestRenderer.create(<App />);
  });
  expect(tree).toBeDefined();
  // Размонтирование снимает таймер опроса и подписки — иначе Jest не завершается.
  await ReactTestRenderer.act(async () => {
    tree?.unmount();
  });
});
