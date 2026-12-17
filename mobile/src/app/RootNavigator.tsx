import React, {useEffect} from 'react';
import {AppState, BackHandler, PermissionsAndroid, Platform, StyleSheet, View} from 'react-native';
import {useAppServices, useAppSelector} from './providers';
import {useNavigation} from '../presentation/navigation/useNavigation';
import type {AppRoute} from '../presentation/navigation/routes';
import {HomeScreen} from '../presentation/screens/home/HomeScreen';
import {SearchScreen} from '../presentation/screens/search/SearchScreen';
import {AlbumScreen} from '../presentation/screens/album/AlbumScreen';
import {PlayerScreen} from '../presentation/screens/player/PlayerScreen';
import {CreateAlbumSheet} from '../presentation/screens/album/CreateAlbumSheet';
import {AddTrackSheet} from '../presentation/screens/add-track/AddTrackSheet';
import {TrackEditorSheet} from '../presentation/screens/track-editor/TrackEditorSheet';
import {CookieBrowserSheet} from '../presentation/screens/cookie-browser/CookieBrowserSheet';
import {AlbumPickerSheet} from '../presentation/screens/search/AlbumPickerSheet';
import {NoticeHost} from '../presentation/components/NoticeHost';
import {NoticeBridge} from './NoticeBridge';

const isBaseScreen = (route: AppRoute) =>
  route.name === 'home' || route.name === 'album' || route.name === 'search';

/**
 * Оболочка приложения. Базовые поверхности (главная, альбом, поиск) лежат в стеке, всё
 * остальное — окна поверх них. Окна не являются нативными Modal: уведомления, затемнение и
 * аппаратная кнопка «назад» остаются в одном дереве.
 */
export function RootNavigator() {
  const {stack, navigate, goBack} = useNavigation();
  const {playback, importer} = useAppServices();
  const pendingShareImport = useAppSelector(state => state.pendingShareImport);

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
    const detachImporter = importer.attach();
    return () => {
      active = false;
      detach();
      detachImporter();
    };
  }, [playback, importer]);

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

  useEffect(() => {
    const subscription = BackHandler.addEventListener('hardwareBackPress', () => {
      if (stack.length > 1) {
        goBack();
        return true;
      }
      return false;
    });
    return () => subscription.remove();
  }, [stack.length, goBack]);

  let baseIndex = 0;
  for (let i = stack.length - 1; i >= 0; i -= 1) {
    if (isBaseScreen(stack[i])) {
      baseIndex = i;
      break;
    }
  }
  const base = stack[baseIndex];
  const overlays = stack.slice(baseIndex + 1);

  const openAlbum = async (albumId: string) => {
    await playback.openAlbum(albumId);
    navigate({name: 'album', albumId});
  };

  const playTrackFromSearch = async (path: string) => {
    await playback.playTrack(path);
  };

  const createAlbum = async (title: string, moodTag?: string) => {
    const albumId = await playback.createAlbum(title, moodTag);
    goBack();
    navigate({name: 'album', albumId});
  };

  const openTrack = (index: number) => {
    playback.openTrackEditor(index);
    navigate({name: 'track-editor', index});
  };

  const closeTrack = () => {
    playback.closeTrackEditor();
    goBack();
  };

  return (
    <View style={styles.shell}>
      {base.name === 'home' && (
        <HomeScreen
          onOpenAlbum={openAlbum}
          onCreateAlbum={() => navigate({name: 'create-album'})}
          onAddTrack={() => navigate({name: 'add-track'})}
          onSearch={() => navigate({name: 'search'})}
          onOpenPlayer={() => navigate({name: 'player'})}
        />
      )}
      {base.name === 'search' && (
        <SearchScreen
          onBack={goBack}
          onOpenAlbum={openAlbum}
          onPlayTrack={playTrackFromSearch}
          onOpenPlayer={() => navigate({name: 'player'})}
        />
      )}
      {base.name === 'album' && (
        <AlbumScreen
          albumId={base.albumId}
          onBack={goBack}
          onAdd={() => navigate({name: 'add-track'})}
          onSearch={() => navigate({name: 'search'})}
          onOpenPlayer={() => navigate({name: 'player'})}
          onPlayAlbum={() => playback.playAlbum()}
          onPlayTrack={index => playback.playTrackAt(index)}
          onOpenTrack={openTrack}
        />
      )}

      {overlays.map((route, index) => {
        const key = `${route.name}-${index}`;
        if (route.name === 'player') {
          return <PlayerScreen key={key} onClose={goBack} />;
        }
        if (route.name === 'create-album') {
          return <CreateAlbumSheet key={key} onClose={goBack} onCreate={createAlbum} />;
        }
        if (route.name === 'add-track') {
          return (
            <AddTrackSheet
              key={key}
              onClose={goBack}
              onOpenCookies={() => navigate({name: 'cookie-browser'})}
            />
          );
        }
        if (route.name === 'track-editor') {
          return <TrackEditorSheet key={key} index={route.index} onClose={closeTrack} />;
        }
        if (route.name === 'cookie-browser') {
          return <CookieBrowserSheet key={key} onClose={goBack} />;
        }
        return null;
      })}

      {pendingShareImport ? (
        <AlbumPickerSheet
          title="Куда добавить трек?"
          hint={
            pendingShareImport.kind === 'file'
              ? `Файл «${pendingShareImport.title}» будет добавлен только в выбранный альбом.`
              : 'Ссылка будет добавлена только в выбранный альбом.'
          }
          onClose={() => importer.cancelShareImport()}
          onPick={albumId => importer.completeShareImport(albumId)}
        />
      ) : null}

      <NoticeBridge />
      <NoticeHost
        onAction={(action, dismiss) => {
          if (action.kind === 'cancel-import') {
            importer.cancelImport();
            dismiss();
          }
        }}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  shell: {flex: 1, backgroundColor: '#0B0C0E'},
});
