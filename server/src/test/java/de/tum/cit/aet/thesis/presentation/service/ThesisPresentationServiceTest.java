package de.tum.cit.aet.thesis.presentation.service;

import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.ArgumentMatchers.*;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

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
import de.tum.cit.aet.thesis.mock.EntityMockFactory;
import de.tum.cit.aet.thesis.presentation.constants.ThesisPresentationState;
import de.tum.cit.aet.thesis.presentation.constants.ThesisPresentationType;
import de.tum.cit.aet.thesis.presentation.constants.ThesisPresentationVisibility;
import de.tum.cit.aet.thesis.presentation.entity.ThesisPresentation;
import de.tum.cit.aet.thesis.presentation.entity.ThesisPresentationInvite;
import de.tum.cit.aet.thesis.presentation.entity.key.ThesisPresentationInviteId;
import de.tum.cit.aet.thesis.presentation.repository.ThesisPresentationInviteRepository;
import de.tum.cit.aet.thesis.presentation.repository.ThesisPresentationRepository;
import de.tum.cit.aet.thesis.thesis.constants.ThesisRoleName;
import de.tum.cit.aet.thesis.thesis.entity.Thesis;
import de.tum.cit.aet.thesis.thesis.entity.ThesisRole;
import de.tum.cit.aet.thesis.thesis.entity.key.ThesisRoleId;
import de.tum.cit.aet.thesis.thesis.repository.ThesisRepository;
import net.fortuna.ical4j.model.Calendar;
import net.fortuna.ical4j.model.component.VEvent;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.ArgumentCaptor;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.beans.factory.ObjectProvider;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.PageImpl;
import org.springframework.data.domain.PageRequest;

import jakarta.mail.internet.InternetAddress;

import java.time.Instant;
import java.util.ArrayList;
import java.util.List;
import java.util.Optional;
import java.util.Set;
import java.util.UUID;

@ExtendWith(MockitoExtension.class)
class ThesisPresentationServiceTest {
	@Mock private CalendarService calendarService;
	@Mock private ThesisRepository thesisRepository;
	@Mock private MailingService mailingService;
	@Mock private ThesisPresentationRepository thesisPresentationRepository;
	@Mock private ObjectProvider<CurrentUserProvider> currentUserProviderProvider;
	@Mock
	private CurrentUserProvider currentUserProvider;
	@Mock private UserRepository userRepository;
	@Mock private ThesisPresentationInviteRepository thesisPresentationInviteRepository;
	@Mock private ResearchGroupSettingsService researchGroupSettingsService;

	private ThesisPresentationService presentationService;
	private User testUser;
	private Thesis testThesis;
	private ThesisPresentation testPresentation;

	@BeforeEach
	void setUp() throws Exception {
		InternetAddress applicationMail = new InternetAddress("test@example.com");
		String clientHost = "http://example.com";
		presentationService = new ThesisPresentationService(
				calendarService,
				thesisRepository,
				mailingService,
				thesisPresentationRepository,
				currentUserProviderProvider,
				clientHost,
				applicationMail,
				userRepository,
				thesisPresentationInviteRepository,
				researchGroupSettingsService
		);

		testUser = EntityMockFactory.createUser("Test User");
		ResearchGroup testResearchGroup = EntityMockFactory.createResearchGroup("Test Research Group");
		testUser.setResearchGroup(testResearchGroup);
		testThesis = EntityMockFactory.createThesis("Test Thesis", testResearchGroup);

		testPresentation = new ThesisPresentation();
		testPresentation.setId(UUID.randomUUID());
		testPresentation.setThesis(testThesis);
		testPresentation.setState(ThesisPresentationState.DRAFTED);
		testPresentation.setType(ThesisPresentationType.FINAL);
		testPresentation.setVisibility(ThesisPresentationVisibility.PRIVATE);
		testPresentation.setScheduledAt(Instant.now().plusSeconds(3600));
		testPresentation.setLocation("Location");
		testPresentation.setStreamUrl("https://stream.url");
		testPresentation.setLanguage("English");
		testPresentation.setCreatedBy(testUser);
		testPresentation.setCreatedAt(Instant.now());

		testThesis.setPresentations(new ArrayList<>(List.of(testPresentation)));
	}

	@Test
	void getPublicPresentations_ReturnsPageOfPresentations() {
		Page<ThesisPresentation> expectedPage = new PageImpl<>(List.of(testPresentation));
		when(thesisPresentationRepository.findPresentationsBetween(
				any(Instant.class),
				any(Instant.class),
				anySet(),
				anySet(),
				isNull(),
				any(PageRequest.class)
		)).thenReturn(expectedPage);

		Page<ThesisPresentation> result = presentationService.getPublicPresentations(
				false,
				true,
				0,
				10,
				"scheduledAt",
				"asc",
				null
		);

		assertNotNull(result);
		assertEquals(1, result.getContent().size());
		assertEquals(testPresentation, result.getContent().getFirst());
		verify(thesisPresentationRepository).findPresentationsBetween(
				any(Instant.class),
				any(Instant.class),
				eq(Set.of(ThesisPresentationState.SCHEDULED, ThesisPresentationState.DRAFTED)),
				eq(Set.of(ThesisPresentationVisibility.PUBLIC)),
				isNull(),
				any(PageRequest.class)
		);
	}

