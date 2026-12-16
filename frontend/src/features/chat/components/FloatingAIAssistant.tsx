import { useMutation, useQuery } from '@tanstack/react-query';
import {
  BookOpen,
  ExternalLink,
  FileText,
  LogIn,
  MessageSquareText,
  Minus,
  Send,
  ThumbsDown,
  ThumbsUp,
  X,
} from 'lucide-react';
import { useEffect, useRef, useState, type SubmitEvent } from 'react';
import { Link, useLocation } from 'react-router';
import { LoadingIndicator } from '@/components/feedback/LoadingIndicator';
import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { buttonVariants } from '@/components/ui/buttonVariants';
import { Input } from '@/components/ui/Input';
import { Select } from '@/components/ui/Select';
import {
  getActiveMemberships,
  resolvePrimaryAdminMembership,
} from '@/features/auth/membershipUtils';
import { useAuth } from '@/features/auth/useAuth';
import { normalizeApiError } from '@/services/api/apiErrors';
import {
  type ChatQueryResponse,
  type CitationItem,
  fetchCollegeChatProfile,
  queryAiChat,
  submitChatFeedback,
} from '@/services/api/chatApi';
import { fetchActiveColleges } from '@/services/api/studentApi';

interface AssistantTurn {
  messageId: string;
  collegeId: string;
  collegeName: string;
  question: string;
  answer: string;
  abstained: boolean;
  citations: CitationItem[];
  suggestedFollowUps: string[];
}

const SUGGESTED_QUESTIONS = [
  'What is the B.Tech CSE annual tuition fee?',
  'What merit scholarships are available?',
  'Is hostel accommodation available on campus?',
] as const;

const HIDDEN_ROUTE_PREFIXES = [
  '/chat',
  '/admin/chat',
  '/login',
  '/register',
  '/forgot-password',
  '/reset-password',
  '/verify-email',
] as const;

function resolveRouteCollegeSlug(pathname: string): string {
  if (pathname.startsWith('/colleges/') && pathname !== '/colleges/compare') {
    return decodeURIComponent(pathname.slice('/colleges/'.length).split('/')[0] ?? '');
  }
  return '';
}

