import { useMutation, useQuery } from '@tanstack/react-query';
import {
  BookOpen,
  Building2,
  FileText,
  History,
  Paperclip,
  Send,
  Sparkles,
  ThumbsDown,
  ThumbsUp,
  User,
} from 'lucide-react';
import { useState, type SubmitEvent } from 'react';
import { Link, useSearchParams } from 'react-router';
import { EmptyState } from '@/components/feedback/EmptyState';
import { LoadingIndicator } from '@/components/feedback/LoadingIndicator';
import { PageHeader } from '@/components/shared/PageHeader';
import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { buttonVariants } from '@/components/ui/buttonVariants';
import { Card } from '@/components/ui/Card';
import { Input } from '@/components/ui/Input';
import { Select } from '@/components/ui/Select';
import {
  getActiveMemberships,
  resolvePrimaryAdminMembership,
} from '@/features/auth/membershipUtils';
import { useAuth } from '@/features/auth/useAuth';
import {
  type ChatQueryResponse,
  type CitationItem,
  fetchCollegeChatProfile,
  fetchConversationDetail,
  queryAiChat,
  submitChatFeedback,
} from '@/services/api/chatApi';
import { fetchActiveColleges } from '@/services/api/studentApi';

interface RenderedTurn {
  messageId: string;
  collegeId: string;
  collegeName: string;
  question: string;
  answer: string;
  abstained: boolean;
  citations: CitationItem[];
  suggestedFollowUps: string[];
  initialFeedback?: boolean | null;
}

