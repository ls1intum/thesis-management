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
 * @param writingGuideLink the scientific writing guide of the research group, may be {@code null}
 * @param presentationsEnabled whether the research group uses presentations, {@code null} if it has no settings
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
		Long draftedPresentationCount,
		String writingGuideLink,
		Boolean presentationsEnabled
) {
	/** The number of characters of a text that are read; longer texts are only read in full when this is not enough. */
	public static final int PREFIX_LENGTH = 64;

	/** Whether presentations are part of the thesis: groups use them until they turn them off. */
	public boolean hasPresentations() {
		return !Boolean.FALSE.equals(presentationsEnabled);
	}

	/** Whether the first characters of a text settle whether it is blank: it is short, or those characters are not blank. */
	private static boolean decided(String start, Integer length) {
		return length == null || length == 0 || length <= PREFIX_LENGTH || !start.isBlank();
	}

	/**
	 * Whether the texts can only be judged by reading them in full, because the first characters of one of them are
	 * blank while more text follows.
	 */
	public boolean needsFullText() {
		return !decided(abstractStart, abstractLength) || !decided(infoStart, infoLength);
	}

	/**
	 * Whether the abstract or the additional information is missing or blank.
	 *
	 * @param fullTexts both texts read in full, required when {@link #needsFullText()}; both are judged from them
	 *                  then, so they always come from the same state of the thesis
	 * @return true if one of the texts is blank
	 */
	public boolean hasBlankText(ThesisTexts fullTexts) {
		String abstractText = fullTexts != null ? fullTexts.abstractText() : abstractStart;
		String infoText = fullTexts != null ? fullTexts.info() : infoStart;

		return abstractText == null || abstractText.isBlank() || infoText == null || infoText.isBlank();
	}
}
