package de.tum.cit.aet.thesis.core.security;

import de.tum.cit.aet.thesis.core.exception.request.AccessDeniedException;
import de.tum.cit.aet.thesis.core.group.entity.ResearchGroup;
import de.tum.cit.aet.thesis.core.session.security.UserSessionAuthentication;
import de.tum.cit.aet.thesis.core.user.entity.User;
import de.tum.cit.aet.thesis.core.user.service.AuthenticationService;
import lombok.RequiredArgsConstructor;
import org.springframework.context.annotation.Scope;
import org.springframework.context.annotation.ScopedProxyMode;
import org.springframework.security.core.Authentication;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.security.oauth2.server.resource.authentication.JwtAuthenticationToken;
import org.springframework.stereotype.Component;
import org.springframework.web.context.WebApplicationContext;

import java.util.UUID;

@Component
@Scope(value = WebApplicationContext.SCOPE_REQUEST, proxyMode = ScopedProxyMode.TARGET_CLASS)
@RequiredArgsConstructor
public class CurrentUserProvider {

private final AuthenticationService authenticationService;
private User cachedUser;

public User getUser() {
	if (cachedUser == null) {
		Authentication authentication = SecurityContextHolder.getContext().getAuthentication();
		if (authentication instanceof UserSessionAuthentication || authentication instanceof JwtAuthenticationToken) {
			cachedUser = authenticationService.getAuthenticatedUserWithResearchGroup(authentication);
		} else {
			throw new AccessDeniedException("Please login first.");
		}
	}
	return cachedUser;
}

/**
 * Returns the signed-in user, or null for a request without login. Meant for public endpoints that show more to
 * signed-in users.
 */
public User getUserOrNull() {
	Authentication authentication = SecurityContextHolder.getContext().getAuthentication();
	if (authentication instanceof UserSessionAuthentication || authentication instanceof JwtAuthenticationToken) {
		return getUser();
	}
	return null;
}

public ResearchGroup getResearchGroupOrThrow() {
	ResearchGroup researchGroup = getUser().getResearchGroup();
	if (!canSeeAllResearchGroups() && researchGroup == null) {
		throw new AccessDeniedException("Your account must be assigned to a research group.");
	}
	if (researchGroup != null && researchGroup.isArchived()) {
		throw new AccessDeniedException("The research group is archived.");
	}
	return researchGroup;
}

public boolean isAnonymous() {
	return getUser().hasNoGroup();
}

public boolean isStudent() {
	return getUser().hasAnyGroup("student");
}

public boolean isSupervisor() {
	return getUser().hasAnyGroup("advisor");
}

public boolean isExaminer() {
	return getUser().hasAnyGroup("supervisor");
}

public boolean isAdmin() {
	return getUser().hasAnyGroup("admin");
}

/** The research group that the user is a group admin of, or null. */
public UUID getAdministeredResearchGroupId() {
	ResearchGroup researchGroup = getUser().getResearchGroup();
	return researchGroup != null && getUser().hasAnyGroup("group-admin") ? researchGroup.getId() : null;
}

/** Stricter than {@link #assertCanAccessResearchGroup}, which lets everybody pass who also is a student. */
public void assertIsAdminOfResearchGroup(ResearchGroup target) {
	assertCanAccessResearchGroup(target);
	if (!getUser().isAdminOf(target)) {
		throw new AccessDeniedException("You are not an admin of this research group.");
	}
}

public boolean canSeeAllResearchGroups() {
	return isAnonymous() || isStudent() || isAdmin();
}

public void assertSameResearchGroupIfNotPrivileged(ResearchGroup target) {
	if (!canSeeAllResearchGroups()) {
		assertCanAccessResearchGroup(target);
	}
}

public void assertCanAccessResearchGroup(ResearchGroup target) {
	if (target != null && target.isArchived()) {
		throw new AccessDeniedException("The research group is archived.");
	}

	if (canSeeAllResearchGroups()) {
		return;
	}

	ResearchGroup own = getResearchGroupOrThrow();
	if (target == null || !own.getId().equals(target.getId())) {
		throw new AccessDeniedException("This resource is not part of your research group.");
	}
}
}
