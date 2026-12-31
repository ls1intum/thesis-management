package de.tum.cit.aet.thesis.thesis.dto;

import com.fasterxml.jackson.annotation.JsonInclude;
import de.tum.cit.aet.thesis.core.group.dto.LightResearchGroupDto;
import de.tum.cit.aet.thesis.core.organization.dto.StudyProgramDto;
import de.tum.cit.aet.thesis.core.user.dto.LightUserDto;
import de.tum.cit.aet.thesis.core.user.dto.MinimalUserDto;
import de.tum.cit.aet.thesis.core.user.entity.User;
import de.tum.cit.aet.thesis.feedback.entity.AIReviewSummary;
import de.tum.cit.aet.thesis.feedback.model.AssessmentCategory;
import de.tum.cit.aet.thesis.feedback.model.ReviewType;
import de.tum.cit.aet.thesis.presentation.constants.ThesisPresentationState;
import de.tum.cit.aet.thesis.presentation.constants.ThesisPresentationType;
import de.tum.cit.aet.thesis.presentation.constants.ThesisPresentationVisibility;
import de.tum.cit.aet.thesis.presentation.entity.ThesisPresentation;
import de.tum.cit.aet.thesis.proposal.entity.ThesisProposal;
import de.tum.cit.aet.thesis.thesis.constants.ThesisAbstractSource;
import de.tum.cit.aet.thesis.thesis.constants.ThesisFeedbackCategory;
import de.tum.cit.aet.thesis.thesis.constants.ThesisFeedbackSeverity;
import de.tum.cit.aet.thesis.thesis.constants.ThesisFeedbackSource;
import de.tum.cit.aet.thesis.thesis.constants.ThesisFeedbackType;
import de.tum.cit.aet.thesis.thesis.constants.ThesisState;
import de.tum.cit.aet.thesis.thesis.constants.ThesisVisibility;
import de.tum.cit.aet.thesis.thesis.entity.Thesis;
import de.tum.cit.aet.thesis.thesis.entity.ThesisAssessment;
import de.tum.cit.aet.thesis.thesis.entity.ThesisFeedback;
import de.tum.cit.aet.thesis.thesis.entity.ThesisFile;
import de.tum.cit.aet.thesis.thesis.entity.ThesisStateChange;
import de.tum.cit.aet.thesis.thesis.entity.jsonb.ThesisMetadata;

import java.time.Instant;
import java.util.ArrayList;
import java.util.Comparator;
import java.util.List;
import java.util.Set;
import java.util.UUID;
import java.util.function.Function;

