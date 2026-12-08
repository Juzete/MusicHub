import {newTrack} from '../../domain/album/types';
import {classifyShare, isTiktokUrl, TIKTOK_URL} from '../../domain/import/source-routing';
import type {CookiePort} from '../../ports/cookie-port';
import {toAppError} from '../../ports/errors';
import type {ImportPort} from '../../ports/import-port';
import type {SharePort} from '../../ports/share-port';
import {EMPTY_COOKIES, type PlayerStore} from '../player/player-store';
import type {PlaybackUseCases} from '../player/use-cases';

export type ImportUseCases = ReturnType<typeof createImportUseCases>;

/**
 * Сценарии импорта: файл, ссылка, cookies, системный share.
 * Мутируют только store через действия; нативные модули — за портами.
 */
export function createImportUseCases({
  store,
  playback,
  importPort,
  sharePort,
  cookiePort,
}: {
  store: PlayerStore;
  playback: PlaybackUseCases;
  importPort: ImportPort;
  sharePort: SharePort;
  cookiePort: CookiePort;
}) {
  const {getState, set} = store;
  const {addTrack} = playback;

  const extractAndAdd = async (fileName: string, title: string) => {
    if (!importPort.audioAvailable) {
      set({status: 'Модуль импорта не подключён'});
      return;
    }
    set({
      busy: true,
      importProgress: null,
      importPhase: null,
      status: `Извлекаю звук из «${title}»…`,
    });
    try {
      const extracted = await importPort.extractAudio(fileName);
      const result = await addTrack({
        ...newTrack(extracted.outputPath, title, extracted.outputDurationMs),
        coverPath: extracted.coverPath,
        coverColor: extracted.coverColor,
        source: extracted.source,
        createdAtMs: Date.now(),
      });
      set({status: result === 'duplicate' ? `Уже есть: ${title}` : `Добавлено: ${title}`});
    } catch (error) {
      const e = toAppError(error);
      set({status: `Ошибка ${e.code}: ${e.message}`});
    } finally {
      set({busy: false, importProgress: null, importPhase: null});
    }
  };

  const resolveLink = async (url: string) => {
    if (!importPort.audioAvailable) {
      return;
    }
    set({busy: true, importProgress: null, importPhase: null});
    try {
      // TikTok refuses our extractor on Android, so let the site's own player fetch the file and
      // take that URL instead. Other sites keep the yt-dlp path.
      if (isTiktokUrl(url) && importPort.captureAvailable) {
        const idMatch = url.match(/video\/(\d+)/);
        const tiktokTitle = idMatch ? `tiktok-${idMatch[1]}` : 'tiktok';
        if (getState().tracks.some(track => track.title === tiktokTitle)) {
          set({status: `Уже есть: ${tiktokTitle}`});
          return;
        }
        set({status: 'Открываю страницу, чтобы забрать видео…'});
        const capturedUrl = await importPort.capture(url);
        set({status: 'Скачиваю видео…'});
        const downloaded = await importPort.download(capturedUrl, `captured-${Date.now()}.mp4`);
        set({status: 'Извлекаю звук…'});
        const extracted = await importPort.extractAudio(downloaded.fileName);
        const result = await addTrack({
          ...newTrack(extracted.outputPath, tiktokTitle, extracted.outputDurationMs),
          coverPath: extracted.coverPath,
          coverColor: extracted.coverColor,
          source: 'video',
          createdAtMs: Date.now(),
        });
        set({
          status:
            result === 'duplicate'
              ? `Уже есть: ${tiktokTitle}`
              : `Добавлено из TikTok: ${(downloaded.bytes / 1024 / 1024).toFixed(1)} МБ`,
        });
        return;
      }

      if (!importPort.linkAvailable) {
        set({status: 'Модуль импорта по ссылке не подключён'});
        return;
      }
      set({status: 'Разбираю ссылку…'});
      const resolved = await importPort.resolveLink(url);
      if (getState().tracks.some(track => track.title === resolved.title)) {
        set({status: `Уже есть: ${resolved.title}`});
        return;
      }
      const result = await addTrack({
        ...newTrack(resolved.path, resolved.title, resolved.durationMs),
        source: 'video',
        createdAtMs: Date.now(),
      });
      set({
        status:
          result === 'duplicate'
            ? `Уже есть: ${resolved.title}`
            : `Добавлено по ссылке: ${resolved.title}`,
      });
    } catch (error) {
      const e = toAppError(error);
      set({status: `Не получилось ${e.code}: ${e.message}`});
    } finally {
      set({busy: false, importProgress: null, importPhase: null});
    }
  };

  /** Останавливает текущий длинный импорт (download/extract/yt-dlp). */
  const cancelImport = async () => {
    try {
      await importPort.cancelImport();
      set({status: 'Отмена импорта…'});
    } catch (error) {
      set({status: `Не отменилось: ${toAppError(error).message}`});
    }
  };

  /** Подписка на прогресс нативных фаз; обновляет store только во время импорта. */
  const attach = () =>
    importPort.onProgress(event => {
      if (!getState().busy) {
        return;
      }
      set({importProgress: event.progress, importPhase: event.phase});
    });

  const consumeShare = async () => {
    if (!sharePort.available) {
      return;
    }
    try {
      const payload = await sharePort.consume();
      if (!payload) {
        return;
      }
      const route = classifyShare(payload);
      if (route === 'link' && payload.kind === 'link') {
        await resolveLink(payload.value);
        return;
      }
      if (route === 'cookies' && payload.kind === 'file') {
        const cookies = await importPort.setCookies(payload.fileName);
        if (cookies) {
          set({cookies, status: `Cookies подключены: ${cookies.cookies} строк`});
        }
        return;
      }
      if (route === 'file' && payload.kind === 'file') {
        await extractAndAdd(payload.fileName, payload.title);
      }
    } catch (error) {
      const e = toAppError(error);
      set({status: `Поделиться не удалось ${e.code}: ${e.message}`});
    }
  };

  const loadCookieStatus = async () => {
    try {
      const cookies = await importPort.getCookieStatus();
      if (cookies) {
        set({cookies});
      }
    } catch {
      // Информационный статус: его отсутствие не должно ломать запуск.
    }
  };

  const readClipboard = async (): Promise<string | null> => {
    try {
      const text = await sharePort.readClipboard();
      if (text && text.trim().length > 0) {
        return text.trim();
      }
      set({status: 'В буфере нет текста'});
      return null;
    } catch (error) {
      set({status: `Буфер недоступен: ${toAppError(error).message}`});
      return null;
    }
  };

  const collectCookies = async () => {
    if (!cookiePort.available) {
      return;
    }
    set({status: 'Собираю cookies…'});
    try {
      const result = await cookiePort.harvest(TIKTOK_URL);
      const cookies = await importPort.getCookieStatus();
      if (cookies) {
        set({cookies});
      }
      set({
        status: result.hasSession
          ? `Cookies: ${result.cookies} шт., вход выполнен`
          : `Cookies: ${result.cookies} шт., без входа в аккаунт`,
      });
    } catch (error) {
      const e = toAppError(error);
      set({status: `Cookies не собрались ${e.code}: ${e.message}`});
    }
  };

  const clearCookies = async () => {
    await importPort.clearCookies();
    await cookiePort.clearWebCookies();
    set({cookies: EMPTY_COOKIES, status: 'Cookies удалены'});
  };

  const onPendingShare = (listener: () => void) => sharePort.onPendingShare(listener);

  return {
    extractAndAdd,
    resolveLink,
    cancelImport,
    attach,
    consumeShare,
    loadCookieStatus,
    readClipboard,
    collectCookies,
    clearCookies,
    onPendingShare,
  };
}
