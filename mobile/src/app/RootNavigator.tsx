import React, {useEffect} from 'react';
import {AppState, PermissionsAndroid, Platform} from 'react-native';
import {useAppServices} from './providers';
import {useNavigation} from '../presentation/navigation/useNavigation';
import {AlbumScreen} from '../presentation/screens/album/AlbumScreen';
import {AddTrackSheet} from '../presentation/screens/add-track/AddTrackSheet';
import {TrackEditorSheet} from '../presentation/screens/track-editor/TrackEditorSheet';
import {CookieBrowserSheet} from '../presentation/screens/cookie-browser/CookieBrowserSheet';

/** Навигатор: единственное место, где маршруты связываются с экранами. */
export function RootNavigator() {
  const {route, navigate, goBack} = useNavigation();
  const {playback, importer} = useAppServices();

  // Application bootstrap: restore the album, subscribe to player events, consume a pending share.
  useEffect(() => {
    let active = true;
    const bootstrap = async () => {
      if (Platform.OS === 'android' && Number(Platform.Version) >= 33) {
        await PermissionsAndroid.request(PermissionsAndroid.PERMISSIONS.POST_NOTIFICATIONS);
      }
      if (!active) {
        return;
      }
      await playback.restore();
      await importer.loadCookieStatus();
      await importer.consumeShare();
    };
    bootstrap();
    const detach = playback.attach();
    return () => {
      active = false;
      detach();
    };
  }, [playback, importer]);

  // A share that arrives while the app is open does not change AppState.
  useEffect(() => {
    const appState = AppState.addEventListener('change', next => {
      if (next === 'active') {
        importer.consumeShare();
      }
    });
    const share = importer.onPendingShare(() => importer.consumeShare());
    return () => {
      appState.remove();
      share();
    };
  }, [importer]);

  const openTrack = (index: number) => {
    playback.openTrackEditor(index);
    navigate({name: 'track-editor', index});
  };

  const closeTrack = () => {
    playback.closeTrackEditor();
    goBack();
  };

  return (
    <>
      <AlbumScreen onAdd={() => navigate({name: 'add-track'})} onOpenTrack={openTrack} />
      {route.name === 'add-track' && (
        <AddTrackSheet onClose={goBack} onOpenCookies={() => navigate({name: 'cookie-browser'})} />
      )}
      {route.name === 'track-editor' && (
        <TrackEditorSheet index={route.index} onClose={closeTrack} />
      )}
      {route.name === 'cookie-browser' && <CookieBrowserSheet onClose={goBack} />}
    </>
  );
}
