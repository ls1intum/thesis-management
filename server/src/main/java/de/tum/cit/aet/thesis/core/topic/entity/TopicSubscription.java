package de.tum.cit.aet.thesis.core.topic.entity;

import de.tum.cit.aet.thesis.core.group.entity.ResearchGroup;
import de.tum.cit.aet.thesis.core.topic.entity.key.TopicSubscriptionId;
import lombok.Getter;
import lombok.Setter;

import jakarta.persistence.Column;
import jakarta.persistence.EmbeddedId;
import jakarta.persistence.Entity;
import jakarta.persistence.FetchType;
import jakarta.persistence.JoinColumn;
import jakarta.persistence.ManyToOne;
import jakarta.persistence.MapsId;
import jakarta.persistence.Table;

import java.time.Instant;

/** A user gets emails about the new topics of a research group. */
@Getter
@Setter
@Entity
@Table(name = "topic_subscriptions")
public class TopicSubscription {
	@EmbeddedId
	private TopicSubscriptionId id;

	@MapsId("researchGroupId")
	@ManyToOne(fetch = FetchType.LAZY, optional = false)
	@JoinColumn(name = "research_group_id", nullable = false)
	private ResearchGroup researchGroup;

	/** Only topics for this type of thesis, or null for all. */
	@Column(name = "thesis_type")
	private String thesisType;

	/** Topics that were published until then are not sent (again). */
	@Column(name = "notified_until", nullable = false)
	private Instant notifiedUntil;
}
