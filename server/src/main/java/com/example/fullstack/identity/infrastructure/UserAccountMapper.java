package com.example.fullstack.identity.infrastructure;

import com.example.fullstack.identity.domain.UserAccount;
import org.apache.ibatis.annotations.Insert;
import org.apache.ibatis.annotations.Mapper;
import org.apache.ibatis.annotations.Options;
import org.apache.ibatis.annotations.Param;
import org.apache.ibatis.annotations.Select;

import java.util.Optional;

@Mapper
public interface UserAccountMapper {

    @Select("""
            SELECT id, email, display_name, password_hash, enabled, created_at
            FROM app_user
            WHERE email = #{email}
            """)
    Optional<UserAccount> findByEmail(String email);

    @Insert("""
            INSERT INTO app_user (email, display_name, password_hash, enabled)
            VALUES (#{email}, #{displayName}, #{passwordHash}, TRUE)
            """)
    @Options(useGeneratedKeys = true, keyProperty = "id")
    int insert(MutableUserAccount user);

    final class MutableUserAccount {
        private Long id;
        private final String email;
        private final String displayName;
        private final String passwordHash;

        public MutableUserAccount(String email, String displayName, String passwordHash) {
            this.email = email;
            this.displayName = displayName;
            this.passwordHash = passwordHash;
        }

        public Long getId() {
            return id;
        }

        public void setId(Long id) {
            this.id = id;
        }

        public String getEmail() {
            return email;
        }

        public String getDisplayName() {
            return displayName;
        }

        public String getPasswordHash() {
            return passwordHash;
        }
    }
}
