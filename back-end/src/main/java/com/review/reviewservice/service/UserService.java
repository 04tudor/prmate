package com.review.reviewservice.service;

import com.review.reviewservice.constants.StringConstants;
import com.review.reviewservice.dto.UserDto;
import com.review.reviewservice.mapper.UserMapper;
import com.review.reviewservice.model.entity.AiModel;
import com.review.reviewservice.model.entity.User;
import com.review.reviewservice.model.repository.AiModelRepository;
import com.review.reviewservice.model.repository.UserRepository;
import lombok.extern.slf4j.Slf4j;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
@Slf4j
@Transactional(readOnly = true)
public class UserService {

    private final UserRepository userRepository;
    private final AiModelRepository aiModelRepository;
    private final UserMapper userMapper;

    @Autowired
    public UserService(UserRepository userRepository,AiModelRepository aiModelRepository,UserMapper userMapper) {
        this.userRepository = userRepository;
        this.aiModelRepository=aiModelRepository;
        this.userMapper=userMapper;
    }

    @Transactional(readOnly = true)
    public UserDto getByUsername(String username) {
        User user = userRepository.findByUsername(username)
                .orElseThrow(() -> new IllegalArgumentException(StringConstants.USER_NOT_FOUND + username));
        if (user.getPreferredAiModel() != null) {
            user.getPreferredAiModel().getId();
        }
        return userMapper.toDto(user);
    }

    @Transactional
    public void updatePreferredAiModel(String username, Long aiModelId) {

        User user = userRepository.findByUsername(username)
                .orElseThrow(() -> new IllegalArgumentException(StringConstants.USER_NOT_FOUND + username));

        AiModel model = aiModelRepository.findById(aiModelId)
                .orElseThrow(() -> new IllegalArgumentException(StringConstants.AI_MODEL_NOT_FOUND + aiModelId));

        user.setPreferredAiModel(model);
        userRepository.save(user);

    }
}