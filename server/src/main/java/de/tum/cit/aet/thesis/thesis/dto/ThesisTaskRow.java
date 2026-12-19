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
 * @param abstractStart the first characters of the abstract
 * @param abstractLength the length of the abstract
 * @param infoStart the first characters of the additional information
 * @param infoLength the length of the additional information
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
		Integer abstractLength,
		String infoStart,
		Integer infoLength,
		Long proposalCount,
		Long presentationCount,
		Long draftedPresentationCount
) {
	/** The number of characters of a text that are read; longer texts are only read in full when this is not enough. */
	public static final int PREFIX_LENGTH = 64;

	/** Whether the first characters settle whether the text is blank: it is short, or those characters are not blank. */
	private static boolean decided(String start, Integer length) {
		return length == null || length == 0 || length <= PREFIX_LENGTH || !start.isBlank();
	}

	/** Whether the abstract can only be judged by reading all of it, because its first characters are blank. */
	public boolean abstractNeedsFullText() {
		return !decided(abstractStart, abstractLength);
	}

	/** Whether the additional information can only be judged by reading all of it. */
	public boolean infoNeedsFullText() {
		return !decided(infoStart, infoLength);
	}

	/** Whether the abstract is missing or blank, given its full text when {@link #abstractNeedsFullText()}. */
	public boolean abstractBlank(String fullText) {
		return (abstractNeedsFullText() ? fullText : abstractStart) == null
				|| (abstractNeedsFullText() ? fullText : abstractStart).isBlank();
	}

	/** Whether the additional information is missing or blank, given its full text when {@link #infoNeedsFullText()}. */
	public boolean infoBlank(String fullText) {
		return (infoNeedsFullText() ? fullText : infoStart) == null
				|| (infoNeedsFullText() ? fullText : infoStart).isBlank();
	}
}
