package com.review.reviewservice.service;

import com.review.reviewservice.model.entity.User;
import com.review.reviewservice.model.entity.WebhookToken;
import com.review.reviewservice.model.repository.WebhookTokenRepository;
import jakarta.transaction.Transactional;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.web.server.ResponseStatusException;

import java.util.List;
import java.util.Optional;
import java.util.UUID;
@Service
@RequiredArgsConstructor
public class WebhookTokenService {

    private final WebhookTokenRepository webhookTokenRepository;

    /**
     * Enable webhook:
     * - dacă există tokenuri → activează primul
     * - dacă nu → generează unul nou
     */
    @Transactional
    public WebhookToken getOrCreateActiveToken(User user) {

        // Dezactivăm TOATE tokenurile existente ale utilizatorului
        List<WebhookToken> all = webhookTokenRepository.findAllByUser(user);
        all.forEach(t -> t.setActive(false));
        webhookTokenRepository.saveAll(all);   // salvăm dezactivarea

        // Generăm întotdeauna unul nou
        String newTokenValue = UUID.randomUUID().toString();
        WebhookToken newToken = createNewToken(newTokenValue, user);

        // Salvăm noul token activ
        webhookTokenRepository.save(newToken);

        return newToken;
    }

    /**
     * Paste token din UI:
     * - dacă există → îl activăm
     * - dacă nu → îl creăm
     */
    @Transactional
    public WebhookToken activateSpecificToken(String token, User user) {

        UUID.fromString(token);  // aruncă excepție dacă nu e UUID valid

        List<WebhookToken> all = webhookTokenRepository.findAllByUser(user);
        all.forEach(t -> t.setActive(false));

        Optional<WebhookToken> existing = webhookTokenRepository.findByUserAndToken(user, token);

        WebhookToken result;
        if (existing.isPresent()) {
            result = existing.get();
            result.setActive(true);
        } else {
            // IMPORTANT: NU cream token nou cu valoare introdusă de user
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST,
                    "Token-ul specificat nu există. Folosiți doar tokenuri generate de sistem.");
        }

        webhookTokenRepository.saveAll(all);
        return result;
    }

    @Transactional
    public void deactivateAll(User user) {
        List<WebhookToken> tokens = webhookTokenRepository.findAllByUser(user);
        tokens.forEach(t -> t.setActive(false));
        webhookTokenRepository.saveAll(tokens);
    }
    @Transactional
    public int deleteAllInactive(User user) {
        List<WebhookToken> inactiveTokens = webhookTokenRepository.findAllByUserAndActiveFalse(user);

        if (inactiveTokens.isEmpty()) {
            return 0;
        }

        webhookTokenRepository.deleteAll(inactiveTokens);
        return inactiveTokens.size();
    }

    private WebhookToken createNewToken(String token, User user) {
        WebhookToken wt = new WebhookToken();
        wt.setToken(token);
        wt.setUser(user);
        wt.setActive(true);
        return wt;
    }
}
