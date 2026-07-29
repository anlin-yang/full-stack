package com.example.fullstack.identity.application;

import com.example.fullstack.identity.domain.UserAccount;
import com.example.fullstack.identity.infrastructure.UserAccountMapper;
import com.example.fullstack.identity.infrastructure.UserAccountMapper.MutableUserAccount;
import org.springframework.dao.DuplicateKeyException;
import org.springframework.security.core.userdetails.User;
import org.springframework.security.core.userdetails.UserDetails;
import org.springframework.security.core.userdetails.UserDetailsService;
import org.springframework.security.core.userdetails.UsernameNotFoundException;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.Locale;

@Service
public class IdentityService implements UserDetailsService {

    private final UserAccountMapper userAccountMapper;
    private final PasswordEncoder passwordEncoder;

    public IdentityService(UserAccountMapper userAccountMapper, PasswordEncoder passwordEncoder) {
        this.userAccountMapper = userAccountMapper;
        this.passwordEncoder = passwordEncoder;
    }

    @Transactional
    public long register(String email, String displayName, String rawPassword) {
        String normalizedEmail = email.strip().toLowerCase(Locale.ROOT);
        MutableUserAccount user = new MutableUserAccount(
                normalizedEmail,
                displayName.strip(),
                passwordEncoder.encode(rawPassword)
        );
        try {
            userAccountMapper.insert(user);
        } catch (DuplicateKeyException exception) {
            throw new EmailAlreadyRegisteredException(normalizedEmail);
        }
        return user.getId();
    }

    public UserAccount findRequired(String email) {
        return userAccountMapper.findByEmail(email.toLowerCase(Locale.ROOT))
                .orElseThrow(() -> new UsernameNotFoundException("User not found"));
    }

    @Override
    public UserDetails loadUserByUsername(String username) throws UsernameNotFoundException {
        UserAccount account = findRequired(username);
        return User.withUsername(account.email())
                .password(account.passwordHash())
                .disabled(!account.enabled())
                .roles("USER")
                .build();
    }

    public static final class EmailAlreadyRegisteredException extends RuntimeException {
        public EmailAlreadyRegisteredException(String email) {
            super("Email already registered: " + email);
        }
    }
}
