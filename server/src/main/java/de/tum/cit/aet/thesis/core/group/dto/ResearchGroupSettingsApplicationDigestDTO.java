package de.tum.cit.aet.thesis.core.group.dto;

import com.fasterxml.jackson.annotation.JsonInclude;
import de.tum.cit.aet.thesis.core.group.constants.ApplicationDigestInterval;
import de.tum.cit.aet.thesis.core.group.entity.ResearchGroupSettings;

/**
 * Whether staff members get new applications bundled in a daily or weekly digest instead of one email per application.
 *
 * @param applicationDigestEnabled whether the digest replaces the emails per application
 * @param applicationDigestInterval how often the digest is sent; kept when the digest is off
 */
@JsonInclude(JsonInclude.Include.NON_EMPTY)
public record ResearchGroupSettingsApplicationDigestDTO(
		boolean applicationDigestEnabled,
		ApplicationDigestInterval applicationDigestInterval
) {
	public static ResearchGroupSettingsApplicationDigestDTO fromEntity(ResearchGroupSettings settings) {
		return new ResearchGroupSettingsApplicationDigestDTO(
				settings.isApplicationDigestEnabled(), settings.getApplicationDigestInterval());
	}
}
