package de.tum.cit.aet.thesis.core.application.cron;

import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.anyInt;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.lenient;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

import de.tum.cit.aet.thesis.core.admin.service.MailingService;
import de.tum.cit.aet.thesis.core.application.cron.model.ApplicationRejectObject;
import de.tum.cit.aet.thesis.core.application.service.ApplicationService;
import de.tum.cit.aet.thesis.core.group.entity.ResearchGroupSettings;
import de.tum.cit.aet.thesis.core.group.repository.ResearchGroupSettingsRepository;
import de.tum.cit.aet.thesis.core.topic.entity.Topic;
import de.tum.cit.aet.thesis.core.topic.entity.TopicRole;
import de.tum.cit.aet.thesis.core.topic.entity.key.TopicRoleId;
import de.tum.cit.aet.thesis.core.topic.service.TopicService;
import de.tum.cit.aet.thesis.core.user.entity.User;
import de.tum.cit.aet.thesis.core.user.service.UserService;
import de.tum.cit.aet.thesis.core.utility.BackgroundSessionRunner;
import de.tum.cit.aet.thesis.mock.EntityMockFactory;
import de.tum.cit.aet.thesis.thesis.constants.ThesisRoleName;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.transaction.support.TransactionSynchronizationManager;

import jakarta.persistence.EntityManager;
import jakarta.persistence.EntityManagerFactory;

import java.util.List;
import java.util.UUID;

@ExtendWith(MockitoExtension.class)
class AutomaticRejectsTest {
	@Mock private ResearchGroupSettingsRepository researchGroupSettingsRepository;
	@Mock private TopicService topicService;
	@Mock private ApplicationService applicationService;
	@Mock private MailingService mailingService;
	@Mock private UserService userService;
	@Mock private EntityManagerFactory entityManagerFactory;
	@Mock private EntityManager entityManager;

	private AutomaticRejects automaticRejects;

	@BeforeEach
	void setUp() {
		lenient().when(entityManagerFactory.createEntityManager()).thenReturn(entityManager);
		lenient().when(entityManager.isOpen()).thenReturn(true);
		automaticRejects = new AutomaticRejects(researchGroupSettingsRepository, topicService, applicationService,
				mailingService, userService, new BackgroundSessionRunner(entityManagerFactory));
	}

	private static ResearchGroupSettings settings(UUID researchGroupId) {
		ResearchGroupSettings settings = new ResearchGroupSettings();
		settings.setResearchGroupId(researchGroupId);
		settings.setAutomaticRejectEnabled(true);
		settings.setRejectDuration(4);
		return settings;
	}

	@Test
	void aFailingResearchGroupDoesNotStopTheOthers() {
		UUID failing = UUID.randomUUID();
		UUID healthy = UUID.randomUUID();
		when(researchGroupSettingsRepository.findAllByAutomaticRejectEnabled())
				.thenReturn(List.of(settings(failing), settings(healthy)));
		when(topicService.getPublishedFromResearchGroup(failing)).thenThrow(new IllegalStateException("database down"));
		when(topicService.getPublishedFromResearchGroup(healthy)).thenReturn(List.of());
		when(applicationService.getNotAssesedSuggestedOfResearchGroup(healthy)).thenReturn(List.of());

		automaticRejects.rejectOldApplications();

		verify(applicationService).rejectListOfApplicationsIfOlderThan(any(), anyInt(), eq(healthy));
		verify(applicationService, never()).rejectListOfApplicationsIfOlderThan(any(), anyInt(), eq(failing));
	}

	@Test
	void everyResearchGroupRunsInItsOwnSessionThatIsClosedAfterwards() {
		UUID first = UUID.randomUUID();
		UUID second = UUID.randomUUID();
		when(researchGroupSettingsRepository.findAllByAutomaticRejectEnabled())
				.thenReturn(List.of(settings(first), settings(second)));
		when(topicService.getPublishedFromResearchGroup(any())).thenReturn(List.of());
		when(applicationService.getNotAssesedSuggestedOfResearchGroup(any())).thenReturn(List.of());

		automaticRejects.rejectOldApplications();

		verify(entityManagerFactory, org.mockito.Mockito.times(2)).createEntityManager();
		verify(entityManager, org.mockito.Mockito.times(2)).close();
		assertFalse(TransactionSynchronizationManager.hasResource(entityManagerFactory));
	}

	private static Topic topicWith(java.time.Instant deadline, java.time.Instant intendedStart) {
		Topic topic = EntityMockFactory.createTopic("Topic", EntityMockFactory.createResearchGroup("Group"));
		topic.setApplicationDeadline(deadline);
		topic.setIntendedStart(intendedStart);
		return topic;
	}

