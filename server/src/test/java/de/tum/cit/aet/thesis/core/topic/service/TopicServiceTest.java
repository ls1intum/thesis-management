package de.tum.cit.aet.thesis.core.topic.service;

import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.ArgumentMatchers.*;
import static org.mockito.Mockito.*;

import de.tum.cit.aet.thesis.core.exception.request.ResourceInvalidParametersException;
import de.tum.cit.aet.thesis.core.exception.request.ResourceNotFoundException;
import de.tum.cit.aet.thesis.core.group.entity.ResearchGroup;
import de.tum.cit.aet.thesis.core.group.repository.ResearchGroupRepository;
import de.tum.cit.aet.thesis.core.security.CurrentUserProvider;
import de.tum.cit.aet.thesis.core.topic.constants.TopicState;
import de.tum.cit.aet.thesis.core.topic.entity.Topic;
import de.tum.cit.aet.thesis.core.topic.entity.TopicRole;
import de.tum.cit.aet.thesis.core.topic.entity.key.TopicRoleId;
import de.tum.cit.aet.thesis.core.topic.repository.TopicRepository;
import de.tum.cit.aet.thesis.core.topic.repository.TopicRoleRepository;
import de.tum.cit.aet.thesis.core.user.entity.User;
import de.tum.cit.aet.thesis.core.user.repository.UserRepository;
import de.tum.cit.aet.thesis.interview.repository.InterviewProcessRepository;
import de.tum.cit.aet.thesis.mock.EntityMockFactory;
import de.tum.cit.aet.thesis.thesis.constants.ThesisRoleName;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.beans.factory.ObjectProvider;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.PageImpl;
import org.springframework.data.domain.PageRequest;
import org.springframework.data.domain.Sort;

import java.time.Clock;
import java.time.Instant;
import java.time.ZoneOffset;
import java.time.temporal.ChronoUnit;
import java.util.ArrayList;
import java.util.List;
import java.util.Optional;
import java.util.Set;
import java.util.UUID;

@ExtendWith(MockitoExtension.class)
class TopicServiceTest {
	private static final Instant NOW = Instant.parse("2026-12-16T10:00:00Z");

	@Mock
	private TopicRepository topicRepository;
	@Mock
	private TopicRoleRepository topicRoleRepository;
	@Mock
	private UserRepository userRepository;
	@Mock
	private ObjectProvider<CurrentUserProvider> currentUserProviderProvider;
	@Mock
	private CurrentUserProvider currentUserProvider;
	@Mock
	private ResearchGroupRepository researchGroupRepository;
	@Mock
	private InterviewProcessRepository interviewProcessRepository;

	private TopicService topicService;
	private Topic testTopic;
	private User testUser;
	private ResearchGroup testResearchGroup;

	@BeforeEach
	void setUp() {
		topicService = new TopicService(
				topicRepository,
				topicRoleRepository,
				userRepository,
				currentUserProviderProvider,
				researchGroupRepository,
				interviewProcessRepository,
				Clock.fixed(NOW, ZoneOffset.UTC)
		);
		// Repositories hand back what they saved, which the service continues with.
		lenient().when(topicRoleRepository.save(any(TopicRole.class))).thenAnswer(invocation -> invocation.getArgument(0));

		testUser = EntityMockFactory.createUser("Test User");
		testResearchGroup = EntityMockFactory.createResearchGroup("Test Research Group");
		testUser.setResearchGroup(testResearchGroup);
		testTopic = EntityMockFactory.createTopic("Test Topic", testResearchGroup);
	}

	@Test
	void getAll_ReturnsPageOfTopics() {
		List<Topic> topics = List.of(testTopic);
		Page<Topic> expectedPage = new PageImpl<>(topics);
		when(topicRepository.searchTopics(
				any(),
				any(),
				any(),
				any(),
				any(),
				any(),
				any(PageRequest.class)
		)).thenReturn(expectedPage);

		Page<Topic> result = topicService.getAll(
				false,
				null,
				null,
				null,
				0,
				10,
				"title",
				"asc",
				null,
				null
		);

		assertNotNull(result);
		assertEquals(1, result.getContent().size());
		verify(topicRepository).searchTopics(
				eq(null),
				eq(null),
				eq(new String[] { TopicState.OPEN.name()}),
				eq(null),
				eq(null),
				eq(Instant.parse("2026-12-15T23:00:00Z")),
				eq(PageRequest.of(0, 10, Sort.by(Sort.Direction.ASC, "title")))
		);
	}

