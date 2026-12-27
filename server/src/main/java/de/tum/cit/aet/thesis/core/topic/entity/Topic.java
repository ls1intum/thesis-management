package de.tum.cit.aet.thesis.core.topic.entity;

import de.tum.cit.aet.thesis.core.group.entity.ResearchGroup;
import de.tum.cit.aet.thesis.core.topic.constants.TopicState;
import de.tum.cit.aet.thesis.core.user.entity.User;
import de.tum.cit.aet.thesis.thesis.constants.ThesisRoleName;
import lombok.Getter;
import lombok.Setter;
import org.hibernate.annotations.CreationTimestamp;
import org.hibernate.annotations.JdbcTypeCode;
import org.hibernate.annotations.UpdateTimestamp;
import org.hibernate.type.SqlTypes;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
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
import java.time.LocalDate;
import java.time.ZoneId;
import java.util.ArrayList;
import java.util.HashSet;
import java.util.List;
import java.util.Set;
import java.util.UUID;

@Getter
@Setter
@Entity
@Table(name = "topics")
public class Topic {
	private static final ZoneId UNIVERSITY_ZONE = ZoneId.of("Europe/Berlin");


	@Id
	@GeneratedValue(strategy = GenerationType.UUID)
	@Column(name = "topic_id", nullable = false)
	private UUID id;

	@NotNull
	@Column(name = "title", nullable = false)
	private String title;

	@JdbcTypeCode(SqlTypes.ARRAY)
	@Column(name = "thesis_types", columnDefinition = "text[]")
	private Set<String> thesisTypes = new HashSet<>();

	@NotNull
	@Column(name = "problem_statement", nullable = false)
	private String problemStatement;

	@NotNull
	@Column(name = "requirements", nullable = false)
	private String requirements;

	@NotNull
	@Column(name = "goals", nullable = false)
	private String goals;

	@NotNull
	@Column(name = "\"references\"", nullable = false)
	private String references;

	@Column(name = "closed_at")
	private Instant closedAt;

	@Column(name = "published_at")
	private Instant publishedAt;

	@UpdateTimestamp
	@NotNull
	@Column(name = "updated_at", nullable = false)
	private Instant updatedAt;

	@CreationTimestamp
	@NotNull
	@Column(name = "created_at", nullable = false)
	private Instant createdAt;

	@Column(name = "intended_start")
	private Instant intendedStart;

	@Column(name = "application_deadline")
	private Instant applicationDeadline;

	@Column(name = "applications_paused_at")
	private Instant applicationsPausedAt;

	@Column(name = "applications_resume_at")
	private Instant applicationsResumeAt;

	@NotNull
	@ManyToOne(fetch = FetchType.LAZY, optional = false)
	@JoinColumn(name = "created_by", nullable = false)
	private User createdBy;

	@NotNull
	@ManyToOne(fetch = FetchType.LAZY, optional = false)
	@JoinColumn(name = "research_group_id", nullable = false)
	private ResearchGroup researchGroup;

	@OneToMany(mappedBy = "topic", fetch = FetchType.EAGER)
	@OrderBy("position ASC")
	private List<TopicRole> roles = new ArrayList<>();

	public List<User> getSupervisors() {
		List<User> result = new ArrayList<>();

		for (TopicRole role : getRoles()) {
			if (role.getId().getRole() == ThesisRoleName.SUPERVISOR) {
				result.add(role.getUser());
			}
		}

		return result;
	}

	public List<User> getExaminers() {
		List<User> result = new ArrayList<>();

		for (TopicRole role : getRoles()) {
			if (role.getId().getRole() == ThesisRoleName.EXAMINER) {
				result.add(role.getUser());
			}
		}

		return result;
	}

	/**
	 * Returns whether new applications are paused at the given time. A pause without a resume date lasts
	 * until someone resumes it; a pause with a resume date ends on its own when that date is reached.
	 *
	 * @param now the current time
	 * @return true if a pause is set and its resume date (if any) has not been reached yet
	 */
	public boolean isApplicationsPaused(Instant now) {
		return this.applicationsPausedAt != null
				&& (this.applicationsResumeAt == null || now.isBefore(this.applicationsResumeAt));
	}

	/**
	 * Checks whether the day of the application deadline is over. Students can apply until the end of that day in the
	 * time zone of the university, no matter which time of the day is stored.
	 *
	 * @param now the current time
	 * @return true if the topic has a deadline and its day is over
	 */
	public boolean isApplicationDeadlinePassed(Instant now) {
		return this.applicationDeadline != null && this.applicationDeadline.isBefore(earliestOpenDeadline(now));
	}

	/**
	 * Returns the earliest application deadline that has not passed yet, for comparisons in queries.
	 *
	 * @param now the current time
	 * @return the start of the current day in the time zone of the university
	 */
	public static Instant earliestOpenDeadline(Instant now) {
		return LocalDate.ofInstant(now, UNIVERSITY_ZONE).atStartOfDay(UNIVERSITY_ZONE).toInstant();
	}

	public TopicState getTopicState() {
		return getTopicState(Instant.now());
	}

	/**
	 * Derives the topic state at the given time. Precedence: closed, draft, expired (deadline passed),
	 * paused, open. A topic whose deadline passes while it is paused is therefore expired.
	 *
	 * @param now the current time
	 * @return the topic state
	 */
	public TopicState getTopicState(Instant now) {
		if (this.closedAt != null) {
			return TopicState.CLOSED;
		} else if (this.publishedAt == null) {
			return TopicState.DRAFT;
		} else if (isApplicationDeadlinePassed(now)) {
			return TopicState.EXPIRED;
		} else if (isApplicationsPaused(now)) {
			return TopicState.PAUSED;
		} else {
			return TopicState.OPEN;
		}
	}
}
