import React, { useCallback, useState, useRef, useMemo, useEffect } from 'react';
import {
  Button,
  Spinner,
  Text,
  Input,
  makeStyles,
  tokens,
} from '@fluentui/react-components';
import {
  ChatAdd24Regular,
  Delete24Regular,
  Search24Regular,
  DismissCircle24Regular,
} from '@fluentui/react-icons';
import type { ConversationSummary } from '../types/appState';

interface ConversationSidebarProps {
  conversations: ConversationSummary[];
  isLoading: boolean;
  hasMore: boolean;
  currentConversationId: string | null;
  onSelectConversation: (conversationId: string) => void;
  onNewChat: () => void;
  onDeleteConversation: (conversationId: string) => void;
  onLoadMore: () => void;
}

const useStyles = makeStyles({
  panel: {
    width: '280px',
    flexShrink: 0,
    height: '100%',
    display: 'flex',
    flexDirection: 'column',
    boxSizing: 'border-box',
    backgroundColor: 'var(--background-header-color)',
    color: 'var(--text-on-header-color)',
    fontFamily: '"Raleway", sans-serif',
  },
  body: {
    flex: 1,
    minHeight: 0,
    overflowY: 'auto',
    padding: tokens.spacingHorizontalM,
  },
  title: {
    marginTop: tokens.spacingVerticalM,
    marginBottom: tokens.spacingVerticalS,
    marginLeft: tokens.spacingHorizontalM,
    marginRight: tokens.spacingHorizontalM,
    color: 'var(--text-on-header-color)',
    fontFamily: '"Raleway", sans-serif',
  },
  newChatButton: {
    width: '100%',
    marginBottom: tokens.spacingVerticalM,
    backgroundColor: 'var(--background-header-selected-color)',
    color: 'var(--text-primary-color)',
    border: '1px solid transparent',
    fontFamily: '"Raleway", sans-serif',
    ':hover': {
      backgroundColor: 'var(--primary-light)',
      color: 'var(--text-primary-color)',
    },
    ':hover:active': {
      backgroundColor: 'var(--primary-light)',
      color: 'var(--text-primary-color)',
    },
  },
  conversationList: {
    display: 'flex',
    flexDirection: 'column',
    gap: tokens.spacingVerticalXS,
  },
  conversationItem: {
    display: 'flex',
    alignItems: 'center',
    padding: `${tokens.spacingVerticalS} ${tokens.spacingHorizontalM}`,
    borderRadius: tokens.borderRadiusMedium,
    cursor: 'pointer',
    border: 'none',
    backgroundColor: 'transparent',
    color: 'var(--text-on-header-color)',
    width: '100%',
    textAlign: 'left',
    gap: tokens.spacingHorizontalS,
    fontFamily: '"Raleway", sans-serif',
    '&:hover': {
      backgroundColor: 'rgba(255, 255, 255, 0.1)',
    },
  },
  conversationItemActive: {
    backgroundColor: 'var(--background-header-selected-color)',
    color: 'var(--text-primary-color)',
    '&:hover': {
      backgroundColor: 'var(--background-header-selected-color)',
    },
  },
  conversationContent: {
    flex: 1,
    minWidth: 0,
    display: 'flex',
    flexDirection: 'column',
    gap: '2px',
  },
  conversationTitle: {
    overflow: 'hidden',
    textOverflow: 'ellipsis',
    whiteSpace: 'nowrap',
    color: 'inherit',
    fontFamily: '"Raleway", sans-serif',
  },
  conversationDate: {
    fontSize: tokens.fontSizeBase100,
    color: 'inherit',
    opacity: 0.75,
    fontFamily: '"Raleway", sans-serif',
  },
  deleteButton: {
    flexShrink: 0,
    color: 'inherit',
    opacity: 0,
    '.conversation-item:hover &, .conversation-item:focus-within &': {
      opacity: 1,
    },
    ':focus': {
      opacity: 1,
    },
  },
  emptyState: {
    display: 'flex',
    flexDirection: 'column',
    alignItems: 'center',
    justifyContent: 'center',
    padding: tokens.spacingVerticalXXL,
    color: 'var(--text-on-header-color)',
    textAlign: 'center',
  },
  spinnerContainer: {
    display: 'flex',
    justifyContent: 'center',
    padding: tokens.spacingVerticalXXL,
  },
  loadMoreButton: {
    width: '100%',
    marginTop: tokens.spacingVerticalS,
    color: 'var(--text-on-header-color)',
  },
  searchBox: {
    marginBottom: tokens.spacingVerticalS,
    backgroundColor: 'var(--input-bg)',
    color: 'var(--text-primary-color)',
  },
  noResults: {
    display: 'flex',
    flexDirection: 'column',
    alignItems: 'center',
    justifyContent: 'center',
    padding: tokens.spacingVerticalL,
    color: 'var(--text-on-header-color)',
    textAlign: 'center',
  },
});

