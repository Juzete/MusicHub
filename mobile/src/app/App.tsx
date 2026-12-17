import React from 'react';
import {SafeAreaProvider} from 'react-native-safe-area-context';
import {services} from './di/container';
import {AppServicesProvider} from './providers';
import {RootNavigator} from './RootNavigator';

export default function App() {
  return (
    <SafeAreaProvider>
      <AppServicesProvider services={services}>
        <RootNavigator />
      </AppServicesProvider>
    </SafeAreaProvider>
  );
}
