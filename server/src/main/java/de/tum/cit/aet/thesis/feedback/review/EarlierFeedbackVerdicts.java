package de.tum.cit.aet.thesis.feedback.review;

import com.fasterxml.jackson.annotation.JsonCreator;
import org.jspecify.annotations.Nullable;

import java.util.List;
import java.util.Locale;
import java.util.Objects;

/**
 * Structured-output target of the comparison call in {@link EarlierFeedbackChecker}: one verdict
 * per completed earlier feedback entry.
 *
 * @param verdicts the verdicts; never {@code null}
 */
public record EarlierFeedbackVerdicts(List<Verdict> verdicts) {
	/** Canonicalizes {@code verdicts}: a model may omit the list or put nulls in it. */
	public EarlierFeedbackVerdicts {
		verdicts = verdicts == null ? List.of() : verdicts.stream().filter(Objects::nonNull).toList();
	}

	/**
	 * The verdict on one earlier entry.
	 *
	 * @param ref         the entry's ref as given, e.g. {@code E3}
	 * @param status      whether the entry's defect is gone, still there, or cannot be judged;
	 *                    never {@code null}
	 * @param page        for PERSISTS: the 1-based page of the new version that shows the defect
	 * @param section     for PERSISTS: the section of the new version that shows the defect
	 * @param quote       for PERSISTS: a verbatim passage of the new version showing the defect
	 * @param title       for PERSISTS: a one-line restatement of the defect
	 * @param explanation for PERSISTS: a more explicit explanation, with an example of a
	 *                    conforming passage
	 */
	public record Verdict(String ref, Status status, @Nullable Integer page, @Nullable String section,
			@Nullable String quote, @Nullable String title, @Nullable String explanation) {
		/** Canonicalizes {@code status}: a verdict without one makes no claim either way. */
		public Verdict {
			status = Objects.requireNonNullElse(status, Status.UNCLEAR);
		}
	}

	/** The model's answer on one earlier entry. */
	public enum Status {
		/** The new version no longer shows the defect. */
		RESOLVED,
		/** The defect still occurs, or occurs again elsewhere. */
		PERSISTS,
		/** The document does not show whether the defect is gone. */
		UNCLEAR;

		/**
		 * Lenient deserialization of the model's token: case and surrounding whitespace are ignored,
		 * and an unknown token is read as {@link #UNCLEAR} rather than failing the comparison, so
		 * one odd verdict cannot discard the others.
		 *
		 * @param value the raw token
		 * @return the matching status, {@link #UNCLEAR} when blank or unknown
		 */
		@JsonCreator(mode = JsonCreator.Mode.DELEGATING)
		public static Status fromJson(String value) {
			if (value == null) {
				return UNCLEAR;
			}
			return switch (value.strip().toUpperCase(Locale.ROOT)) {
				case "RESOLVED" -> RESOLVED;
				case "PERSISTS" -> PERSISTS;
				default -> UNCLEAR;
			};
		}
	}
}