export function FloatingAIAssistant() {
  const { pathname } = useLocation();
  const { user, authStatus, isAuthenticated, refreshUser } = useAuth();

  const shouldHide = HIDDEN_ROUTE_PREFIXES.some(
    (prefix) => pathname === prefix || pathname.startsWith(`${prefix}/`),
  );

  const [isOpen, setIsOpen] = useState(false);
  const [isMinimized, setIsMinimized] = useState(false);
  const [promptDismissed, setPromptDismissed] = useState(false);
  const [selectedCollegeSlug, setSelectedCollegeSlug] = useState('');
  const [question, setQuestion] = useState('');
  const [activeConversationId, setActiveConversationId] = useState<string | undefined>(undefined);
  const [turns, setTurns] = useState<AssistantTurn[]>([]);
  const [feedbackMap, setFeedbackMap] = useState<Record<string, boolean>>({});
  const [validationError, setValidationError] = useState<string | null>(null);
  const scrollEndRef = useRef<HTMLDivElement>(null);

  const activeMemberships = getActiveMemberships(user);
  const isMemberScoped = isAuthenticated && activeMemberships.length > 0;
  const primaryAdmin = resolvePrimaryAdminMembership(user);
  const routeCollegeSlug = resolveRouteCollegeSlug(pathname);
  const isCompactCollegeRoute =
    pathname === '/colleges' ||
    pathname === '/colleges/' ||
    Boolean(routeCollegeSlug) ||
    pathname === '/student' ||
    pathname.startsWith('/student/');

  const activeCollegesQuery = useQuery({
    queryKey: ['colleges', 'active'],
    queryFn: fetchActiveColleges,
    enabled: !shouldHide && isOpen && isAuthenticated && !isMemberScoped,
    staleTime: 60_000,
  });

  const availableColleges = isMemberScoped
    ? activeMemberships.map((m) => ({
        collegeId: m.collegeId,
        name: m.collegeName,
      }))
    : (activeCollegesQuery.data ?? []).map((c) => ({
        collegeId: c.collegeId,
        name: c.name,
      }));

  const effectiveCollegeSlug = isMemberScoped
    ? selectedCollegeSlug || primaryAdmin?.collegeId || activeMemberships[0]?.collegeId || ''
    : selectedCollegeSlug || routeCollegeSlug || availableColleges[0]?.collegeId || '';

  const profileQuery = useQuery({
    queryKey: ['chat', 'profile', effectiveCollegeSlug],
    queryFn: () => fetchCollegeChatProfile(effectiveCollegeSlug),
    enabled: !shouldHide && isOpen && isAuthenticated && Boolean(effectiveCollegeSlug),
    retry: false,
  });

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

  useEffect(() => {
    if (isOpen && !isMinimized && typeof scrollEndRef.current?.scrollIntoView === 'function') {
      scrollEndRef.current.scrollIntoView({ behavior: 'smooth', block: 'end' });
    }
  }, [turns.length, isOpen, isMinimized]);

  useEffect(() => {
    if (!isOpen) {
      return undefined;
    }
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setIsOpen(false);
      }
    };
    document.addEventListener('keydown', onKeyDown);
    return () => {
      document.removeEventListener('keydown', onKeyDown);
    };
  }, [isOpen]);

  if (shouldHide) {
    return null;
  }

  const fullChatHref = primaryAdmin
    ? `/admin/chat${effectiveCollegeSlug ? `?collegeSlug=${encodeURIComponent(effectiveCollegeSlug)}` : ''}`
    : `/chat${effectiveCollegeSlug ? `?collegeSlug=${encodeURIComponent(effectiveCollegeSlug)}` : ''}`;

  const welcomeMessage =
    profileQuery.data?.welcomeMessage ??
    'Ask me about admissions, courses, tuition fees, scholarships, or campus facilities from verified college documents.';

  const sendQuestion = (rawText: string) => {
    const trimmed = rawText.trim();
    if (trimmed.length < 3) {
      setValidationError('Please enter at least 3 characters.');
      return;
    }
    if (!effectiveCollegeSlug) {
      setValidationError('Please select a college before asking a question.');
      return;
    }
    setValidationError(null);
    askMutation.mutate(trimmed);
  };

  const handleSubmit = (event: SubmitEvent<HTMLFormElement>) => {
    event.preventDefault();
    sendQuestion(question);
  };

  return (
    <>
      {isOpen && !isMinimized && (
        <section
          role="dialog"
          aria-label="AI College Assistant"
          className="fixed inset-x-3 bottom-22 z-40 flex max-h-[min(calc(100dvh-6.75rem),36rem)] flex-col overflow-hidden rounded-2xl border border-primary-tint-border bg-surface shadow-lg sm:inset-x-auto sm:right-6 sm:bottom-22 sm:w-[400px]"
        >
          {/* Header */}
          <div className="flex items-center justify-between gap-2 border-b border-border bg-primary-strong px-4 py-3 text-primary-foreground">
            <div className="flex min-w-0 items-center gap-2.5">
              <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-white/15">
                <MessageSquareText className="h-4.5 w-4.5" strokeWidth={1.5} aria-hidden="true" />
              </span>
              <div className="min-w-0">
                <h2 className="truncate text-sm font-semibold leading-tight">
                  {profileQuery.data?.assistantName || 'AI College Assistant'}
                </h2>
                <p className="truncate text-[11px] text-primary-foreground/80">
                  Document-cited admissions guidance
                </p>
              </div>
            </div>

            <div className="flex shrink-0 items-center gap-1">
              <Link
                to={fullChatHref}
                onClick={() => {
                  setIsOpen(false);
                }}
                aria-label="Open full AI chat"
                title="Open full AI chat"
                className="inline-flex h-8 w-8 items-center justify-center rounded-lg text-primary-foreground/85 transition-colors hover:bg-white/15 hover:text-white focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white"
              >
                <ExternalLink className="h-4 w-4" aria-hidden="true" />
              </Link>
              <button
                type="button"
                onClick={() => {
                  setIsMinimized(true);
                }}
                aria-label="Minimize AI assistant"
                title="Minimize"
                className="inline-flex h-8 w-8 cursor-pointer items-center justify-center rounded-lg text-primary-foreground/85 transition-colors hover:bg-white/15 hover:text-white focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white"
              >
                <Minus className="h-4 w-4" aria-hidden="true" />
              </button>
              <button
                type="button"
                onClick={() => {
                  setIsOpen(false);
                }}
                aria-label="Close AI assistant"
                title="Close"
                className="inline-flex h-8 w-8 cursor-pointer items-center justify-center rounded-lg text-primary-foreground/85 transition-colors hover:bg-white/15 hover:text-white focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white"
              >
                <X className="h-4 w-4" aria-hidden="true" />
              </button>
            </div>
          </div>

          {/* College Selector (Authenticated) */}
          {isAuthenticated && (
            <div className="flex items-center justify-between gap-2 border-b border-border bg-surface-subtle/80 px-3.5 py-2">
              <span className="text-[11px] font-semibold text-muted-foreground">College</span>
              {isMemberScoped && availableColleges.length <= 1 ? (
                <Badge variant="primary" size="sm">
                  {availableColleges[0]?.name ?? effectiveCollegeSlug}
                </Badge>
              ) : (
                <Select
                  aria-label="Select college for AI assistant"
                  value={effectiveCollegeSlug}
                  onChange={(e) => {
                    setSelectedCollegeSlug(e.target.value);
                    setActiveConversationId(undefined);
                    setTurns([]);
                  }}
                  className="h-8 max-w-[240px] text-xs"
                >
                  {availableColleges.length === 0 ? (
                    <option value="">Loading colleges...</option>
                  ) : (
                    availableColleges.map((c) => (
                      <option key={c.collegeId} value={c.collegeId}>
                        {c.name}
                      </option>
                    ))
                  )}
                </Select>
              )}
            </div>
          )}

          {/* Conversation Body */}
          <div className="flex-1 space-y-3 overflow-y-auto p-3.5">
            {/* Welcome Card */}
            <div className="rounded-xl border border-primary-tint-border bg-primary-tint/35 p-3 text-xs leading-relaxed text-foreground">
              <p>{welcomeMessage}</p>
            </div>

            {!isAuthenticated && authStatus === 'unavailable' ? (
              <div
                role="alert"
                className="space-y-3 rounded-xl border border-amber-200 bg-amber-50 p-3.5 text-xs text-amber-950"
              >
                <p className="font-semibold">Unable to verify your session</p>
                <p>Retry the session check before signing in or creating an account.</p>
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() => {
                    void refreshUser();
                  }}
                >
                  Retry session check
                </Button>
              </div>
            ) : !isAuthenticated && authStatus === 'unauthenticated' ? (
              <div className="space-y-3 rounded-xl border border-border bg-surface-subtle p-3.5 text-xs">
                <p className="font-semibold text-foreground">
                  Sign in to ask questions grounded in verified college PDFs
                </p>
                <p className="leading-relaxed text-muted-foreground">
                  AI chat enforces student and college tenant boundaries. Sign in or create a free
                  student account to start a conversation, or submit a direct enquiry.
                </p>
                <div className="flex flex-wrap gap-2">
                  <Link
                    to="/login"
                    state={{ from: fullChatHref }}
                    onClick={() => {
                      setIsOpen(false);
                    }}
                    className={buttonVariants({ variant: 'primary', size: 'sm' })}
                  >
                    <LogIn className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>Sign In</span>
                  </Link>
                  <Link
                    to="/register"
                    onClick={() => {
                      setIsOpen(false);
                    }}
                    className={buttonVariants({ variant: 'outline', size: 'sm' })}
                  >
                    Create Account
                  </Link>
                  <Link
                    to={`/enquiries/new${routeCollegeSlug ? `?collegeId=${encodeURIComponent(routeCollegeSlug)}` : ''}`}
                    onClick={() => {
                      setIsOpen(false);
                    }}
                    className={buttonVariants({ variant: 'ghost', size: 'sm' })}
                  >
                    Submit Enquiry
                  </Link>
                </div>
                <div className="space-y-1.5 border-t border-border pt-2.5">
                  <p className="text-[11px] font-semibold text-muted-foreground">
                    Sample Questions You Can Ask
                  </p>
                  <ul className="space-y-1 text-[11px] text-muted-foreground">
                    {SUGGESTED_QUESTIONS.map((q) => (
                      <li key={q}>• {q}</li>
                    ))}
                  </ul>
                </div>
              </div>
            ) : !isAuthenticated ? (
              <p role="status" className="text-xs text-muted-foreground">
                Checking your session…
              </p>
            ) : (
              <>
                {turns.length === 0 && (
                  <div className="space-y-1.5">
                    <p className="text-[11px] font-semibold text-muted-foreground">
                      Suggested Questions
                    </p>
                    <div className="flex flex-wrap gap-1.5">
                      {SUGGESTED_QUESTIONS.map((q) => (
                        <button
                          key={q}
                          type="button"
                          disabled={askMutation.isPending}
                          onClick={() => {
                            sendQuestion(q);
                          }}
                          className="cursor-pointer rounded-full border border-primary-tint-border bg-primary-tint/50 px-2.5 py-1 text-left text-[11px] font-medium text-primary-strong transition-colors hover:bg-primary hover:text-primary-foreground disabled:opacity-50"
                        >
                          {q}
                        </button>
                      ))}
                    </div>
                  </div>
                )}

                {turns.map((turn) => {
                  const feedback = feedbackMap[turn.messageId];
                  return (
                    <div key={turn.messageId} className="space-y-2">
                      <div className="flex justify-end">
                        <div className="max-w-[85%] rounded-2xl rounded-br-xs bg-primary px-3 py-2 text-xs text-primary-foreground shadow-xs">
                          {turn.question}
                        </div>
                      </div>

                      <div className="space-y-2 rounded-2xl rounded-bl-xs border border-border bg-surface-subtle p-3 text-xs">
                        <div className="flex items-center justify-between gap-2">
                          <span className="font-semibold text-primary-strong">
                            AI College Assistant
                          </span>
                          <Badge variant={turn.abstained ? 'warning' : 'success'} size="sm">
                            {turn.abstained
                              ? 'No Verified Match'
                              : `${String(turn.citations.length)} Citation(s)`}
                          </Badge>
                        </div>

                        <p className="whitespace-pre-wrap leading-relaxed text-foreground">
                          {turn.answer}
                        </p>

                        {turn.citations.length > 0 && (
                          <div className="space-y-1.5 border-t border-border pt-2">
                            <p className="flex items-center gap-1 text-[11px] font-semibold text-muted-foreground">
                              <BookOpen className="h-3 w-3 text-primary" aria-hidden="true" />
                              <span>Sources</span>
                            </p>
                            {turn.citations.map((c, idx) => (
                              <div
                                key={`${c.chunkId}-${String(idx)}`}
                                className="rounded-lg border border-border bg-surface px-2.5 py-1.5 text-[11px]"
                              >
                                <p className="flex items-center gap-1 font-semibold text-foreground">
                                  <FileText
                                    className="h-3 w-3 shrink-0 text-primary"
                                    aria-hidden="true"
                                  />
                                  <span className="truncate">
                                    [{String(idx + 1)}] {c.documentName} (Page{' '}
                                    {String(c.pageNumber)})
                                  </span>
                                </p>
                                <p className="mt-0.5 line-clamp-2 text-muted-foreground">
                                  {c.excerpt}
                                </p>
                              </div>
                            ))}
                          </div>
                        )}

                        {turn.suggestedFollowUps.length > 0 && (
                          <div className="flex flex-wrap gap-1 pt-1">
                            {turn.suggestedFollowUps.slice(0, 2).map((followUp) => (
                              <button
                                key={followUp}
                                type="button"
                                disabled={askMutation.isPending}
                                onClick={() => {
                                  sendQuestion(followUp);
                                }}
                                className="cursor-pointer rounded-full border border-border bg-surface px-2 py-0.5 text-[11px] text-muted-foreground transition-colors hover:border-primary hover:text-primary"
                              >
                                {followUp}
                              </button>
                            ))}
                          </div>
                        )}

                        <div className="flex items-center justify-end gap-1 pt-0.5">
                          <button
                            type="button"
                            aria-label="Helpful response"
                            onClick={() => {
                              feedbackMutation.mutate({
                                messageId: turn.messageId,
                                helpful: true,
                              });
                            }}
                            className={`cursor-pointer rounded-md p-1 transition-colors ${
                              feedback === true
                                ? 'bg-emerald-50 text-emerald-700'
                                : 'text-muted-foreground hover:bg-surface hover:text-foreground'
                            }`}
                          >
                            <ThumbsUp className="h-3 w-3" aria-hidden="true" />
                          </button>
                          <button
                            type="button"
                            aria-label="Unhelpful response"
                            onClick={() => {
                              feedbackMutation.mutate({
                                messageId: turn.messageId,
                                helpful: false,
                              });
                            }}
                            className={`cursor-pointer rounded-md p-1 transition-colors ${
                              feedback === false
                                ? 'bg-red-50 text-red-700'
                                : 'text-muted-foreground hover:bg-surface hover:text-foreground'
                            }`}
                          >
                            <ThumbsDown className="h-3 w-3" aria-hidden="true" />
                          </button>
                        </div>
                      </div>
                    </div>
                  );
                })}

                {askMutation.isPending && (
                  <LoadingIndicator variant="inline" label="Searching verified documents..." />
                )}

                {(validationError || askMutation.isError) && (
                  <div
                    role="alert"
                    className="rounded-xl border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-700"
                  >
                    {validationError ?? normalizeApiError(askMutation.error).message}
                  </div>
                )}
              </>
            )}
            <div ref={scrollEndRef} />
          </div>

          {/* Input Footer (Authenticated) */}
          {isAuthenticated && (
            <form
              onSubmit={handleSubmit}
              className="flex items-center gap-2 border-t border-border bg-surface px-3 py-2.5"
            >
              <Input
                aria-label="Ask AI College Assistant"
                placeholder="Ask about fees, courses, admissions..."
                value={question}
                onChange={(e) => {
                  setQuestion(e.target.value);
                  if (validationError) setValidationError(null);
                }}
                disabled={askMutation.isPending}
                className="h-9 text-xs"
              />
              <Button
                type="submit"
                size="sm"
                aria-label="Send message"
                isLoading={askMutation.isPending}
              >
                <Send className="h-3.5 w-3.5" aria-hidden="true" />
              </Button>
            </form>
          )}
        </section>
      )}

      {/* Floating Bottom-Right Robot Launcher + Greeting Tooltip */}
      <div className="fixed right-4 bottom-4 z-40 flex flex-col items-end gap-2">
        {!isOpen && !promptDismissed && !isCompactCollegeRoute && (
          <div className="relative mr-3 flex min-h-[70px] w-[224px] items-center rounded-2xl border border-border bg-white px-4 py-3 pr-7 text-xs text-muted-foreground shadow-md">
            <button
              type="button"
              onClick={() => {
                setIsOpen(true);
                setIsMinimized(false);
              }}
              className="cursor-pointer text-left leading-relaxed transition-colors hover:text-foreground focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
            >
              Have doubts? We&apos;re here to help!
            </button>
            <button
              type="button"
              onClick={() => {
                setPromptDismissed(true);
              }}
              aria-label="Dismiss assistant prompt"
              className="absolute top-2 right-2 cursor-pointer rounded-md p-0.5 text-muted-foreground hover:text-foreground focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
            >
              <X className="h-3.5 w-3.5" aria-hidden="true" />
            </button>
          </div>
        )}

        <div className="group relative flex items-center">
          {isCompactCollegeRoute && !isOpen && (
            <span
              id="floating-ai-assistant-tooltip"
              role="tooltip"
              className="pointer-events-none absolute right-0 bottom-16 whitespace-nowrap rounded-lg border border-border bg-surface px-2.5 py-1 text-xs font-medium text-foreground opacity-0 shadow-card transition-opacity duration-150 group-hover:opacity-100 group-focus-within:opacity-100"
            >
              Ask AI Assistant
            </span>
          )}
          <button
            type="button"
            onClick={() => {
              if (isOpen && isMinimized) {
                setIsMinimized(false);
              } else {
                setIsOpen((prev) => !prev);
                setIsMinimized(false);
              }
            }}
            aria-label="Ask AI Assistant"
            aria-describedby={
              isCompactCollegeRoute && !isOpen ? 'floating-ai-assistant-tooltip' : undefined
            }
            aria-expanded={isOpen && !isMinimized}
            title="Ask AI Assistant"
            className="relative flex h-16 w-16 cursor-pointer items-center justify-center rounded-full border border-[var(--color-violet)]/45 bg-[#0f111a] text-white shadow-lg transition-transform duration-200 hover:scale-105 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
          >
            <svg
              viewBox="0 0 64 64"
              className="h-10 w-10"
              aria-hidden="true"
            >
              {/* Head + Antenna */}
              <g className="origin-[32px_26px] motion-safe:animate-[robot-head_3.6s_ease-in-out_infinite]">
                <line x1="32" y1="8" x2="32" y2="14" stroke="#94a3b8" strokeWidth="2.5" strokeLinecap="round" />
                <circle cx="32" cy="6.5" r="2.5" fill="#39c6e8" />
                <rect x="18" y="14" width="28" height="20" rx="9" fill="#f1f5f9" stroke="#cbd5e1" strokeWidth="1.5" />
                <rect x="22" y="18.5" width="20" height="11" rx="5.5" fill="#171a3a" />
                <circle cx="27.5" cy="24" r="2.3" fill="#39c6e8" />
                <circle cx="36.5" cy="24" r="2.3" fill="#39c6e8" />
              </g>
              {/* Body */}
              <rect x="21" y="35.5" width="22" height="16" rx="6" fill="#e2e8f0" stroke="#cbd5e1" strokeWidth="1.5" />
              <circle cx="32" cy="43.5" r="2.5" fill="#7047eb" />
              {/* Left Arm (resting) */}
              <rect x="14.5" y="37" width="5" height="11" rx="2.5" fill="#cbd5e1" />
              {/* Right Arm (raised & waving) */}
              <g className="origin-[44px_38px] motion-safe:animate-[robot-wave_1.6s_ease-in-out_infinite]">
                <rect x="44" y="25" width="5.5" height="14" rx="2.75" fill="#f1f5f9" stroke="#cbd5e1" strokeWidth="1" />
                <circle cx="46.75" cy="24.5" r="3" fill="#39c6e8" />
              </g>
            </svg>
            {(turns.length > 0 || (isOpen && isMinimized)) && (
              <span
                aria-hidden="true"
                className="absolute top-0.5 right-0.5 h-3 w-3 rounded-full border-2 border-surface bg-emerald-400"
              />
            )}
          </button>
        </div>
      </div>
    </>
  );
}
