import React, { useState, useMemo, useCallback, useEffect, useRef } from 'react';
import { ChatInterface } from './ChatInterface';
import { ConversationSidebar } from './ConversationSidebar';
import { SettingsPanel } from './core/SettingsPanel';
import { useAppState } from '../hooks/useAppState';
import { ChatService } from '../services/chatService';
import { localDevNoAuth } from '../config/authMode';
import { useAppContext } from '../contexts/AppContext';
import { exportAsMarkdown, downloadMarkdown } from '../utils/exportConversation';
import { trackFeedback } from '../services/telemetry';
import type { IChatItem } from '../types/chat';
import type { ConversationMessageInfo } from '../types/appState';
import {
  clearPendingConversationId,
  resolveConversationId,
  writeConversationIdToUrl,
} from '../utils/conversationLink';
import { LOGO_PATH } from '../config/branding';
import { useThemeContext } from '../contexts/ThemeContext';
import styles from './AgentChat.module.css';

function toChatItems(conversationId: string, messages: ConversationMessageInfo[]): IChatItem[] {
  return messages
    .filter(msg => msg.role === 'user' || msg.role === 'assistant')
    .map((msg, index) => ({
      id: `${conversationId}-${index}`,
      role: msg.role as 'user' | 'assistant',
      content: msg.content,
      more: { time: new Date().toISOString() },
    }));
}

interface AgentChatProps {
  agentId: string;
  agentName: string;
  agentDescription?: string;
  agentLogo?: string;
  starterPrompts?: string[];
  getAccessToken: () => Promise<string | null>;
}

function ThemeModeButton() {
  const { isDarkMode, setTheme } = useThemeContext();
  const label = isDarkMode ? 'Switch to light mode' : 'Switch to dark mode';

  return (
    <button
      type="button"
      className={styles.themeToggle}
      onClick={() => setTheme(isDarkMode ? 'Light' : 'Dark')}
      aria-label={label}
      title={label}
    >
      {isDarkMode ? (
        <svg width="22" height="22" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
          <path d="M12 7c-2.76 0-5 2.24-5 5s2.24 5 5 5 5-2.24 5-5-2.24-5-5-5zM2 13h2c.55 0 1-.45 1-1s-.45-1-1-1H2c-.55 0-1 .45-1 1s.45 1 1 1zm18 0h2c.55 0 1-.45 1-1s-.45-1-1-1h-2c-.55 0-1 .45-1 1s.45 1 1 1zM11 2v2c0 .55.45 1 1 1s1-.45 1-1V2c0-.55-.45-1-1-1s-1 .45-1 1zm0 18v2c0 .55.45 1 1 1s1-.45 1-1v-2c0-.55-.45-1-1-1s-1 .45-1 1zM5.99 4.58a.996.996 0 0 0-1.41 0 .996.996 0 0 0 0 1.41l1.06 1.06c.39.39 1.03.39 1.41 0s.39-1.03 0-1.41L5.99 4.58zm12.37 12.37a.996.996 0 0 0-1.41 0 .996.996 0 0 0 0 1.41l1.06 1.06c.39.39 1.03.39 1.41 0a.996.996 0 0 0 0-1.41l-1.06-1.06zm1.06-10.96a.996.996 0 0 0 0-1.41.996.996 0 0 0-1.41 0l-1.06 1.06c-.39.39-.39 1.03 0 1.41s1.03.39 1.41 0l1.06-1.06zM7.05 18.36a.996.996 0 0 0 0-1.41.996.996 0 0 0-1.41 0l-1.06 1.06c-.39.39-.39 1.03 0 1.41s1.03.39 1.41 0l1.06-1.06z" />
        </svg>
      ) : (
        <svg width="22" height="22" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
          <path d="M12 3c-4.97 0-9 4.03-9 9s4.03 9 9 9 9-4.03 9-9c0-.46-.04-.92-.1-1.36-.98 1.37-2.58 2.26-4.4 2.26-2.98 0-5.4-2.42-5.4-5.4 0-1.81.89-3.42 2.26-4.4-.44-.06-.9-.1-1.36-.1z" />
        </svg>
      )}
    </button>
  );
}

