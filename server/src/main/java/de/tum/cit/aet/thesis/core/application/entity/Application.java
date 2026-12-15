package de.tum.cit.aet.thesis.core.application.entity;

import de.tum.cit.aet.thesis.core.application.constants.ApplicationRejectReason;
import de.tum.cit.aet.thesis.core.application.constants.ApplicationState;
import de.tum.cit.aet.thesis.core.group.entity.ResearchGroup;
import de.tum.cit.aet.thesis.core.topic.entity.Topic;
import de.tum.cit.aet.thesis.core.user.entity.User;
import lombok.Getter;
import lombok.Setter;
import org.hibernate.annotations.CreationTimestamp;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.EnumType;
import jakarta.persistence.Enumerated;
import jakarta.persistence.FetchType;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.JoinColumn;
import jakarta.persistence.ManyToOne;
import jakarta.persistence.OneToMany;
import jakarta.persistence.OrderBy;
import jakarta.persistence.Table;
import jakarta.validation.constraints.NotNull;

import java.time.Instant;
import java.util.ArrayList;
import java.util.List;
import java.util.Optional;
import java.util.UUID;

@Getter
@Setter
@Entity
@Table(name = "applications")
public class Application {

	@Id
	@GeneratedValue(strategy = GenerationType.UUID)
	@Column(name = "application_id", nullable = false)
	private UUID id;

	@NotNull
	@ManyToOne(fetch = FetchType.EAGER, optional = false)
	@JoinColumn(name = "user_id", nullable = false)
	private User user;

	@ManyToOne(fetch = FetchType.LAZY)
	@JoinColumn(name = "topic_id")
	private Topic topic;

	@Column(name = "thesis_title")
	private String thesisTitle;

	@Column(name = "thesis_type")
	private String thesisType;

	@NotNull
	@Column(name = "motivation", nullable = false)
	private String motivation;

	@NotNull
	@Enumerated(EnumType.STRING)
	@Column(name = "state", nullable = false)
	private ApplicationState state;

	@NotNull
	@Column(name = "desired_start_date", nullable = false)
	private Instant desiredStartDate;

	@NotNull
	@Column(name = "comment")
	private String comment;

	@Enumerated(EnumType.STRING)
	@Column(name = "reject_reason")
	private ApplicationRejectReason rejectReason;

	@CreationTimestamp
	@NotNull
	@Column(name = "created_at", nullable = false)
	private Instant createdAt;

	@Column(name = "reviewed_at")
	private Instant reviewedAt;

	/**
	 * Server-side timestamp recording when the student accepted the privacy statement
	 * during application submission. This serves as the demonstrable proof of consent
	 * required by GDPR Art. 7(1).
	 *
	 * <p>Note: The client-side localStorage flag ({@code declarationOfConsentAccepted})
	 * in {@code UserInformationForm.tsx} is purely a UX convenience to pre-fill the
	 * consent checkbox across sessions. It is NOT used as proof of consent. The actual
	 * consent is recorded here at the moment the application is created on the server.</p>
	 */
	@Column(name = "consent_timestamp")
	private Instant consentTimestamp;

	/**
	 * When the application was created while its research group sends an application digest: the staff members
	 * get it in the next digest instead of a separate email. Null once the digest job has sent it, and for
	 * applications that were emailed individually.
	 *
	 * <p>Only written on insert. The digest job clears it with a bulk update, so a request that loaded the
	 * application before must not write the old value back when it saves the application.</p>
	 */
	@Column(name = "digest_pending_since", updatable = false)
	private Instant digestPendingSince;

	@NotNull
	@ManyToOne(fetch = FetchType.LAZY, optional = false)
	@JoinColumn(name = "research_group_id", nullable = false)
	private ResearchGroup researchGroup;

	@OneToMany(mappedBy = "application", fetch = FetchType.EAGER)
	@OrderBy("reviewedAt ASC")
	private List<ApplicationReviewer> reviewers = new ArrayList<>();

	public boolean hasReadAccess(User user) {
		if (user.hasAnyGroup("admin", "advisor", "supervisor")) {
			return true;
		}

		return this.user.getId().equals(user.getId());
	}

	public boolean hasEditAccess(User user) {
		if (user.hasAnyGroup("admin")) {
			return true;
		}

		return this.user.getId().equals(user.getId());
	}

	public boolean hasManagementAccess(User user) {
		return user.hasAnyGroup("admin", "advisor", "supervisor");
	}

	public Optional<ApplicationReviewer> getReviewer(User user) {
		for (ApplicationReviewer reviewer : getReviewers()) {
			if (reviewer.getUser().getId().equals(user.getId())) {
				return Optional.of(reviewer);
			}
		}

		return Optional.empty();
	}
}
