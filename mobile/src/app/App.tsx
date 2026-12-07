import React from 'react';
import {services} from './di/container';
import {AppServicesProvider} from './providers';
import {RootNavigator} from './RootNavigator';

export default function App() {
  return (
    <AppServicesProvider services={services}>
      <RootNavigator />
    </AppServicesProvider>
  );
}
