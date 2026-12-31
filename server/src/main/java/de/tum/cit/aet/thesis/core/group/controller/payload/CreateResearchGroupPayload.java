package de.tum.cit.aet.thesis.core.group.controller.payload;


import java.util.UUID;

/**
 * The data of a research group.
 *
 * @param successors who takes over the open work of the previous head, only used when the head changes
 */
public record CreateResearchGroupPayload(
	String headUsername,
	String name,
	String abbreviation,
	String campus,
	String description,
	String websiteUrl,
	UUID schoolId,
	UUID departmentId,
	WorkSuccessorsPayload successors
) {
	public CreateResearchGroupPayload(
		String headUsername,
		String name,
		String abbreviation,
		String campus,
		String description,
		String websiteUrl
	) {
		this(headUsername, name, abbreviation, campus, description, websiteUrl, null, null, null);
	}

	public CreateResearchGroupPayload(
		String headUsername,
		String name,
		String abbreviation,
		String campus,
		String description,
		String websiteUrl,
		UUID schoolId,
		UUID departmentId
	) {
		this(headUsername, name, abbreviation, campus, description, websiteUrl, schoolId, departmentId, null);
	}

}
