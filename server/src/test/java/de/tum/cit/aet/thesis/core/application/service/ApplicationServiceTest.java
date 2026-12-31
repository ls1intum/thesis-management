package de.tum.cit.aet.thesis.core.application.service;

import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.*;

import de.tum.cit.aet.thesis.core.admin.service.MailingService;
import de.tum.cit.aet.thesis.core.application.constants.ApplicationRejectReason;
import de.tum.cit.aet.thesis.core.application.constants.ApplicationReviewReason;
import de.tum.cit.aet.thesis.core.application.constants.ApplicationState;
import de.tum.cit.aet.thesis.core.application.entity.Application;
import de.tum.cit.aet.thesis.core.application.entity.ApplicationReviewer;
import de.tum.cit.aet.thesis.core.application.entity.key.ApplicationReviewerId;
import de.tum.cit.aet.thesis.core.application.repository.ApplicationRepository;
import de.tum.cit.aet.thesis.core.application.repository.ApplicationReviewerRepository;
import de.tum.cit.aet.thesis.core.exception.request.ResourceInvalidParametersException;
import de.tum.cit.aet.thesis.core.exception.request.ResourceNotFoundException;
import de.tum.cit.aet.thesis.core.group.entity.ResearchGroup;
import de.tum.cit.aet.thesis.core.group.repository.ResearchGroupRepository;
import de.tum.cit.aet.thesis.core.security.CurrentUserProvider;
import de.tum.cit.aet.thesis.core.topic.entity.Topic;
import de.tum.cit.aet.thesis.core.topic.repository.TopicRepository;
import de.tum.cit.aet.thesis.core.topic.service.TopicService;
import de.tum.cit.aet.thesis.core.user.entity.User;
import de.tum.cit.aet.thesis.interview.entity.InterviewProcess;
import de.tum.cit.aet.thesis.interview.repository.InterviewProcessRepository;
import de.tum.cit.aet.thesis.mock.EntityMockFactory;
import de.tum.cit.aet.thesis.thesis.entity.Thesis;
import de.tum.cit.aet.thesis.thesis.service.ThesisService;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.beans.factory.ObjectProvider;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.PageImpl;
import org.springframework.data.domain.PageRequest;

import java.time.Instant;
import java.util.ArrayList;
import java.util.Arrays;
import java.util.List;
import java.util.Optional;
import java.util.UUID;

@ExtendWith(MockitoExtension.class)
class ApplicationServiceTest {
	@Mock
	private ApplicationRepository applicationRepository;
	@Mock
	private MailingService mailingService;
	@Mock
	private TopicRepository topicRepository;
	@Mock
	private ThesisService thesisService;
	@Mock
	private TopicService topicService;
	@Mock
	private ApplicationReviewerRepository applicationReviewerRepository;
	@Mock
	private ObjectProvider<CurrentUserProvider> currentUserProviderProvider;
	@Mock
	private CurrentUserProvider currentUserProvider;
	@Mock
	private ResearchGroupRepository researchGroupRepository;
	@Mock
	private InterviewProcessRepository interviewProcessRepository;
	@Mock
	private ApplicationLimitService applicationLimitService;

	private ApplicationService applicationService;
	private User testUser;
	private ResearchGroup testResearchGroup;
	private Topic testTopic;
	private Application testApplication;

	@BeforeEach
	void setUp() {
		applicationService = new ApplicationService(
				applicationRepository,
				mailingService,
				topicRepository,
				thesisService,
				topicService,
				applicationReviewerRepository,
				currentUserProviderProvider,
				researchGroupRepository,
				interviewProcessRepository,
				applicationLimitService,
				java.time.Clock.systemUTC()
		);

		testUser = EntityMockFactory.createUser("Test User");
		testResearchGroup = EntityMockFactory.createResearchGroup("Test Research Group");
		testUser.setResearchGroup(testResearchGroup);
		testTopic = EntityMockFactory.createTopic("Test Topic", testResearchGroup);
		testApplication = EntityMockFactory.createApplication(testResearchGroup);
	}

