import {toAppError} from '../ports/errors';

export {toAppError};
export type {AppError} from '../ports/errors';

/** Выполняет нативный вызов, приводя любую ошибку к `AppError`. */
export async function nativeCall<T>(fallbackCode: string, run: () => Promise<T>): Promise<T> {
  try {
    return await run();
  } catch (error) {
    throw toAppError(error, fallbackCode);
  }
}
