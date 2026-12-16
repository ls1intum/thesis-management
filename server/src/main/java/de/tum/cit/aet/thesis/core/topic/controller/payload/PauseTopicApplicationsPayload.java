package de.tum.cit.aet.thesis.core.topic.controller.payload;

import java.time.Instant;

public record PauseTopicApplicationsPayload(
		Instant resumeAt
) {
}
