package de.tum.cit.aet.thesis.interview.dto;

import com.fasterxml.jackson.annotation.JsonInclude;

/**
 * Secret part of the address of the user's own interview calendar.
 *
 * @param token the last part of the address
 */
@JsonInclude(JsonInclude.Include.NON_EMPTY)
public record InterviewCalendarDto(String token) {
}
