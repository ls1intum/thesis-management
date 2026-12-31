package de.tum.cit.aet.thesis.presentation.service;

import de.tum.cit.aet.thesis.core.admin.service.CalendarService;
import de.tum.cit.aet.thesis.core.admin.service.MailingService;
import de.tum.cit.aet.thesis.core.exception.request.AccessDeniedException;
import de.tum.cit.aet.thesis.core.exception.request.ResourceInvalidParametersException;
import de.tum.cit.aet.thesis.core.exception.request.ResourceNotFoundException;
import de.tum.cit.aet.thesis.core.group.entity.ResearchGroup;
import de.tum.cit.aet.thesis.core.group.service.ResearchGroupSettingsService;
import de.tum.cit.aet.thesis.core.security.CurrentUserProvider;
import de.tum.cit.aet.thesis.core.user.entity.User;
import de.tum.cit.aet.thesis.core.user.repository.UserRepository;
import de.tum.cit.aet.thesis.core.utility.HibernateHelper;
import de.tum.cit.aet.thesis.presentation.constants.ThesisPresentationState;
import de.tum.cit.aet.thesis.presentation.constants.ThesisPresentationType;
import de.tum.cit.aet.thesis.presentation.constants.ThesisPresentationVisibility;
import de.tum.cit.aet.thesis.presentation.entity.ThesisPresentation;
import de.tum.cit.aet.thesis.presentation.entity.ThesisPresentationInvite;
import de.tum.cit.aet.thesis.presentation.entity.key.ThesisPresentationInviteId;
import de.tum.cit.aet.thesis.presentation.repository.ThesisPresentationInviteRepository;
import de.tum.cit.aet.thesis.presentation.repository.ThesisPresentationRepository;
import de.tum.cit.aet.thesis.thesis.entity.Thesis;
import de.tum.cit.aet.thesis.thesis.entity.ThesisRole;
import de.tum.cit.aet.thesis.thesis.repository.ThesisRepository;
import net.fortuna.ical4j.model.Calendar;
import net.fortuna.ical4j.model.property.immutable.ImmutableMethod;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.ObjectProvider;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.PageRequest;
import org.springframework.data.domain.Sort;
import org.springframework.stereotype.Service;

import jakarta.mail.internet.AddressException;
import jakarta.mail.internet.InternetAddress;

import java.time.Instant;
import java.time.LocalDate;
import java.time.ZoneId;
import java.time.temporal.ChronoUnit;
import java.util.ArrayList;
import java.util.Comparator;
import java.util.HashSet;
import java.util.List;
import java.util.Set;
import java.util.UUID;

/** Manages thesis presentations, including scheduling, calendar integration, and email invitations. */
@Service
public class ThesisPresentationService {
	/** Later than every presentation, and still a date that the database can store. */
	private static final Instant END_OF_TIME = Instant.parse("9999-12-31T00:00:00Z");

	private static final Logger log = LoggerFactory.getLogger(ThesisPresentationService.class);
	private final CalendarService calendarService;
	private final ThesisRepository thesisRepository;
	private final MailingService mailingService;
	private final ThesisPresentationRepository thesisPresentationRepository;
	private final ObjectProvider<CurrentUserProvider> currentUserProviderProvider;

	private final String clientHost;
	private final InternetAddress applicationMail;
	private final UserRepository userRepository;
	private final ThesisPresentationInviteRepository thesisPresentationInviteRepository;

	private final ResearchGroupSettingsService researchGroupSettingsService;

	private final String calendarProdId = "-//Thesis Management//Thesis Presentations//EN";

	/**
	 * Injects calendar, mailing, presentation repositories, and configuration values for presentation management.
	 *
	 * @param calendarService the calendar integration service
	 * @param thesisRepository the thesis repository
	 * @param mailingService the mailing service
	 * @param thesisPresentationRepository the thesis presentation repository
	 * @param currentUserProviderProvider the current user provider
	 * @param clientHost the client application host URL
	 * @param applicationMail the application sender email address
	 * @param userRepository the user repository
	 * @param thesisPresentationInviteRepository the presentation invite repository
	 * @param researchGroupSettingsService the research group settings service
	 */
	@Autowired
	public ThesisPresentationService(
			CalendarService calendarService,
			ThesisRepository thesisRepository,
			MailingService mailingService,
			ThesisPresentationRepository thesisPresentationRepository,
			ObjectProvider<CurrentUserProvider> currentUserProviderProvider,
			@Value("${thesis-management.client.host}") String clientHost,
			@Value("${thesis-management.mail.sender}") InternetAddress applicationMail,
			UserRepository userRepository, ThesisPresentationInviteRepository thesisPresentationInviteRepository,
			ResearchGroupSettingsService researchGroupSettingsService) {
		this.calendarService = calendarService;
		this.thesisRepository = thesisRepository;
		this.mailingService = mailingService;
		this.thesisPresentationRepository = thesisPresentationRepository;
		this.currentUserProviderProvider = currentUserProviderProvider;

		this.clientHost = clientHost;
		this.applicationMail = applicationMail;
		this.userRepository = userRepository;
		this.thesisPresentationInviteRepository = thesisPresentationInviteRepository;

		this.researchGroupSettingsService = researchGroupSettingsService;
	}

