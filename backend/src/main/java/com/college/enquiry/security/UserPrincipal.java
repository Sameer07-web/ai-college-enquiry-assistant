package com.college.enquiry.security;

import com.college.enquiry.entity.PlatformRole;
import com.college.enquiry.entity.User;
import org.springframework.security.core.GrantedAuthority;
import org.springframework.security.core.authority.SimpleGrantedAuthority;
import org.springframework.security.core.userdetails.UserDetails;

import java.io.Serial;
import java.util.Collection;
import java.util.List;

/**
 * Serializable authenticated user principal stored in Spring SecurityContext / Spring Session.
 */
public class UserPrincipal implements UserDetails {

    @Serial
    private static final long serialVersionUID = 1L;

    private final Long id;
    private final String userId;
    private final String email;
    private final String fullName;
    private final String passwordHash;
    private final PlatformRole platformRole;
    private final boolean enabled;
    private final boolean emailVerified;

    public UserPrincipal(User user) {
        this.id = user.getId();
        this.userId = user.getUserId();
        this.email = user.getEmailNormalized();
        this.fullName = user.getFullName();
        this.passwordHash = user.getPasswordHash() != null ? user.getPasswordHash() : "";
        this.platformRole = user.getPlatformRole();
        this.enabled = user.isEnabled();
        this.emailVerified = user.isEmailVerified();
    }

    public Long getId() {
        return id;
    }

    public String getUserId() {
        return userId;
    }

    public String getEmail() {
        return email;
    }

    public String getFullName() {
        return fullName;
    }

    public PlatformRole getPlatformRole() {
        return platformRole;
    }

    public boolean isEmailVerified() {
        return emailVerified;
    }

    public boolean isPlatformAdmin() {
        return platformRole == PlatformRole.PLATFORM_ADMIN;
    }

    @Override
    public Collection<? extends GrantedAuthority> getAuthorities() {
        if (platformRole == PlatformRole.PLATFORM_ADMIN) {
            return List.of(
                    new SimpleGrantedAuthority("ROLE_PLATFORM_ADMIN"),
                    new SimpleGrantedAuthority("ROLE_SUPER_ADMIN"),
                    new SimpleGrantedAuthority("ROLE_USER")
            );
        }
        return List.of(
                new SimpleGrantedAuthority("ROLE_USER"),
                new SimpleGrantedAuthority("ROLE_STUDENT")
        );
    }

    @Override
    public String getPassword() {
        return passwordHash;
    }

    @Override
    public String getUsername() {
        return email;
    }

    @Override
    public boolean isAccountNonExpired() {
        return true;
    }

    @Override
    public boolean isAccountNonLocked() {
        return true;
    }

    @Override
    public boolean isCredentialsNonExpired() {
        return true;
    }

    @Override
    public boolean isEnabled() {
        return enabled;
    }
}