	@Test
	void theReferenceDateOfATopicIsItsDeadlineThenItsIntendedStartThenNone() {
		UUID groupId = UUID.randomUUID();
		java.time.Instant deadline = java.time.Instant.parse("2030-03-01T00:00:00Z");
		java.time.Instant start = java.time.Instant.parse("2030-05-01T00:00:00Z");
		Topic withDeadline = topicWith(deadline, start);
		Topic withStartOnly = topicWith(null, start);
		Topic withoutDates = topicWith(null, null);
		when(researchGroupSettingsRepository.findAllByAutomaticRejectEnabled()).thenReturn(List.of(settings(groupId)));
		when(topicService.getPublishedFromResearchGroup(groupId)).thenReturn(List.of(withDeadline, withStartOnly, withoutDates));

		automaticRejects.rejectOldApplications();

		verify(applicationService).rejectAllApplicationsAutomatically(withDeadline, 4, deadline, groupId);
		verify(applicationService).rejectAllApplicationsAutomatically(withStartOnly, 4, start, groupId);
		verify(applicationService).rejectAllApplicationsAutomatically(withoutDates, 4, null, groupId);
	}

	private static TopicRole roleOf(Topic topic, User user, ThesisRoleName name) {
		TopicRoleId id = new TopicRoleId();
		id.setTopicId(topic.getId());
		id.setUserId(user.getId());
		id.setRole(name);
		TopicRole role = new TopicRole();
		role.setId(id);
		role.setTopic(topic);
		role.setUser(user);
		return role;
	}

	@Test
	void supervisorsAndExaminersOfATopicGetOneReminderEachForTheApplicationsRejectedSoon() {
		UUID groupId = UUID.randomUUID();
		Topic topic = topicWith(java.time.Instant.parse("2030-03-01T00:00:00Z"), null);
		User supervisor = EntityMockFactory.createUser("Supervisor");
		User examiner = EntityMockFactory.createUser("Examiner");
		topic.getRoles().add(roleOf(topic, supervisor, ThesisRoleName.SUPERVISOR));
		topic.getRoles().add(roleOf(topic, examiner, ThesisRoleName.EXAMINER));
		ApplicationRejectObject soon = new ApplicationRejectObject("Applicant", "Topic",
				java.time.Instant.parse("2030-03-05T00:00:00Z"), UUID.randomUUID());
		when(researchGroupSettingsRepository.findAllByAutomaticRejectEnabled()).thenReturn(List.of(settings(groupId)));
		when(topicService.getPublishedFromResearchGroup(groupId)).thenReturn(List.of(topic));
		when(applicationService.getListOfApplicationsThatWillBeRejected(eq(topic), anyInt(), any())).thenReturn(List.of(soon));
		when(userService.findById(supervisor.getId())).thenReturn(supervisor);
		when(userService.findById(examiner.getId())).thenReturn(examiner);
		when(applicationService.getNotAssesedSuggestedOfResearchGroup(groupId)).thenReturn(List.of());

		automaticRejects.rejectOldApplications();

		verify(mailingService).sendApplicationAutomaticRejectReminderEmail(supervisor, List.of(soon));
		verify(mailingService).sendApplicationAutomaticRejectReminderEmail(examiner, List.of(soon));
	}

	@Test
	void noReminderIsSentWhenNothingWillBeRejectedSoon() {
		UUID groupId = UUID.randomUUID();
		Topic topic = topicWith(null, null);
		topic.getRoles().add(roleOf(topic, EntityMockFactory.createUser("Supervisor"), ThesisRoleName.SUPERVISOR));
		when(researchGroupSettingsRepository.findAllByAutomaticRejectEnabled()).thenReturn(List.of(settings(groupId)));
		when(topicService.getPublishedFromResearchGroup(groupId)).thenReturn(List.of(topic));
		when(applicationService.getNotAssesedSuggestedOfResearchGroup(groupId)).thenReturn(List.of());

		automaticRejects.rejectOldApplications();

		verify(mailingService, never()).sendApplicationAutomaticRejectReminderEmail(any(), any());
	}

	@Test
	void withoutEnabledResearchGroupsNothingHappens() {
		when(researchGroupSettingsRepository.findAllByAutomaticRejectEnabled()).thenReturn(List.of());

		automaticRejects.rejectOldApplications();

		verify(entityManagerFactory, never()).createEntityManager();
		verify(applicationService, never()).rejectListOfApplicationsIfOlderThan(any(), anyInt(), any());
	}
}
