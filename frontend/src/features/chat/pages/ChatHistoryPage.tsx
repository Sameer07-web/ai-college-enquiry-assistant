import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Bot, Trash2 } from 'lucide-react';
import { useState } from 'react';
import { Link } from 'react-router';
import { EmptyState } from '@/components/feedback/EmptyState';
import { ErrorState } from '@/components/feedback/ErrorState';
import { LoadingIndicator } from '@/components/feedback/LoadingIndicator';
import { PageHeader } from '@/components/shared/PageHeader';
import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { buttonVariants } from '@/components/ui/buttonVariants';
import { Card } from '@/components/ui/Card';
import {
  deleteConversation,
  fetchChatHistory,
  fetchConversationDetail,
} from '@/services/api/chatApi';

export function ChatHistoryPage() {
  const queryClient = useQueryClient();
  const [selectedId, setSelectedId] = useState<string | null>(null);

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
    onSuccess: async (_data, deletedId) => {
      if (selectedId === deletedId) {
        setSelectedId(null);
      }
      await queryClient.invalidateQueries({ queryKey: ['chat', 'history'] });
    },
  });

  if (listQuery.isLoading) {
    return <LoadingIndicator variant="panel" label="Loading AI conversation history..." />;
  }

  if (listQuery.isError || !listQuery.data) {
    return (
      <ErrorState
        title="Could not load chat history"
        message="Unable to fetch your past AI conversations."
        onRetry={() => {
          void listQuery.refetch();
        }}
      />
    );
  }

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Student Portal"
        title="AI Conversation History"
        description="Review or delete your past AI assistant Q&A threads."
        actions={
          <Link to="/chat" className={buttonVariants({ variant: 'primary', size: 'md' })}>
            <Bot className="h-4 w-4" aria-hidden="true" />
            <span>Open AI Assistant</span>
          </Link>
        }
      />

      {deleteMutation.isError && (
        <div
          role="alert"
          className="rounded-xl border border-red-200 bg-red-50 px-4 py-2.5 text-sm text-red-700"
        >
          {deleteMutation.error instanceof Error
            ? deleteMutation.error.message
            : 'Unable to delete conversation.'}
        </div>
      )}

      {listQuery.data.length === 0 ? (
        <EmptyState
          title="No AI conversations yet"
          description="Ask a question in the AI Assistant to start your first conversation."
          action={
            <Link to="/chat" className={buttonVariants({ variant: 'primary', size: 'md' })}>
              Start New Chat
            </Link>
          }
        />
      ) : (
        <div className="grid gap-6 lg:grid-cols-12">
          <div className="space-y-3 lg:col-span-5">
            {listQuery.data.map((conv) => {
              const isSelected = selectedId === conv.conversationId;
              return (
                <Card
                  key={conv.conversationId}
                  className={`p-4 transition-colors ${
                    isSelected
                      ? 'border-primary bg-primary-tint/30 ring-2 ring-primary/15'
                      : 'hover:border-primary-tint-border'
                  }`}
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <p className="truncate text-sm font-semibold text-foreground">{conv.title}</p>
                      <p className="text-xs text-muted-foreground">
                        {conv.collegeName} · {conv.messageCount} message(s)
                      </p>
                    </div>
                    <div className="flex shrink-0 items-center gap-2">
                      <Button
                        size="sm"
                        variant={isSelected ? 'secondary' : 'outline'}
                        onClick={() => {
                          setSelectedId(conv.conversationId);
                        }}
                      >
                        Open
                      </Button>
                      <Button
                        size="sm"
                        variant="outline"
                        aria-label={`Delete conversation ${conv.title}`}
                        onClick={() => {
                          deleteMutation.mutate(conv.conversationId);
                        }}
                        disabled={deleteMutation.isPending}
                      >
                        <Trash2 className="h-3.5 w-3.5 text-destructive" aria-hidden="true" />
                      </Button>
                    </div>
                  </div>
                </Card>
              );
            })}
          </div>

          <Card className="p-6 lg:col-span-7">
            {!selectedId ? (
              <EmptyState
                title="Select a conversation"
                description="Choose a conversation on the left to inspect questions, answers, and sources."
              />
            ) : detailQuery.isLoading ? (
              <LoadingIndicator variant="panel" label="Loading messages..." />
            ) : detailQuery.isError || !detailQuery.data ? (
              <ErrorState
                title="Could not load conversation"
                message="Unable to retrieve conversation messages."
                onRetry={() => {
                  void detailQuery.refetch();
                }}
              />
            ) : (
              <div className="space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border pb-3">
                  <div className="min-w-0">
                    <h2 className="text-base font-semibold text-foreground">
                      {detailQuery.data.collegeName}: {detailQuery.data.title}
                    </h2>
                    <p className="font-mono text-xs text-muted-foreground">
                      {detailQuery.data.collegeId}
                    </p>
                  </div>
                  <div className="flex items-center gap-2">
                    <Badge variant="primary" size="sm">
                      {detailQuery.data.messages.length} Turn(s)
                    </Badge>
                    <Link
                      to={`/chat?conversationId=${encodeURIComponent(detailQuery.data.conversationId)}&collegeSlug=${encodeURIComponent(detailQuery.data.collegeId)}`}
                      className={buttonVariants({ variant: 'secondary', size: 'sm' })}
                    >
                      Continue Chat
                    </Link>
                  </div>
                </div>
                {detailQuery.data.messages.map((m) => (
                  <div
                    key={m.messageId}
                    className="space-y-2.5 rounded-xl border border-border bg-surface-subtle p-4 text-sm"
                  >
                    <p className="font-semibold text-foreground">Q: {m.question}</p>
                    <p className="leading-relaxed text-muted-foreground">A: {m.answer}</p>
                    {m.citations.length > 0 && (
                      <p className="rounded-lg border border-primary-tint-border bg-primary-tint/55 px-2.5 py-1.5 text-xs font-medium text-primary-strong">
                        Sources:{' '}
                        {m.citations
                          .map((c) => `${c.documentName} p.${String(c.pageNumber)}`)
                          .join(', ')}
                      </p>
                    )}
                  </div>
                ))}
              </div>
            )}
          </Card>
        </div>
      )}
    </div>
  );
}
