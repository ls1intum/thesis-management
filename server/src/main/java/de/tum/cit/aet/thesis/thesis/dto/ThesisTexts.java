package de.tum.cit.aet.thesis.thesis.dto;

/**
 * The full abstract and additional information of a thesis, read together in one statement.
 *
 * @param abstractText the abstract, may be {@code null}
 * @param info the additional information, may be {@code null}
 */
public record ThesisTexts(String abstractText, String info) {
}