function formatDate(timestamp: number): string {
  const date = new Date(timestamp * 1000); // Backend sends Unix seconds
  const now = new Date();
  const diffMs = now.getTime() - date.getTime();
  const diffDays = Math.floor(diffMs / (1000 * 60 * 60 * 24));

  if (diffDays === 0) return 'Today';
  if (diffDays === 1) return 'Yesterday';
  if (diffDays < 7) return `${diffDays} days ago`;
  return date.toLocaleDateString();
}

export const ConversationSidebar: React.FC<ConversationSidebarProps> = ({
  conversations,
  isLoading,
  hasMore,
  currentConversationId,
  onSelectConversation,
  onNewChat,
  onDeleteConversation,
  onLoadMore,
}) => {
  const styles = useStyles();
  const [searchQuery, setSearchQuery] = useState('');
  const debounceRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const [debouncedQuery, setDebouncedQuery] = useState('');

  useEffect(() => {
    return () => {
      if (debounceRef.current) clearTimeout(debounceRef.current);
    };
  }, []);

  const handleSearchChange = useCallback((_: React.ChangeEvent<HTMLInputElement>, data: { value: string }) => {
    setSearchQuery(data.value);
    if (debounceRef.current) clearTimeout(debounceRef.current);
    debounceRef.current = setTimeout(() => {
      setDebouncedQuery(data.value);
    }, 300);
  }, []);

  const handleClearSearch = useCallback(() => {
    setSearchQuery('');
    setDebouncedQuery('');
    if (debounceRef.current) clearTimeout(debounceRef.current);
  }, []);

  const filteredConversations = useMemo(() => {
    if (!debouncedQuery.trim()) return conversations;
    const query = debouncedQuery.toLowerCase();
    return conversations.filter(c => c.title?.toLowerCase().includes(query));
  }, [conversations, debouncedQuery]);

  const handleDelete = useCallback(
    (e: React.MouseEvent, conversationId: string) => {
      e.stopPropagation();
      onDeleteConversation(conversationId);
    },
    [onDeleteConversation]
  );

  return (
    <aside className={styles.panel} aria-label="Conversations">
      <Text weight="semibold" className={styles.title}>Conversations</Text>
      <div className={styles.body}>
        <Button
          appearance="secondary"
          icon={<ChatAdd24Regular />}
          className={styles.newChatButton}
          onClick={onNewChat}
        >
          New Chat
        </Button>

        {conversations.length > 0 && (
          <Input
            className={styles.searchBox}
            placeholder="Search conversations..."
            value={searchQuery}
            onChange={handleSearchChange}
            contentBefore={<Search24Regular />}
            contentAfter={
              searchQuery ? (
                <Button
                  appearance="transparent"
                  icon={<DismissCircle24Regular />}
                  size="small"
                  aria-label="Clear search"
                  onClick={handleClearSearch}
                />
              ) : undefined
            }
            aria-label="Search conversations"
          />
        )}

        {isLoading && conversations.length === 0 ? (
          <div className={styles.spinnerContainer}>
            <Spinner size="small" label="Loading conversations..." />
          </div>
        ) : conversations.length === 0 ? (
          <div className={styles.emptyState}>
            <Text>No conversations yet</Text>
            <Text size={200}>Start a new chat to begin</Text>
          </div>
        ) : filteredConversations.length === 0 ? (
          <div className={styles.noResults}>
            <Text>No conversations match</Text>
            <Text size={200}>Try a different search term</Text>
          </div>
        ) : (
          <>
            <div className={styles.conversationList} role="list">
              {filteredConversations.map((conversation) => (
                <div
                  key={conversation.id}
                  className={`conversation-item ${styles.conversationItem} ${
                    conversation.id === currentConversationId
                      ? styles.conversationItemActive
                      : ''
                  }`}
                  role="listitem"
                  onClick={() => onSelectConversation(conversation.id)}
                  tabIndex={0}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' || e.key === ' ') {
                      e.preventDefault();
                      onSelectConversation(conversation.id);
                    }
                  }}
                >
                  <div className={styles.conversationContent}>
                    <Text
                      weight="semibold"
                      size={300}
                      className={styles.conversationTitle}
                    >
                      {conversation.title || 'Untitled'}
                    </Text>
                    <Text className={styles.conversationDate}>
                      {formatDate(conversation.createdAt)}
                    </Text>
                  </div>
                  <Button
                    appearance="subtle"
                    icon={<Delete24Regular />}
                    size="small"
                    className={styles.deleteButton}
                    aria-label={`Delete conversation: ${conversation.title || 'Untitled'}`}
                    onClick={(e) => handleDelete(e, conversation.id)}
                  />
                </div>
              ))}
            </div>
            {hasMore && (
              <Button
                appearance="subtle"
                className={styles.loadMoreButton}
                onClick={onLoadMore}
                disabled={isLoading}
              >
                {isLoading ? 'Loading...' : 'Load more conversations'}
              </Button>
            )}
          </>
        )}
      </div>
    </aside>
  );
};