	@Test
	void createTopic_WithValidData_CreatesTopic() {
		List<UUID> examinerIds = List.of(UUID.randomUUID());
		List<UUID> supervisorIds = List.of(UUID.randomUUID());
		UUID researchGroupId = testResearchGroup.getId();

		User examiner = EntityMockFactory.createUserWithGroup("Examiner", "supervisor");
		User supervisor = EntityMockFactory.createUserWithGroup("Supervisor", "advisor");

		when(userRepository.findAllById(examinerIds)).thenReturn(new ArrayList<>(List.of(examiner)));
		when(userRepository.findAllById(supervisorIds)).thenReturn(new ArrayList<>(List.of(supervisor)));
		when(topicRepository.save(any(Topic.class))).thenAnswer(invocation -> invocation.getArgument(0));
		when(currentUserProviderProvider.getObject()).thenReturn(currentUserProvider);
		when(currentUserProvider.getUser()).thenReturn(testUser);
		when(researchGroupRepository.findById(researchGroupId)).thenReturn(Optional.ofNullable(testResearchGroup));

		Topic result = topicService.createTopic(
				"Test Topic",
				Set.of("Bachelor"),
				"Problem Statement",
				"Requirements",
				"Goals",
				"References",
				examinerIds,
				supervisorIds,
				researchGroupId,
				null,
				null,
				false
		);

		assertNotNull(result);
		// The topic is written once; its roles are written by their own repository.
		verify(topicRepository, times(1)).save(any(Topic.class));
		verify(topicRoleRepository, times(2)).save(any(TopicRole.class));
		assertEquals(2, result.getRoles().size());
	}

	@Test
	void createTopic_ForAForeignResearchGroup_IsRefusedBeforeAnythingIsWritten() {
		User examiner = EntityMockFactory.createUserWithGroup("Examiner", "supervisor");
		User supervisor = EntityMockFactory.createUserWithGroup("Supervisor", "advisor");
		List<UUID> examinerIds = new ArrayList<>(List.of(examiner.getId()));
		List<UUID> supervisorIds = new ArrayList<>(List.of(supervisor.getId()));
		UUID researchGroupId = testUser.getResearchGroup().getId();

		when(currentUserProviderProvider.getObject()).thenReturn(currentUserProvider);
		when(currentUserProvider.getUser()).thenReturn(testUser);
		when(researchGroupRepository.findById(researchGroupId)).thenReturn(Optional.ofNullable(testResearchGroup));
		org.mockito.Mockito.doThrow(new org.springframework.security.access.AccessDeniedException("No access"))
				.when(currentUserProvider).assertCanAccessResearchGroup(testResearchGroup);

		// The check comes first: the roles are not even looked up, and nothing is saved.
		assertThrows(org.springframework.security.access.AccessDeniedException.class, () ->
				topicService.createTopic("Test Topic", Set.of("Bachelor"), "Problem Statement", "Requirements",
						"Goals", "References", examinerIds, supervisorIds, researchGroupId, null, null, false));

		verify(topicRepository, org.mockito.Mockito.never()).save(any(Topic.class));
		verify(topicRoleRepository, org.mockito.Mockito.never()).save(any(TopicRole.class));
	}

	@Test
	void createTopic_WithInvalidExaminer_ThrowsException() {
		User invalidExaminer = EntityMockFactory.createUserWithGroup("Student", "student");
		User supervisor = EntityMockFactory.createUserWithGroup("Supervisor", "advisor");

		List<UUID> examinerIds = new ArrayList<>(List.of(invalidExaminer.getId()));
		List<UUID> supervisorIds = new ArrayList<>(List.of(supervisor.getId()));
		UUID researchGroupId = testUser.getResearchGroup().getId();

		when(userRepository.findAllById(examinerIds)).thenReturn(new ArrayList<>(List.of(invalidExaminer)));
		when(userRepository.findAllById(supervisorIds)).thenReturn(new ArrayList<>(List.of(supervisor)));
		when(currentUserProviderProvider.getObject()).thenReturn(currentUserProvider);
		when(currentUserProvider.getUser()).thenReturn(testUser);
		when(researchGroupRepository.findById(researchGroupId)).thenReturn(Optional.ofNullable(testResearchGroup));

		assertThrows(ResourceInvalidParametersException.class, () ->
				topicService.createTopic(
						"Test Topic",
						Set.of("Bachelor"),
						"Problem Statement",
						"Requirements",
						"Goals",
						"References",
						examinerIds,
						supervisorIds,
						researchGroupId,
						null,
						null,
						false
				)
		);

		// The roles are validated before anything is written, so no topic without roles is left behind.
		verify(topicRepository, never()).save(any(Topic.class));
		verify(topicRoleRepository, never()).save(any(TopicRole.class));
	}

