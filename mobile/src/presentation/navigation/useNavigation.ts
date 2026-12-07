import {useCallback, useState} from 'react';
import type {AppRoute} from './routes';

/**
 * Минимальный типизированный стек навигации без внешней библиотеки.
 * Решение и причина отложить React Navigation — в ADR-0007.
 */
export function useNavigation(initial: AppRoute = {name: 'album'}) {
  const [stack, setStack] = useState<AppRoute[]>([initial]);
  const route = stack[stack.length - 1];

  const navigate = useCallback((next: AppRoute) => setStack(previous => [...previous, next]), []);

  const goBack = useCallback(
    () => setStack(previous => (previous.length > 1 ? previous.slice(0, -1) : previous)),
    [],
  );

  return {route, navigate, goBack};
}
