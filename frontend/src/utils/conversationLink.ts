/**
 * Open a Foundry conversation that already exists (for example one Flow created
 * and linked from Teams) instead of starting a new chat.
 *
 * Link shape: `/?conversation=<id>` (`conversationId` is accepted as an alias).
 * MSAL returns to the site origin and drops the query string, so the id is
 * stashed in sessionStorage before the redirect and restored after sign-in.
 */

const PENDING_CONVERSATION_KEY = 'foundry.pendingConversationId';

/** Foundry conversation ids are opaque tokens. Reject anything that could change the request path. */
const CONVERSATION_ID_PATTERN = /^[A-Za-z0-9][A-Za-z0-9._:-]{0,199}$/;

export function readConversationId(search: string): string | null {
  const params = new URLSearchParams(search);
  const raw = params.get('conversation') ?? params.get('conversationId');
  const id = raw?.trim() ?? '';
  return CONVERSATION_ID_PATTERN.test(id) ? id : null;
}

export function captureConversationIdFromLocation(
  search: string,
  storage: Storage
): string | null {
  const id = readConversationId(search);
  if (!id) return null;

  try {
    storage.setItem(PENDING_CONVERSATION_KEY, id);
  } catch {
    // Storage can be blocked. The query string still works until login redirects away.
  }

  return id;
}

export function resolveConversationId(search: string, storage: Storage): string | null {
  const fromUrl = readConversationId(search);
  if (fromUrl) return fromUrl;

  try {
    const stored = storage.getItem(PENDING_CONVERSATION_KEY)?.trim() ?? '';
    return CONVERSATION_ID_PATTERN.test(stored) ? stored : null;
  } catch {
    return null;
  }
}

export function clearPendingConversationId(storage: Storage): void {
  try {
    storage.removeItem(PENDING_CONVERSATION_KEY);
  } catch {
    // Ignore storage failures. The address bar is cleared separately.
  }
}

export function writeConversationIdToUrl(id: string | null): void {
  const params = new URLSearchParams(window.location.search);
  params.delete('conversationId');

  if (id) {
    if (!CONVERSATION_ID_PATTERN.test(id)) return;
    params.set('conversation', id);
  } else {
    params.delete('conversation');
  }

  const query = params.toString();
  const next = `${window.location.pathname}${query ? `?${query}` : ''}${window.location.hash}`;
  const current = `${window.location.pathname}${window.location.search}${window.location.hash}`;
  if (next !== current) {
    window.history.replaceState(window.history.state, '', next);
  }
}