	@Test
	void updateTopic_WithValidData_UpdatesTopic() {
		User examiner = EntityMockFactory.createUserWithGroup("Examiner", "supervisor");
		User supervisor = EntityMockFactory.createUserWithGroup("Supervisor", "advisor");

		List<UUID> examinerIds = new ArrayList<>(List.of(examiner.getId()));
		List<UUID> supervisorIds = new ArrayList<>(List.of(supervisor.getId()));
		UUID researchGroupId = testUser.getResearchGroup().getId();

		when(userRepository.findAllById(examinerIds)).thenReturn(new ArrayList<>(List.of(examiner)));
		when(userRepository.findAllById(supervisorIds)).thenReturn(new ArrayList<>(List.of(supervisor)));
		when(topicRepository.save(any(Topic.class))).thenAnswer(invocation -> invocation.getArgument(0));
		when(currentUserProviderProvider.getObject()).thenReturn(currentUserProvider);
		when(currentUserProvider.getUser()).thenReturn(testUser);
		when(researchGroupRepository.findById(researchGroupId)).thenReturn(Optional.ofNullable(testResearchGroup));

		Topic result = topicService.updateTopic(
				testTopic,
				"Updated Topic",
				Set.of("Master"),
				"Updated Problem",
				"Updated Requirements",
				"Updated Goals",
				"Updated References",
				examinerIds,
				supervisorIds,
				researchGroupId,
				null,
				null,
				false
		);

		assertNotNull(result);
		assertEquals("Updated Topic", result.getTitle());
		verify(topicRepository).save(testTopic);
		assertEquals(
				List.of(examiner.getId(), supervisor.getId()),
				result.getRoles().stream().map(role -> role.getId().getUserId()).toList()
		);
	}

	@Test
	void updateTopic_ReplacesRoles_WritesNewRolesBeforeRemovingObsoleteOnes() {
		User examiner = EntityMockFactory.createUserWithGroup("Examiner", "supervisor");
		User supervisor = EntityMockFactory.createUserWithGroup("Supervisor", "advisor");
		TopicRole obsolete = topicRole(testTopic, supervisor, ThesisRoleName.EXAMINER, 0, testUser);
		testTopic.setRoles(new ArrayList<>(List.of(obsolete)));

		List<UUID> examinerIds = new ArrayList<>(List.of(examiner.getId()));
		List<UUID> supervisorIds = new ArrayList<>(List.of(supervisor.getId()));
		UUID researchGroupId = testUser.getResearchGroup().getId();

		when(userRepository.findAllById(examinerIds)).thenReturn(new ArrayList<>(List.of(examiner)));
		when(userRepository.findAllById(supervisorIds)).thenReturn(new ArrayList<>(List.of(supervisor)));
		when(topicRepository.save(any(Topic.class))).thenAnswer(invocation -> invocation.getArgument(0));
		when(topicRoleRepository.save(any(TopicRole.class))).thenAnswer(invocation -> invocation.getArgument(0));
		when(currentUserProviderProvider.getObject()).thenReturn(currentUserProvider);
		when(currentUserProvider.getUser()).thenReturn(testUser);
		when(researchGroupRepository.findById(researchGroupId)).thenReturn(Optional.ofNullable(testResearchGroup));

		Topic result = topicService.updateTopic(testTopic, "Title", Set.of("Master"), "P", "R", "G", "Ref",
				examinerIds, supervisorIds, researchGroupId, null, null, false);

		var order = inOrder(topicRoleRepository);
		order.verify(topicRoleRepository, times(2)).save(any(TopicRole.class));
		order.verify(topicRoleRepository).deleteAllById(Set.of(obsolete.getId()));
		assertEquals(2, result.getRoles().size());
		assertTrue(result.getRoles().stream().noneMatch(role -> role.getId().equals(obsolete.getId())));
	}

