import type {SharePayload} from '../domain/import/source-routing';

/**
 * Порт «Поделиться»: payload из системного share-шита, буфер обмена и событие о новом payload.
 * DTO `SharePayload` определён один раз — в доменном правиле классификации.
 * Реализация — `infrastructure/native/share-adapter.ts`.
 */

export type {SharePayload};

export interface SharePort {
  readonly available: boolean;
  /** `null`, если модуль недоступен или делить нечем. */
  consume(): Promise<SharePayload>;
  /** `null`, если модуль недоступен или буфер пуст. */
  readClipboard(): Promise<string | null>;
  /** Возвращает функцию отписки. */
  onPendingShare(listener: () => void): () => void;
}