	@Test
	void getPublicPresentation_WithPublicPresentation_ReturnsPresentation() {
		testPresentation.setVisibility(ThesisPresentationVisibility.PUBLIC);
		when(thesisPresentationRepository.findById(testPresentation.getId()))
				.thenReturn(Optional.of(testPresentation));

		ThesisPresentation result = presentationService.getPublicPresentation(testPresentation.getId());

		assertNotNull(result);
		assertEquals(testPresentation.getId(), result.getId());
		verify(thesisPresentationRepository).findById(testPresentation.getId());
	}

	@Test
	void getPublicPresentation_WithPrivatePresentation_ThrowsException() {
		when(thesisPresentationRepository.findById(testPresentation.getId()))
				.thenReturn(Optional.of(testPresentation));

		assertThrows(AccessDeniedException.class, () ->
				presentationService.getPublicPresentation(testPresentation.getId())
		);
		verify(thesisPresentationRepository).findById(testPresentation.getId());
	}

	@Test
	void createPresentation_WithValidData_CreatesPresentation() {
		when(thesisPresentationRepository.save(any(ThesisPresentation.class)))
				.thenAnswer(invocation -> invocation.getArgument(0));
		when(thesisRepository.save(any(Thesis.class)))
				.thenAnswer(invocation -> invocation.getArgument(0));
		when(currentUserProviderProvider.getObject()).thenReturn(currentUserProvider);

		Thesis result = presentationService.createPresentation(
				testThesis,
				ThesisPresentationType.FINAL,
				ThesisPresentationVisibility.PRIVATE,
				"Room 101",
				"http://example.com/meeting",
				"English",
				Instant.now().plusSeconds(1800)
		);

		assertNotNull(result);
		assertEquals(2, result.getPresentations().size());
		assertEquals(testPresentation, result.getPresentations().getLast());
		verify(thesisPresentationRepository).save(any(ThesisPresentation.class));
		verify(thesisRepository).save(testThesis);
	}

	@Test
	void schedulePresentation_WithAlreadyScheduledPresentation_ThrowsException() {
		testPresentation.setState(ThesisPresentationState.SCHEDULED);
		testThesis.setPresentations(List.of(testPresentation));
		when(currentUserProviderProvider.getObject()).thenReturn(currentUserProvider);

		assertThrows(ResourceInvalidParametersException.class, () ->
				presentationService.schedulePresentation(
						testPresentation,
						true,
						true,
						List.of(new InternetAddress("invite@example.com"))
				)
		);
	}

	@Test
	void deletePresentation_WithScheduledPresentation_DeletesAndNotifies() throws Exception {
		testPresentation.setState(ThesisPresentationState.SCHEDULED);
		testThesis.setPresentations(List.of(testPresentation));
		when(thesisRepository.save(any(Thesis.class))).thenAnswer(invocation -> invocation.getArgument(0));
		when(currentUserProviderProvider.getObject()).thenReturn(currentUserProvider);
		when(currentUserProvider.getUser()).thenReturn(testUser);

		when(thesisPresentationInviteRepository.findEmailsByPresentationId(testPresentation.getId()))
				.thenReturn(List.of("guest@example.com", "not an address"));

		Thesis result = presentationService.deletePresentation(testPresentation);

		assertNotNull(result);
		assertTrue(result.getPresentations().isEmpty());
		verify(thesisPresentationRepository).deleteById(testPresentation.getId());
		// The invitees are read before the invites are deleted, and an address that cannot be parsed is skipped.
		var order = org.mockito.Mockito.inOrder(thesisPresentationInviteRepository, thesisPresentationRepository, thesisRepository, mailingService);
		order.verify(thesisPresentationInviteRepository).findEmailsByPresentationId(testPresentation.getId());
		order.verify(thesisPresentationInviteRepository).deleteByPresentationId(testPresentation.getId());
		order.verify(thesisPresentationRepository).deleteById(testPresentation.getId());
		order.verify(thesisRepository).save(testThesis);
		order.verify(mailingService).sendPresentationDeletedEmail(testUser, testPresentation,
				List.of(new jakarta.mail.internet.InternetAddress("guest@example.com")));
	}

	@Test
	void updatePresentation_WithScheduledPresentation_UpdatesAndNotifies() {
		when(thesisPresentationRepository.save(any(ThesisPresentation.class)))
				.thenAnswer(invocation -> invocation.getArgument(0));
		when(currentUserProviderProvider.getObject()).thenReturn(currentUserProvider);

		Thesis result = presentationService.updatePresentation(
				testPresentation,
				ThesisPresentationType.FINAL,
				ThesisPresentationVisibility.PRIVATE,
				"Updated Room",
				"http://example.com/updated",
				"German",
				Instant.now().plusSeconds(7200)
		);

		assertNotNull(result);
		verify(thesisPresentationRepository).save(testPresentation);
	}

