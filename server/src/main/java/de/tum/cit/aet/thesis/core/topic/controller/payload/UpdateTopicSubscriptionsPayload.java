package de.tum.cit.aet.thesis.core.topic.controller.payload;

import java.util.Set;
import java.util.UUID;

public record UpdateTopicSubscriptionsPayload(
		Set<UUID> researchGroupIds,
		String thesisType
) { }
