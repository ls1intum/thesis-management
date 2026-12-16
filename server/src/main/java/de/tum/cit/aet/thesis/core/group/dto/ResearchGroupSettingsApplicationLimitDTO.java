package de.tum.cit.aet.thesis.core.group.dto;

import de.tum.cit.aet.thesis.core.group.entity.ResearchGroupSettings;

/**
 * Limit on the number of open applications (not assessed or interviewing) a student can have in the research group.
 *
 * @param applicationLimitEnabled whether the limit applies
 * @param maxOpenApplications the maximum number of open applications per student, at least 1
 */
public record ResearchGroupSettingsApplicationLimitDTO(
		boolean applicationLimitEnabled,
		int maxOpenApplications
) {
	public static ResearchGroupSettingsApplicationLimitDTO fromEntity(ResearchGroupSettings settings) {
		return new ResearchGroupSettingsApplicationLimitDTO(settings.isApplicationLimitEnabled(), settings.getMaxOpenApplications());
	}
}
