package com.review.reviewservice.config;

import com.review.reviewservice.config.oauth.OAuth2LoginSuccessHandler;
import com.review.reviewservice.config.oauth.OAuth2RedirectFilter;
import com.review.reviewservice.exceptions.UserAlreadyExistsException;
import com.review.reviewservice.exceptions.UserNotFoundException;
import com.review.reviewservice.service.CustomOAuth2UserService;
import jakarta.servlet.http.HttpServletResponse;
import jakarta.servlet.http.HttpSession;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.http.HttpMethod;
import org.springframework.http.MediaType;
import org.springframework.security.config.Customizer;
import org.springframework.security.config.annotation.method.configuration.EnableMethodSecurity;
import org.springframework.security.config.annotation.web.builders.HttpSecurity;
import org.springframework.security.config.annotation.web.configuration.EnableWebSecurity;
import org.springframework.security.config.annotation.web.configurers.AbstractHttpConfigurer;
import org.springframework.security.config.http.SessionCreationPolicy;
import org.springframework.security.web.SecurityFilterChain;
import org.springframework.security.web.authentication.AuthenticationFailureHandler;
import org.springframework.security.web.authentication.AuthenticationSuccessHandler;
import org.springframework.security.web.authentication.SimpleUrlAuthenticationSuccessHandler;
import org.springframework.security.web.context.SecurityContextHolderFilter;
import lombok.extern.slf4j.Slf4j;
import org.springframework.security.web.authentication.logout.LogoutSuccessHandler;

import org.springframework.security.web.session.HttpSessionEventPublisher;
import org.springframework.web.cors.CorsConfiguration;
import org.springframework.web.cors.CorsConfigurationSource;
import org.springframework.web.cors.UrlBasedCorsConfigurationSource;

import java.util.Arrays;
import java.util.List;

@Slf4j
@Configuration
@EnableWebSecurity
@EnableMethodSecurity
public class SecurityConfig {
    private static final List<String> ALLOWED_ORIGINS = List.of(
            "http://localhost:3000",
            "http://localhost:8080",
            "https://prmate.dev",
            "https://www.prmate.dev"
    );

    private final CustomOAuth2UserService customOAuth2UserService;
    private final OAuth2LoginSuccessHandler oAuth2LoginSuccessHandler;
    private final OAuth2RedirectFilter oAuth2RedirectFilter;
    private final String frontendUrl;
    private static final MediaType APPLICATION_JSON = MediaType.APPLICATION_JSON;

    @Autowired
    public SecurityConfig(
            CustomOAuth2UserService customOAuth2UserService,
            @Value("${frontend.url}") String frontendUrl,
            OAuth2LoginSuccessHandler oAuth2LoginSuccessHandler,
            OAuth2RedirectFilter oAuth2RedirectFilter) {
        this.customOAuth2UserService = customOAuth2UserService;
        this.frontendUrl = frontendUrl;
        this.oAuth2LoginSuccessHandler = oAuth2LoginSuccessHandler;
        this.oAuth2RedirectFilter = oAuth2RedirectFilter;
    }