	@Test
	void getAll_WithValidParameters_ReturnsPageOfApplications() {
		Page<Application> expectedPage = new PageImpl<>(List.of(testApplication));
		when(applicationRepository.searchApplications(
				any(), any(), any(), any(), any(), any(), any(), any(), anyBoolean(), any(PageRequest.class)
		)).thenReturn(expectedPage);
		when(currentUserProviderProvider.getObject()).thenReturn(currentUserProvider);

		Page<Application> result = applicationService.getAll(
				null,
				null,
				null,
				new ApplicationState[]{ApplicationState.NOT_ASSESSED},
				null,
				null,
				null,
				true,
				0,
				10,
				"createdAt",
				"desc"
		);

		assertNotNull(result);
		assertEquals(1, result.getContent().size());
		verify(applicationRepository).searchApplications(
				any(), any(), any(), any(), any(), any(), any(), any(), anyBoolean(), any(PageRequest.class)
		);
	}

	@Test
	void createApplication_WithValidData_CreatesApplication() {
		when(topicService.findById(testTopic.getId())).thenReturn(testTopic);
		when(applicationRepository.save(any(Application.class))).thenAnswer(invocation -> invocation.getArgument(0));

		Application result = applicationService.createApplication(
				testUser,
				testResearchGroup.getId(),
				testTopic.getId(),
				"Test Thesis",
				"Bachelor",
				Instant.now(),
				"Test motivation"
		);

		assertNotNull(result);
		verify(applicationRepository).save(any(Application.class));
		verify(mailingService).sendApplicationCreatedEmail(any(Application.class));
	}

	@Test
	void createApplication_WithClosedTopic_ThrowsException() {
		testTopic.setClosedAt(Instant.now());
		when(topicService.findById(testTopic.getId())).thenReturn(testTopic);

		assertThrows(ResourceInvalidParametersException.class, () ->
				applicationService.createApplication(
						testUser,
						testResearchGroup.getId(),
						testTopic.getId(),
						"Test Thesis",
						"Bachelor",
						Instant.now(),
						"Test motivation"
				)
		);
	}

	@Test
	void createApplication_WhenOpenApplicationLimitReached_ThrowsAndSavesNothing() {
		when(topicService.findById(testTopic.getId())).thenReturn(testTopic);
		doThrow(new ResourceInvalidParametersException("limit reached"))
				.when(applicationLimitService).assertCanAddOpenApplication(testUser, testResearchGroup);

		assertThrows(ResourceInvalidParametersException.class, () ->
				applicationService.createApplication(
						testUser,
						testResearchGroup.getId(),
						testTopic.getId(),
						"Test Thesis",
						"Bachelor",
						Instant.now(),
						"Test motivation"
				)
		);

		verify(applicationRepository, never()).save(any(Application.class));
		verify(mailingService, never()).sendApplicationCreatedEmail(any(Application.class));
	}

	@Test
	void createApplication_WithPausedTopic_ThrowsException() {
		testTopic.setApplicationsPausedAt(Instant.now().minusSeconds(60));
		when(topicService.findById(testTopic.getId())).thenReturn(testTopic);

		ResourceInvalidParametersException exception = assertThrows(ResourceInvalidParametersException.class, () ->
				applicationService.createApplication(
						testUser,
						testResearchGroup.getId(),
						testTopic.getId(),
						"Test Thesis",
						"Bachelor",
						Instant.now(),
						"Test motivation"
				)
		);
		assertEquals("This topic is currently not accepting new applications.", exception.getMessage());
		verify(applicationRepository, never()).save(any());
	}

	@Test
	void createApplication_WithPauseResumeDatePassed_CreatesApplication() {
		testTopic.setApplicationsPausedAt(Instant.now().minusSeconds(3600));
		testTopic.setApplicationsResumeAt(Instant.now().minusSeconds(60));
		when(topicService.findById(testTopic.getId())).thenReturn(testTopic);
		when(applicationRepository.save(any(Application.class))).thenAnswer(invocation -> invocation.getArgument(0));

		Application result = applicationService.createApplication(
				testUser,
				testResearchGroup.getId(),
				testTopic.getId(),
				"Test Thesis",
				"Bachelor",
				Instant.now(),
				"Test motivation"
		);

		assertEquals(testTopic, result.getTopic());
	}

