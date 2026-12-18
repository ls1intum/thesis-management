package de.tum.cit.aet.thesis.thesis.dto;

import com.fasterxml.jackson.annotation.JsonInclude;
import de.tum.cit.aet.thesis.thesis.constants.ThesisState;
import de.tum.cit.aet.thesis.thesis.constants.ThesisVisibility;
import de.tum.cit.aet.thesis.thesis.entity.Thesis;

import java.util.List;
import java.util.UUID;

/**
 * The part of a thesis that submitting the final grade changes. The client merges it into the thesis it already has,
 * which spares the server loading and mapping the proposals, files, feedback, presentations and AI summaries.
 *
 * @param thesisId the graded thesis
 * @param state the new state
 * @param visibility the visibility chosen with the grade
 * @param grade the final grade and its feedback
 * @param states the state history including the new state
 */
@JsonInclude(JsonInclude.Include.NON_EMPTY)
public record ThesisGradeResultDto(
		UUID thesisId,
		ThesisState state,
		ThesisVisibility visibility,
		ThesisDto.ThesisGradeDto grade,
		List<ThesisDto.ThesisStateChangeDto> states
) {

	public static ThesisGradeResultDto fromThesisEntity(Thesis thesis) {
		return new ThesisGradeResultDto(
				thesis.getId(),
				thesis.getState(),
				thesis.getVisibility(),
				ThesisDto.ThesisGradeDto.fromThesisEntity(thesis),
				ThesisDto.computeStateChanges(thesis)
		);
	}
}