    @Bean
    public SecurityFilterChain filterChain(HttpSecurity http) throws Exception {
        http
                .cors(Customizer.withDefaults())
                .csrf(AbstractHttpConfigurer::disable)
                .addFilterBefore(oAuth2RedirectFilter, SecurityContextHolderFilter.class)
                .authorizeHttpRequests(auth -> auth
                        // Public health endpoints
                        .requestMatchers("/actuator/health", "/actuator/info").permitAll()
                        .requestMatchers(HttpMethod.GET,"/terms/**").permitAll()
                        .requestMatchers(HttpMethod.GET, "/suggestions/**").permitAll()
                        .requestMatchers(HttpMethod.OPTIONS, "/**").permitAll()
//                        .requestMatchers(HttpMethod.POST, "/invitations/send").permitAll()
                        .requestMatchers("/webhook/**").permitAll()
                        .requestMatchers(HttpMethod.POST, "/webhook/**").permitAll()

                        .requestMatchers("/ws-feedback/**").permitAll()
                        .requestMatchers(HttpMethod.POST, "/ws-feedback/**").permitAll()
                        .requestMatchers(HttpMethod.GET, "/ws-feedback/**").permitAll()

                        .requestMatchers("/feedbacks/**").authenticated()
                        .requestMatchers("/chat").authenticated()
                        .requestMatchers("/user/**").authenticated()
                        .requestMatchers("/repositories/**").authenticated()
                        .requestMatchers("/prompts/**").authenticated()
                        .requestMatchers("/settings/**").authenticated()
                        .requestMatchers("/statistics/**").authenticated()
                        .requestMatchers("/ai/**").authenticated()
                        .requestMatchers(HttpMethod.POST, "/suggestions/**").authenticated()

                        .requestMatchers("/admin/audit/**").hasRole("SUPER_ADMIN")
                        .requestMatchers("/admin/prompts/**").hasRole("SUPER_ADMIN")
                        .requestMatchers("/admin/**").hasRole("SUPER_ADMIN")

                        .anyRequest().denyAll()
                )
                .exceptionHandling(ex -> ex
                        .authenticationEntryPoint((req, res, ex2) -> {
                            res.setContentType(APPLICATION_JSON.toString());
                            res.setStatus(HttpServletResponse.SC_UNAUTHORIZED);
                            res.getWriter().write("{\"error\": \"Unauthorized\", \"message\": \"Authentication required\"}");
                        })
                        .accessDeniedHandler((req, res, ex2) -> {
                            res.setContentType(APPLICATION_JSON.toString());
                            res.setStatus(HttpServletResponse.SC_FORBIDDEN);
                            res.getWriter().write("{\"error\": \"Forbidden\", \"message\": \"Access Denied\"}");
                        })
                )
                .oauth2Login(oauth2 -> oauth2
                        .successHandler(oAuth2LoginSuccessHandler)
                        .failureHandler(authenticationFailureHandler())
                        .userInfoEndpoint(userInfo -> userInfo
                                .userService(customOAuth2UserService)
                        )
                )
                .sessionManagement(session -> session
                        .sessionCreationPolicy(SessionCreationPolicy.IF_REQUIRED)
                        .sessionFixation().migrateSession()
                        .invalidSessionUrl(frontendUrl + "/login?invalid=true")
                        .maximumSessions(3)
                        .maxSessionsPreventsLogin(false)
                        .expiredUrl(frontendUrl + "/login?expired=true")
                )
                .logout(logout -> logout
                        .logoutUrl("/logout")
                        .addLogoutHandler((req, res, auth) -> {
                            if (auth != null) {
                                HttpSession session = req.getSession(false);
                                if (session != null) {
                                    session.invalidate();
                                }
                            }
                        })
                        .logoutSuccessHandler(logoutSuccessHandler())
                        .invalidateHttpSession(true)
                        .deleteCookies("JSESSIONID")
                        .clearAuthentication(true)
                        .permitAll()
                );


        return http.build();
    }

    @Bean
    public LogoutSuccessHandler logoutSuccessHandler() {
        return (request, response, authentication) -> {
            response.setHeader("Access-Control-Allow-Origin", frontendUrl);
            response.setHeader("Access-Control-Allow-Credentials", "true");
            response.setStatus(HttpServletResponse.SC_OK);
            response.setContentType(APPLICATION_JSON.toString());
            response.getWriter().write("{\"message\": \"Logout successful\"}");
        };
    }

    @Bean
    public AuthenticationFailureHandler authenticationFailureHandler() {
        return (request, response, exception) -> {
            log.error("OAuth2 authentication failed: {}", exception.getMessage());
            if (exception instanceof UserAlreadyExistsException) {
                response.sendRedirect(frontendUrl + "/signup?error=user_exists");
            } else if (exception instanceof UserNotFoundException) {
                response.sendRedirect(frontendUrl + "/login?error=user_not_found");
            } else {
                response.sendRedirect(frontendUrl + "/login?error=auth_failed");
            }
        };
    }

    @Bean
    public AuthenticationSuccessHandler authenticationSuccessHandler() {
        return new SimpleUrlAuthenticationSuccessHandler(frontendUrl + "/dashboard");
    }

    @Bean
    public CorsConfigurationSource corsConfigurationSource() {
        CorsConfiguration config = new CorsConfiguration();

        config.setAllowedOrigins(ALLOWED_ORIGINS);
        config.setAllowedMethods(Arrays.asList("GET", "POST", "PUT", "DELETE", "OPTIONS"));
        config.setAllowedHeaders(Arrays.asList(
                "Content-Type", "Authorization", "X-Requested-With", "Accept", "Origin"
        ));
        config.setExposedHeaders(Arrays.asList("Set-Cookie", "Authorization"));
        config.setAllowCredentials(true);
        config.setMaxAge(3600L);
        UrlBasedCorsConfigurationSource source = new UrlBasedCorsConfigurationSource();
        source.registerCorsConfiguration("/**", config);
        return source;
    }

    @Bean
    public HttpSessionEventPublisher httpSessionEventPublisher() {
        return new HttpSessionEventPublisher();
    }
}