	@Test
	void findById_WithInvalidThesisId_ThrowsException() {
		UUID differentThesisId = UUID.randomUUID();
		when(thesisPresentationRepository.findById(testPresentation.getId()))
				.thenReturn(Optional.of(testPresentation));
		when(currentUserProviderProvider.getObject()).thenReturn(currentUserProvider);

		assertThrows(ResourceNotFoundException.class, () ->
				presentationService.findById(differentThesisId, testPresentation.getId())
		);
		verify(thesisPresentationRepository).findById(testPresentation.getId());
	}

	@Test
	void getPresentationCalendar_ReturnsCalendarWithEvents() {
		when(thesisPresentationRepository.findAllPresentations(isNull(), anySet()))
				.thenReturn(List.of(testPresentation));

		VEvent vEvent = new VEvent();
		when(calendarService.createVEvent(anyString(), any()))
				.thenReturn(vEvent);
		when(calendarService.createEmptyCalendar(anyString())).thenReturn(
				new Calendar()
		);

		Calendar result = presentationService.getPresentationCalendar(null);

		assertNotNull(result);
		assertEquals(1, result.getComponents().size());
		verify(calendarService).createVEvent(anyString(), any());
		verify(thesisPresentationRepository).findAllPresentations(isNull(), anySet());
	}

	@Test
	void getPresentationCalendar_EmitsEventsWithoutAttendees() {
		addThesisRole(testThesis, "alice@example.com", ThesisRoleName.STUDENT);
		testPresentation.setInvites(List.of());

		when(thesisPresentationRepository.findAllPresentations(isNull(), anySet()))
				.thenReturn(List.of(testPresentation));
		when(calendarService.createVEvent(anyString(), any())).thenReturn(new VEvent());
		when(calendarService.createEmptyCalendar(anyString())).thenReturn(new Calendar());

		presentationService.getPresentationCalendar(null);

		ArgumentCaptor<CalendarService.CalendarEvent> captor =
				ArgumentCaptor.forClass(CalendarService.CalendarEvent.class);
		verify(calendarService).createVEvent(anyString(), captor.capture());

		CalendarService.CalendarEvent event = captor.getValue();
		assertTrue(event.requiredAttendees().isEmpty(),
				"Public subscription feed must not include required attendees");
		assertTrue(event.optionalAttendees().isEmpty(),
				"Public subscription feed must not include optional attendees");
	}

	@Test
	void getPresentationInvite_IncludesRoleAttendeesAndOmitsInviteeBccList() {
		User student = addThesisRole(testThesis, "alice@example.com", ThesisRoleName.STUDENT);
		User supervisor = addThesisRole(testThesis, "bob@example.com", ThesisRoleName.SUPERVISOR);

		// Simulate BCC invitees that must NOT leak into the attached ICS file.
		testPresentation.setInvites(List.of(
				invite(testPresentation, "invitee1@example.com"),
				invite(testPresentation, "invitee2@example.com")
		));

		when(currentUserProviderProvider.getObject()).thenReturn(currentUserProvider);
		when(calendarService.createVEvent(anyString(), any())).thenReturn(new VEvent());
		when(calendarService.createEmptyCalendar(anyString())).thenReturn(new Calendar());

		presentationService.getPresentationInvite(testPresentation);

		ArgumentCaptor<CalendarService.CalendarEvent> captor =
				ArgumentCaptor.forClass(CalendarService.CalendarEvent.class);
		verify(calendarService).createVEvent(anyString(), captor.capture());

		CalendarService.CalendarEvent event = captor.getValue();
		List<String> requiredEmails = event.requiredAttendees().stream()
				.map(InternetAddress::getAddress)
				.toList();
		assertEquals(
				List.of(student.getEmail().getAddress(), supervisor.getEmail().getAddress()),
				requiredEmails,
				"Email invite ICS should expose only thesis role members as attendees");
		assertTrue(event.optionalAttendees().isEmpty(),
				"Email invite ICS must never carry the BCC invitee list as optional attendees");
	}

	private static ThesisPresentationInvite invite(ThesisPresentation presentation, String email) {
		ThesisPresentationInvite invite = new ThesisPresentationInvite();
		ThesisPresentationInviteId id = new ThesisPresentationInviteId();
		id.setPresentationId(presentation.getId());
		id.setEmail(email);
		invite.setId(id);
		invite.setPresentation(presentation);
		invite.setInvitedAt(Instant.now());
		return invite;
	}

	private static User addThesisRole(Thesis thesis, String email, ThesisRoleName roleName) {
		User user = new User();
		user.setId(UUID.randomUUID());
		user.setFirstName("First");
		user.setLastName("Last");
		user.setEmail(email);

		ThesisRole role = new ThesisRole();
		ThesisRoleId roleId = new ThesisRoleId();
		roleId.setRole(roleName);
		role.setId(roleId);
		role.setThesis(thesis);
		role.setUser(user);

		List<ThesisRole> roles = new ArrayList<>(
				thesis.getRoles() == null ? List.of() : thesis.getRoles());
		roles.add(role);
		thesis.setRoles(roles);

		return user;
	}
}