	@Test
	void accept_WithNotifyUser_AcceptsApplicationAndCreatesThesisWithNotification() {
		User reviewer = new User();
		reviewer.setId(UUID.randomUUID());
		when(applicationRepository.save(any(Application.class))).thenAnswer(invocation -> invocation.getArgument(0));
		Thesis thesis = EntityMockFactory.createThesis("Test Thesis", testResearchGroup);
		when(thesisService.createThesis(any(), any(), any(), any(), any(), any(), any(), any(), eq(false), any()))
				.thenReturn(thesis);
		when(currentUserProviderProvider.getObject()).thenReturn(currentUserProvider);

		List<Application> results = applicationService.accept(
				reviewer,
				testApplication,
				"Test Thesis",
				"Bachelor",
				"ENGLISH",
				List.of(UUID.randomUUID()),
				List.of(UUID.randomUUID()),
				true,
				false
		);

		assertFalse(results.isEmpty());
		assertEquals(ApplicationState.ACCEPTED, results.getFirst().getState());
		// The thesis is created silently; its notification follows the acceptance, so nobody hears of a thesis whose
		// application is still open.
		verify(thesisService).createThesis(any(), any(), any(), any(), any(), any(), any(), any(), eq(false), any());
		var order = org.mockito.Mockito.inOrder(thesisService, mailingService);
		order.verify(thesisService).createThesis(any(), any(), any(), any(), any(), any(), any(), any(), eq(false), any());
		order.verify(mailingService).sendThesisCreatedEmail(any(), eq(thesis));
		order.verify(mailingService).sendApplicationAcceptanceEmail(any(), eq(thesis));
	}

	@Test
	void accept_WithClosingTheTopic_MarksTheTopicClosedOnlyAfterTheOtherApplicationsWereRejected() {
		User reviewer = new User();
		reviewer.setId(UUID.randomUUID());
		Application other = EntityMockFactory.createApplication(testResearchGroup);
		other.setState(ApplicationState.NOT_ASSESSED);
		testApplication.setTopic(testTopic);
		other.setTopic(testTopic);
		List<Instant> closedAtDuringRejection = new ArrayList<>();
		when(applicationRepository.findAllByTopic(testTopic)).thenReturn(List.of(testApplication, other));
		when(applicationRepository.save(any(Application.class))).thenAnswer(invocation -> {
			Application saved = invocation.getArgument(0);
			if (saved.getState() == ApplicationState.REJECTED) {
				closedAtDuringRejection.add(testTopic.getClosedAt());
			}
			return saved;
		});
		when(topicRepository.save(any(Topic.class))).thenReturn(testTopic);
		when(thesisService.createThesis(any(), any(), any(), any(), any(), any(), any(), any(), eq(false), any()))
				.thenReturn(EntityMockFactory.createThesis("Test Thesis", testResearchGroup));
		when(currentUserProviderProvider.getObject()).thenReturn(currentUserProvider);

		applicationService.accept(reviewer, testApplication, "Test Thesis", "Bachelor", "ENGLISH",
				List.of(UUID.randomUUID()), List.of(UUID.randomUUID()), false, true);

		assertEquals(ApplicationState.REJECTED, other.getState());
		assertFalse(closedAtDuringRejection.isEmpty());
		assertTrue(closedAtDuringRejection.stream().allMatch(java.util.Objects::isNull));
		assertNotNull(testTopic.getClosedAt());
	}