	@Test
	void updateTopic_KeepsAssignmentOfUnchangedRole() {
		User examiner = EntityMockFactory.createUserWithGroup("Examiner", "supervisor");
		User supervisor = EntityMockFactory.createUserWithGroup("Supervisor", "advisor");
		User firstAssigner = EntityMockFactory.createUser("First Assigner");
		TopicRole unchanged = topicRole(testTopic, examiner, ThesisRoleName.EXAMINER, 0, firstAssigner);
		testTopic.setRoles(new ArrayList<>(List.of(unchanged)));

		List<UUID> examinerIds = new ArrayList<>(List.of(examiner.getId()));
		List<UUID> supervisorIds = new ArrayList<>(List.of(supervisor.getId()));
		UUID researchGroupId = testUser.getResearchGroup().getId();

		when(userRepository.findAllById(examinerIds)).thenReturn(new ArrayList<>(List.of(examiner)));
		when(userRepository.findAllById(supervisorIds)).thenReturn(new ArrayList<>(List.of(supervisor)));
		when(topicRepository.save(any(Topic.class))).thenAnswer(invocation -> invocation.getArgument(0));
		when(topicRoleRepository.save(any(TopicRole.class))).thenAnswer(invocation -> invocation.getArgument(0));
		when(currentUserProviderProvider.getObject()).thenReturn(currentUserProvider);
		when(currentUserProvider.getUser()).thenReturn(testUser);
		when(researchGroupRepository.findById(researchGroupId)).thenReturn(Optional.ofNullable(testResearchGroup));

		Topic result = topicService.updateTopic(testTopic, "Title", Set.of("Master"), "P", "R", "G", "Ref",
				examinerIds, supervisorIds, researchGroupId, null, null, false);

		// Only the new supervisor is written; the examiner role is neither rewritten nor removed.
		verify(topicRoleRepository, times(1)).save(any(TopicRole.class));
		verify(topicRoleRepository, never()).deleteAllById(any());
		assertTrue(result.getRoles().contains(unchanged));
	}

	@Test
	void updateTopic_WithInvalidSupervisor_WritesNothing() {
		User examiner = EntityMockFactory.createUserWithGroup("Examiner", "supervisor");
		User notASupervisor = EntityMockFactory.createUserWithGroup("Student", "student");
		TopicRole existing = topicRole(testTopic, examiner, ThesisRoleName.EXAMINER, 0, testUser);
		testTopic.setRoles(new ArrayList<>(List.of(existing)));

		List<UUID> examinerIds = new ArrayList<>(List.of(examiner.getId()));
		List<UUID> supervisorIds = new ArrayList<>(List.of(notASupervisor.getId()));
		UUID researchGroupId = testUser.getResearchGroup().getId();

		when(userRepository.findAllById(examinerIds)).thenReturn(new ArrayList<>(List.of(examiner)));
		when(userRepository.findAllById(supervisorIds)).thenReturn(new ArrayList<>(List.of(notASupervisor)));
		when(currentUserProviderProvider.getObject()).thenReturn(currentUserProvider);
		when(currentUserProvider.getUser()).thenReturn(testUser);
		when(researchGroupRepository.findById(researchGroupId)).thenReturn(Optional.ofNullable(testResearchGroup));

		assertThrows(ResourceInvalidParametersException.class, () -> topicService.updateTopic(
				testTopic, "Title", Set.of("Master"), "P", "R", "G", "Ref",
				examinerIds, supervisorIds, researchGroupId, null, null, false));

		// Validation comes first: neither the topic nor its roles were written, and the old roles are intact.
		verify(topicRepository, never()).save(any(Topic.class));
		verify(topicRoleRepository, never()).save(any(TopicRole.class));
		verify(topicRoleRepository, never()).deleteAllById(any());
		assertEquals(List.of(existing), testTopic.getRoles());
	}

	private static TopicRole topicRole(Topic topic, User user, ThesisRoleName role, int position, User assigner) {
		TopicRoleId id = new TopicRoleId();
		id.setTopicId(topic.getId());
		id.setUserId(user.getId());
		id.setRole(role);

		TopicRole topicRole = new TopicRole();
		topicRole.setId(id);
		topicRole.setTopic(topic);
		topicRole.setUser(user);
		topicRole.setPosition(position);
		topicRole.setAssignedBy(assigner);
		topicRole.setAssignedAt(NOW.minus(1, ChronoUnit.DAYS));
		return topicRole;
	}

