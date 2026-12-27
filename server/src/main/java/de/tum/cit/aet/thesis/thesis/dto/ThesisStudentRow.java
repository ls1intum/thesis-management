package de.tum.cit.aet.thesis.thesis.dto;

import java.util.UUID;
import java.util.stream.Collectors;
import java.util.stream.Stream;

/**
 * The name of one student of a thesis.
 *
 * @param thesisId the ID of the thesis
 * @param firstName the first name, may be {@code null}
 * @param lastName the last name, may be {@code null}
 */
public record ThesisStudentRow(UUID thesisId, String firstName, String lastName) {
	/**
	 * Joins the parts of the name that are known.
	 *
	 * @return the name to show
	 */
	public String fullName() {
		String name = Stream.of(firstName, lastName)
				.filter(part -> part != null && !part.isBlank())
				.collect(Collectors.joining(" "));

		return name.isEmpty() ? "a student without a name" : name;
	}
}
