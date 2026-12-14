package de.tum.cit.aet.thesis.core.application.cron.model;

import de.tum.cit.aet.thesis.core.utility.DataFormatter;

import java.time.Instant;
import java.util.UUID;

public record ApplicationRejectObject(String name, String topicTitle, Instant rejectionDate, UUID applicationId) {

	/**
	 * The rejection date as the reminder email shows it (yyyy-MM-dd). The template uses this
	 * instead of {@code ${#temporals.format(...)}}, which the template validator forbids, so the
	 * template can be edited and saved.
	 *
	 * @return the formatted rejection date
	 */
	public String formattedRejectionDate() {
		return DataFormatter.formatDate(rejectionDate);
	}
}
