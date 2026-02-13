package com.review.reviewservice.service;

import com.review.reviewservice.constants.StringConstants;
import com.review.reviewservice.dto.UserDto;
import com.review.reviewservice.mapper.UserMapper;
import com.review.reviewservice.model.entity.AiModel;
import com.review.reviewservice.model.entity.Role;
import com.review.reviewservice.model.entity.User;
import com.review.reviewservice.model.repository.AiModelRepository;
import com.review.reviewservice.model.repository.RoleRepository;
import com.review.reviewservice.model.repository.UserRepository;
import lombok.extern.slf4j.Slf4j;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

import java.util.List;

@Service
@Slf4j
@Transactional(readOnly = true)
public class UserService {

    private final UserRepository userRepository;
    private final AiModelRepository aiModelRepository;
    private final UserMapper userMapper;
    private final RoleRepository roleRepository;

    @Autowired
    public UserService(UserRepository userRepository,AiModelRepository aiModelRepository,UserMapper userMapper,RoleRepository roleRepository) {
        this.userRepository = userRepository;
        this.aiModelRepository=aiModelRepository;
        this.userMapper=userMapper;
        this.roleRepository=roleRepository;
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

    @Transactional(readOnly = true)
    public UserDto getUserById(Long userId){
         User user = userRepository.findById(userId)
                .orElseThrow(() -> new IllegalArgumentException(StringConstants.USER_NOT_FOUND + userId));

        return userMapper.toDto(user);
    }

    @Transactional(readOnly = true)
    public List<UserDto> getAllUsers(){

        return userRepository.findAll().stream()
                .map(userMapper::toDto)
                .toList();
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


    @Transactional
    public UserDto grantSuperAdminRole(Long userId, String adminUsername) {

        User user = userRepository.findById(userId)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND,
                        "User not found with id: " + userId));

        Role superAdminRole = roleRepository.findByName("ROLE_SUPER_ADMIN")
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.INTERNAL_SERVER_ERROR,
                        "ROLE_SUPER_ADMIN not found in database"));

        if (user.getRoles().contains(superAdminRole)) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST,
                    "User already has SUPER_ADMIN role");
        }
        user.getRoles().add(superAdminRole);
        User savedUser = userRepository.save(user);
        return userMapper.toDto(savedUser);
    }

    @Transactional
    public UserDto revokeSuperAdminRole(Long userId, String adminUsername) {

        User user = userRepository.findById(userId)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND,
                        "User not found with id: " + userId));

        if (user.getUsername().equals(adminUsername)) {
            throw new ResponseStatusException(HttpStatus.FORBIDDEN,
                    "Cannot revoke SUPER_ADMIN role from yourself");
        }

        Role superAdminRole = roleRepository.findByName("ROLE_SUPER_ADMIN")
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.INTERNAL_SERVER_ERROR,
                        "ROLE_SUPER_ADMIN not found in database"));

        if (!user.getRoles().contains(superAdminRole)) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST,
                    "User does not have SUPER_ADMIN role");
        }

        user.getRoles().remove(superAdminRole);
        User savedUser = userRepository.save(user);
        return userMapper.toDto(savedUser);
    }

    @Transactional
    public void deleteUser(Long userId, String adminUsername) {
        User user = userRepository.findById(userId)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND,
                        "User not found with id: " + userId));

        if (user.getUsername().equals(adminUsername)) {
            throw new ResponseStatusException(HttpStatus.FORBIDDEN,
                    "Cannot delete your own account");
        }

        userRepository.delete(user);
    }

}