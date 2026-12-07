import React from 'react';
import {render} from '@testing-library/react-native';
import {AppServicesProvider, type AppServices} from '../../app/providers';

export function renderWithServices(ui: React.ReactElement, services: AppServices) {
  return render(<AppServicesProvider services={services}>{ui}</AppServicesProvider>);
}
