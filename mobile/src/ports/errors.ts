/**
 * Единый тип ошибки через слои (ARCHITECTURE §7.2).
 *
 * Живёт в `ports/`, а не в `infrastructure/`, чтобы `application` мог пользоваться
 * нормализацией, не завися от конкретной инфраструктуры (правило P2).
 */

export type AppError = {code: string; message: string; cause?: unknown};

/** Приводит любую ошибку (нативную, обычный `Error`, строку) к `AppError`. */
export function toAppError(error: unknown, fallbackCode = 'UNKNOWN'): AppError {
  if (typeof error === 'object' && error !== null) {
    const candidate = error as {code?: unknown; message?: unknown};
    if (typeof candidate.code === 'string' && typeof candidate.message === 'string') {
      return {code: candidate.code, message: candidate.message, cause: error};
    }
    if (typeof candidate.message === 'string') {
      return {code: fallbackCode, message: candidate.message, cause: error};
    }
  }
  if (error instanceof Error) {
    return {code: fallbackCode, message: error.message, cause: error};
  }
  return {code: fallbackCode, message: String(error), cause: error};
}