export function KnowledgeChatPage({ adminScoped = false }: { adminScoped?: boolean }) {
  const { user } = useAuth();
  const [searchParams] = useSearchParams();
  const initialConversationId = searchParams.get('conversationId') ?? undefined;
  const initialCollegeParam = searchParams.get('collegeSlug') ?? '';

  const activeMemberships = getActiveMemberships(user);
  const isMemberScoped = activeMemberships.length > 0;
  const primaryAdmin = adminScoped ? resolvePrimaryAdminMembership(user) : undefined;
  const isCollegeAdmin = primaryAdmin?.role === 'COLLEGE_ADMIN';

  const [selectedCollegeSlug, setSelectedCollegeSlug] = useState(
    initialCollegeParam || primaryAdmin?.collegeId || '',
  );
  const [question, setQuestion] = useState('');
  const [activeConversationId, setActiveConversationId] = useState<string | undefined>(
    initialConversationId,
  );
  const [turns, setTurns] = useState<RenderedTurn[]>([]);
  const [feedbackMap, setFeedbackMap] = useState<Record<string, boolean>>({});
  const [validationError, setValidationError] = useState<string | null>(null);

  const activeCollegesQuery = useQuery({
    queryKey: ['colleges', 'active'],
    queryFn: fetchActiveColleges,
    enabled: !isMemberScoped,
  });

  const historyResumeQuery = useQuery({
    queryKey: ['chat', 'history-detail', initialConversationId],
    queryFn: () => {
      if (!initialConversationId) {
        return Promise.reject(new Error('No conversation ID'));
      }
      return fetchConversationDetail(initialConversationId);
    },
    enabled: Boolean(initialConversationId),
  });

  const availableColleges = isMemberScoped
    ? activeMemberships.map((m) => ({
        collegeId: m.collegeId,
        name: m.collegeName,
        status: 'ACTIVE',
      }))
    : (activeCollegesQuery.data ?? []);

  const resumedCollegeId = historyResumeQuery.data?.collegeId ?? '';
  const effectiveCollegeSlug =
    resumedCollegeId ||
    selectedCollegeSlug ||
    availableColleges[0]?.collegeId ||
    initialCollegeParam;

  const currentCollegeName =
    availableColleges.find((c) => c.collegeId === effectiveCollegeSlug)?.name ??
    historyResumeQuery.data?.collegeName ??
    effectiveCollegeSlug;

  const profileQuery = useQuery({
    queryKey: ['chat', 'profile', effectiveCollegeSlug],
    queryFn: () => fetchCollegeChatProfile(effectiveCollegeSlug),
    enabled: Boolean(effectiveCollegeSlug),
    retry: false,
  });

  const configuredAssistantName = profileQuery.data?.assistantName;
  const welcomeMessage =
    profileQuery.data?.welcomeMessage ??
    'Ask about admissions, hostel fees, scholarships, or courses documented by the selected college.';
  const abstentionNotice =
    profileQuery.data?.abstentionFallbackNotice ?? 'Want an official staff response instead?';

  const askMutation = useMutation({
    mutationFn: (q: string) =>
      queryAiChat({
        question: q,
        conversationId: activeConversationId,
        collegeSlug: effectiveCollegeSlug || undefined,
      }),
    onSuccess: (res: ChatQueryResponse) => {
      setActiveConversationId(res.conversationId);
      setTurns((prev) => [
        ...prev,
        {
          messageId: res.messageId,
          collegeId: res.collegeId,
          collegeName: res.collegeName,
          question: res.question,
          answer: res.answer,
          abstained: res.abstained,
          citations: res.citations,
          suggestedFollowUps: res.suggestedFollowUps,
        },
      ]);
      setQuestion('');
      setValidationError(null);
    },
  });

  const feedbackMutation = useMutation({
    mutationFn: ({ messageId, helpful }: { messageId: string; helpful: boolean }) =>
      submitChatFeedback(messageId, helpful),
    onSuccess: (_data, vars) => {
      setFeedbackMap((prev) => ({ ...prev, [vars.messageId]: vars.helpful }));
    },
  });

  const hydratedTurns: RenderedTurn[] =
    historyResumeQuery.data?.messages.map((m) => ({
      messageId: m.messageId,
      collegeId: historyResumeQuery.data.collegeId,
      collegeName: historyResumeQuery.data.collegeName,
      question: m.question,
      answer: m.answer,
      abstained: m.abstained,
      citations: m.citations,
      suggestedFollowUps: [],
      initialFeedback: m.helpfulFeedback,
    })) ?? [];

  const renderedTurns = [...hydratedTurns, ...turns].filter(
    (turn, index, arr) => arr.findIndex((t) => t.messageId === turn.messageId) === index,
  );

  const submitQuestion = (raw: string) => {
    const trimmed = raw.trim();
    if (!isMemberScoped && !effectiveCollegeSlug) {
      setValidationError('Please select an active college before asking a question.');
      return;
    }
    if (trimmed.length < 2 || trimmed.length > 500) {
      setValidationError('Question must be between 2 and 500 characters.');
      return;
    }
    setValidationError(null);
    askMutation.mutate(trimmed);
  };

  const handleSubmit = (e: SubmitEvent<HTMLFormElement>) => {
    e.preventDefault();
    submitQuestion(question);
  };

  const errorMessage =
    validationError ||
    (askMutation.error instanceof Error ? askMutation.error.message : null) ||
    (feedbackMutation.error instanceof Error ? feedbackMutation.error.message : null);

  return (
    <div className="mx-auto max-w-4xl space-y-6">
      <PageHeader
        eyebrow="Knowledge Assistant"
        badge={
          currentCollegeName ? (
            <Badge variant="primary" size="sm">
              {currentCollegeName}
            </Badge>
          ) : undefined
        }
        title="AI Assistant"
        description="Ask anything about colleges, admissions, courses, fees, eligibility, and hostels — answered from verified PDFs."
        actions={
          <div className="flex flex-wrap items-center gap-2">
            {!adminScoped && (
              <>
                <Link to="/colleges" className={buttonVariants({ variant: 'ghost', size: 'md' })}>
                  <Building2 className="h-4 w-4" aria-hidden="true" />
                  <span>Colleges</span>
                </Link>
                <Link
                  to="/student/chat-history"
                  className={buttonVariants({ variant: 'outline', size: 'md' })}
                >
                  <History className="h-4 w-4" aria-hidden="true" />
                  <span>Chat History</span>
                </Link>
              </>
            )}
            {adminScoped && isCollegeAdmin && (
              <>
                <Link
                  to="/admin/documents"
                  className={buttonVariants({ variant: 'outline', size: 'sm' })}
                >
                  <BookOpen className="h-4 w-4" aria-hidden="true" />
                  <span>Knowledge Base</span>
                </Link>
                <Link
                  to="/admin/settings"
                  className={buttonVariants({ variant: 'secondary', size: 'sm' })}
                >
                  <span>Configure AI</span>
                </Link>
              </>
            )}
          </div>
        }
      />

      <Card className="p-5 sm:p-6">
        <div className="mb-5 flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-primary-tint-border bg-primary-tint/35 px-4 py-3">
          <div className="flex items-center gap-2 text-xs">
            <Building2 className="h-4 w-4 shrink-0 text-primary" aria-hidden="true" />
            <span className="font-semibold text-foreground">College Context:</span>
            <span className="text-muted-foreground">
              {currentCollegeName || 'Choose an active college'}
            </span>
          </div>

          {(availableColleges.length > 1 || (!isMemberScoped && availableColleges.length > 0)) && (
            <div className="w-full sm:w-64">
              <Select
                aria-label="Target college"
                size="sm"
                value={effectiveCollegeSlug}
                disabled={Boolean(activeConversationId && turns.length > 0)}
                onChange={(e) => {
                  setSelectedCollegeSlug(e.target.value);
                  setActiveConversationId(undefined);
                  setTurns([]);
                  setValidationError(null);
                }}
              >
                {availableColleges.map((c) => (
                  <option key={c.collegeId} value={c.collegeId}>
                    {c.name}
                  </option>
                ))}
              </Select>
            </div>
          )}
        </div>

        {historyResumeQuery.isLoading ? (
          <LoadingIndicator variant="panel" label="Loading previous conversation..." />
        ) : renderedTurns.length === 0 ? (
          <EmptyState
            icon={<Sparkles className="h-5 w-5" aria-hidden="true" />}
            title={
              configuredAssistantName
                ? `Start chatting with ${configuredAssistantName}`
                : 'Start a conversation'
            }
            description={welcomeMessage}
          />
        ) : (
          <div className="space-y-6">
            {renderedTurns.map((turn) => {
              const currentVote = feedbackMap[turn.messageId] ?? turn.initialFeedback ?? null;
              return (
                <div
                  key={turn.messageId}
                  className="space-y-3 border-b border-border pb-5 last:border-0"
                >
                  <div className="ml-auto flex max-w-2xl items-start justify-end gap-2.5">
                    <div className="rounded-2xl rounded-tr-sm border border-primary-tint-border bg-primary-tint/85 px-4 py-3 text-sm text-foreground shadow-2xs">
                      <span className="sr-only">You: </span>
                      {turn.question}
                    </div>
                    <span
                      aria-hidden="true"
                      className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full border border-primary-tint-border bg-surface text-primary shadow-2xs"
                    >
                      <User className="h-4 w-4" />
                    </span>
                  </div>

                  <div className="space-y-3 rounded-2xl border border-border bg-surface p-4 shadow-2xs">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="inline-flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wide text-primary">
                        <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
                        {configuredAssistantName ?? `${turn.collegeName} Assistant`}
                      </span>
                      <Badge variant={turn.abstained ? 'neutral' : 'success'}>
                        {turn.abstained
                          ? 'No Verified Match'
                          : `${String(turn.citations.length)} Citation(s)`}
                      </Badge>
                    </div>

                    <p className="text-sm leading-relaxed text-foreground">{turn.answer}</p>

                    {turn.citations.length > 0 && (
                      <div className="space-y-2 rounded-xl border border-primary-tint-border bg-primary-tint/35 p-3.5">
                        <p className="flex items-center gap-1.5 text-xs font-semibold text-primary-strong">
                          <BookOpen className="h-3.5 w-3.5 text-primary" aria-hidden="true" />
                          Sources ({turn.citations.length})
                        </p>
                        <ul className="space-y-1.5 text-xs text-muted-foreground">
                          {turn.citations.map((c, idx) => (
                            <li
                              key={c.chunkId}
                              className="rounded-xl border border-border/80 bg-surface px-3 py-2"
                            >
                              <div className="flex flex-wrap items-center gap-1.5 text-foreground">
                                <FileText
                                  className="h-3.5 w-3.5 shrink-0 text-primary"
                                  aria-hidden="true"
                                />
                                <strong>
                                  [{idx + 1}] {c.documentName} (Page {c.pageNumber}):
                                </strong>
                              </div>
                              <p className="mt-1 leading-relaxed text-muted-foreground">
                                {c.excerpt}
                              </p>
                            </li>
                          ))}
                        </ul>
                      </div>
                    )}

                    {turn.abstained && (
                      <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-amber-200 bg-amber-50 px-3.5 py-2.5 text-xs text-amber-900">
                        <span>{abstentionNotice}</span>
                        <Link
                          to={
                            effectiveCollegeSlug
                              ? `/enquiries/new?collegeSlug=${encodeURIComponent(effectiveCollegeSlug)}`
                              : '/enquiries/new'
                          }
                          className="font-semibold text-primary hover:underline"
                        >
                          Escalate to Formal Enquiry
                        </Link>
                      </div>
                    )}

                    <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                      <div className="flex flex-wrap gap-1.5">
                        {turn.suggestedFollowUps.map((f, i) => (
                          <button
                            key={i}
                            type="button"
                            onClick={() => {
                              submitQuestion(f);
                            }}
                            className="rounded-full border border-border bg-surface-subtle px-3 py-1 text-[11px] font-medium text-muted-foreground transition-colors hover:border-primary-tint-border hover:bg-primary-tint/55 hover:text-primary-strong"
                          >
                            {f}
                          </button>
                        ))}
                      </div>

                      <div className="flex items-center gap-1.5">
                        <Button
                          size="sm"
                          variant={currentVote === true ? 'primary' : 'outline'}
                          aria-label="Helpful answer"
                          onClick={() => {
                            feedbackMutation.mutate({ messageId: turn.messageId, helpful: true });
                          }}
                        >
                          <ThumbsUp className="h-3.5 w-3.5" aria-hidden="true" />
                        </Button>
                        <Button
                          size="sm"
                          variant={currentVote === false ? 'primary' : 'outline'}
                          aria-label="Unhelpful answer"
                          onClick={() => {
                            feedbackMutation.mutate({ messageId: turn.messageId, helpful: false });
                          }}
                        >
                          <ThumbsDown className="h-3.5 w-3.5" aria-hidden="true" />
                        </Button>
                      </div>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )}

        <form onSubmit={handleSubmit} className="mt-6 space-y-3 border-t border-border pt-4">
          {errorMessage && (
            <div
              role="alert"
              className="rounded-xl border border-red-200 bg-red-50 px-3.5 py-2.5 text-xs text-red-700"
            >
              {errorMessage}
            </div>
          )}

          <div className="flex items-center gap-2 rounded-2xl border border-border bg-surface-subtle p-1.5 shadow-2xs">
            <Link
              to={
                adminScoped && isCollegeAdmin
                  ? '/admin/documents'
                  : effectiveCollegeSlug
                    ? `/colleges/${encodeURIComponent(effectiveCollegeSlug)}`
                    : '/colleges'
              }
              title={
                adminScoped && isCollegeAdmin
                  ? 'Manage Knowledge Base PDFs'
                  : 'View College Knowledge Base'
              }
              aria-label={
                adminScoped && isCollegeAdmin
                  ? 'Manage Knowledge Base PDFs'
                  : 'View College Knowledge Base'
              }
              className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl text-muted-foreground transition-colors hover:bg-primary-tint hover:text-primary"
            >
              <Paperclip className="h-4 w-4" aria-hidden="true" />
            </Link>
            <div className="min-w-0 flex-1">
              <Input
                aria-label="Ask AI question"
                placeholder="Ask a follow-up question about admissions, fees, scholarships, or courses..."
                value={question}
                onChange={(e) => {
                  setQuestion(e.target.value);
                }}
                className="w-full border-0 bg-transparent shadow-none focus-visible:ring-0"
              />
            </div>
            <Button type="submit" isLoading={askMutation.isPending} className="shrink-0">
              <Send className="h-4 w-4" aria-hidden="true" />
              Ask
            </Button>
          </div>
        </form>
      </Card>
    </div>
  );
}
