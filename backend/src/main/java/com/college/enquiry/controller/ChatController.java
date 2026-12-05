package com.college.enquiry.controller;

import com.college.enquiry.dto.ApiResponse;
import com.college.enquiry.dto.RagDtos.ChatFeedbackRequest;
import com.college.enquiry.dto.RagDtos.ChatQueryRequest;
import com.college.enquiry.dto.RagDtos.ChatQueryResponse;
import com.college.enquiry.dto.RagDtos.ConversationDetailResponse;
import com.college.enquiry.dto.RagDtos.ConversationSummaryResponse;
import com.college.enquiry.security.UserPrincipal;
import com.college.enquiry.service.ChatService;
import com.college.enquiry.service.CollegeAiSettingsService.CollegeAiPublicProfile;
import com.college.enquiry.service.ConversationService;
import jakarta.validation.Valid;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import java.util.List;

/**
 * Authenticated tenant-scoped AI Chat, conversation history (C-08), and answer feedback (D-01..D-07) controller.
 */
@RestController
@RequestMapping("/api/v1")
public class ChatController {

    private final ChatService chatService;
    private final ConversationService conversationService;

    public ChatController(ChatService chatService, ConversationService conversationService) {
        this.chatService = chatService;
        this.conversationService = conversationService;
    }

    @GetMapping("/chat/colleges/{collegeSlug}/profile")
    public ResponseEntity<ApiResponse<CollegeAiPublicProfile>> getCollegeChatProfile(
            @PathVariable("collegeSlug") String collegeSlug,
            @AuthenticationPrincipal UserPrincipal principal) {
        return ResponseEntity.ok(ApiResponse.success(
                chatService.getAuthorizedChatProfile(collegeSlug, principal)));
    }

    @PostMapping("/chat/query")
    public ResponseEntity<ApiResponse<ChatQueryResponse>> queryStudentCollege(
            @Valid @RequestBody ChatQueryRequest request,
            @AuthenticationPrincipal UserPrincipal principal) {
        ChatQueryResponse response = chatService.queryForStudentCollege(request, principal);
        return ResponseEntity.ok(ApiResponse.success(response));
    }

    @PostMapping("/colleges/{collegeSlug}/chat/query")
    public ResponseEntity<ApiResponse<ChatQueryResponse>> queryAuthorizedCollege(
            @PathVariable("collegeSlug") String collegeSlug,
            @Valid @RequestBody ChatQueryRequest request,
            @AuthenticationPrincipal UserPrincipal principal) {
        ChatQueryResponse response = chatService.queryForAuthorizedCollege(collegeSlug, request, principal);
        return ResponseEntity.ok(ApiResponse.success(response));
    }

    @GetMapping("/chat/history")
    public ResponseEntity<ApiResponse<List<ConversationSummaryResponse>>> listHistory(
            @AuthenticationPrincipal UserPrincipal principal) {
        return ResponseEntity.ok(ApiResponse.success(
                conversationService.listStudentConversations(principal.getId())));
    }

    @GetMapping("/chat/history/{conversationId}")
    public ResponseEntity<ApiResponse<ConversationDetailResponse>> getConversation(
            @PathVariable("conversationId") String conversationId,
            @AuthenticationPrincipal UserPrincipal principal) {
        return ResponseEntity.ok(ApiResponse.success(
                conversationService.getStudentConversationDetail(conversationId, principal.getId())));
    }

    @DeleteMapping("/chat/history/{conversationId}")
    public ResponseEntity<ApiResponse<Void>> deleteConversation(
            @PathVariable("conversationId") String conversationId,
            @AuthenticationPrincipal UserPrincipal principal) {
        conversationService.deleteStudentConversation(conversationId, principal.getId());
        return ResponseEntity.ok(ApiResponse.success("Conversation deleted", null));
    }

    @PostMapping("/chat/messages/{messageId}/feedback")
    public ResponseEntity<ApiResponse<Void>> submitFeedback(
            @PathVariable("messageId") String messageId,
            @Valid @RequestBody ChatFeedbackRequest request,
            @AuthenticationPrincipal UserPrincipal principal) {
        conversationService.submitFeedback(messageId, principal.getId(), request.helpful(), request.comment());
        return ResponseEntity.ok(ApiResponse.success("Feedback recorded", null));
    }
}