	private CurrentUserProvider currentUserProvider() {
		return currentUserProviderProvider.getObject();
	}

	/**
	 * Returns a paginated list of the public presentations from today on, or of those before today, optionally
	 * including drafts.
	 *
	 * @param past whether to return the presentations before today instead of those from today on
	 * @param includeDrafts whether to include drafted presentations
	 * @param page the page number
	 * @param limit the number of items per page
	 * @param sortBy the field to sort by
	 * @param sortOrder the sort direction (asc or desc)
	 * @param researchGroupId the research group ID to filter by
	 * @return a page of thesis presentations
	 */
	public Page<ThesisPresentation> getPublicPresentations(boolean past, boolean includeDrafts, Integer page,
		Integer limit, String sortBy, String sortOrder, UUID researchGroupId) {
		Sort.Order order = new Sort.Order(sortOrder.equals("asc") ? Sort.Direction.ASC : Sort.Direction.DESC,
				HibernateHelper.validateSortField(ThesisPresentation.class, sortBy));

		ZoneId zone = ZoneId.systemDefault(); // or ZoneId.of("Europe/Berlin") if you want it explicit
		Instant startOfToday = LocalDate.now(zone)
				.atStartOfDay(zone)
				.toInstant();

		return thesisPresentationRepository.findPresentationsBetween(
				past ? Instant.EPOCH : startOfToday,
				past ? startOfToday : END_OF_TIME,
				includeDrafts ? Set.of(ThesisPresentationState.DRAFTED, ThesisPresentationState.SCHEDULED) : Set.of(ThesisPresentationState.SCHEDULED),
				Set.of(ThesisPresentationVisibility.PUBLIC),
				researchGroupId,
				// The ID keeps the pages stable if several presentations take place at the same time
				PageRequest.of(page, limit, Sort.by(order, Sort.Order.asc("id")))
		);
	}

	/**
	 * Returns a single public presentation by its ID, throwing an exception if it is not public.
	 *
	 * @param presentationId the presentation ID
	 * @return the public thesis presentation
	 */
	public ThesisPresentation getPublicPresentation(UUID presentationId) {
		ThesisPresentation presentation =  thesisPresentationRepository.findById(presentationId)
				.orElseThrow(() -> new ResourceNotFoundException(String.format("Presentation with id %s not found.", presentationId)));

		if (presentation.getVisibility() != ThesisPresentationVisibility.PUBLIC) {
			throw new AccessDeniedException("Presentation is not public");
		}

		return presentation;
	}

	/**
	 * Builds an iCal calendar containing all public presentations for the given research group.
	 *
	 * @param researchGroupId the research group ID
	 * @return the iCal calendar with public presentations
	 */
	public Calendar getPresentationCalendar(UUID researchGroupId) {
		Calendar calendar = calendarService.createEmptyCalendar(calendarProdId);

		calendar.add(ImmutableMethod.PUBLISH);

		List<ThesisPresentation> presentations;

		presentations = thesisPresentationRepository.findAllPresentations(
				researchGroupId,
				Set.of(ThesisPresentationVisibility.PUBLIC)
		);

		for (ThesisPresentation presentation : presentations) {
			calendar.add(calendarService.createVEvent(presentation.getId().toString(), buildSubscriptionCalendarEvent(presentation)));
		}

		return calendar;
	}

	/**
	 * Creates an iCal calendar invite for the given thesis presentation.
	 *
	 * @param presentation the thesis presentation
	 * @return the iCal calendar invite
	 */
	public Calendar getPresentationInvite(ThesisPresentation presentation) {
		Calendar calendar = calendarService.createEmptyCalendar(calendarProdId);

		calendar.add(ImmutableMethod.REQUEST);

		calendar.add(calendarService.createVEvent(presentation.getId().toString(), buildInviteCalendarEvent(presentation)));

		return calendar;
	}

