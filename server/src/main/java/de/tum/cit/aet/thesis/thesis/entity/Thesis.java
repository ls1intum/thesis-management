package de.tum.cit.aet.thesis.thesis.entity;

import de.tum.cit.aet.thesis.core.application.entity.Application;
import de.tum.cit.aet.thesis.core.group.entity.ResearchGroup;
import de.tum.cit.aet.thesis.core.organization.entity.School;
import de.tum.cit.aet.thesis.core.organization.entity.StudyProgram;
import de.tum.cit.aet.thesis.core.user.entity.User;
import de.tum.cit.aet.thesis.feedback.entity.AIReviewSummary;
import de.tum.cit.aet.thesis.presentation.entity.ThesisPresentation;
import de.tum.cit.aet.thesis.proposal.entity.ThesisProposal;
import de.tum.cit.aet.thesis.thesis.constants.ThesisAbstractSource;
import de.tum.cit.aet.thesis.thesis.constants.ThesisRoleName;
import de.tum.cit.aet.thesis.thesis.constants.ThesisState;
import de.tum.cit.aet.thesis.thesis.constants.ThesisVisibility;
import de.tum.cit.aet.thesis.thesis.entity.jsonb.ThesisMetadata;
import lombok.Getter;
import lombok.Setter;
import org.hibernate.annotations.BatchSize;
import org.hibernate.annotations.CreationTimestamp;
import org.hibernate.annotations.JdbcTypeCode;
import org.hibernate.type.SqlTypes;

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
import java.util.HashSet;
import java.util.List;
import java.util.Optional;
import java.util.Set;
import java.util.UUID;

@Getter
@Setter
@Entity
@Table(name = "theses")
public class Thesis {

	@Id
	@GeneratedValue(strategy = GenerationType.UUID)
	@Column(name = "thesis_id", nullable = false)
	private UUID id;

	@NotNull
	@Column(name = "title", nullable = false)
	private String title;

	@NotNull
	@Column(name = "type", nullable = false)
	private String type;

	@NotNull
	@Column(name = "language", nullable = false)
	private String language;

	@NotNull
	@Column(name = "metadata", nullable = false, columnDefinition = "jsonb")
	@JdbcTypeCode(SqlTypes.JSON)
	private ThesisMetadata metadata;

	@NotNull
	@Column(name = "info", nullable = false)
	private String info;

	@NotNull
	@Column(name = "abstract", nullable = false)
	private String abstractField;

	@NotNull
	@Enumerated(EnumType.STRING)
	@Column(name = "abstract_source", nullable = false)
	private ThesisAbstractSource abstractSource = ThesisAbstractSource.MANUAL;

	@Column(name = "abstract_suggestion")
	private String abstractSuggestion;

	@NotNull
	@Enumerated(EnumType.STRING)
	@Column(name = "state", nullable = false)
	private ThesisState state;

	@NotNull
	@Enumerated(EnumType.STRING)
	@Column(name = "visibility", nullable = false)
	private ThesisVisibility visibility;

	@JdbcTypeCode(SqlTypes.ARRAY)
	@Column(name = "keywords", columnDefinition = "text[]", nullable = false)
	private Set<String> keywords = new HashSet<>();

	@ManyToOne(fetch = FetchType.LAZY)
	@JoinColumn(name = "application_id")
	private Application application;

	@Column(name = "final_grade")
	private String finalGrade;

	@Column(name = "final_feedback")
	private String finalFeedback;

	@Column(name = "start_date")
	private Instant startDate;

	@Column(name = "end_date")
	private Instant endDate;

	@CreationTimestamp
	@NotNull
	@Column(name = "created_at", nullable = false)
	private Instant createdAt;

	@Column(name = "anonymized_at")
	private Instant anonymizedAt;

	@Column(name = "anonymization_notified_at")
	private Instant anonymizationNotifiedAt;

	@NotNull
	@ManyToOne(fetch = FetchType.LAZY, optional = false)
	@JoinColumn(name = "research_group_id", nullable = false)
	private ResearchGroup researchGroup;

	@ManyToOne(fetch = FetchType.EAGER)
	@JoinColumn(name = "study_program_id")
	private StudyProgram studyProgram;

	@OneToMany(mappedBy = "thesis", fetch = FetchType.EAGER)
	@OrderBy("position ASC")
	private List<ThesisRole> roles = new ArrayList<>();

	@OneToMany(mappedBy = "thesis", fetch = FetchType.LAZY)
	@OrderBy("createdAt DESC")
	private List<ThesisProposal> proposals = new ArrayList<>();

	@OneToMany(mappedBy = "thesis", fetch = FetchType.LAZY)
	@OrderBy("createdAt DESC")
	private List<ThesisAssessment> assessments = new ArrayList<>();

	@OneToMany(mappedBy = "thesis", fetch = FetchType.LAZY)
	@OrderBy("scheduledAt ASC")
	@BatchSize(size = 50)
	private List<ThesisPresentation> presentations = new ArrayList<>();

	@OneToMany(mappedBy = "thesis", fetch = FetchType.LAZY)
	@OrderBy("requestedAt ASC")
	private List<ThesisFeedback> feedback = new ArrayList<>();

	@OneToMany(mappedBy = "thesis", fetch = FetchType.LAZY)
	@OrderBy("uploadedAt DESC")
	private List<ThesisFile> files = new ArrayList<>();

	@OneToMany(mappedBy = "thesis", fetch = FetchType.LAZY)
	private List<AIReviewSummary> aiReviewSummaries = new ArrayList<>();

