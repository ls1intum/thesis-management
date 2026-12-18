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
import de.tum.cit.aet.thesis.core.application.service.ApplicationService;
import de.tum.cit.aet.thesis.core.group.entity.ResearchGroupSettings;
import de.tum.cit.aet.thesis.core.group.repository.ResearchGroupSettingsRepository;
import de.tum.cit.aet.thesis.core.topic.service.TopicService;
import de.tum.cit.aet.thesis.core.user.service.UserService;
import de.tum.cit.aet.thesis.core.utility.BackgroundSessionRunner;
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

	@Test
	void withoutEnabledResearchGroupsNothingHappens() {
		when(researchGroupSettingsRepository.findAllByAutomaticRejectEnabled()).thenReturn(List.of());

		automaticRejects.rejectOldApplications();

		verify(entityManagerFactory, never()).createEntityManager();
		verify(applicationService, never()).rejectListOfApplicationsIfOlderThan(any(), anyInt(), any());
	}
}