@JsonInclude(JsonInclude.Include.NON_EMPTY)
public record ThesisDto(
	UUID thesisId,
	String title,
	String type,
	String language,
	ThesisMetadata metadata,
	ThesisVisibility visibility,
	Set<String> keywords,
	String infoText,
	String abstractText,
	ThesisAbstractSource abstractSource,
	String abstractSuggestion,
	ThesisState state,
	UUID applicationId,
	Instant startDate,
	Instant endDate,
	Instant createdAt,
	LightResearchGroupDto researchGroup,
	StudyProgramDto studyProgram,
	String submissionPortalUrl,

	ThesisAssessmentDto assessment,
	List<ThesisProposalDto> proposals,
	List<ThesisFeedbackDto> feedback,
	List<ThesisFilesDto> files,
	ThesisGradeDto grade,
	List<ThesisAIReviewSummaryDto> aiReviewSummaries,

	List<ThesisPresentationDto> presentations,

	List<LightUserDto> students,
	List<LightUserDto> supervisors,
	List<LightUserDto> examiners,

	List<ThesisStateChangeDto> states,

	Instant anonymizedAt
) {

public static List<ThesisStateChangeDto> computeStateChanges(Thesis thesis) {
	List<ThesisStateChangeDto> states = new ArrayList<>();
	List<ThesisStateChange> stateChanges = thesis.getStates().stream()
		.sorted(Comparator.comparing(ThesisStateChange::getChangedAt)).toList();

	for (int i = 0; i < stateChanges.size(); i++) {
	ThesisStateChange stateChange = stateChanges.get(i);
	Instant endedAt =
		i + 1 < stateChanges.size() ? stateChanges.get(i + 1).getChangedAt() : Instant.now();

	if (stateChange.getId().getState() == ThesisState.FINISHED
		|| stateChange.getId().getState() == ThesisState.DROPPED_OUT) {
		endedAt = stateChange.getChangedAt();
	}

	states.add(ThesisStateChangeDto.fromStateChangeEntity(stateChange, endedAt));
	}

	return states;
}

public static ThesisDto fromThesisEntity(Thesis thesis, boolean supervisorAccess,
	boolean studentAccess) {
	if (thesis == null) {
	return null;
	}

	Function<User, LightUserDto> toUserDto = supervisorAccess ? LightUserDto::fromUserEntity : LightUserDto::withoutPersonalData;
	List<LightUserDto> students = thesis.getStudents().stream().map(toUserDto).toList();
	List<LightUserDto> supervisors = thesis.getSupervisors().stream().map(toUserDto).toList();
	List<LightUserDto> examiners = thesis.getExaminers().stream().map(toUserDto).toList();

	List<ThesisStateChangeDto> states = computeStateChanges(thesis);

	List<ThesisProposal> proposals = thesis.getProposals();
	List<ThesisAssessment> assessments = thesis.getAssessments();
	// They are kept, so they are back if the research group turns presentations on again
	List<ThesisPresentation> presentations = thesis.getResearchGroup().hasPresentations() ? thesis.getPresentations() : List.of();

	return new ThesisDto(
		thesis.getId(),
		thesis.getTitle(),
		thesis.getType(),
		thesis.getLanguage(),
		thesis.getMetadata(),
		thesis.getVisibility(),
		thesis.getKeywords(),
		thesis.getInfo(),
		thesis.getAbstractField(),
		thesis.getAbstractSource(),
		studentAccess ? thesis.getAbstractSuggestion() : null,
		thesis.getState(),
		thesis.getApplication() == null ? null : thesis.getApplication().getId(),
		thesis.getStartDate(),
		thesis.getEndDate(),
		thesis.getCreatedAt(),
		LightResearchGroupDto.fromResearchGroupEntity(thesis.getResearchGroup()),
		StudyProgramDto.fromStudyProgramEntity(thesis.getStudyProgram()),
		thesis.getSubmissionPortalUrl(),
		supervisorAccess && !assessments.isEmpty()
			? ThesisDto.ThesisAssessmentDto.fromAssessmentEntity(assessments.getFirst()) : null,
		proposals.stream().map(ThesisProposalDto::fromProposalEntity).toList(),
		thesis.getFeedback().stream().map(ThesisFeedbackDto::fromThesisFeedbackEntity).toList(),
		thesis.getFiles().stream().map(ThesisFilesDto::fromThesisFileEntity).toList(),
		studentAccess ? ThesisGradeDto.fromThesisEntity(thesis) : null,
		thesis.getAiReviewSummaries().stream().map(ThesisAIReviewSummaryDto::fromEntity).toList(),
		presentations.stream().map(ThesisPresentationDto::fromPresentationEntity).toList(),
		students,
		supervisors,
		examiners,
		states,
		thesis.getAnonymizedAt()
	);
}

public record ThesisAssessmentDto(
	String summary,
	String positives,
	String negatives,
	String gradeSuggestion,
	String createdAt,
	MinimalUserDto createdBy,
	List<ThesisGradeComponentDTO> gradeComponents
) {

	public static ThesisAssessmentDto fromAssessmentEntity(ThesisAssessment assessment) {
	if (assessment == null) {
		return null;
	}

	List<ThesisGradeComponentDTO> gradeComponents = assessment.getGradeComponents() != null
		? assessment.getGradeComponents().stream().map(ThesisGradeComponentDTO::fromEntity).toList()
		: List.of();

	return new ThesisAssessmentDto(
		assessment.getSummary(),
		assessment.getPositives(),
		assessment.getNegatives(),
		assessment.getGradeSuggestion(),
		assessment.getCreatedAt().toString(),
		MinimalUserDto.fromUserEntity(assessment.getCreatedBy()),
		gradeComponents
	);
	}
}

public record ThesisProposalDto(
	UUID proposalId,
	String filename,
	Instant createdAt,
	MinimalUserDto createdBy,
	Instant approvedAt,
	MinimalUserDto approvedBy
) {

	public static ThesisProposalDto fromProposalEntity(ThesisProposal proposal) {
	if (proposal == null) {
		return null;
	}

	return new ThesisProposalDto(
		proposal.getId(),
		proposal.getProposalFilename(),
		proposal.getCreatedAt(),
		MinimalUserDto.fromUserEntity(proposal.getCreatedBy()),
		proposal.getApprovedAt(),
		MinimalUserDto.fromUserEntity(proposal.getApprovedBy())
	);
	}
}

public record ThesisPresentationDto(
	UUID thesisId,
	UUID presentationId,
	ThesisPresentationState state,
	ThesisPresentationType type,
	ThesisPresentationVisibility visibility,
	String location,
	String streamUrl,
	String language,
	String presentationNoteHtml,
	Instant scheduledAt,
	Instant createdAt,
	MinimalUserDto createdBy
) {
	public static ThesisPresentationDto fromPresentationEntity(ThesisPresentation presentation) {
	if (presentation == null) {
		return null;
	}

	return new ThesisPresentationDto(
		presentation.getThesis().getId(),
		presentation.getId(),
		presentation.getState(),
		presentation.getType(),
		presentation.getVisibility(),
		presentation.getLocation(),
		presentation.getStreamUrl(),
		presentation.getLanguage(),
		presentation.getPresentationNoteHtml(),
		presentation.getScheduledAt(),
		presentation.getCreatedAt(),
		MinimalUserDto.fromUserEntity(presentation.getCreatedBy())
	);
	}
}

@JsonInclude(JsonInclude.Include.NON_EMPTY)
public record ThesisFeedbackDto(
	UUID feedbackId,
	ThesisFeedbackType type,
	String feedback,
	MinimalUserDto requestedBy,
	Instant requestedAt,
	Instant completedAt,
	ThesisFeedbackCategory category,
	ThesisFeedbackSeverity severity,
	ThesisFeedbackSource generationSource,
	UUID documentVersionId,
	// The earlier entry this one follows up, when its defect recurred in a newer version.
	UUID followsUpId,
	boolean deferredToSupervisor
) {

	public static ThesisFeedbackDto fromThesisFeedbackEntity(ThesisFeedback feedback) {
	if (feedback == null) {
		return null;
	}

	return new ThesisFeedbackDto(
		feedback.getId(),
		feedback.getType(),
		feedback.getFeedback(),
		MinimalUserDto.fromUserEntity(feedback.getRequestedBy()),
		feedback.getRequestedAt(),
		feedback.getCompletedAt(),
		feedback.getCategory(),
		feedback.getSeverity(),
		feedback.getGenerationSource(),
		feedback.getDocumentVersionId(),
		feedback.getFollowsUpId(),
		feedback.isDeferredToSupervisor()
	);
	}
}

@JsonInclude(JsonInclude.Include.NON_EMPTY)
public record ThesisAIReviewSummaryDto(
	ReviewType type,
	Integer score,
	AssessmentCategory assessment,
	String summary,
	// Points at the proposalId (PROPOSAL) or thesis fileId (THESIS) the review ran against. The
	// client compares it with the latest revision and hides the summary once it no longer matches.
	UUID documentVersionId,
	// Completed feedback entries this review found resolved in the reviewed version.
	List<UUID> resolvedFeedbackIds,
	Instant updatedAt
) {

	public static ThesisAIReviewSummaryDto fromEntity(AIReviewSummary summary) {
	if (summary == null) {
		return null;
	}

	return new ThesisAIReviewSummaryDto(
		summary.getType(),
		summary.getScore(),
		summary.getAssessment(),
		summary.getSummary(),
		summary.getDocumentVersionId(),
		summary.getResolvedFeedbackIds(),
		summary.getUpdatedAt()
	);
	}
}

public record ThesisFilesDto(
	UUID fileId,
	String type,
	String filename,
	String uploadName,
	Instant uploadedAt,
	MinimalUserDto uploadedBy
) {

	public static ThesisFilesDto fromThesisFileEntity(ThesisFile file) {
	if (file == null) {
		return null;
	}

	return new ThesisFilesDto(
		file.getId(),
		file.getType(),
		file.getFilename(),
		file.getUploadName(),
		file.getUploadedAt(),
		MinimalUserDto.fromUserEntity(file.getUploadedBy())
	);
	}
}

public record ThesisGradeDto(
	String finalGrade,
	String feedback
) {

	public static ThesisGradeDto fromThesisEntity(Thesis thesis) {
	if (thesis == null || thesis.getFinalGrade() == null) {
		return null;
	}

	return new ThesisGradeDto(
		thesis.getFinalGrade(),
		thesis.getFinalFeedback()
	);
	}
}

public record ThesisStateChangeDto(
	ThesisState state,
	Instant startedAt,
	Instant endedAt
) {

	public static ThesisStateChangeDto fromStateChangeEntity(ThesisStateChange stateChange,
		Instant endedAt) {
	if (stateChange == null) {
		return null;
	}

	return new ThesisStateChangeDto(
		stateChange.getId().getState(),
		stateChange.getChangedAt(),
		endedAt
	);
	}
}
}
