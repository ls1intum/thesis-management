package de.tum.cit.aet.thesis.core.application.dto;

import de.tum.cit.aet.thesis.core.application.constants.ApplicationRejectReason;
import de.tum.cit.aet.thesis.core.application.constants.ApplicationReviewReason;
import de.tum.cit.aet.thesis.core.application.constants.ApplicationState;
import de.tum.cit.aet.thesis.core.application.entity.Application;
import de.tum.cit.aet.thesis.core.application.entity.ApplicationReviewer;
import de.tum.cit.aet.thesis.core.group.dto.LightResearchGroupDto;
import de.tum.cit.aet.thesis.core.topic.dto.TopicDto;
import de.tum.cit.aet.thesis.core.user.dto.MinimalUserDto;
import de.tum.cit.aet.thesis.core.user.dto.UserDto;

import java.time.Instant;
import java.util.List;
import java.util.Map;
import java.util.UUID;

public record ApplicationDto(
	UUID applicationId,
	UserDto user,
	TopicDto topic,
	String thesisTitle,
	String thesisType,
	String motivation,
	ApplicationState state,
	Instant desiredStartDate,
	String comment,
	ApplicationRejectReason rejectReason,
	Instant createdAt,
	List<ApplicationReviewerDto> reviewers,
	Instant reviewedAt,
	LightResearchGroupDto researchGroup,
	Map<ApplicationState, Long> studentApplicationCounts
) {

public static ApplicationDto fromApplicationEntity(Application application,
	boolean protectedData) {
	return fromApplicationEntity(application, protectedData, null);
}

/**
 * Converts an application, optionally with the number of applications its student submitted to the same
 * research group per state. Pass the counts only to staff who may review the application.
 *
 * @param application the application to convert
 * @param protectedData whether to include data only staff may see (comment, reviewers)
 * @param studentApplicationCounts the student's applications in this research group per state, or null to omit them
 * @return the converted application, or null if the application is null
 */
public static ApplicationDto fromApplicationEntity(Application application,
	boolean protectedData, Map<ApplicationState, Long> studentApplicationCounts) {
	if (application == null) {
	return null;
	}

	return new ApplicationDto(
		application.getId(),
		UserDto.fromUserEntity(application.getUser()),
		TopicDto.fromTopicEntity(application.getTopic()),
		application.getTopic() != null ? application.getTopic().getTitle()
			: application.getThesisTitle(),
		application.getThesisType(),
		application.getMotivation(),
		application.getState(),
		application.getDesiredStartDate(),
		protectedData ? application.getComment() : null,
		application.getRejectReason(),
		application.getCreatedAt(),
		protectedData ? application.getReviewers().stream()
			.map(ApplicationReviewerDto::fromApplicationReviewerEntity).toList() : null,
		application.getReviewedAt(),
		LightResearchGroupDto.fromResearchGroupEntity(application.getResearchGroup()),
		protectedData ? studentApplicationCounts : null
	);
}

public record ApplicationReviewerDto(
	MinimalUserDto user,
	ApplicationReviewReason reason,
	Instant reviewedAt
) {

	public static ApplicationReviewerDto fromApplicationReviewerEntity(
		ApplicationReviewer reviewer) {
	if (reviewer == null) {
		return null;
	}

	return new ApplicationReviewerDto(
		MinimalUserDto.fromUserEntity(reviewer.getUser()),
		reviewer.getReason(),
		reviewer.getReviewedAt()
	);
	}
}
}
