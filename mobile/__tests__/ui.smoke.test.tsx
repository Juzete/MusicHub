/**
 * Дымовой тест RNTL: доказывает, что `test:ui` действительно использует
 * React Native Testing Library (а не только legacy react-test-renderer).
 *
 * В RNTL 14 `render` асинхронный.
 */
import React from 'react';
import {Text} from 'react-native';
import {render, screen} from '@testing-library/react-native';

test('RNTL рендерит и находит текст', async () => {
  await render(<Text>Juzete</Text>);
  expect(screen.getByText('Juzete')).toBeTruthy();
});
