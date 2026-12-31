package de.tum.cit.aet.thesis.core.topic.dto;

import com.fasterxml.jackson.annotation.JsonInclude;
import de.tum.cit.aet.thesis.core.topic.entity.TopicSubscription;

import java.util.List;
import java.util.UUID;

/**
 * The new topics a user gets emails about.
 *
 * @param researchGroupIds the chosen research groups; without any, there are no emails
 * @param thesisType the only type of thesis the topics are for, or null for all types
 */
@JsonInclude(JsonInclude.Include.NON_EMPTY)
public record TopicSubscriptionsDto(List<UUID> researchGroupIds, String thesisType) {
	/**
	 * Summarizes the subscriptions of one user.
	 *
	 * @param subscriptions the subscriptions, which all have the same thesis type
	 * @return the summary
	 */
	public static TopicSubscriptionsDto fromSubscriptions(List<TopicSubscription> subscriptions) {
		return new TopicSubscriptionsDto(
				subscriptions.stream().map(subscription -> subscription.getId().researchGroupId()).toList(),
				subscriptions.isEmpty() ? null : subscriptions.getFirst().getThesisType()
		);
	}
}
