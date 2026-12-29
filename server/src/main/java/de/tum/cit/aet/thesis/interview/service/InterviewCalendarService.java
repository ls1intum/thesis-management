package de.tum.cit.aet.thesis.interview.service;

import de.tum.cit.aet.thesis.core.exception.request.ResourceNotFoundException;
import de.tum.cit.aet.thesis.core.session.service.UserSessionTokens;
import de.tum.cit.aet.thesis.core.user.entity.User;
import de.tum.cit.aet.thesis.core.user.service.UserService;
import de.tum.cit.aet.thesis.interview.entity.InterviewCalendar;
import de.tum.cit.aet.thesis.interview.repository.InterviewCalendarRepository;
import lombok.RequiredArgsConstructor;
import net.fortuna.ical4j.model.Calendar;
import org.springframework.stereotype.Service;

/** Manages the secret addresses with which calendar apps show the interviews of a staff member. */
@Service
@RequiredArgsConstructor
public class InterviewCalendarService {
	private static final int TOKEN_BYTES = 32;

	private final InterviewCalendarRepository interviewCalendarRepository;
	private final InterviewProcessService interviewProcessService;
	private final UserService userService;

	/**
	 * Returns the token of the user's calendar and creates one the first time.
	 *
	 * @param user the user
	 * @return the token
	 */
	public String getOrCreateToken(User user) {
		interviewCalendarRepository.createIfMissing(user.getId(), UserSessionTokens.randomToken(TOKEN_BYTES));

		return interviewCalendarRepository.findById(user.getId())
				.map(InterviewCalendar::getToken)
				.orElseThrow(() -> new ResourceNotFoundException("Calendar not found."));
	}

	/**
	 * Gives the user's calendar a new token. The previous address stops working at once.
	 *
	 * @param user the user
	 * @return the new token
	 */
	public String replaceToken(User user) {
		String token = UserSessionTokens.randomToken(TOKEN_BYTES);
		interviewCalendarRepository.replace(user.getId(), token);

		return token;
	}

	/**
	 * Returns the calendar with interviewees and meeting links. The roles are checked on every request, because the
	 * address stays in calendar apps after somebody has left the research group.
	 *
	 * @param token the token of the address
	 * @return the calendar
	 */
	public Calendar getCalendar(String token) {
		User user = interviewCalendarRepository.findByToken(token)
				.map(calendar -> userService.findById(calendar.getUserId()))
				.filter(owner -> !owner.isDisabled() && owner.hasAnyGroup("admin", "advisor", "supervisor"))
				.orElseThrow(() -> new ResourceNotFoundException("Calendar not found."));

		return interviewProcessService.getPersonalInterviewCalendar(user);
	}
}