	@Test
	void accept_WithClosingTheTopic_CompletesItsInterviewProcess() {
		User reviewer = new User();
		reviewer.setId(UUID.randomUUID());
		InterviewProcess interviewProcess = new InterviewProcess();
		testApplication.setTopic(testTopic);
		when(interviewProcessRepository.findByTopicId(testTopic.getId())).thenReturn(interviewProcess);
		when(applicationRepository.findAllByTopic(testTopic)).thenReturn(List.of(testApplication));
		when(applicationRepository.save(any(Application.class))).thenAnswer(invocation -> invocation.getArgument(0));
		when(topicRepository.save(any(Topic.class))).thenReturn(testTopic);
		when(thesisService.createThesis(any(), any(), any(), any(), any(), any(), any(), any(), eq(false), any()))
				.thenReturn(EntityMockFactory.createThesis("Test Thesis", testResearchGroup));
		when(currentUserProviderProvider.getObject()).thenReturn(currentUserProvider);

		applicationService.accept(reviewer, testApplication, "Test Thesis", "Bachelor", "ENGLISH",
				List.of(UUID.randomUUID()), List.of(UUID.randomUUID()), false, true);

		assertTrue(interviewProcess.isCompleted());
		verify(interviewProcessRepository).save(interviewProcess);
	}

	@Test
	void accept_WithoutNotifyUser_CreatesThesisWithoutNotification() {
		User reviewer = new User();
		reviewer.setId(UUID.randomUUID());
		when(applicationRepository.save(any(Application.class))).thenAnswer(invocation -> invocation.getArgument(0));
		when(thesisService.createThesis(any(), any(), any(), any(), any(), any(), any(), any(), eq(false), any()))
				.thenReturn(EntityMockFactory.createThesis("Test Thesis", testResearchGroup));
		when(currentUserProviderProvider.getObject()).thenReturn(currentUserProvider);

		List<Application> results = applicationService.accept(
				reviewer,
				testApplication,
				"Test Thesis",
				"Bachelor",
				"ENGLISH",
				List.of(UUID.randomUUID()),
				List.of(UUID.randomUUID()),
				false,
				false
		);

		assertFalse(results.isEmpty());
		assertEquals(ApplicationState.ACCEPTED, results.getFirst().getState());
		verify(thesisService).createThesis(any(), any(), any(), any(), any(), any(), any(), any(), eq(false), any());
		verify(mailingService, never()).sendApplicationAcceptanceEmail(any(), any());
		verify(mailingService, never()).sendThesisCreatedEmail(any(), any());
	}

	@Test
	void reject_WithValidData_RejectsApplication() {
		User reviewer = EntityMockFactory.createUser("Reviewer");
		when(applicationRepository.save(any(Application.class))).thenAnswer(invocation -> invocation.getArgument(0));
		when(currentUserProviderProvider.getObject()).thenReturn(currentUserProvider);

		List<Application> results = applicationService.reject(
				reviewer,
				testApplication,
				ApplicationRejectReason.TOPIC_FILLED,
				true,
				true
		);

		assertFalse(results.isEmpty());
		assertEquals(ApplicationState.REJECTED, results.getFirst().getState());
		verify(mailingService).sendApplicationRejectionEmail(any(), any(), any(), isNull());
	}

	@Test
	void reviewApplication_WithNewReviewer_CreatesReview() {
		User reviewer = new User();
		reviewer.setId(UUID.randomUUID());
		ApplicationReviewer applicationReviewer = new ApplicationReviewer();
		applicationReviewer.setId(new ApplicationReviewerId());
		when(applicationReviewerRepository.save(any(ApplicationReviewer.class))).thenAnswer(invocation -> invocation.getArgument(0));
		when(applicationRepository.save(any(Application.class))).thenAnswer(invocation -> invocation.getArgument(0));
		when(currentUserProviderProvider.getObject()).thenReturn(currentUserProvider);

		Application result = applicationService.reviewApplication(
				testApplication,
				reviewer,
				ApplicationReviewReason.INTERESTED
		);

		assertNotNull(result);
		verify(applicationReviewerRepository).save(any(ApplicationReviewer.class));
	}

