export const DEFAULT_FETCH_TIMEOUT_MS = 15_000;
export const AI_FETCH_TIMEOUT_MS = 65_000;

export class OfflineError extends Error {
  constructor(
    message = "You appear to be offline. Check your connection and try again."
  ) {
    super(message);
    this.name = "OfflineError";
  }
}

export class FetchTimeoutError extends Error {
  constructor(
    message = "The request timed out. Check your connection and try again."
  ) {
    super(message);
    this.name = "FetchTimeoutError";
  }
}

export function isNetworkOrTimeoutError(err: unknown): boolean {
  if (err instanceof OfflineError || err instanceof FetchTimeoutError) {
    return true;
  }
  if (err instanceof TypeError) {
    return true;
  }
  if (err instanceof Error && err.name === "AbortError") {
    return true;
  }
  return false;
}

export function getFriendlyFetchError(
  err: unknown,
  fallback = "Connection error. Please check your internet and try again."
): string {
  if (err instanceof OfflineError || err instanceof FetchTimeoutError) {
    return err.message;
  }
  if (err instanceof TypeError) {
    return "Connection failed. Check your internet and try again.";
  }
  if (err instanceof Error && err.message) {
    return err.message;
  }
  return fallback;
}

export async function fetchWithTimeout(
  input: RequestInfo | URL,
  init?: RequestInit,
  timeoutMs = DEFAULT_FETCH_TIMEOUT_MS
): Promise<Response> {
  if (
    typeof navigator !== "undefined" &&
    typeof navigator.onLine === "boolean" &&
    navigator.onLine === false
  ) {
    throw new OfflineError();
  }

  let timer: ReturnType<typeof setTimeout> | null = null;
  const timeoutPromise = new Promise<never>((_, reject) => {
    timer = setTimeout(() => {
      reject(new FetchTimeoutError());
    }, timeoutMs);
  });

  try {
    const fetchPromise =
      init === undefined ? fetch(input) : fetch(input, init);
    return await Promise.race([fetchPromise, timeoutPromise]);
  } finally {
    if (timer !== null) {
      clearTimeout(timer);
    }
  }
}
