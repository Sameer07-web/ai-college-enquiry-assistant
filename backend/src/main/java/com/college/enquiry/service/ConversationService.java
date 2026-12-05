package com.college.enquiry.service;

import com.college.enquiry.dto.RagDtos.CitationItem;
import com.college.enquiry.dto.RagDtos.CollegeChatLogItem;
import com.college.enquiry.dto.RagDtos.ConversationDetailResponse;
import com.college.enquiry.dto.RagDtos.ConversationMessageResponse;
import com.college.enquiry.dto.RagDtos.ConversationSummaryResponse;
import com.college.enquiry.entity.College;
import com.college.enquiry.entity.ConversationEntity;
import com.college.enquiry.entity.MessageCitationEntity;
import com.college.enquiry.entity.MessageEntity;
import com.college.enquiry.entity.MessageFeedbackEntity;
import com.college.enquiry.entity.User;
import com.college.enquiry.exception.ResourceNotFoundException;
import com.college.enquiry.exception.TooManyRequestsException;
import com.college.enquiry.repository.ConversationRepository;
import com.college.enquiry.repository.MessageCitationRepository;
import com.college.enquiry.repository.MessageFeedbackRepository;
import com.college.enquiry.repository.MessageRepository;
import com.college.enquiry.repository.UserRepository;
import com.college.enquiry.security.RateLimitService;
import com.college.enquiry.security.UserPrincipal;
import com.college.enquiry.tenant.TenantAccessService;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.List;
import java.util.Map;
import java.util.stream.Collectors;

/**
 * Manages student-owned AI conversation history (C-08), message feedback (D-06),
 * and college-scoped admin chat query monitoring.
 */
@Service
public class ConversationService {

    private final ConversationRepository conversationRepository;
    private final MessageRepository messageRepository;
    private final MessageCitationRepository citationRepository;
    private final MessageFeedbackRepository feedbackRepository;
    private final UserRepository userRepository;
    private final TenantAccessService tenantAccessService;
    private final RateLimitService rateLimitService;

    public ConversationService(
            ConversationRepository conversationRepository,
            MessageRepository messageRepository,
            MessageCitationRepository citationRepository,
            MessageFeedbackRepository feedbackRepository,
            UserRepository userRepository,
            TenantAccessService tenantAccessService,
            RateLimitService rateLimitService) {
        this.conversationRepository = conversationRepository;
        this.messageRepository = messageRepository;
        this.citationRepository = citationRepository;
        this.feedbackRepository = feedbackRepository;
        this.userRepository = userRepository;
        this.tenantAccessService = tenantAccessService;
        this.rateLimitService = rateLimitService;
    }

    @Transactional(readOnly = true)
    public List<ConversationSummaryResponse> listStudentConversations(Long userId) {
        return conversationRepository.findByUserIdWithCollegeOrderByUpdatedAtDesc(userId)
                .stream()
                .map(c -> new ConversationSummaryResponse(
                        c.getConversationId(),
                        c.getCollege().getCollegeId(),
                        c.getCollege().getName(),
                        c.getTitle(),
                        messageRepository.findByConversation_IdOrderByCreatedAtAsc(c.getId()).size(),
                        c.getCreatedAt(),
                        c.getUpdatedAt()
                ))
                .toList();
    }

    @Transactional(readOnly = true)
    public ConversationDetailResponse getStudentConversationDetail(String conversationId, Long userId) {
        ConversationEntity conversation = conversationRepository
                .findByConversationIdAndUser_Id(conversationId, userId)
                .orElseThrow(() -> new ResourceNotFoundException("Conversation not found"));

        List<MessageEntity> messages = messageRepository
                .findByConversation_IdOrderByCreatedAtAsc(conversation.getId());
        List<Long> messagePkIds = messages.stream().map(MessageEntity::getId).toList();

        Map<Long, List<CitationItem>> citationsByMsg = messagePkIds.isEmpty()
                ? Map.of()
                : citationRepository.findByMessage_IdInOrderByScoreDesc(messagePkIds).stream()
                .collect(Collectors.groupingBy(
                        mc -> mc.getMessage().getId(),
                        Collectors.mapping(this::toCitationItem, Collectors.toList())
                ));

        Map<Long, Boolean> feedbackByMsg = messagePkIds.isEmpty()
                ? Map.of()
                : feedbackRepository.findByMessage_IdInAndUser_Id(messagePkIds, userId).stream()
                .collect(Collectors.toMap(
                        mf -> mf.getMessage().getId(),
                        MessageFeedbackEntity::isHelpful
                ));

        List<ConversationMessageResponse> msgResponses = messages.stream()
                .map(m -> new ConversationMessageResponse(
                        m.getMessageId(),
                        m.getQuestion(),
                        m.getAnswer(),
                        m.isAbstained(),
                        citationsByMsg.getOrDefault(m.getId(), List.of()),
                        feedbackByMsg.get(m.getId()),
                        m.getLatencyMs(),
                        m.getCreatedAt()
                ))
                .toList();

        return new ConversationDetailResponse(
                conversation.getConversationId(),
                conversation.getCollege().getCollegeId(),
                conversation.getCollege().getName(),
                conversation.getTitle(),
                conversation.getCreatedAt(),
                conversation.getUpdatedAt(),
                msgResponses
        );
    }

    @Transactional
    public void deleteStudentConversation(String conversationId, Long userId) {
        if (!rateLimitService.tryAcquire("chat-history-delete:" + userId, 10, 60)) {
            throw new TooManyRequestsException("Too many deletion requests. Please try again shortly.");
        }
        ConversationEntity conversation = conversationRepository
                .findByConversationIdAndUser_Id(conversationId, userId)
                .orElseThrow(() -> new ResourceNotFoundException("Conversation not found"));
        conversationRepository.delete(conversation);
    }

    @Transactional
    public void submitFeedback(String messageId, Long userId, boolean helpful, String comment) {
        MessageEntity message = messageRepository.findByMessageIdAndUser_Id(messageId, userId)
                .orElseThrow(() -> new ResourceNotFoundException("Message not found"));
        User user = userRepository.getReferenceById(userId);
        String sanitizedComment = (comment != null && !comment.isBlank()) ? comment.trim() : null;

        MessageFeedbackEntity feedback = feedbackRepository
                .findByMessage_IdAndUser_Id(message.getId(), userId)
                .map(existing -> {
                    existing.setHelpful(helpful);
                    existing.setComment(sanitizedComment);
                    return existing;
                })
                .orElseGet(() -> new MessageFeedbackEntity(message, user, helpful, sanitizedComment));

        feedbackRepository.save(feedback);
    }

    @Transactional(readOnly = true)
    public List<CollegeChatLogItem> listCollegeChatLogs(String collegeSlug, UserPrincipal principal) {
        College college = tenantAccessService.requireCollegeAdminAccess(principal, collegeSlug);
        return messageRepository.findByCollegeIdWithDetails(college.getId())
                .stream()
                .map(m -> new CollegeChatLogItem(
                        m.getMessageId(),
                        m.getConversation().getConversationId(),
                        m.getUser().getUserId(),
                        m.getUser().getFullName(),
                        m.getQuestion(),
                        m.getAnswer(),
                        m.isAbstained(),
                        m.getCreatedAt()
                ))
                .toList();
    }

    private CitationItem toCitationItem(MessageCitationEntity mc) {
        return new CitationItem(
                mc.getDocumentId(),
                mc.getDocumentName(),
                mc.getChunkId(),
                mc.getChunkIndex(),
                mc.getPageNumber(),
                mc.getExcerpt(),
                mc.getScore()
        );
    }
}