	@Test
	void closeTopic_WithValidData_ClosesTopicAndRejectsApplications() {
		User closer = new User();
		closer.setId(UUID.randomUUID());
		List<Application> apllicationList = Arrays.asList(testApplication);
		when(applicationRepository.findAllByTopic(testTopic)).thenReturn(apllicationList);
		when(applicationRepository.save(any(Application.class))).thenAnswer(invocation -> invocation.getArgument(0));
		when(topicRepository.save(any(Topic.class))).thenReturn(testTopic);
		when(currentUserProviderProvider.getObject()).thenReturn(currentUserProvider);
		when(currentUserProvider.getUser()).thenReturn(closer);

		Topic result = applicationService.closeTopic(
				testTopic,
				ApplicationRejectReason.TOPIC_FILLED,
				true
		);

		assertNotNull(result);
		assertNotNull(result.getClosedAt());
		verify(topicRepository).save(testTopic);
		verify(applicationRepository).findAllByTopic(testTopic);
	}

	@Test
	void closeTopic_MarksTheTopicClosedOnlyAfterItsApplicationsWereRejected() {
		User closer = new User();
		closer.setId(UUID.randomUUID());
		// A managed topic is written by any save of the shared session, so it must not look closed while the
		// applications are still being rejected: a failure then would leave a closed topic with open applications.
		List<Instant> closedAtDuringRejection = new ArrayList<>();
		when(applicationRepository.findAllByTopic(testTopic)).thenReturn(List.of(testApplication));
		when(applicationRepository.save(any(Application.class))).thenAnswer(invocation -> {
			closedAtDuringRejection.add(testTopic.getClosedAt());
			return invocation.getArgument(0);
		});
		when(topicRepository.save(any(Topic.class))).thenReturn(testTopic);
		when(currentUserProviderProvider.getObject()).thenReturn(currentUserProvider);
		when(currentUserProvider.getUser()).thenReturn(closer);

		applicationService.closeTopic(testTopic, ApplicationRejectReason.TOPIC_FILLED, true);

		assertFalse(closedAtDuringRejection.isEmpty());
		assertTrue(closedAtDuringRejection.stream().allMatch(java.util.Objects::isNull));
		assertNotNull(testTopic.getClosedAt());
	}

	@Test
	void applicationExists_WithExistingApplication_ReturnsTrue() {
		UUID topicId = UUID.randomUUID();
		when(applicationRepository.existsPendingApplication(testUser.getId(), topicId)).thenReturn(true);

		boolean result = applicationService.applicationExists(testUser, topicId);

		assertTrue(result);
	}

	@Test
	void findById_WithValidId_ReturnsApplication() {
		when(applicationRepository.findById(testApplication.getId())).thenReturn(Optional.of(testApplication));
		when(currentUserProviderProvider.getObject()).thenReturn(currentUserProvider);

		Application result = applicationService.findById(testApplication.getId());

		assertNotNull(result);
		assertEquals(testApplication, result);
	}

	@Test
	void findById_WithInvalidId_ThrowsException() {
		UUID applicationId = UUID.randomUUID();
		when(applicationRepository.findById(applicationId)).thenReturn(Optional.empty());

		assertThrows(ResourceNotFoundException.class, () ->
				applicationService.findById(applicationId)
		);
	}

	@Test
	void updateApplication_WithValidData_UpdatesApplication() {
		when(applicationRepository.save(any(Application.class))).thenAnswer(invocation -> invocation.getArgument(0));
		when(topicService.findById(any())).thenReturn(testTopic);
		when(currentUserProviderProvider.getObject()).thenReturn(currentUserProvider);

		Application result = applicationService.updateApplication(
				testApplication,
				null,
				UUID.randomUUID(),
				"Updated Title",
				"Master",
				Instant.now(),
				"Updated motivation"
		);

		assertNotNull(result);
		assertEquals("Updated Title", result.getThesisTitle());
		verify(applicationRepository).save(any(Application.class));
		// The application stays in its research group, so the limit on open applications does not apply.
		verify(applicationLimitService, never()).assertCanAddOpenApplication(any(), any());
	}

