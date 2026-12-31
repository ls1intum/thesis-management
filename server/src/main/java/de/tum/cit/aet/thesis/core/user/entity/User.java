package de.tum.cit.aet.thesis.core.user.entity;

import de.tum.cit.aet.thesis.core.group.entity.ResearchGroup;
import de.tum.cit.aet.thesis.core.notification.entity.NotificationSetting;
import de.tum.cit.aet.thesis.core.organization.entity.StudyProgram;
import lombok.Getter;
import lombok.Setter;
import org.hibernate.annotations.BatchSize;
import org.hibernate.annotations.CreationTimestamp;
import org.hibernate.annotations.DynamicUpdate;
import org.hibernate.annotations.JdbcTypeCode;
import org.hibernate.annotations.UpdateTimestamp;
import org.hibernate.type.SqlTypes;

import jakarta.mail.internet.InternetAddress;
import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.FetchType;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.JoinColumn;
import jakarta.persistence.ManyToOne;
import jakarta.persistence.OneToMany;
import jakarta.persistence.Table;
import jakarta.validation.constraints.NotNull;

import java.time.Instant;
import java.util.ArrayList;
import java.util.HashMap;
import java.util.HashSet;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.UUID;

/**
 * A user of the application.
 *
 * <p>Updates only write the columns that changed ({@link DynamicUpdate}). A user is loaded and saved by many requests,
 * for example the sync of the profile on every page load. If these wrote all columns, a request working on a copy it
 * loaded earlier would silently revert columns another request changed in the meantime, such as the profile picture
 * or an uploaded document. This applies to entities that stay managed for the whole request. A user that was loaded
 * in one call and saved in another is merged as a whole, so such jobs must update the single column with a query
 * instead of saving the entity.</p>
 */
@Getter
@Setter
@Entity
@DynamicUpdate
@Table(name = "users")
public class User {
	@Id
	@GeneratedValue(strategy = GenerationType.UUID)
	@Column(name = "user_id", nullable = false)
	private UUID id;

	@NotNull
	@Column(name = "university_id", nullable = false)
	private String universityId;

	@Column(name = "matriculation_number")
	private String matriculationNumber;

	@Column(name = "email")
	private String email;

	@Column(name = "avatar")
	private String avatar;

	@Column(name = "avatar_prompt_dismissed_at")
	private Instant avatarPromptDismissedAt;

	@Column(name = "first_name")
	private String firstName;

	@Column(name = "last_name")
	private String lastName;

	@Column(name = "gender")
	private String gender;

	@Column(name = "nationality")
	private String nationality;

	@Column(name = "cv_filename")
	private String cvFilename;

	@Column(name = "degree_filename")
	private String degreeFilename;

	@Column(name = "examination_filename")
	private String examinationFilename;

	@Column(name = "study_degree")
	private String studyDegree;

	@ManyToOne(fetch = FetchType.EAGER)
	@JoinColumn(name = "study_program_id")
	private StudyProgram studyProgram;

	/**
	 * The former free-text study program. It is no longer read or written; the column only stays for one release
	 * so the migration can be rolled back. It is mapped so account deletion can still clear the personal data in it.
	 */
	@Column(name = "study_program")
	private String legacyStudyProgram;

	@Column(name = "projects")
	private String projects;

	@Column(name = "interests")
	private String interests;

	@Column(name = "special_skills")
	private String specialSkills;

	@JdbcTypeCode(SqlTypes.JSON)
	@Column(name = "custom_data", columnDefinition = "jsonb")
	private Map<String, String> customData = new HashMap<>();

	@Column(name = "disabled", nullable = false)
	private boolean disabled = false;

	@Column(name = "anonymized_at")
	private Instant anonymizedAt;

	@Column(name = "deletion_requested_at")
	private Instant deletionRequestedAt;

	@Column(name = "deletion_scheduled_for")
	private Instant deletionScheduledFor;

	@Column(name = "enrolled_at")
	private Instant enrolledAt;

	@UpdateTimestamp
	@NotNull
	@Column(name = "updated_at", nullable = false)
	private Instant updatedAt;

	@Column(name = "last_login_at")
	private Instant lastLoginAt;

	@CreationTimestamp
	@NotNull
	@Column(name = "joined_at", nullable = false)
	private Instant joinedAt;

	@ManyToOne(fetch = FetchType.LAZY)
	@JoinColumn(name = "research_group_id")
	private ResearchGroup researchGroup;

	@OneToMany(mappedBy = "user", fetch = FetchType.EAGER)
	private Set<UserGroup> groups = new HashSet<>();

	@OneToMany(mappedBy = "user", fetch = FetchType.LAZY)
	@BatchSize(size = 50)
	private List<NotificationSetting> notificationSettings = new ArrayList<>();

	public InternetAddress getEmail() {
		try {
			return new InternetAddress(email);
		} catch (Exception e) {
			return null;
		}
	}

	public String getAdjustedAvatar() {
		if (avatar != null && !avatar.isBlank()) {
			return avatar;
		}

		return null;
	}

	public boolean isAvatarPromptDismissed() {
		return avatarPromptDismissedAt != null;
	}

	public String getStudyProgramName() {
		return studyProgram == null ? null : studyProgram.getName();
	}

	public boolean isAnonymized() {
		return anonymizedAt != null;
	}

	public boolean hasNoGroup() {
		return groups.isEmpty();
	}

	public boolean hasAnyGroup(String... groups) {
		for (String group : groups) {
			for (UserGroup userGroup : getGroups()) {
				if (userGroup.getId().getGroup().equals(group)) {
					return true;
				}
			}
		}

		return false;
	}

	public boolean hasFullAccess(User user) {
		if (user.hasAnyGroup("admin", "supervisor", "advisor")) {
			return true;
		}

		return id.equals(user.getId());
	}

	/** Whether the user manages the given research group: as admin of the application, or as admin of this very group. */
	public boolean isAdminOf(ResearchGroup target) {
		if (hasAnyGroup("admin")) {
			return true;
		}

		return hasAnyGroup("group-admin") && target != null && researchGroup != null
				&& researchGroup.getId().equals(target.getId());
	}

	public boolean isNotificationEnabled(String name) {
		for (NotificationSetting setting : getNotificationSettings()) {
			if (setting.getId().getName().equals(name) && setting.getEmail().equals("none")) {
				return false;
			}
		}

		return true;
	}

	public String getNotificationEmail(String notificationName) {
		for (NotificationSetting setting : getNotificationSettings()) {
			if (setting.getId().getName().equals(notificationName)) {
				return setting.getEmail();
			}
		}

		//Default value when it is not in the database -> For new applications, we need a diffrent value since it is not a true or false toggle
		if (notificationName.equals("new-applications")) {
			return "own";
		} else {
			return "all";
		}
	}
}
