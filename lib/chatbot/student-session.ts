import { nanoid } from 'nanoid';

/** Per-chatbot, per-browser-tab private session (students don't share history). */
export function studentSessionStorageKey(slug: string): string {
  return `anvesh_student_session_${slug}`;
}

/**
 * Read or create a private student session token.
 * Prefer sessionStorage so each tab gets its own conversation (computer labs).
 * Fall back to localStorage when sessionStorage is unavailable (private mode quirks).
 */
export function getOrCreateStudentSessionToken(slug: string): string {
  const key = studentSessionStorageKey(slug);

  try {
    const fromSession = sessionStorage.getItem(key);
    if (fromSession) return fromSession;

    const fromLocal = localStorage.getItem(key);
    if (fromLocal) {
      sessionStorage.setItem(key, fromLocal);
      return fromLocal;
    }

    const token = nanoid(32);
    sessionStorage.setItem(key, token);
    try {
      localStorage.setItem(key, token);
    } catch {
      /* localStorage blocked — sessionStorage is enough for this tab */
    }
    return token;
  } catch {
    // Storage blocked (strict embed / IT policy) — ephemeral token for this page load
    return nanoid(32);
  }
}

/** Start a fresh private conversation (new DB session on next message). */
export function rotateStudentSessionToken(slug: string): string {
  const key = studentSessionStorageKey(slug);
  const token = nanoid(32);
  try {
    sessionStorage.setItem(key, token);
  } catch {
    /* ignore */
  }
  try {
    localStorage.setItem(key, token);
  } catch {
    /* ignore */
  }
  return token;
}

export function clearStudentSessionToken(slug: string): void {
  const key = studentSessionStorageKey(slug);
  try {
    sessionStorage.removeItem(key);
  } catch {
    /* ignore */
  }
  try {
    localStorage.removeItem(key);
  } catch {
    /* ignore */
  }
}
