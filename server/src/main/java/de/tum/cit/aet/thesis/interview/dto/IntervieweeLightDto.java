package de.tum.cit.aet.thesis.interview.dto;

import de.tum.cit.aet.thesis.core.user.dto.MinimalUserDto;
import de.tum.cit.aet.thesis.interview.entity.Interviewee;

import java.time.Instant;
import java.util.UUID;

/** The person who booked a slot. It has no score, because interviewees see their own booking. */
public record IntervieweeLightDto(
	UUID intervieweeId,
	MinimalUserDto user,
	Instant lastInvited
) {
	public static IntervieweeLightDto fromIntervieweeEntity(Interviewee interviewee) {
		return new IntervieweeLightDto(
				interviewee.getIntervieweeId(),
				MinimalUserDto.fromUserEntity(interviewee.getApplication().getUser()),
				interviewee.getLastInvited()
		);

	}
}
