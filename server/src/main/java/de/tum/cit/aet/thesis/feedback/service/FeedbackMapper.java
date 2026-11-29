package de.tum.cit.aet.thesis.feedback.service;

import de.tum.cit.aet.thesis.feedback.dto.AIFeedbackDraftDTO;
import de.tum.cit.aet.thesis.feedback.model.EarlierFeedback;
import de.tum.cit.aet.thesis.feedback.model.Finding;
import de.tum.cit.aet.thesis.feedback.model.Location;
import de.tum.cit.aet.thesis.thesis.constants.ThesisFeedbackCategory;
import de.tum.cit.aet.thesis.thesis.constants.ThesisFeedbackSeverity;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;

import java.util.List;
import java.util.Locale;
import java.util.regex.Matcher;
import java.util.regex.Pattern;

/**
 * Turns a model's {@link Finding} into the shape thesis feedback uses: one plain-text string, a
 * category, and a severity. The severity and category tokens come from an LLM, so an unexpected
 * value is mapped to a catch-all rather than failing a review that has otherwise completed.
 *
 * <p>{@link #toCategory} and {@link #toSeverity} are also used on their own by the single-line
 * classification flow, which gets the same lenient treatment of the model's tokens.
 */
final class FeedbackMapper {
	private static final Logger log = LoggerFactory.getLogger(FeedbackMapper.class);

	private static final String FOLLOW_UP_LEAD = "Follow-up to ";
	private static final String DEFERRAL_LEAD = "Discuss with your supervisor: this issue keeps recurring after earlier "
			+ "feedback ";

	/**
	 * The reference {@link #toFollowUpDraft} puts in front of a follow-up or deferral. The quoted
	 * excerpt is bounded, so a text that merely starts like one is not consumed whole.
	 */
	private static final Pattern REFERENCE_PREFIX = Pattern.compile(
			Pattern.quote(FOLLOW_UP_LEAD) + "\".{1,200}?\": "
					+ "|" + Pattern.quote(DEFERRAL_LEAD) + "\\(\".{1,200}?\"\\)\\. ");

	private FeedbackMapper() {
	}

	/**
	 * Maps one finding to an editable draft.
	 *
	 * @param finding the finding to map
	 * @return the draft the preview flow returns and the auto flow persists
	 */
	static AIFeedbackDraftDTO toDraft(Finding finding) {
		return new AIFeedbackDraftDTO(toFeedbackText(finding), toCategory(finding.category()),
				toSeverity(finding.severity()));
	}

	/**
	 * Collapses a finding into a single feedback string: title, description, then a parenthetical
	 * hint naming the first location so the student knows where to look. Additional locations are
	 * dropped — {@code ThesisFeedback.feedback} is a plain TEXT column and we don't want to explode
	 * it into JSON just for this.
	 *
	 * <p>The text is stored and rendered verbatim (the feedback overview and the request-changes
	 * dialog both show it as plain text), so no Markdown markup is added here.
	 *
	 * @param finding the finding to render
	 * @return the feedback text; never blank
	 */
	static String toFeedbackText(Finding finding) {
		StringBuilder sb = new StringBuilder();
		append(sb, finding.title(), "");
		append(sb, finding.description(), " — ");

		List<Location> locations = finding.locations();
		if (!locations.isEmpty()) {
			String hint = locations.getFirst().describe();
			if (!hint.isEmpty()) {
				append(sb, "(" + hint + ")", " ");
			}
		}

		// Defensive fallback: shouldn't happen since the LLM contract requires a title.
		return sb.isEmpty() ? "AI feedback finding" : sb.toString();
	}

	/**
	 * Maps a recurring defect to a draft linked to the entry it follows up. The text names the
	 * original entry, so the link survives anywhere the text is shown without the UI's badge.
	 *
	 * @param finding  the restated defect
	 * @param original the earlier, completed entry whose defect recurs
	 * @param deferred whether the defect is handed to the supervisor rather than restated again
	 * @return the draft
	 */
	static AIFeedbackDraftDTO toFollowUpDraft(Finding finding, EarlierFeedback original, boolean deferred) {
		String reference = "\"" + IterationComparison.excerpt(original.text()) + "\"";
		String prefix = deferred
				? DEFERRAL_LEAD + "(" + reference + "). "
				: FOLLOW_UP_LEAD + reference + ": ";
		ThesisFeedbackCategory category = toCategory(finding.category());
		ThesisFeedbackSeverity severity = toSeverity(finding.severity());
		return new AIFeedbackDraftDTO(prefix + toFeedbackText(finding), category, severity, original.id(), deferred);
	}

	/**
	 * Drops the reference a follow-up or deferral text opens with, leaving the restated defect.
	 * Text without such a prefix, including one a supervisor rewrote, is returned unchanged.
	 *
	 * @param text the entry's text, whitespace already collapsed
	 * @return the text without its leading reference
	 */
	static String stripReference(String text) {
		Matcher matcher = REFERENCE_PREFIX.matcher(text);
		return matcher.lookingAt() && matcher.end() < text.length() ? text.substring(matcher.end()) : text;
	}

	private static void append(StringBuilder sb, String value, String separator) {
		if (value == null || value.isBlank()) {
			return;
		}
		if (!sb.isEmpty()) {
			sb.append(separator);
		}
		sb.append(value.strip());
	}

	static ThesisFeedbackCategory toCategory(String category) {
		if (category == null || category.isBlank()) {
			return null;
		}
		try {
			return ThesisFeedbackCategory.valueOf(category.trim().toUpperCase(Locale.ROOT));
		} catch (IllegalArgumentException ignored) {
			log.warn("Unknown AI category '{}' — mapping to OTHER", category);
			return ThesisFeedbackCategory.OTHER;
		}
	}

	static ThesisFeedbackSeverity toSeverity(String severity) {
		if (severity == null || severity.isBlank()) {
			return null;
		}
		try {
			return ThesisFeedbackSeverity.valueOf(severity.trim().toUpperCase(Locale.ROOT));
		} catch (IllegalArgumentException ignored) {
			log.warn("Unknown AI severity '{}' — mapping to MINOR", severity);
			return ThesisFeedbackSeverity.MINOR;
		}
	}
}
