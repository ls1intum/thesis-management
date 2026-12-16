package de.tum.cit.aet.thesis.core.application.dto;

import com.fasterxml.jackson.annotation.JsonInclude;

/**
 * What a (possibly anonymous) visitor may know about a research group's limit on open applications per student.
 *
 * @param maxOpenApplications the maximum number of open applications per student; absent if the group has no limit
 * @param openApplications the signed-in user's own open applications in the group; absent without login or limit
 */
@JsonInclude(JsonInclude.Include.NON_EMPTY)
public record ApplicationLimitDto(
		Integer maxOpenApplications,
		Long openApplications
) {
}
