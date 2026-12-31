package de.tum.cit.aet.thesis.core.group.dto;

import de.tum.cit.aet.thesis.core.group.entity.ResearchGroupSettings;

/**
 * Parts of the application that a research group can turn off.
 *
 * @param presentationsEnabled whether the group uses presentations, or {@code null} to keep the stored value
 * @param interviewsEnabled whether the group uses interviews, or {@code null} to keep the stored value
 */
public record ResearchGroupSettingsFeaturesDTO(
		Boolean presentationsEnabled,
		Boolean interviewsEnabled
) {
	public static ResearchGroupSettingsFeaturesDTO fromEntity(ResearchGroupSettings settings) {
		return new ResearchGroupSettingsFeaturesDTO(settings.isPresentationsEnabled(), settings.isInterviewsEnabled());
	}
}
