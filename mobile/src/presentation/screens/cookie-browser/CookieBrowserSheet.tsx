import React from 'react';
import {StyleSheet, View} from 'react-native';
import {WebView} from 'react-native-webview';
import {colors} from '../../../app/theme/tokens';
import {TIKTOK_URL} from '../../../domain/import/source-routing';
import {useAppServices} from '../../../app/providers';
import {Sheet} from '../../components/Sheet';
import {Hint} from '../../components/Hint';

export function CookieBrowserSheet({onClose}: {onClose: () => void}) {
  const {importer} = useAppServices();

  const done = async () => {
    await importer.collectCookies();
    onClose();
  };

  return (
    <Sheet title="tiktok.com" onClose={done} onRequestClose={onClose} scroll={false} height="full">
      <WebView
        source={{uri: TIKTOK_URL}}
        userAgent="Mozilla/5.0 (Linux; Android 14; Pixel 7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Mobile Safari/537.36"
        domStorageEnabled
        javaScriptEnabled
        thirdPartyCookiesEnabled
        sharedCookiesEnabled
        style={styles.webview}
      />
      <View style={styles.footer}>
        <Hint>
          Дай странице загрузиться. Если видео не разбирается — войди в аккаунт и нажми «Готово».
        </Hint>
      </View>
    </Sheet>
  );
}

const styles = StyleSheet.create({
  webview: {flex: 1, backgroundColor: colors.background},
  footer: {padding: 16},
});
