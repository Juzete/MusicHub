import {newTrack, type Track} from '../../domain/album/types';
import {sameSourceUrl, tiktokTitleFallback} from '../../domain/import/source-identity';
import {classifyShare, isTiktokUrl, TIKTOK_URL} from '../../domain/import/source-routing';
import type {CookiePort} from '../../ports/cookie-port';
import {toAppError} from '../../ports/errors';
import type {ImportPort} from '../../ports/import-port';
import type {SharePort} from '../../ports/share-port';
import {EMPTY_COOKIES, type PendingShareImport, type PlayerStore} from '../player/player-store';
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

  const addImportedTrack = (track: Track, targetAlbumId?: string) =>
    targetAlbumId ? addTrack(track, targetAlbumId) : addTrack(track);

  const extractAndAdd = async (fileName: string, title: string, targetAlbumId?: string) => {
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
      const result = await addImportedTrack(
        {
          ...newTrack(extracted.outputPath, title, extracted.outputDurationMs),
          coverPath: extracted.coverPath,
          coverColor: extracted.coverColor,
          source: extracted.source,
          createdAtMs: Date.now(),
        },
        targetAlbumId,
      );
      set({status: result === 'duplicate' ? `Уже есть: ${title}` : `Добавлено: ${title}`});
    } catch (error) {
      const e = toAppError(error);
      set({status: `Ошибка ${e.code}: ${e.message}`});
    } finally {
      set({busy: false, importProgress: null, importPhase: null});
    }
  };

  const resolveLink = async (url: string, requestedTitle?: string, targetAlbumId?: string) => {
    if (!importPort.audioAvailable) {
      return;
    }
    const source = url.trim();
    const title = requestedTitle?.trim();
    set({busy: true, importProgress: null, importPhase: null});
    try {
      // A title is just a label: the same physical file may be re-added under another name, but the
      // same source link must not be imported twice.
      const existing = getState().tracks.find(
        track => track.sourceUrl && sameSourceUrl(track.sourceUrl, source),
      );
      if (existing) {
        set({status: `Уже есть: ${existing.title}`});
        return;
      }

      // TikTok refuses our extractor on Android, so let the site's own player fetch the file and
      // take that URL instead. Other sites keep the yt-dlp path.
      if (isTiktokUrl(source) && importPort.captureAvailable) {
        const tiktokTitle = title || tiktokTitleFallback(source);
        set({status: 'Открываю страницу, чтобы забрать видео…'});
        const capturedUrl = await importPort.capture(source);
        set({status: 'Скачиваю видео…'});
        const downloaded = await importPort.download(capturedUrl, `captured-${Date.now()}.mp4`);
        set({status: 'Извлекаю звук…'});
        const extracted = await importPort.extractAudio(downloaded.fileName);
        const result = await addImportedTrack(
          {
            ...newTrack(extracted.outputPath, tiktokTitle, extracted.outputDurationMs),
            coverPath: extracted.coverPath,
            coverColor: extracted.coverColor,
            source: 'video',
            sourceUrl: source,
            createdAtMs: Date.now(),
          },
          targetAlbumId,
        );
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
      const resolved = await importPort.resolveLink(source);
      const resolvedTitle = title || resolved.title;
      const result = await addImportedTrack(
        {
          ...newTrack(resolved.path, resolvedTitle, resolved.durationMs),
          source: 'video',
          sourceUrl: source,
          createdAtMs: Date.now(),
        },
        targetAlbumId,
      );
      set({
        status:
          result === 'duplicate'
            ? `Уже есть: ${resolvedTitle}`
            : `Добавлено по ссылке: ${resolvedTitle}`,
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

  /** Если альбомы уже есть, share сначала ждёт выбора; без альбомов импорт создаёт дефолтный. */
  const deferShareImport = (pending: PendingShareImport) => {
    set({pendingShareImport: pending, status: 'Выберите альбом для трека'});
  };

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
      const hasAlbums = getState().albums.length > 0;
      if (route === 'link' && payload.kind === 'link') {
        if (hasAlbums) {
          deferShareImport({kind: 'link', value: payload.value});
          return;
        }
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
        if (hasAlbums) {
          deferShareImport({
            kind: 'file',
            fileName: payload.fileName,
            title: payload.title,
          });
          return;
        }
        await extractAndAdd(payload.fileName, payload.title);
      }
    } catch (error) {
      const e = toAppError(error);
      set({status: `Поделиться не удалось ${e.code}: ${e.message}`});
    }
  };

  /** Импортирует отложенный share в выбранный пользователем альбом. */
  const completeShareImport = async (albumId: string) => {
    const pending = getState().pendingShareImport;
    if (!pending) {
      return;
    }
    set({pendingShareImport: null});
    if (pending.kind === 'file') {
      await extractAndAdd(pending.fileName, pending.title, albumId);
      return;
    }
    await resolveLink(pending.value, undefined, albumId);
  };

  const cancelShareImport = () => {
    set({pendingShareImport: null, status: 'Импорт отменён'});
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
    completeShareImport,
    cancelShareImport,
    loadCookieStatus,
    readClipboard,
    collectCookies,
    clearCookies,
    onPendingShare,
  };
}
