package com.review.reviewservice.controller;

import com.review.reviewservice.dto.ai.ChatRequestDto;
import com.review.reviewservice.dto.ai.ChatResponseDto;
import com.review.reviewservice.service.ai.ChatService;
import lombok.extern.slf4j.Slf4j;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;


@Slf4j
@RestController
@RequestMapping("/chat")
public class ChatController {

    private final ChatService chatService;

    @Autowired
    public ChatController(ChatService chatService) {
        this.chatService = chatService;
    }

    @PostMapping
    public ResponseEntity<ChatResponseDto> chat(
            @RequestBody ChatRequestDto request
    ) {
        String reply = chatService.chat(
                request.ai(),
                request.model(),
                request.history()
        );
        return ResponseEntity.ok(new ChatResponseDto(reply));
    }
}
