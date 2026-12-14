import { afterEach, describe, expect, it } from 'vitest';
import {
  captureConversationIdFromLocation,
  clearPendingConversationId,
  readConversationId,
  resolveConversationId,
  writeConversationIdToUrl,
} from '../conversationLink';

function memoryStorage(): Storage {
  const map = new Map<string, string>();
  return {
    get length() {
      return map.size;
    },
    clear: () => map.clear(),
    getItem: (key: string) => map.get(key) ?? null,
    key: (index: number) => [...map.keys()][index] ?? null,
    removeItem: (key: string) => {
      map.delete(key);
    },
    setItem: (key: string, value: string) => {
      map.set(key, value);
    },
  };
}

describe('readConversationId', () => {
  it('reads the conversation query parameter', () => {
    expect(readConversationId('?conversation=conv_abc123')).toBe('conv_abc123');
  });

  it('accepts conversationId as an alias', () => {
    expect(readConversationId('?conversationId=conv_abc123')).toBe('conv_abc123');
  });

  it('prefers conversation when both are present', () => {
    expect(readConversationId('?conversation=conv_keep&conversationId=conv_drop')).toBe('conv_keep');
  });

  it('trims whitespace', () => {
    expect(readConversationId('?conversation=%20conv_abc123%20')).toBe('conv_abc123');
  });

  it('rejects empty, slash, and space values', () => {
    expect(readConversationId('?conversation=')).toBeNull();
    expect(readConversationId('?conversation=conv/../other')).toBeNull();
    expect(readConversationId('?conversation=conv%20id')).toBeNull();
    expect(readConversationId('')).toBeNull();
  });
});

describe('session stash', () => {
  it('stores the id so it survives a login redirect that drops the query', () => {
    const storage = memoryStorage();

    expect(captureConversationIdFromLocation('?conversation=conv_from_teams', storage)).toBe('conv_from_teams');
    expect(resolveConversationId('', storage)).toBe('conv_from_teams');
  });

  it('prefers the address bar over a stashed id', () => {
    const storage = memoryStorage();
    captureConversationIdFromLocation('?conversation=conv_old', storage);

    expect(resolveConversationId('?conversation=conv_new', storage)).toBe('conv_new');
  });

  it('ignores a stashed value that is not a conversation id', () => {
    const storage = memoryStorage();
    storage.setItem('foundry.pendingConversationId', '../etc');

    expect(resolveConversationId('', storage)).toBeNull();
  });

  it('clears the stash', () => {
    const storage = memoryStorage();
    captureConversationIdFromLocation('?conversation=conv_abc', storage);
    clearPendingConversationId(storage);

    expect(resolveConversationId('', storage)).toBeNull();
  });
});

describe('writeConversationIdToUrl', () => {
  afterEach(() => {
    window.history.replaceState(null, '', '/');
  });

  it('writes the conversation parameter and drops the alias', () => {
    window.history.replaceState(null, '', '/?conversationId=conv_old&theme=dark');

    writeConversationIdToUrl('conv_new');

    const params = new URLSearchParams(window.location.search);
    expect(params.get('conversation')).toBe('conv_new');
    expect(params.get('conversationId')).toBeNull();
    expect(params.get('theme')).toBe('dark');
  });

  it('removes the conversation parameter', () => {
    window.history.replaceState(null, '', '/?conversation=conv_old&theme=dark');

    writeConversationIdToUrl(null);

    const params = new URLSearchParams(window.location.search);
    expect(params.get('conversation')).toBeNull();
    expect(params.get('theme')).toBe('dark');
  });

  it('ignores an invalid id', () => {
    window.history.replaceState(null, '', '/chat');

    writeConversationIdToUrl('not an id');

    expect(window.location.pathname).toBe('/chat');
    expect(window.location.search).toBe('');
  });
});
