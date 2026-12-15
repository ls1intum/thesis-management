package de.tum.cit.aet.thesis.core.application.service;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatCode;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

import de.tum.cit.aet.thesis.core.application.repository.ApplicationRepository;
import de.tum.cit.aet.thesis.core.exception.request.ResourceInvalidParametersException;
import de.tum.cit.aet.thesis.core.group.entity.ResearchGroup;
import de.tum.cit.aet.thesis.core.group.entity.ResearchGroupSettings;
import de.tum.cit.aet.thesis.core.group.repository.ResearchGroupSettingsRepository;
import de.tum.cit.aet.thesis.core.user.entity.User;
import de.tum.cit.aet.thesis.mock.EntityMockFactory;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;

import java.util.Optional;

@ExtendWith(MockitoExtension.class)
class ApplicationLimitServiceTest {
	@Mock
	private ApplicationRepository applicationRepository;
	@Mock
	private ResearchGroupSettingsRepository researchGroupSettingsRepository;

	private ApplicationLimitService applicationLimitService;
	private User student;
	private ResearchGroup researchGroup;

	@BeforeEach
	void setUp() {
		applicationLimitService = new ApplicationLimitService(applicationRepository, researchGroupSettingsRepository);
		student = EntityMockFactory.createUser("Student");
		researchGroup = EntityMockFactory.createResearchGroup("Research Group");
	}

	private void storeSettings(boolean enabled, int maxOpenApplications) {
		ResearchGroupSettings settings = new ResearchGroupSettings();
		settings.setResearchGroupId(researchGroup.getId());
		settings.setApplicationLimitEnabled(enabled);
		settings.setMaxOpenApplications(maxOpenApplications);
		when(researchGroupSettingsRepository.findById(researchGroup.getId())).thenReturn(Optional.of(settings));
	}

	@Test
	void getMaxOpenApplications_WithoutSettings_ReturnsEmpty() {
		when(researchGroupSettingsRepository.findById(researchGroup.getId())).thenReturn(Optional.empty());

		assertThat(applicationLimitService.getMaxOpenApplications(researchGroup.getId())).isEmpty();
	}

	@Test
	void getMaxOpenApplications_WhenDisabled_ReturnsEmpty() {
		storeSettings(false, 2);

		assertThat(applicationLimitService.getMaxOpenApplications(researchGroup.getId())).isEmpty();
	}

	@Test
	void getMaxOpenApplications_WhenEnabled_ReturnsMaximum() {
		storeSettings(true, 2);

		assertThat(applicationLimitService.getMaxOpenApplications(researchGroup.getId())).contains(2);
	}

	@Test
	void assertCanAddOpenApplication_WhenDisabled_DoesNotCount() {
		storeSettings(false, 1);

		assertThatCode(() -> applicationLimitService.assertCanAddOpenApplication(student, researchGroup))
				.doesNotThrowAnyException();
		verify(applicationRepository, never()).countOpenApplications(any(), any());
	}

	@Test
	void assertCanAddOpenApplication_BelowLimit_Passes() {
		storeSettings(true, 3);
		when(applicationRepository.countOpenApplications(student.getId(), researchGroup.getId())).thenReturn(2L);

		assertThatCode(() -> applicationLimitService.assertCanAddOpenApplication(student, researchGroup))
				.doesNotThrowAnyException();
	}

	@Test
	void assertCanAddOpenApplication_AtLimit_Throws() {
		storeSettings(true, 3);
		when(applicationRepository.countOpenApplications(student.getId(), researchGroup.getId())).thenReturn(3L);

		assertThatThrownBy(() -> applicationLimitService.assertCanAddOpenApplication(student, researchGroup))
				.isInstanceOf(ResourceInvalidParametersException.class)
				.hasMessageContaining("up to 3 open applications per student")
				.hasMessageContaining("You can apply again once one of your open applications in this research group has been accepted or rejected.");
	}

	@Test
	void assertCanAddOpenApplication_AboveLoweredLimit_Throws() {
		storeSettings(true, 1);
		when(applicationRepository.countOpenApplications(student.getId(), researchGroup.getId())).thenReturn(4L);

		assertThatThrownBy(() -> applicationLimitService.assertCanAddOpenApplication(student, researchGroup))
				.isInstanceOf(ResourceInvalidParametersException.class)
				.hasMessageContaining("up to 1 open application per student");
	}
}
