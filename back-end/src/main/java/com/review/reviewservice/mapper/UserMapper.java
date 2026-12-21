package com.review.reviewservice.mapper;

import com.review.reviewservice.dto.UserDto;
import com.review.reviewservice.model.entity.Role;
import com.review.reviewservice.model.entity.User;
import org.mapstruct.Mapper;

import java.util.List;
import java.util.Set;
import java.util.stream.Collectors;

@Mapper(componentModel = "spring")
public interface UserMapper {

    UserDto toDto(User entity);

    default List<String> map(Set<Role> roles) {
        if (roles == null || roles.isEmpty()) {
            return List.of();
        }
        return roles.stream()
                .map(Role::getName)
                .collect(Collectors.toList());
    }
}