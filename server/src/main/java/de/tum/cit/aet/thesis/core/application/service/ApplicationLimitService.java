package de.tum.cit.aet.thesis.core.application.service;

import de.tum.cit.aet.thesis.core.application.repository.ApplicationRepository;
import de.tum.cit.aet.thesis.core.exception.request.ResourceInvalidParametersException;
import de.tum.cit.aet.thesis.core.group.entity.ResearchGroup;
import de.tum.cit.aet.thesis.core.group.entity.ResearchGroupSettings;
import de.tum.cit.aet.thesis.core.group.repository.ResearchGroupSettingsRepository;
import de.tum.cit.aet.thesis.core.user.entity.User;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.stereotype.Service;

import java.util.Optional;
import java.util.UUID;

/**
 * Applies the limit a research group can set on the number of open applications (not assessed or interviewing)
 * a student can have in the group at the same time.
 */
@Service
public class ApplicationLimitService {
	private final ApplicationRepository applicationRepository;
	private final ResearchGroupSettingsRepository researchGroupSettingsRepository;

	/**
	 * Injects the repositories for applications and research group settings.
	 *
	 * @param applicationRepository the application repository
	 * @param researchGroupSettingsRepository the research group settings repository
	 */
	@Autowired
	public ApplicationLimitService(ApplicationRepository applicationRepository,
			ResearchGroupSettingsRepository researchGroupSettingsRepository) {
		this.applicationRepository = applicationRepository;
		this.researchGroupSettingsRepository = researchGroupSettingsRepository;
	}

	/**
	 * Returns the maximum number of open applications a student can have in the research group.
	 *
	 * @param researchGroupId the research group
	 * @return the maximum, or empty if the research group has no limit
	 */
	public Optional<Integer> getMaxOpenApplications(UUID researchGroupId) {
		return researchGroupSettingsRepository.findById(researchGroupId)
				.filter(ResearchGroupSettings::isApplicationLimitEnabled)
				.map(ResearchGroupSettings::getMaxOpenApplications);
	}

	/**
	 * Counts the open applications of a user in the research group.
	 *
	 * @param userId the applicant
	 * @param researchGroupId the research group
	 * @return the number of applications that are not assessed or interviewing
	 */
	public long countOpenApplications(UUID userId, UUID researchGroupId) {
		return applicationRepository.countOpenApplications(userId, researchGroupId);
	}

	/**
	 * Rejects one more open application of the user in the research group if the user already has as many open
	 * applications there as the group allows. Two applications submitted at the same moment can both pass.
	 *
	 * @param user the applicant
	 * @param researchGroup the research group the application is for
	 */
	public void assertCanAddOpenApplication(User user, ResearchGroup researchGroup) {
		Optional<Integer> maxOpenApplications = getMaxOpenApplications(researchGroup.getId());

		if (maxOpenApplications.isPresent()
				&& countOpenApplications(user.getId(), researchGroup.getId()) >= maxOpenApplications.get()) {
			int max = maxOpenApplications.get();
			throw new ResourceInvalidParametersException(String.format(
					"This research group accepts up to %d open %s per student, and you have reached this limit. "
							+ "You can apply again once one of your open applications in this research group has been accepted or rejected.",
					max, max == 1 ? "application" : "applications"));
		}
	}
}