	@Test
	void findById_WithValidId_ReturnsTopic() {
		when(topicRepository.findById(testTopic.getId())).thenReturn(Optional.of(testTopic));

		Topic result = topicService.findById(testTopic.getId());

		assertNotNull(result);
		assertEquals(testTopic, result);
	}

	@Test
	void getAll_PausedStateAsStudent_ThrowsAccessDenied() {
		User student = EntityMockFactory.createUserWithGroup("Student", "student");
		when(currentUserProviderProvider.getObject()).thenReturn(currentUserProvider);
		when(currentUserProvider.getUser()).thenReturn(student);

		assertThrows(org.springframework.security.access.AccessDeniedException.class, () ->
				topicService.getAll(false, null, new String[] { TopicState.PAUSED.name() }, null,
						0, 10, "title", "asc", null, null)
		);
		verifyNoInteractions(topicRepository);
	}

	@Test
	void pauseApplications_WithoutResumeDate_PausesUntilResumed() {
		when(currentUserProviderProvider.getObject()).thenReturn(currentUserProvider);
		when(topicRepository.updateApplicationsPause(testTopic.getId(), NOW, null, NOW)).thenReturn(1);

		Topic result = topicService.pauseApplications(testTopic, null);

		assertEquals(NOW, result.getApplicationsPausedAt());
		assertNull(result.getApplicationsResumeAt());
		assertEquals(TopicState.PAUSED, result.getTopicState(NOW));
		assertEquals(TopicState.PAUSED, result.getTopicState(NOW.plus(365, ChronoUnit.DAYS)));
		verify(currentUserProvider).assertCanAccessResearchGroup(testResearchGroup);
	}

	@Test
	void pauseApplications_WithResumeDate_ResumesOnThatDateWithoutFurtherAction() {
		Instant resumeAt = NOW.plus(7, ChronoUnit.DAYS);
		when(currentUserProviderProvider.getObject()).thenReturn(currentUserProvider);
		when(topicRepository.updateApplicationsPause(testTopic.getId(), NOW, resumeAt, NOW)).thenReturn(1);

		Topic result = topicService.pauseApplications(testTopic, resumeAt);

		assertEquals(resumeAt, result.getApplicationsResumeAt());
		assertEquals(TopicState.PAUSED, result.getTopicState(resumeAt.minusMillis(1)));
		assertEquals(TopicState.OPEN, result.getTopicState(resumeAt));
		assertFalse(result.isApplicationsPaused(resumeAt));
	}

	@Test
	void pauseApplications_WithResumeDateNotInFuture_ThrowsException() {
		when(currentUserProviderProvider.getObject()).thenReturn(currentUserProvider);

		assertThrows(ResourceInvalidParametersException.class, () -> topicService.pauseApplications(testTopic, NOW));
		assertThrows(ResourceInvalidParametersException.class, () ->
				topicService.pauseApplications(testTopic, NOW.minus(1, ChronoUnit.DAYS)));
		assertNull(testTopic.getApplicationsPausedAt());
		verify(topicRepository, never()).updateApplicationsPause(any(), any(), any(), any());
	}

	@Test
	void pauseApplications_TopicNotOpen_ThrowsException() {
		when(currentUserProviderProvider.getObject()).thenReturn(currentUserProvider);

		Topic closed = EntityMockFactory.createTopic("Closed", testResearchGroup);
		closed.setClosedAt(NOW.minus(1, ChronoUnit.DAYS));
		Topic draft = EntityMockFactory.createTopic("Draft", testResearchGroup);
		draft.setPublishedAt(null);
		Topic expired = EntityMockFactory.createTopic("Expired", testResearchGroup);
		expired.setApplicationDeadline(NOW.minus(1, ChronoUnit.DAYS));
		Topic paused = EntityMockFactory.createTopic("Paused", testResearchGroup);
		paused.setApplicationsPausedAt(NOW.minus(1, ChronoUnit.DAYS));

		for (Topic topic : List.of(closed, draft, expired, paused)) {
			assertThrows(ResourceInvalidParametersException.class, () -> topicService.pauseApplications(topic, null),
					topic.getTitle());
		}
		verify(topicRepository, never()).updateApplicationsPause(any(), any(), any(), any());
	}

