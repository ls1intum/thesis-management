package de.tum.cit.aet.thesis.thesis.dto;

import de.tum.cit.aet.thesis.thesis.constants.ThesisRoleName;
import de.tum.cit.aet.thesis.thesis.constants.ThesisState;

import java.time.Instant;
import java.util.UUID;

/**
 * What the dashboard needs to know about an unfinished thesis of a user, in one row per role the user holds on it.
 *
 * <p>This replaces loading whole theses with their collections: the dashboard only asks whether texts are blank and
 * whether proposals and presentations exist, which the database answers with counts.
 *
 * @param thesisId the ID of the thesis
 * @param title the title of the thesis
 * @param state the state of the thesis
 * @param startDate the start date, may be {@code null}
 * @param endDate the end date, may be {@code null}
 * @param role the role the user holds on the thesis
 * @param abstractStart the first characters of the abstract, enough to tell whether it is blank
 * @param infoStart the first characters of the additional information, enough to tell whether it is blank
 * @param proposalCount the number of proposals of the thesis
 * @param presentationCount the number of presentations of the thesis
 * @param draftedPresentationCount the number of presentations of the thesis that are still drafts
 */
public record ThesisTaskRow(
		UUID thesisId,
		String title,
		ThesisState state,
		Instant startDate,
		Instant endDate,
		ThesisRoleName role,
		String abstractStart,
		String infoStart,
		Long proposalCount,
		Long presentationCount,
		Long draftedPresentationCount
) {
	/** Whether the abstract is missing or blank. */
	public boolean abstractBlank() {
		return abstractStart == null || abstractStart.isBlank();
	}

	/** Whether the additional information is missing or blank. */
	public boolean infoBlank() {
		return infoStart == null || infoStart.isBlank();
	}
}