	/**
	 * Creates a drafted presentation for a thesis.
	 *
	 * @param thesis the thesis the presentation belongs to
	 * @param type the type of the presentation
	 * @param visibility the visibility of the presentation
	 * @param location the location, may be {@code null}
	 * @param streamUrl the stream URL, may be {@code null}
	 * @param language the language of the presentation
	 * @param date the scheduled date
	 * @return the updated thesis
	 */
	public Thesis createPresentation(
			Thesis thesis,
			ThesisPresentationType type,
			ThesisPresentationVisibility visibility,
			String location,
			String streamUrl,
			String language,
			Instant date
	) {
		currentUserProvider().assertCanAccessResearchGroup(thesis.getResearchGroup());
		assertUsesPresentations(thesis.getResearchGroup());
		ThesisPresentation presentation = new ThesisPresentation();

		presentation.setThesis(thesis);
		presentation.setState(ThesisPresentationState.DRAFTED);
		presentation.setType(type);
		presentation.setVisibility(visibility);
		presentation.setLocation(location);
		presentation.setStreamUrl(streamUrl);
		presentation.setLanguage(language);
		presentation.setScheduledAt(date);
		presentation.setCreatedBy(currentUserProvider().getUser());
		presentation.setCreatedAt(Instant.now());

		presentation = thesisPresentationRepository.save(presentation);

		List<ThesisPresentation> presentations = thesis.getPresentations();
		presentations.add(presentation);
		presentations.sort(Comparator.comparing(ThesisPresentation::getScheduledAt));
		thesis.setPresentations(presentations);

		return thesisRepository.save(thesis);
	}

	// Nobody could see or cancel a presentation of a group that turned presentations off
	private static void assertUsesPresentations(ResearchGroup researchGroup) {
		if (!researchGroup.hasPresentations()) {
			throw new ResourceInvalidParametersException("This research group does not use presentations.");
		}
	}

	/**
	 * Updates a presentation and informs the invitees when it is already scheduled.
	 *
	 * @param presentation the presentation to update
	 * @param type the type of the presentation
	 * @param visibility the visibility of the presentation
	 * @param location the location, may be {@code null}
	 * @param streamUrl the stream URL, may be {@code null}
	 * @param language the language of the presentation
	 * @param date the scheduled date
	 * @return the thesis of the presentation
	 */
	public Thesis updatePresentation(
			ThesisPresentation presentation,
			ThesisPresentationType type,
			ThesisPresentationVisibility visibility,
			String location,
			String streamUrl,
			String language,
			Instant date
	) {
		Thesis thesis = presentation.getThesis();
		currentUserProvider().assertCanAccessResearchGroup(thesis.getResearchGroup());
		assertUsesPresentations(thesis.getResearchGroup());
		presentation = thesis.getPresentation(presentation.getId()).orElseThrow();

		presentation.setType(type);
		presentation.setVisibility(visibility);
		presentation.setLocation(location);
		presentation.setStreamUrl(streamUrl);
		presentation.setLanguage(language);
		presentation.setScheduledAt(date);

		thesisPresentationRepository.save(presentation);

		if (presentation.getState() == ThesisPresentationState.SCHEDULED) {
			mailingService.sendScheduledPresentationEmail("UPDATED", presentation, getPresentationInvite(presentation).toString());
		}

		return thesis;
	}

	/**
	 * Sets the note of a presentation; an empty note removes it.
	 *
	 * @param presentation the presentation to update
	 * @param note the note as HTML
	 * @return the thesis of the presentation
	 */
	public Thesis updatePresentationNote(ThesisPresentation presentation, String note) {
		Thesis thesis = presentation.getThesis();
		currentUserProvider().assertCanAccessResearchGroup(thesis.getResearchGroup());

		if (note.isEmpty()) {
			note = null;
		}
		presentation.setPresentationNoteHtml(note);

		thesisPresentationRepository.save(presentation);

		return thesis;
	}