	@Test
	void resumeApplications_PausedTopic_ClearsPause() {
		testTopic.setApplicationsPausedAt(NOW.minus(1, ChronoUnit.DAYS));
		testTopic.setApplicationsResumeAt(NOW.plus(7, ChronoUnit.DAYS));
		when(currentUserProviderProvider.getObject()).thenReturn(currentUserProvider);
		when(topicRepository.updateApplicationsPause(testTopic.getId(), null, null, NOW)).thenReturn(1);

		Topic result = topicService.resumeApplications(testTopic);

		assertNull(result.getApplicationsPausedAt());
		assertNull(result.getApplicationsResumeAt());
		assertEquals(TopicState.OPEN, result.getTopicState(NOW));
		verify(currentUserProvider).assertCanAccessResearchGroup(testResearchGroup);
	}

	@Test
	void resumeApplications_TopicNotPaused_ThrowsException() {
		when(currentUserProviderProvider.getObject()).thenReturn(currentUserProvider);

		// The resume date has passed, so the topic is open again.
		testTopic.setApplicationsPausedAt(NOW.minus(7, ChronoUnit.DAYS));
		testTopic.setApplicationsResumeAt(NOW.minus(1, ChronoUnit.DAYS));

		assertThrows(ResourceInvalidParametersException.class, () -> topicService.resumeApplications(testTopic));
		verify(topicRepository, never()).updateApplicationsPause(any(), any(), any(), any());
	}

	@Test
	void pauseApplications_TopicClosedSinceLoaded_ThrowsAndLeavesTopicUnchanged() {
		// The update writes nothing when the topic was closed after this copy was loaded.
		when(currentUserProviderProvider.getObject()).thenReturn(currentUserProvider);
		when(topicRepository.updateApplicationsPause(testTopic.getId(), NOW, null, NOW)).thenReturn(0);

		assertThrows(ResourceInvalidParametersException.class, () -> topicService.pauseApplications(testTopic, null));
		assertNull(testTopic.getApplicationsPausedAt());
		verify(topicRepository, never()).save(any());
	}

	@Test
	void resumeApplications_TopicClosedSinceLoaded_ThrowsAndLeavesTopicUnchanged() {
		Instant pausedAt = NOW.minus(1, ChronoUnit.DAYS);
		testTopic.setApplicationsPausedAt(pausedAt);
		when(currentUserProviderProvider.getObject()).thenReturn(currentUserProvider);
		when(topicRepository.updateApplicationsPause(testTopic.getId(), null, null, NOW)).thenReturn(0);

		assertThrows(ResourceInvalidParametersException.class, () -> topicService.resumeApplications(testTopic));
		assertEquals(pausedAt, testTopic.getApplicationsPausedAt());
		verify(topicRepository, never()).save(any());
	}

	@Test
	void getTopicState_DeadlinePassedWhilePaused_IsExpired() {
		testTopic.setApplicationsPausedAt(NOW.minus(7, ChronoUnit.DAYS));
		testTopic.setApplicationDeadline(NOW.minus(1, ChronoUnit.DAYS));

		assertEquals(TopicState.EXPIRED, testTopic.getTopicState(NOW));

		testTopic.setClosedAt(NOW);
		assertEquals(TopicState.CLOSED, testTopic.getTopicState(NOW));
	}

	/** The web app sends the start of the day, in the time zone of the university or in UTC. */
	@Test
	void getTopicState_OnTheDayOfTheDeadline_IsOpenUntilTheDayEnds() {
		for (String deadline : List.of("2026-12-15T23:00:00Z", "2026-12-16T00:00:00Z")) {
			testTopic.setApplicationDeadline(Instant.parse(deadline));

			assertEquals(TopicState.OPEN, testTopic.getTopicState(Instant.parse("2026-12-16T22:59:59Z")), deadline);
			assertEquals(TopicState.EXPIRED, testTopic.getTopicState(Instant.parse("2026-12-16T23:00:00Z")), deadline);
		}
	}

	@Test
	void findById_WithInvalidId_ThrowsException() {
		when(topicRepository.findById(testTopic.getId())).thenReturn(Optional.empty());

		assertThrows(ResourceNotFoundException.class, () ->
				topicService.findById(testTopic.getId())
		);
	}
}
