package de.tum.cit.aet.thesis.core.group.controller.payload;

/**
 * Who takes over the open topics and theses of a person who leaves a research group. Without a successor the person
 * keeps the role.
 *
 * @param examiner the university ID of the new examiner, may be {@code null}
 * @param supervisor the university ID of the new supervisor, may be {@code null}
 */
public record WorkSuccessorsPayload(String examiner, String supervisor) {
}