	/**
	 * Schedules a presentation: the invites are saved and the invitees are notified. The presentation is marked as
	 * scheduled last. Scheduling is refused for a scheduled presentation, so marking it last is what makes scheduling
	 * again possible after a failure, and an invite saved twice is the same invite.
	 *
	 * @param presentation the presentation to schedule
	 * @param inviteChairMembers whether the members of the research group are invited
	 * @param inviteThesisStudents whether the students with an active thesis of the research group are invited
	 * @param additionalInvites further addresses to invite
	 * @return the thesis of the presentation
	 * @throws ResourceInvalidParametersException if the presentation is already scheduled
	 */
	public Thesis schedulePresentation(
			ThesisPresentation presentation,
			boolean inviteChairMembers,
			boolean inviteThesisStudents,
			List<InternetAddress> additionalInvites
	) {
		Thesis thesis = presentation.getThesis();
		ResearchGroup researchGroup = thesis.getResearchGroup();
		currentUserProvider().assertCanAccessResearchGroup(researchGroup);
		assertUsesPresentations(researchGroup);
		presentation = thesis.getPresentation(presentation.getId()).orElseThrow();

		if (presentation.getState() == ThesisPresentationState.SCHEDULED) {
			throw new ResourceInvalidParametersException("Presentation is already scheduled");
		}

		Set<InternetAddress> addresses = new HashSet<>();

		for (ThesisRole role : presentation.getThesis().getRoles()) {
			addresses.add(role.getUser().getEmail());
		}

		if (inviteChairMembers) {
			for (User user : userRepository.getRoleMembers(Set.of("admin", "supervisor",
					"advisor"), researchGroup.getId())) {
				if (!user.isNotificationEnabled("presentation-invitations")) {
					continue;
				}

				addresses.add(user.getEmail());
			}
		}

		if (inviteThesisStudents) {
			for (User user : userRepository.findStudentsWithActiveThesesByResearchGroupId(researchGroup.getId())) {
				if (!user.isNotificationEnabled("presentation-invitations")) {
					continue;
				}

				addresses.add(user.getEmail());
			}
		}

		addresses.addAll(additionalInvites);

		List<ThesisPresentationInvite> invites = new ArrayList<>();

		for (InternetAddress address : addresses) {
			ThesisPresentationInviteId entityId = new ThesisPresentationInviteId();
			entityId.setPresentationId(presentation.getId());
			entityId.setEmail(address.toString());

			ThesisPresentationInvite entity = new ThesisPresentationInvite();
			entity.setPresentation(presentation);
			entity.setId(entityId);
			entity.setInvitedAt(Instant.now());

			invites.add(entity);
		}

		// A failed earlier attempt may have left invites behind. The presentation is only scheduled for the addresses
		// of this request, so those are replaced rather than added to.
		thesisPresentationInviteRepository.deleteByPresentationId(presentation.getId());

		// One repository call, so the invites are saved together.
		invites = thesisPresentationInviteRepository.saveAll(invites);

		presentation.setInvites(invites);
		presentation.setState(ThesisPresentationState.SCHEDULED);
		presentation = thesisPresentationRepository.save(presentation);

		mailingService.sendScheduledPresentationEmail("CREATED", presentation, getPresentationInvite(presentation).toString());

		return thesis;
	}

	/**
	 * Deletes a presentation with its invites and informs the invitees when it was scheduled.
	 *
	 * @param presentation the presentation to delete
	 * @return the updated thesis
	 */
	public Thesis deletePresentation(ThesisPresentation presentation) {
		Thesis thesis = presentation.getThesis();
		currentUserProvider().assertCanAccessResearchGroup(thesis.getResearchGroup());

		// The cancellation mail below is addressed to the invitees, and the invites cannot be read once the
		// presentation is deleted, so their addresses are read first. As plain addresses and not as entities, so no
		// invite that refers to the deleted presentation is left in the persistence context.
		List<InternetAddress> invitees = new ArrayList<>();
		for (String email : thesisPresentationInviteRepository.findEmailsByPresentationId(presentation.getId())) {
			try {
				invitees.add(new InternetAddress(email));
			} catch (AddressException e) {
				log.warn("Skipping the invalid invite address of presentation {}", presentation.getId());
			}
		}

		thesisPresentationInviteRepository.deleteByPresentationId(presentation.getId());
		thesisPresentationRepository.deleteById(presentation.getId());

		List<ThesisPresentation> presentations = new ArrayList<>(thesis.getPresentations().stream()
				.filter(x -> !presentation.getId().equals(x.getId()))
				.toList());

		thesis.setPresentations(presentations);

		thesis = thesisRepository.save(thesis);

		if (presentation.getState() == ThesisPresentationState.SCHEDULED) {
			mailingService.sendPresentationDeletedEmail(currentUserProvider().getUser(), presentation, invitees);
		}

		return thesis;
	}

