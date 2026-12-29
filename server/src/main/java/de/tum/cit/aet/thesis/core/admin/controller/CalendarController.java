package de.tum.cit.aet.thesis.core.admin.controller;

import de.tum.cit.aet.thesis.core.group.entity.ResearchGroup;
import de.tum.cit.aet.thesis.core.group.service.ResearchGroupService;
import de.tum.cit.aet.thesis.core.security.CurrentUserProvider;
import de.tum.cit.aet.thesis.core.user.service.UserService;
import de.tum.cit.aet.thesis.interview.dto.InterviewCalendarDto;
import de.tum.cit.aet.thesis.interview.service.InterviewCalendarService;
import de.tum.cit.aet.thesis.interview.service.InterviewProcessService;
import de.tum.cit.aet.thesis.presentation.service.ThesisPresentationService;
import lombok.extern.slf4j.Slf4j;
import org.springframework.beans.factory.ObjectProvider;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.http.HttpHeaders;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import java.util.UUID;

/**
 * REST controller for generating iCalendar feeds for thesis presentations and interviews.
 */
@Slf4j
@RestController
@RequestMapping("/v2/calendar")
public class CalendarController {
	private final ThesisPresentationService thesisPresentationService;
	private final ResearchGroupService researchGroupService;
	private final UserService userService;
	private final InterviewProcessService interviewProcessService;
	private final InterviewCalendarService interviewCalendarService;
	private final ObjectProvider<CurrentUserProvider> currentUserProviderProvider;

	/**
	 * Injects the presentation, research group, user, and interview services.
	 *
	 * @param thesisPresentationService the thesis presentation service
	 * @param researchGroupService the research group service
	 * @param userService the user service
	 * @param interviewProcessService the interview process service
	 * @param interviewCalendarService the service for the secret calendar addresses
	 * @param currentUserProviderProvider the provider for the current user context
	 */
	@Autowired
	public CalendarController(ThesisPresentationService thesisPresentationService,
		ResearchGroupService researchGroupService, UserService userService,
		InterviewProcessService interviewProcessService,
		InterviewCalendarService interviewCalendarService,
		ObjectProvider<CurrentUserProvider> currentUserProviderProvider) {
		this.thesisPresentationService = thesisPresentationService;
		this.researchGroupService = researchGroupService;
		this.userService = userService;
		this.interviewProcessService = interviewProcessService;
		this.interviewCalendarService = interviewCalendarService;
		this.currentUserProviderProvider = currentUserProviderProvider;
	}

	/**
	 * Returns an iCalendar feed of thesis presentations for a given research group.
	 *
	 * @param researchGroupAbbreviation the abbreviation of the research group
	 * @return the iCalendar feed as a string
	 */
	@GetMapping( "/presentations/{researchGroupAbbreviation}")
	public ResponseEntity<String> getCalendar(@PathVariable(required = false) String researchGroupAbbreviation) {
		ResearchGroup researchGroup = researchGroupService.findByAbbreviation(researchGroupAbbreviation);
		if (researchGroup == null) {
			String safeAbbr = researchGroupAbbreviation != null
					? researchGroupAbbreviation.replaceAll("[\\r\\n]", "_")
					: "<null>";
			log.error("Research group with abbreviation '{}' not found", safeAbbr);
			return ResponseEntity.status(404)
					.contentType(MediaType.TEXT_PLAIN)
					.body("Research group not found");
		}

		return ResponseEntity.ok()
				.contentType(MediaType.parseMediaType("text/calendar"))
				.header(HttpHeaders.CONTENT_DISPOSITION, "inline; filename=calendar.ics")
				.body(thesisPresentationService.getPresentationCalendar(researchGroup.getId()).toString());
	}

	/**
	 * Returns an iCalendar feed of interview appointments for a given user, without names and meeting links. The web
	 * app no longer offers this address, but calendar apps still use it.
	 *
	 * @param userId the ID of the user
	 * @return the iCalendar feed as a string
	 */
	@GetMapping("/interviews/user/{userId}")
	public ResponseEntity<String> getInterviews(@PathVariable UUID userId) {
		userService.findById(userId);

		return ResponseEntity.ok()
				.contentType(MediaType.parseMediaType("text/calendar"))
				.header(HttpHeaders.CONTENT_DISPOSITION, "inline; filename=calendar.ics")
				.body(interviewProcessService.getInterviewCalendarForUser(userId).toString());
	}

	/**
	 * Returns the iCalendar feed behind a secret address, with interviewees and meeting links.
	 *
	 * @param token the secret part of the address
	 * @return the iCalendar feed as a string
	 */
	@GetMapping("/interviews/personal/{token}")
	public ResponseEntity<String> getPersonalInterviews(@PathVariable String token) {
		return ResponseEntity.ok()
				.contentType(MediaType.parseMediaType("text/calendar"))
				.header(HttpHeaders.CONTENT_DISPOSITION, "inline; filename=calendar.ics")
				.body(interviewCalendarService.getCalendar(token).toString());
	}

	/**
	 * Returns the secret address of the current user's interview calendar and creates it the first time.
	 *
	 * @return the secret part of the address
	 */
	@PostMapping("/interviews/address")
	@PreAuthorize("hasAnyRole('admin', 'advisor', 'supervisor')")
	public ResponseEntity<InterviewCalendarDto> getInterviewCalendarAddress() {
		return ResponseEntity.ok(new InterviewCalendarDto(
				interviewCalendarService.getOrCreateToken(currentUserProviderProvider.getObject().getUser())));
	}

	/**
	 * Replaces the secret address of the current user's interview calendar. The previous one stops working.
	 *
	 * @return the secret part of the new address
	 */
	@PostMapping("/interviews/address/replace")
	@PreAuthorize("hasAnyRole('admin', 'advisor', 'supervisor')")
	public ResponseEntity<InterviewCalendarDto> replaceInterviewCalendarAddress() {
		return ResponseEntity.ok(new InterviewCalendarDto(
				interviewCalendarService.replaceToken(currentUserProviderProvider.getObject().getUser())));
	}
}