export const AgentChat: React.FC<AgentChatProps> = ({ agentName, agentDescription, agentLogo, starterPrompts, getAccessToken }) => {
  const { chat, state } = useAppState();
  const { dispatch } = useAppContext();
  const [isSettingsOpen, setIsSettingsOpen] = useState(false);
  const [openingConversation, setOpeningConversation] = useState(false);
  const loadGeneration = useRef(0);
  const refreshedListFor = useRef<string | null>(null);
  const loadedLinkId = useRef<string | null>(null);

  // Create service instances
  const apiUrl = import.meta.env.VITE_API_URL || '/api';
  
  const chatService = useMemo(() => {
    return new ChatService(apiUrl, getAccessToken, dispatch, { allowAnonymous: localDevNoAuth });
  }, [apiUrl, getAccessToken, dispatch]);

  const handleSendMessage = async (text: string, files?: File[]) => {
    if (chat.status === 'streaming' || chat.status === 'sending') {
      dispatch({ type: 'CHAT_QUEUE_MESSAGE', text, files });
      return;
    }
    await chatService.sendMessage(text, chat.currentConversationId, files);
  };

  // Drain the queue when the stream completes
  const pendingRef = useRef(chat.pendingMessages);
  pendingRef.current = chat.pendingMessages;

  useEffect(() => {
    if (chat.status === 'idle' && pendingRef.current.length > 0) {
      const combinedText = pendingRef.current.map(m => m.text).join('\n\n');
      const combinedFiles = pendingRef.current.flatMap(m => m.files || []);
      dispatch({ type: 'CHAT_CLEAR_QUEUE' });
      chatService.sendMessage(
        combinedText,
        chat.currentConversationId,
        combinedFiles.length > 0 ? combinedFiles : undefined
      );
    }
  }, [chat.status, chat.currentConversationId, chatService, dispatch]);

  const handleDequeueMessage = (index: number) => {
    dispatch({ type: 'CHAT_DEQUEUE_MESSAGE', index });
  };

  const handleClearError = () => {
    chatService.clearError();
  };

  const handleNewChat = () => {
    loadGeneration.current += 1;
    setOpeningConversation(false);
    clearPendingConversationId(sessionStorage);
    writeConversationIdToUrl(null);
    chatService.cancelStream();
    chatService.clearChat();
  };

  const handleCancelStream = () => {
    chatService.cancelStream();
  };

  const handleRecoveredInputConsumed = () => {
    dispatch({ type: 'CHAT_CONSUMED_RECOVERED_INPUT' });
  };

  const handleRegenerate = useCallback(() => {
    chatService.cancelStream();
    dispatch({ type: 'CHAT_REGENERATE' });
  }, [chatService, dispatch]);

  const handleEditMessage = useCallback((messageId: string, newText: string) => {
    dispatch({ type: 'CHAT_EDIT_MESSAGE', messageId, newText });
  }, [dispatch]);

  const handleFeedback = useCallback((messageId: string, rating: 'positive' | 'negative') => {
    trackFeedback(messageId, chat.currentConversationId, rating);
  }, [chat.currentConversationId]);

  const handleCancelEdit = useCallback(() => {
    dispatch({ type: 'CHAT_CANCEL_EDIT' });
  }, [dispatch]);

  const handleDownloadFile = useCallback(async (fileId: string, fileName: string, containerId?: string) => {
    try {
      await chatService.downloadFile(fileId, fileName, containerId);
    } catch (err) {
      dispatch({
        type: 'CHAT_ERROR',
        error: { code: 'NETWORK', message: `Failed to download ${fileName}: ${err instanceof Error ? err.message : 'Unknown error'}`, recoverable: true },
      });
    }
  }, [chatService, dispatch]);

  // Auto-send when regenerateText is set (from regenerate or edit actions)
  useEffect(() => {
    if (chat.regenerateText?.trim() && chat.status === 'idle') {
      const text = chat.regenerateText;
      dispatch({ type: 'CHAT_CONSUMED_REGENERATE' });
      chatService.sendMessage(text, chat.currentConversationId);
    }
  }, [chat.regenerateText, chat.status, chat.currentConversationId, chatService, dispatch]);

  const handleMcpApproval = async (
    approvalRequestId: string,
    approved: boolean,
    previousResponseId: string,
    conversationId: string
  ) => {
    dispatch({ type: 'CHAT_MCP_APPROVAL_RESOLVED', approvalRequestId, resolved: approved ? 'approved' : 'rejected' });
    try {
      await chatService.sendMcpApproval(approvalRequestId, approved, previousResponseId, conversationId);
    } catch {
      // Rollback so user can retry — clears resolved state, restoring buttons
      dispatch({ type: 'CHAT_MCP_APPROVAL_RESOLVED', approvalRequestId, resolved: undefined });
    }
  };

  const handleExportConversation = useCallback(() => {
    const md = exportAsMarkdown(chat.messages, agentName);
    downloadMarkdown(md);
  }, [chat.messages, agentName]);

  const refreshConversations = useCallback(async () => {
    dispatch({ type: 'CONVERSATIONS_LOADING' });
    try {
      const pageSize = 100;
      const cap = 500;
      let limit = pageSize;
      let result = await chatService.listConversations(limit);
      while (result.hasMore && limit < cap) {
        limit = Math.min(limit + pageSize, cap);
        result = await chatService.listConversations(limit);
      }
      dispatch({ type: 'CONVERSATIONS_SET_LIST', conversations: result.conversations, hasMore: result.hasMore });
    } catch (error) {
      console.error('Failed to load conversations:', error);
      dispatch({ type: 'CONVERSATIONS_LOADING_DONE' });
    }
  }, [chatService, dispatch]);

  useEffect(() => {
    void refreshConversations();
  }, [refreshConversations]);

  useEffect(() => {
    const id = chat.currentConversationId;
    if (chat.status !== 'idle' || !id) return;
    if (state.conversations.list.some(item => item.id === id)) return;
    if (refreshedListFor.current === id) return;
    refreshedListFor.current = id;
    void refreshConversations();
  }, [chat.currentConversationId, chat.status, state.conversations.list, refreshConversations]);

  const handleLoadMoreConversations = useCallback(async () => {
    dispatch({ type: 'CONVERSATIONS_LOADING' });
    try {
      const currentCount = state.conversations.list.length;
      const result = await chatService.listConversations(currentCount + 20);
      // Slice off items we already have and append only new ones
      const newItems = result.conversations.slice(currentCount);
      // If no new items returned (e.g., backend limit cap), stop pagination
      const hasMore = newItems.length > 0 && result.hasMore;
      dispatch({ type: 'CONVERSATIONS_SET_LIST', conversations: newItems, hasMore, append: true });
    } catch (error) {
      console.error('Failed to load more conversations:', error);
      dispatch({ type: 'CONVERSATIONS_LOADING_DONE' });
    }
  }, [state.conversations.list.length, dispatch, chatService]);

  const handleSelectConversation = useCallback(async (conversationId: string) => {
    if (conversationId === chat.currentConversationId) return;

    const generation = ++loadGeneration.current;
    setOpeningConversation(true);
    try {
      chatService.cancelStream();
      const messages = await chatService.getConversationMessages(conversationId);
      if (loadGeneration.current !== generation) return;
      dispatch({
        type: 'CHAT_LOAD_CONVERSATION',
        conversationId,
        messages: toChatItems(conversationId, messages),
      });
    } catch (error) {
      if (loadGeneration.current !== generation) return;
      console.error('Failed to load conversation:', error);
    } finally {
      if (loadGeneration.current === generation) {
        setOpeningConversation(false);
      }
    }
  }, [chat.currentConversationId, chatService, dispatch]);

  // Teams / Flow link: ?conversation=<id> opens that conversation and stays on it.
  useEffect(() => {
    const id = resolveConversationId(window.location.search, sessionStorage);
    if (!id || loadedLinkId.current === id) return;

    const generation = ++loadGeneration.current;
    setOpeningConversation(true);
    writeConversationIdToUrl(id);

    let cancelled = false;
    (async () => {
      try {
        const messages = await chatService.getConversationMessages(id);
        if (cancelled || loadGeneration.current !== generation) return;
        loadedLinkId.current = id;
        dispatch({
          type: 'CHAT_LOAD_CONVERSATION',
          conversationId: id,
          messages: toChatItems(id, messages),
        });
        clearPendingConversationId(sessionStorage);
      } catch (error) {
        if (cancelled || loadGeneration.current !== generation) return;
        loadedLinkId.current = id;
        console.error('Failed to load linked conversation:', error);
        dispatch({ type: 'CHAT_LOAD_CONVERSATION', conversationId: id, messages: [] });
        dispatch({
          type: 'CHAT_ERROR',
          error: {
            code: 'API',
            message: `Couldn't load conversation ${id}. You can still send a message and it will continue in this conversation.`,
            recoverable: true,
            originalError: error instanceof Error ? error : undefined,
          },
        });
        clearPendingConversationId(sessionStorage);
      } finally {
        if (!cancelled && loadGeneration.current === generation) {
          setOpeningConversation(false);
        }
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [chatService, dispatch]);

  // Keep the address bar on the conversation that replies are sent to.
  useEffect(() => {
    if (chat.currentConversationId) {
      writeConversationIdToUrl(chat.currentConversationId);
    }
  }, [chat.currentConversationId]);

  const handleDeleteConversation = useCallback(async (conversationId: string) => {
    // Remove from UI immediately (optimistic)
    dispatch({ type: 'CONVERSATIONS_REMOVE', conversationId });
    if (chat.currentConversationId === conversationId) {
      loadGeneration.current += 1;
      setOpeningConversation(false);
      clearPendingConversationId(sessionStorage);
      writeConversationIdToUrl(null);
      chatService.clearChat();
    }
    // Attempt server-side delete (may not be supported yet)
    try {
      await chatService.deleteConversation(conversationId);
    } catch (error) {
      // 501 = SDK doesn't support delete yet — item is hidden locally only
      console.warn('Server-side conversation delete not available:', error);
    }
  }, [chatService, dispatch, chat.currentConversationId]);

  return (
    <div className={styles.content}>
      <header className={styles.header}>
        <div className={styles.headerBrand}>
          <img src={LOGO_PATH} className={styles.headerLogo} alt="" />
          <h1 className={styles.headerTitle}>{agentName}</h1>
        </div>
        <ThemeModeButton />
      </header>
      <div className={styles.mainContent}>
        <ConversationSidebar
          conversations={state.conversations.list}
          isLoading={state.conversations.isLoading}
          hasMore={state.conversations.hasMore}
          currentConversationId={chat.currentConversationId}
          onSelectConversation={handleSelectConversation}
          onNewChat={handleNewChat}
          onDeleteConversation={handleDeleteConversation}
          onLoadMore={handleLoadMoreConversations}
        />
        <div className={styles.chatColumn}>
        <ChatInterface 
          messages={chat.messages}
          status={chat.status}
          error={chat.error}
          streamingMessageId={chat.streamingMessageId}
          recoveredInput={chat.recoveredInput}
          recoveredAttachments={chat.recoveredAttachments}
          onSendMessage={handleSendMessage}
          onClearError={handleClearError}
          onRecoveredInputConsumed={handleRecoveredInputConsumed}
          onOpenSettings={() => setIsSettingsOpen(true)}
          onNewChat={handleNewChat}
          onCancelStream={handleCancelStream}
          onMcpApproval={handleMcpApproval}
          onExportConversation={handleExportConversation}
          onRegenerate={handleRegenerate}
          onEditMessage={handleEditMessage}
          onCancelEdit={handleCancelEdit}
          isEditing={!!chat.editSnapshot}
          onFeedback={handleFeedback}
          onDownloadFile={handleDownloadFile}
          conversationId={chat.currentConversationId}
          pendingMessages={chat.pendingMessages}
          onDequeueMessage={handleDequeueMessage}
          hasMessages={chat.messages.length > 0}
          disabled={openingConversation}
          historyLoading={openingConversation}
          agentName={agentName}
          agentDescription={agentDescription}
          agentLogo={agentLogo}
          starterPrompts={starterPrompts}
        />
        </div>
      </div>
      
      <SettingsPanel
        isOpen={isSettingsOpen}
        onOpenChange={setIsSettingsOpen}
        chatService={chatService}
      />
    </div>
  );
};