	/**
	 * Finds a presentation by its ID and verifies it belongs to the specified thesis.
	 *
	 * @param thesisId the thesis ID
	 * @param presentationId the presentation ID
	 * @return the thesis presentation
	 */
	public ThesisPresentation findById(UUID thesisId, UUID presentationId) {
		ThesisPresentation presentation = thesisPresentationRepository.findById(presentationId)
				.orElseThrow(() -> new ResourceNotFoundException(String.format("Presentation with id %s not found.", presentationId)));

		currentUserProvider().assertCanAccessResearchGroup(presentation.getResearchGroup());

		if (!presentation.getThesis().getId().equals(thesisId)) {
			throw new ResourceNotFoundException(String.format("Presentation with id %s not found for thesis with id %s.", presentationId, thesisId));
		}

		return presentation;
	}

	/**
	 * Builds the calendar event used for the personal email invite. Verifies the caller can
	 * access the thesis and includes the thesis role members (student, supervisor, examiner)
	 * as required attendees so the recipient's mail client can show the named participants.
	 */
	private CalendarService.CalendarEvent buildInviteCalendarEvent(ThesisPresentation presentation) {
		Thesis thesis = presentation.getThesis();
		currentUserProvider().assertCanAccessResearchGroup(thesis.getResearchGroup());
		List<InternetAddress> roleAttendees = thesis.getRoles().stream()
				.filter(role -> switch (role.getId().getRole()) {
					case STUDENT, SUPERVISOR, EXAMINER -> true;
				})
				.map(role -> role.getUser().getEmail())
				.toList();
		return buildPresentationCalendarEvent(presentation, roleAttendees);
	}

	/**
	 * Builds the calendar event used for the public subscription feed. Skips the access check
	 * (the feed is intentionally public) and emits no ATTENDEE entries — subscribers already
	 * have the event, and exposing attendee emails on an unauthenticated feed would leak addresses.
	 */
	private CalendarService.CalendarEvent buildSubscriptionCalendarEvent(ThesisPresentation presentation) {
		return buildPresentationCalendarEvent(presentation, List.of());
	}

	private CalendarService.CalendarEvent buildPresentationCalendarEvent(ThesisPresentation presentation, List<InternetAddress> requiredAttendees) {
		Thesis thesis = presentation.getThesis();
		String location = presentation.getLocation();
		String streamUrl = presentation.getStreamUrl();

		int groupSettingsDuration = researchGroupSettingsService.getPresentationDurationInMinutes(thesis.getResearchGroup().getId());

		return new CalendarService.CalendarEvent(
				buildPresentationTitle(thesis),
				location == null || location.isBlank() ? streamUrl : location,
				"Title: " + thesis.getTitle() + "\n" +
						(streamUrl != null && !streamUrl.isBlank() ? "Stream URL: " + streamUrl + "\n" : "") + "\n" +
						"Language: " + presentation.getLanguage() + "\n\n" +
						"Details: " + clientHost + "/presentations/" + presentation.getId() + "\n\n" +
						"Abstract:\n" + thesis.getAbstractField(),
				presentation.getScheduledAt(),
				presentation.getScheduledAt().plus(groupSettingsDuration, ChronoUnit.MINUTES),
				this.applicationMail,
				requiredAttendees,
				List.of()
		);
	}

	static String buildPresentationTitle(Thesis thesis) {
		String prefix = shortThesisType(thesis.getType()) + " Presentation";
		String students = thesis.getStudents().stream()
				.map(user -> {
					String first = user.getFirstName() == null ? "" : user.getFirstName().trim();
					String last = user.getLastName() == null ? "" : user.getLastName().trim();
					return (first + " " + last).trim();
				})
				.filter(name -> !name.isEmpty())
				.reduce((a, b) -> a + " & " + b)
				.orElse("");

		if (students.isEmpty()) {
			return prefix + " – " + thesis.getTitle();
		}
		return prefix + " " + students + ": " + thesis.getTitle();
	}

	static String shortThesisType(String type) {
		if (type == null || type.isBlank()) {
			return "Thesis";
		}
		return switch (type) {
			case "BACHELOR" -> "BA";
			case "MASTER" -> "MA";
			case "INTERDISCIPLINARY_PROJECT" -> "IDP";
			case "GUIDED_RESEARCH" -> "GR";
			default -> type;
		};
	}
}