	@OneToMany(mappedBy = "thesis", fetch = FetchType.EAGER)
	private Set<ThesisStateChange> states = new HashSet<>();

	public boolean isAnonymized() {
		return anonymizedAt != null;
	}

	public List<User> getStudents() {
		List<User> result = new ArrayList<>();

		for (ThesisRole role : getRoles()) {
			if (role.getId().getRole() == ThesisRoleName.STUDENT) {
				result.add(role.getUser());
			}
		}

		return result;
	}

	public List<User> getSupervisors() {
		List<User> result = new ArrayList<>();

		for (ThesisRole role : getRoles()) {
			if (role.getId().getRole() == ThesisRoleName.SUPERVISOR) {
				result.add(role.getUser());
			}
		}

		return result;
	}

	public List<User> getExaminers() {
		List<User> result = new ArrayList<>();

		for (ThesisRole role : getRoles()) {
			if (role.getId().getRole() == ThesisRoleName.EXAMINER) {
				result.add(role.getUser());
			}
		}

		return result;
	}

	public boolean hasExaminerAccess(User user) {
		if (user == null) {
			return false;
		}

		if (user.hasAnyGroup("admin")) {
			return true;
		}

		for (ThesisRole role : roles) {
			if (
					role.getId().getRole().equals(ThesisRoleName.EXAMINER) &&
							user.hasAnyGroup("supervisor") &&
							role.getUser().getId().equals(user.getId())
			) {
				return true;
			}
		}

		return false;
	}

	public boolean hasSupervisorAccess(User user) {
		if (user == null) {
			return false;
		}

		if (hasExaminerAccess(user)) {
			return true;
		}

		for (ThesisRole role : roles) {
			if (
					role.getId().getRole().equals(ThesisRoleName.SUPERVISOR) &&
							user.hasAnyGroup("advisor") &&
							role.getUser().getId().equals(user.getId())
			) {
				return true;
			}
		}

		return false;
	}

	/** Whether the user can change the people, dates and settings of the thesis. Grading and closing it need more. */
	public boolean hasConfigurationAccess(User user) {
		return hasSupervisorAccess(user) || (user != null && user.isAdminOf(researchGroup));
	}

	public boolean hasStudentAccess(User user) {
		if (user == null) {
			return false;
		}

		if (hasSupervisorAccess(user)) {
			return true;
		}

		for (ThesisRole role : roles) {
			if (role.getId().getRole().equals(ThesisRoleName.STUDENT) && role.getUser().getId()
					.equals(user.getId())) {
				return true;
			}
		}

		return false;
	}

	public boolean hasReadAccess(User user) {
		if (visibility == ThesisVisibility.PUBLIC && state == ThesisState.FINISHED) {
			return true;
		}

		if (user == null) {
			return false;
		}

		if (hasStudentAccess(user) || user.isAdminOf(researchGroup)) {
			return true;
		}

		if (visibility.equals(ThesisVisibility.PUBLIC)) {
			return true;
		}

		if (visibility.equals(ThesisVisibility.INTERNAL) && user.hasAnyGroup("advisor", "supervisor")) {
			return true;
		}

		return visibility.equals(ThesisVisibility.STUDENT) && user.hasAnyGroup("student", "advisor",
				"supervisor");
	}

	public Optional<ThesisPresentation> getPresentation(UUID presentationId) {
		for (ThesisPresentation presentation : getPresentations()) {
			if (presentation.getId().equals(presentationId)) {
				return Optional.of(presentation);
			}
		}

		return Optional.empty();
	}

	public Optional<ThesisFeedback> getFeedbackItem(UUID feedbackId) {
		for (ThesisFeedback item : getFeedback()) {
			if (item.getId().equals(feedbackId)) {
				return Optional.of(item);
			}
		}

		return Optional.empty();
	}

	public Optional<ThesisFile> getFileById(UUID fileId) {
		for (ThesisFile item : getFiles()) {
			if (item.getId().equals(fileId)) {
				return Optional.of(item);
			}
		}

		return Optional.empty();
	}

	public Optional<ThesisFile> getLatestFile(String type) {
		for (ThesisFile item : getFiles()) {
			if (item.getType().equals(type)) {
				return Optional.of(item);
			}
		}

		return Optional.empty();
	}

	public Optional<ThesisProposal> getProposalById(UUID proposalId) {
		for (ThesisProposal item : getProposals()) {
			if (item.getId().equals(proposalId)) {
				return Optional.of(item);
			}
		}

		return Optional.empty();
	}

	/**
	 * Returns the portal students submit this thesis to, if the organisation defines one: the portal of the
	 * school of the thesis' study program, otherwise the portal of the research group's school. {@code null}
	 * means that the instance default applies.
	 *
	 * @return the thesis portal URL or {@code null}
	 */
	public String getSubmissionPortalUrl() {
		School programSchool = studyProgram == null ? null : studyProgram.getSchool();

		if (programSchool != null && programSchool.getThesisPortalUrl() != null && !programSchool.getThesisPortalUrl().isBlank()) {
			return programSchool.getThesisPortalUrl();
		}

		School groupSchool = researchGroup == null ? null : researchGroup.getSchool();

		if (groupSchool != null && groupSchool.getThesisPortalUrl() != null && !groupSchool.getThesisPortalUrl().isBlank()) {
			return groupSchool.getThesisPortalUrl();
		}

		return null;
	}
}
