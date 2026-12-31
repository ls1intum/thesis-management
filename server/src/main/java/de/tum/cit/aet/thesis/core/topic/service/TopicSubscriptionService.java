package de.tum.cit.aet.thesis.core.topic.service;

import de.tum.cit.aet.thesis.core.exception.request.ResourceInvalidParametersException;
import de.tum.cit.aet.thesis.core.exception.request.ResourceNotFoundException;
import de.tum.cit.aet.thesis.core.group.entity.ResearchGroup;
import de.tum.cit.aet.thesis.core.group.repository.ResearchGroupRepository;
import de.tum.cit.aet.thesis.core.topic.entity.TopicSubscription;
import de.tum.cit.aet.thesis.core.topic.repository.TopicSubscriptionRepository;
import org.springframework.stereotype.Service;

import java.time.Clock;
import java.time.Instant;
import java.util.List;
import java.util.Set;
import java.util.UUID;

/** Manages which research groups a user gets emails about new topics from. */
@Service
public class TopicSubscriptionService {
	private final TopicSubscriptionRepository subscriptionRepository;
	private final ResearchGroupRepository researchGroupRepository;
	private final Clock clock;

	/**
	 * Injects the repositories and the clock.
	 *
	 * @param subscriptionRepository the subscription repository
	 * @param researchGroupRepository the research group repository
	 * @param clock the clock that says from when on topics are new
	 */
	public TopicSubscriptionService(TopicSubscriptionRepository subscriptionRepository,
			ResearchGroupRepository researchGroupRepository, Clock clock) {
		this.subscriptionRepository = subscriptionRepository;
		this.researchGroupRepository = researchGroupRepository;
		this.clock = clock;
	}

	/**
	 * Returns the subscriptions of a user to research groups that are not archived.
	 *
	 * @param userId the user
	 * @return the subscriptions, sorted by the name of the research group
	 */
	public List<TopicSubscription> getSubscriptions(UUID userId) {
		return subscriptionRepository.findActiveByUserId(userId);
	}

	/**
	 * Replaces the subscriptions of a user. Those that stay keep the time of their last email.
	 *
	 * @param userId the user
	 * @param researchGroupIds the research groups, none to stop all emails
	 * @param thesisType the only type of thesis the user wants to know about, or null for all
	 * @return the new subscriptions
	 */
	public List<TopicSubscription> replaceSubscriptions(UUID userId, Set<UUID> researchGroupIds, String thesisType) {
		List<ResearchGroup> researchGroups = researchGroupRepository.findAllById(researchGroupIds);
		if (researchGroups.size() != researchGroupIds.size()) {
			throw new ResourceNotFoundException("Research group not found.");
		}
		researchGroups.forEach(TopicSubscriptionService::assertNotArchived);

		Instant now = Instant.now(clock);
		researchGroupIds.forEach(id -> subscriptionRepository.subscribe(userId, id, thesisType, now));
		if (researchGroupIds.isEmpty()) {
			subscriptionRepository.deleteByUserId(userId);
		} else {
			subscriptionRepository.unsubscribeFromOthers(userId, researchGroupIds);
		}
		return getSubscriptions(userId);
	}

	/**
	 * Adds one research group with the thesis type of the other subscriptions.
	 *
	 * @param userId the user
	 * @param researchGroupId the research group
	 * @return all subscriptions of the user
	 */
	public List<TopicSubscription> subscribe(UUID userId, UUID researchGroupId) {
		assertNotArchived(researchGroupRepository.findById(researchGroupId)
				.orElseThrow(() -> new ResourceNotFoundException("Research group not found.")));

		String thesisType = getSubscriptions(userId).stream().findFirst().map(TopicSubscription::getThesisType).orElse(null);
		subscriptionRepository.subscribe(userId, researchGroupId, thesisType, Instant.now(clock));
		return getSubscriptions(userId);
	}

	/**
	 * Removes one research group.
	 *
	 * @param userId the user
	 * @param researchGroupId the research group
	 * @return the subscriptions that are left
	 */
	public List<TopicSubscription> unsubscribe(UUID userId, UUID researchGroupId) {
		subscriptionRepository.unsubscribe(userId, researchGroupId);
		return getSubscriptions(userId);
	}

	private static void assertNotArchived(ResearchGroup researchGroup) {
		if (researchGroup.isArchived()) {
			throw new ResourceInvalidParametersException("An archived research group has no new topics.");
		}
	}
}
