import React from 'react';
import {render} from '@testing-library/react-native';
import {SafeAreaProvider} from 'react-native-safe-area-context';
import {AppServicesProvider, type AppServices} from '../../app/providers';

export const safeAreaMetrics = {
  frame: {x: 0, y: 0, width: 390, height: 844},
  insets: {top: 24, left: 0, right: 0, bottom: 16},
};

export function renderWithServices(ui: React.ReactElement, services: AppServices) {
  return render(
    <SafeAreaProvider initialMetrics={safeAreaMetrics}>
      <AppServicesProvider services={services}>{ui}</AppServicesProvider>
    </SafeAreaProvider>,
  );
}
