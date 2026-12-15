package de.tum.cit.aet.thesis.core.utility;

import de.tum.cit.aet.thesis.core.user.entity.User;
import de.tum.cit.aet.thesis.core.user.repository.UserRepository;
import lombok.Getter;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Component;
import org.thymeleaf.TemplateEngine;

import jakarta.mail.internet.InternetAddress;

import java.util.List;
import java.util.Objects;
import java.util.Set;
import java.util.UUID;

/** Provides mail configuration properties and access to chair member data for email sending. */
@Component
public class MailConfig {
	private static final Set<String> CHAIR_MEMBER_ROLES = Set.of("admin", "supervisor", "advisor");

	private final UserRepository userRepository;

	private final Boolean enabled;

	@Getter
	private final String clientHost;

	@Getter
	private final InternetAddress sender;

	@Getter
	private final TemplateEngine templateEngine;

	/**
	 * Injects mail-related configuration properties, the user repository, and the template engine.
	 *
	 * @param enabled whether email sending is enabled
	 * @param sender the sender email address
	 * @param clientHost the client host URL
	 * @param userRepository the user repository
	 * @param templateEngine the Thymeleaf template engine
	 */
	@Autowired
	public MailConfig(
			@Value("${thesis-management.mail.enabled}") boolean enabled,
			@Value("${thesis-management.mail.sender}") InternetAddress sender,
			@Value("${thesis-management.client.host}") String clientHost,
			UserRepository userRepository,
			TemplateEngine templateEngine
	) {
		this.enabled = enabled;
		this.sender = sender;
		// Strip trailing slashes so callers can safely concatenate paths starting with '/'
		// without producing double-slash URLs (e.g. ".../interview_booking/...").
		this.clientHost = clientHost == null ? null : clientHost.replaceAll("/+$", "");

		this.templateEngine = templateEngine;
		this.userRepository = userRepository;
	}

	/**
	 * Returns whether email sending is enabled.
	 *
	 * @return true if email sending is enabled
	 */
	public boolean isEnabled() {
		return enabled;
	}

	/**
	 * Returns all admin, supervisor, and advisor users belonging to the given research group.
	 *
	 * @param researchGroupId the research group ID
	 * @return the list of chair members
	 */
	public List<User> getChairMembers(UUID researchGroupId) {
		return userRepository.getRoleMembers(CHAIR_MEMBER_ROLES, researchGroupId);
	}

	/**
	 * Returns the same users as {@link #getChairMembers(UUID)}, with their notification settings loaded, for emails
	 * composed outside a request.
	 *
	 * @param researchGroupId the research group ID
	 * @return the list of chair members
	 */
	public List<User> getChairMembersWithNotificationSettings(UUID researchGroupId) {
		return userRepository.getRoleMembersWithNotificationSettings(CHAIR_MEMBER_ROLES, researchGroupId);
	}

	/**
	 * Returns all student users belonging to the given research group.
	 *
	 * @param researchGroupId the research group ID
	 * @return the list of students
	 */
	public List<User> getChairStudents(UUID researchGroupId) {
		return userRepository.getRoleMembers(Set.of("student"), researchGroupId);
	}

	/**
	 * Data transfer object holding mail configuration values for use in email templates.
	 *
	 * @param clientHost the client host URL
	 */
	public record MailConfigDto(
			String clientHost
	) {}

	/**
	 * Creates a MailConfigDto with the current configuration values, substituting empty strings for null values.
	 *
	 * @return the mail configuration DTO
	 */
	public MailConfigDto getConfigDto() {
		return new MailConfigDto(
				Objects.requireNonNullElse(getClientHost(), "")
		);
	}
}
