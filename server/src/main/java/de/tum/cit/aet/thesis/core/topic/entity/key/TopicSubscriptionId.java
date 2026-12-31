package de.tum.cit.aet.thesis.core.topic.entity.key;

import jakarta.persistence.Column;
import jakarta.persistence.Embeddable;

import java.io.Serializable;
import java.util.UUID;

@Embeddable
public record TopicSubscriptionId(
		@Column(name = "user_id", nullable = false) UUID userId,
		@Column(name = "research_group_id", nullable = false) UUID researchGroupId
) implements Serializable { }
