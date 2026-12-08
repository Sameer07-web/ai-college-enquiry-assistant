import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { ArrowLeft, BookOpen, Bot, ChevronDown, ChevronUp, FileText, Trash2 } from 'lucide-react';
import { useState } from 'react';
import { Link } from 'react-router';
import { EmptyState } from '@/components/feedback/EmptyState';
import { ErrorState } from '@/components/feedback/ErrorState';
import { LoadingIndicator } from '@/components/feedback/LoadingIndicator';
import { Badge } from '@/components/ui/Badge';
import { Card } from '@/components/ui/Card';
import { formatCountLabel, formatProfileDate } from '@/features/colleges/collegeDisplay';
import { normalizeApiError } from '@/services/api/apiErrors';
import {
  deleteConversation,
  fetchChatHistory,
  fetchConversationDetail,
} from '@/services/api/chatApi';
import { cn } from '@/utils/cn';

export function ChatHistoryPage() {
  const queryClient = useQueryClient();
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [pendingDeleteId, setPendingDeleteId] = useState<string | null>(null);
  const [expandedExcerpts, setExpandedExcerpts] = useState<Record<string, boolean>>({});
  const [statusFeedback, setStatusFeedback] = useState<string | null>(null);

  const listQuery = useQuery({
    queryKey: ['chat', 'history'],
    queryFn: fetchChatHistory,
  });

  const detailQuery = useQuery({
    queryKey: ['chat', 'history-detail', selectedId],
    queryFn: () => {
      if (!selectedId) {
        return Promise.reject(new Error('No conversation selected'));
      }
      return fetchConversationDetail(selectedId);
    },
    enabled: selectedId !== null,
  });

  const deleteMutation = useMutation({
    mutationFn: deleteConversation,
    onMutate: (id) => {
      setStatusFeedback(null);
      setPendingDeleteId(id);
    },
    onSuccess: async (_data, deletedId) => {
      setConfirmDeleteId(null);
      if (selectedId === deletedId) {
        setSelectedId(null);
      }
      setStatusFeedback('Conversation removed.');
      await queryClient.invalidateQueries({ queryKey: ['chat', 'history'] });
    },
    onSettled: () => {
      setPendingDeleteId(null);
    },
  });

  if (listQuery.isLoading) {
    return <LoadingIndicator variant="panel" label="Loading AI conversation history..." />;
  }

  if (listQuery.isError || !listQuery.data) {
    return (
      <ErrorState
        title="Could not load chat history"
        message={
          listQuery.error
            ? normalizeApiError(listQuery.error).message
            : 'Unable to fetch your past AI conversations.'
        }
        onRetry={() => {
          void listQuery.refetch();
        }}
      />
    );
  }

  const toggleExcerpt = (chunkKey: string) => {
    setExpandedExcerpts((prev) => ({ ...prev, [chunkKey]: !prev[chunkKey] }));
  };

  return (
    <div className="space-y-6">
      <header className="flex flex-col justify-between gap-4 border-b border-border pb-5 sm:flex-row sm:items-end">
        <div className="space-y-1.5">
          <p className="font-mono text-xs text-muted-foreground">Student Workspace</p>
          <h1 className="text-2xl font-semibold tracking-[-0.02em] text-foreground sm:text-3xl">
            AI Conversation History
          </h1>
          <p className="text-sm text-muted-foreground">
            Review past AI assistant Q&amp;A threads, inspect cited documents, or resume a
            conversation.
          </p>
        </div>

        <Link
          to="/chat"
          className="inline-flex min-h-10 shrink-0 items-center justify-center gap-2 rounded-[10px] bg-primary px-4 text-sm font-medium text-white transition-colors hover:bg-primary-hover focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
        >
          <Bot className="h-4 w-4 shrink-0" strokeWidth={1.5} aria-hidden="true" />
          <span>Open AI Assistant</span>
        </Link>
      </header>

      {statusFeedback && (
        <div
          role="status"
          aria-live="polite"
          className="rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-2.5 text-sm text-emerald-900"
        >
          {statusFeedback}
        </div>
      )}

      {deleteMutation.isError && (
        <div
          role="alert"
          className="rounded-xl border border-red-200 bg-red-50 px-4 py-2.5 text-sm text-red-800"
        >
          {normalizeApiError(deleteMutation.error).message}
        </div>
      )}

      {listQuery.data.length === 0 ? (
        <EmptyState
          title="No AI conversations yet"
          description="Ask a question in the AI Assistant to start your first conversation."
          action={
            <Link
              to="/chat"
              className="inline-flex min-h-10 items-center gap-2 rounded-[10px] bg-primary px-4 text-sm font-medium text-white transition-colors hover:bg-primary-hover focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
            >
              Start New Chat
            </Link>
          }
        />
      ) : (
        <div className="grid gap-6 lg:grid-cols-12">
          {/* Conversation List (hidden on mobile when detail thread is open) */}
          <div className={cn('space-y-3 lg:col-span-5', selectedId && 'hidden lg:block')}>
            {listQuery.data.map((conv) => {
              const isSelected = selectedId === conv.conversationId;
              const isConfirming = confirmDeleteId === conv.conversationId;
              const isDeletingThis = pendingDeleteId === conv.conversationId;

              return (
                <Card
                  key={conv.conversationId}
                  className={cn(
                    'border-border p-4 shadow-card transition-colors',
                    isSelected
                      ? 'border-primary/35 bg-surface-subtle ring-1 ring-primary/15'
                      : 'hover:border-border-strong',
                  )}
                >
                  <div className="space-y-3">
                    <div className="min-w-0 space-y-1">
                      <p className="wrap-break-word text-sm font-semibold text-foreground">
                        {conv.title}
                      </p>
                      <p className="text-xs text-muted-foreground">
                        {conv.collegeName} ·{' '}
                        <span className="font-mono">
                          {formatCountLabel(conv.messageCount, 'message')}
                        </span>{' '}
                        · {formatProfileDate(conv.updatedAt)}
                      </p>
                    </div>

                    {isConfirming ? (
                      <div
                        role="alertdialog"
                        aria-label={`Confirm deleting ${conv.title}`}
                        className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-red-200 bg-red-50/70 px-3 py-2 text-xs text-red-900"
                      >
                        <span className="font-medium">Delete this conversation?</span>
                        <div className="flex items-center gap-2">
                          <button
                            type="button"
                            disabled={isDeletingThis}
                            onClick={() => {
                              deleteMutation.mutate(conv.conversationId);
                            }}
                            className="inline-flex min-h-10 cursor-pointer items-center rounded-[10px] bg-destructive px-3 text-xs font-medium text-white transition-colors hover:bg-red-800 disabled:opacity-50"
                          >
                            {isDeletingThis ? 'Deleting...' : 'Confirm Delete'}
                          </button>
                          <button
                            type="button"
                            disabled={isDeletingThis}
                            onClick={() => {
                              setConfirmDeleteId(null);
                            }}
                            className="inline-flex min-h-10 cursor-pointer items-center rounded-[10px] border border-border bg-white px-3 text-xs font-medium text-foreground hover:bg-surface-subtle"
                          >
                            Cancel
                          </button>
                        </div>
                      </div>
                    ) : (
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <button
                          type="button"
                          aria-pressed={isSelected}
                          onClick={() => {
                            setSelectedId(conv.conversationId);
                          }}
                          className={cn(
                            'inline-flex min-h-10 cursor-pointer items-center rounded-[10px] border px-3.5 text-xs font-medium transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary',
                            isSelected
                              ? 'border-primary/25 bg-primary-tint text-primary-strong'
                              : 'border-border bg-white text-foreground hover:bg-surface-subtle',
                          )}
                        >
                          Open
                        </button>
                        <button
                          type="button"
                          aria-label={`Delete conversation ${conv.title}`}
                          onClick={() => {
                            setConfirmDeleteId(conv.conversationId);
                          }}
                          disabled={isDeletingThis}
                          className="inline-flex min-h-10 cursor-pointer items-center gap-1.5 rounded-[10px] border border-border bg-white px-3 text-xs font-medium text-muted-foreground transition-colors hover:border-red-200 hover:bg-red-50 hover:text-destructive focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
                        >
                          <Trash2 className="h-4 w-4 text-destructive" aria-hidden="true" />
                          <span>Delete</span>
                        </button>
                      </div>
                    )}
                  </div>
                </Card>
              );
            })}
          </div>

          {/* Detail Conversation Pane */}
          <div className={cn('min-w-0 lg:col-span-7', !selectedId && 'hidden lg:block')}>
            <Card className="border-border p-5 shadow-card sm:p-6">
              {selectedId && (
                <div className="mb-4 lg:hidden">
                  <button
                    type="button"
                    onClick={() => {
                      setSelectedId(null);
                    }}
                    className="inline-flex min-h-10 cursor-pointer items-center gap-1.5 rounded-[10px] border border-border bg-surface-subtle px-3.5 text-xs font-medium text-foreground hover:bg-secondary"
                  >
                    <ArrowLeft className="h-4 w-4 shrink-0" strokeWidth={1.5} aria-hidden="true" />
                    <span>Back to Conversations</span>
                  </button>
                </div>
              )}

              {!selectedId ? (
                <EmptyState
                  title="Select a conversation"
                  description="Choose a conversation on the left to inspect questions, answers, and cited sources."
                />
              ) : detailQuery.isLoading ? (
                <LoadingIndicator variant="panel" label="Loading messages..." />
              ) : detailQuery.isError || !detailQuery.data ? (
                <ErrorState
                  title="Could not load conversation"
                  message={
                    detailQuery.error
                      ? normalizeApiError(detailQuery.error).message
                      : 'Unable to retrieve conversation messages.'
                  }
                  onRetry={() => {
                    void detailQuery.refetch();
                  }}
                />
              ) : (
                <div className="space-y-4">
                  <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border pb-3">
                    <div className="min-w-0 space-y-0.5">
                      <h2 className="text-base font-semibold text-foreground">
                        {detailQuery.data.collegeName}: {detailQuery.data.title}
                      </h2>
                      <p className="font-mono text-xs text-muted-foreground">
                        ID: {detailQuery.data.collegeId}
                      </p>
                    </div>
                    <div className="flex flex-wrap items-center gap-2">
                      <Badge variant="primary" size="sm">
                        {formatCountLabel(detailQuery.data.messages.length, 'turn')}
                      </Badge>
                      <Link
                        to={`/chat?conversationId=${encodeURIComponent(detailQuery.data.conversationId)}&collegeSlug=${encodeURIComponent(detailQuery.data.collegeId)}`}
                        className="inline-flex min-h-10 items-center rounded-[10px] border border-primary/20 bg-primary-tint px-3.5 text-xs font-medium text-primary-strong transition-colors hover:bg-primary-tint-border"
                      >
                        Continue Chat
                      </Link>
                    </div>
                  </div>

                  {detailQuery.data.messages.map((m) => (
                    <div
                      key={m.messageId}
                      className="space-y-3 rounded-xl border border-border bg-surface-subtle p-4 text-sm"
                    >
                      <div>
                        <p className="font-mono text-xs text-muted-foreground">Question</p>
                        <p className="mt-1 font-semibold text-foreground">{m.question}</p>
                      </div>
                      <div>
                        <p className="font-mono text-xs text-muted-foreground">Answer</p>
                        <p className="mt-1 leading-relaxed text-muted-foreground">{m.answer}</p>
                      </div>
                      {m.citations.length > 0 && (
                        <div className="space-y-2 rounded-xl border border-primary/15 bg-white p-3">
                          <p className="flex items-center gap-1.5 text-xs font-semibold text-primary-strong">
                            <BookOpen
                              className="h-3.5 w-3.5 text-primary"
                              strokeWidth={1.5}
                              aria-hidden="true"
                            />
                            <span>
                              Sources ({formatCountLabel(m.citations.length, 'citation')})
                            </span>
                          </p>
                          <ul className="space-y-2 text-xs">
                            {m.citations.map((c, idx) => {
                              const chunkKey = `${m.messageId}:${c.chunkId}:${String(idx)}`;
                              const isExpanded = Boolean(expandedExcerpts[chunkKey]);
                              return (
                                <li
                                  key={chunkKey}
                                  className="rounded-lg border border-border bg-surface-subtle px-3 py-2"
                                >
                                  <div className="flex flex-wrap items-center justify-between gap-2">
                                    <span className="inline-flex items-center gap-1.5 font-medium text-foreground">
                                      <FileText
                                        className="h-3.5 w-3.5 shrink-0 text-primary"
                                        strokeWidth={1.5}
                                        aria-hidden="true"
                                      />
                                      <span>
                                        {c.documentName} · Page {c.pageNumber}
                                      </span>
                                    </span>
                                    {c.excerpt && (
                                      <button
                                        type="button"
                                        aria-expanded={isExpanded}
                                        onClick={() => {
                                          toggleExcerpt(chunkKey);
                                        }}
                                        className="inline-flex min-h-10 cursor-pointer items-center gap-1 text-xs font-medium text-primary hover:underline"
                                      >
                                        <span>{isExpanded ? 'Hide excerpt' : 'Show excerpt'}</span>
                                        {isExpanded ? (
                                          <ChevronUp className="h-3.5 w-3.5" aria-hidden="true" />
                                        ) : (
                                          <ChevronDown className="h-3.5 w-3.5" aria-hidden="true" />
                                        )}
                                      </button>
                                    )}
                                  </div>
                                  {isExpanded && c.excerpt && (
                                    <p className="mt-2 border-t border-border pt-2 leading-relaxed text-muted-foreground">
                                      {c.excerpt}
                                    </p>
                                  )}
                                </li>
                              );
                            })}
                          </ul>
                        </div>
                      )}
                    </div>
                  ))}
                </div>
              )}
            </Card>
          </div>
        </div>
      )}
    </div>
  );
}
