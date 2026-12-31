package de.tum.cit.aet.thesis.thesis.dto;

import com.fasterxml.jackson.annotation.JsonInclude;
import de.tum.cit.aet.thesis.core.group.dto.MinimalResearchGroupDto;
import de.tum.cit.aet.thesis.core.user.dto.MinimalUserDto;
import de.tum.cit.aet.thesis.presentation.constants.ThesisPresentationType;
import de.tum.cit.aet.thesis.presentation.entity.ThesisPresentation;
import de.tum.cit.aet.thesis.thesis.constants.ThesisState;
import de.tum.cit.aet.thesis.thesis.entity.Thesis;

import java.time.Instant;
import java.util.List;
import java.util.Set;
import java.util.UUID;

@JsonInclude(JsonInclude.Include.NON_EMPTY)
public record ThesisOverviewDto(
	UUID thesisId,
	String title,
	String type,
	ThesisState state,
	Instant startDate,
	Instant endDate,
	Instant createdAt,
	Set<String> keywords,
	List<MinimalUserDto> students,
	List<MinimalUserDto> supervisors,
	List<MinimalUserDto> examiners,
	MinimalResearchGroupDto researchGroup,
	List<ThesisDto.ThesisStateChangeDto> states,
	List<ThesisPresentationOverviewDto> presentations
) {

	@JsonInclude(JsonInclude.Include.NON_EMPTY)
	public record ThesisPresentationOverviewDto(
		UUID presentationId,
		ThesisPresentationType type,
		Instant scheduledAt
	) {
		public static ThesisPresentationOverviewDto fromPresentationEntity(ThesisPresentation presentation) {
			if (presentation == null) {
				return null;
			}

			return new ThesisPresentationOverviewDto(
				presentation.getId(),
				presentation.getType(),
				presentation.getScheduledAt()
			);
		}
	}

	public static ThesisOverviewDto fromThesisEntity(Thesis thesis) {
		if (thesis == null) {
			return null;
		}

		List<MinimalUserDto> students = thesis.getStudents().stream()
			.map(MinimalUserDto::fromUserEntity).toList();
		List<MinimalUserDto> supervisors = thesis.getSupervisors().stream()
			.map(MinimalUserDto::fromUserEntity).toList();
		List<MinimalUserDto> examiners = thesis.getExaminers().stream()
			.map(MinimalUserDto::fromUserEntity).toList();

		List<ThesisDto.ThesisStateChangeDto> states = ThesisDto.computeStateChanges(thesis);

		List<ThesisPresentationOverviewDto> presentations = thesis.getPresentations().stream()
			.filter(presentation -> thesis.getResearchGroup().hasPresentations())
			.map(ThesisPresentationOverviewDto::fromPresentationEntity).toList();

		return new ThesisOverviewDto(
			thesis.getId(),
			thesis.getTitle(),
			thesis.getType(),
			thesis.getState(),
			thesis.getStartDate(),
			thesis.getEndDate(),
			thesis.getCreatedAt(),
			thesis.getKeywords(),
			students,
			supervisors,
			examiners,
			MinimalResearchGroupDto.fromResearchGroupEntity(thesis.getResearchGroup()),
			states,
			presentations
		);
	}
}
