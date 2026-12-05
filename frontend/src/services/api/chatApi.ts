import type { ApiResponse } from './apiTypes';
import { ensureCsrfToken } from './authApi';
import { httpClient, unwrapApiResponse } from './httpClient';

export interface CitationItem {
  documentId: string;
  documentName: string;
  chunkId: string;
  chunkIndex: number;
  pageNumber: number;
  excerpt: string;
  score: number;
}

export interface ChatQueryResponse {
  conversationId: string;
  messageId: string;
  collegeId: string;
  collegeName: string;
  question: string;
  answer: string;
  abstained: boolean;
  citations: CitationItem[];
  suggestedFollowUps: string[];
  latencyMs: number;
  createdAt: string;
}

export interface ConversationSummary {
  conversationId: string;
  collegeId: string;
  collegeName: string;
  title: string;
  messageCount: number;
  createdAt: string;
  updatedAt: string;
}

export interface ConversationMessage {
  messageId: string;
  question: string;
  answer: string;
  abstained: boolean;
  citations: CitationItem[];
  helpfulFeedback: boolean | null;
  latencyMs: number;
  createdAt: string;
}

export interface ConversationDetail {
  conversationId: string;
  collegeId: string;
  collegeName: string;
  title: string;
  createdAt: string;
  updatedAt: string;
  messages: ConversationMessage[];
}

export interface CollegeAiPublicProfile {
  collegeId: string;
  collegeName: string;
  assistantName: string;
  welcomeMessage: string;
  abstentionFallbackNotice: string;
}

export async function queryAiChat(payload: {
  question: string;
  conversationId?: string;
  collegeSlug?: string;
}): Promise<ChatQueryResponse> {
  await ensureCsrfToken();
  const body: { question: string; conversationId?: string; collegeSlug?: string } = {
    question: payload.question,
  };
  if (payload.conversationId) {
    body.conversationId = payload.conversationId;
  }
  if (payload.collegeSlug) {
    body.collegeSlug = payload.collegeSlug;
  }
  const response = await httpClient.post<ApiResponse<ChatQueryResponse>>('/chat/query', body);
  return unwrapApiResponse(response.data);
}

export async function fetchChatHistory(): Promise<ConversationSummary[]> {
  const response = await httpClient.get<ApiResponse<ConversationSummary[]>>('/chat/history');
  return unwrapApiResponse(response.data);
}

export async function fetchCollegeChatProfile(
  collegeSlug: string,
): Promise<CollegeAiPublicProfile> {
  const response = await httpClient.get<ApiResponse<CollegeAiPublicProfile>>(
    `/chat/colleges/${encodeURIComponent(collegeSlug)}/profile`,
  );
  return unwrapApiResponse(response.data);
}

export async function fetchConversationDetail(conversationId: string): Promise<ConversationDetail> {
  const response = await httpClient.get<ApiResponse<ConversationDetail>>(
    `/chat/history/${encodeURIComponent(conversationId)}`,
  );
  return unwrapApiResponse(response.data);
}

export async function deleteConversation(conversationId: string): Promise<void> {
  await ensureCsrfToken();
  const response = await httpClient.delete<ApiResponse<null>>(
    `/chat/history/${encodeURIComponent(conversationId)}`,
  );
  unwrapApiResponse(response.data);
}

export async function submitChatFeedback(
  messageId: string,
  helpful: boolean,
  comment?: string,
): Promise<void> {
  await ensureCsrfToken();
  const response = await httpClient.post<ApiResponse<null>>(
    `/chat/messages/${encodeURIComponent(messageId)}/feedback`,
    { helpful, comment },
  );
  unwrapApiResponse(response.data);
}
