package de.tum.cit.aet.thesis.thesis.dto;

import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertTrue;

import de.tum.cit.aet.thesis.thesis.constants.ThesisRoleName;
import de.tum.cit.aet.thesis.thesis.constants.ThesisState;
import org.junit.jupiter.api.Test;

import java.util.UUID;

class ThesisTaskRowTest {
	private static final String BLANK_RUN = " ".repeat(ThesisTaskRow.PREFIX_LENGTH);

	/** A row as the query returns it: the first characters of a text and its length. */
	private static ThesisTaskRow row(String abstractText, String info) {
		return new ThesisTaskRow(UUID.randomUUID(), "Title", ThesisState.WRITING, null, null, ThesisRoleName.STUDENT,
				start(abstractText), length(abstractText), start(info), length(info), 0L, 0L, 0L, null, null);
	}

	private static String start(String text) {
		return text == null ? null : text.substring(0, Math.min(text.length(), ThesisTaskRow.PREFIX_LENGTH));
	}

	private static Integer length(String text) {
		return text == null ? null : text.length();
	}

	@Test
	void shortTextsAreJudgedWithoutReadingThemInFull() {
		assertFalse(row("An abstract", "Some info").needsFullText());
		assertFalse(row("An abstract", "Some info").hasBlankText(null));
		assertFalse(row("", "").needsFullText());
		assertTrue(row("", "Some info").hasBlankText(null));
		assertTrue(row("An abstract", "   \n\t").hasBlankText(null));
	}

	@Test
	void missingTextsCountAsBlank() {
		assertFalse(row(null, null).needsFullText());
		assertTrue(row(null, "Some info").hasBlankText(null));
		assertTrue(row("An abstract", null).hasBlankText(null));
	}

	@Test
	void aLongTextThatStartsWithContentIsJudgedFromItsFirstCharacters() {
		ThesisTaskRow row = row("Content " + "x".repeat(500), "Info " + "y".repeat(500));

		assertFalse(row.needsFullText());
		assertFalse(row.hasBlankText(null));
	}

	@Test
	void aLongTextThatStartsBlankMustBeReadInFull() {
		String abstractText = BLANK_RUN + "Actual abstract";
		ThesisTaskRow row = row(abstractText, "Some info");

		assertTrue(row.needsFullText());
		assertFalse(row.hasBlankText(new ThesisTexts(abstractText, "Some info")));
	}

	@Test
	void aLongTextThatIsBlankThroughoutStaysBlank() {
		String abstractText = BLANK_RUN + " \t\n".repeat(20);
		ThesisTaskRow row = row(abstractText, "Some info");

		assertTrue(row.needsFullText());
		assertTrue(row.hasBlankText(new ThesisTexts(abstractText, "Some info")));
	}

	@Test
	void bothTextsAreJudgedFromTheFullReadWhenOneOfThemNeedsIt() {
		// The row was read when the info had content; by the time the full texts are read the info was emptied. Both
		// verdicts come from the same read, so the thesis is not reported as complete from a mix of two states.
		ThesisTaskRow row = row(BLANK_RUN + "Actual abstract", "Some info");

		assertTrue(row.hasBlankText(new ThesisTexts(BLANK_RUN + "Actual abstract", "")));
	}
}