	@Test
	void updateApplication_WithTopicOfOtherResearchGroup_ThrowsAndKeepsApplication() {
		ResearchGroup otherResearchGroup = EntityMockFactory.createResearchGroup("Other Research Group");
		Topic otherTopic = EntityMockFactory.createTopic("Other Topic", otherResearchGroup);
		when(topicService.findById(otherTopic.getId())).thenReturn(otherTopic);
		when(currentUserProviderProvider.getObject()).thenReturn(currentUserProvider);

		assertThrows(ResourceInvalidParametersException.class, () -> applicationService.updateApplication(
				testApplication, null, otherTopic.getId(), null, "Master", Instant.now(), "Updated motivation"));

		assertEquals(testResearchGroup, testApplication.getResearchGroup());
		verify(applicationRepository, never()).save(any(Application.class));
		verify(applicationLimitService, never()).assertCanAddOpenApplication(any(), any());
	}

	@Test
	void updateApplication_SuggestedTopicForOtherResearchGroup_ThrowsAndKeepsApplication() {
		ResearchGroup otherResearchGroup = EntityMockFactory.createResearchGroup("Other Research Group");
		testApplication.setTopic(null);
		when(currentUserProviderProvider.getObject()).thenReturn(currentUserProvider);

		assertThrows(ResourceInvalidParametersException.class, () -> applicationService.updateApplication(
				testApplication, otherResearchGroup.getId(), null, "Title", "Master", Instant.now(), "Motivation"));

		assertEquals(testResearchGroup, testApplication.getResearchGroup());
		verify(applicationRepository, never()).save(any(Application.class));
	}

	@Test
	void updateApplication_KeepingTopicOfOtherResearchGroup_Succeeds() {
		// Older applications may have a topic of another research group; editing them must keep working.
		ResearchGroup otherResearchGroup = EntityMockFactory.createResearchGroup("Other Research Group");
		Topic otherTopic = EntityMockFactory.createTopic("Other Topic", otherResearchGroup);
		testApplication.setTopic(otherTopic);
		when(applicationRepository.save(any(Application.class))).thenAnswer(invocation -> invocation.getArgument(0));
		when(topicService.findById(otherTopic.getId())).thenReturn(otherTopic);
		when(currentUserProviderProvider.getObject()).thenReturn(currentUserProvider);

		Application result = applicationService.updateApplication(
				testApplication, null, otherTopic.getId(), null, "Master", Instant.now(), "Updated motivation");

		assertEquals(testResearchGroup, result.getResearchGroup());
		assertEquals("Updated motivation", result.getMotivation());
	}

	@Test
	void updateApplication_MoveToPausedTopic_ThrowsException() {
		testTopic.setApplicationsPausedAt(Instant.now().minusSeconds(60));
		when(topicService.findById(testTopic.getId())).thenReturn(testTopic);
		when(currentUserProviderProvider.getObject()).thenReturn(currentUserProvider);
		Topic previousTopic = testApplication.getTopic();

		assertThrows(ResourceInvalidParametersException.class, () ->
				applicationService.updateApplication(
						testApplication,
						null,
						testTopic.getId(),
						"Updated Title",
						"Master",
						Instant.now(),
						"Updated motivation"
				)
		);
		assertEquals(previousTopic, testApplication.getTopic());
		verify(applicationRepository, never()).save(any());
	}

	@Test
	void updateApplication_KeepPausedTopic_UpdatesApplication() {
		// Existing applications stay editable while their topic is paused.
		Topic pausedTopic = testApplication.getTopic();
		pausedTopic.setApplicationsPausedAt(Instant.now().minusSeconds(60));
		when(topicService.findById(pausedTopic.getId())).thenReturn(pausedTopic);
		when(currentUserProviderProvider.getObject()).thenReturn(currentUserProvider);
		when(applicationRepository.save(any(Application.class))).thenAnswer(invocation -> invocation.getArgument(0));

		Application result = applicationService.updateApplication(
				testApplication,
				null,
				pausedTopic.getId(),
				"Updated Title",
				"Master",
				Instant.now(),
				"Updated motivation"
		);

		assertEquals(pausedTopic, result.getTopic());
		assertEquals("Updated motivation", result.getMotivation());
	}
}
