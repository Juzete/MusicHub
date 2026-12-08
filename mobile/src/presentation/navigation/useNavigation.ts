import {useCallback, useState} from 'react';
import type {AppRoute} from './routes';

/**
 * Минимальный типизированный стек навигации без внешней библиотеки.
 * Решение и причина отложить React Navigation — в ADR-0007. `stack` отдаётся наверх, чтобы
 * навигатор мог отрисовать базовый экран и наложить модальные маршруты поверх него.
 */
export function useNavigation(initial: AppRoute = {name: 'home'}) {
  const [stack, setStack] = useState<AppRoute[]>([initial]);
  const route = stack[stack.length - 1];

  const navigate = useCallback((next: AppRoute) => setStack(previous => [...previous, next]), []);

  const goBack = useCallback(
    () => setStack(previous => (previous.length > 1 ? previous.slice(0, -1) : previous)),
    [],
  );

  return {route, stack, navigate, goBack};
}
