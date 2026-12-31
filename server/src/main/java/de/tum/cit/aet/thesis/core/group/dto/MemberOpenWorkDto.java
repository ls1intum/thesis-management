package de.tum.cit.aet.thesis.core.group.dto;

import com.fasterxml.jackson.annotation.JsonInclude;
import de.tum.cit.aet.thesis.thesis.constants.ThesisRoleName;

import java.util.List;

/**
 * The open topics and theses of a research group that one of its members examines or supervises.
 *
 * @param topics the topics that are not closed
 * @param theses the theses that are neither finished nor dropped out
 * @param hiddenTheses the number of further such theses that the current user cannot open
 * @param roles the roles that the member has on the listed topics and theses
 */
@JsonInclude(JsonInclude.Include.NON_EMPTY)
public record MemberOpenWorkDto(List<OpenWorkItemDto> topics, List<OpenWorkItemDto> theses, long hiddenTheses,
		List<ThesisRoleName> roles) {
}
