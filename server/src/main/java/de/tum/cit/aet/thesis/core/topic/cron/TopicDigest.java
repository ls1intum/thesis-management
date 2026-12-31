package de.tum.cit.aet.thesis.core.topic.cron;

import de.tum.cit.aet.thesis.core.admin.service.MailingService;
import de.tum.cit.aet.thesis.core.topic.constants.TopicState;
import de.tum.cit.aet.thesis.core.topic.entity.Topic;
import de.tum.cit.aet.thesis.core.topic.entity.TopicSubscription;
import de.tum.cit.aet.thesis.core.topic.repository.TopicRepository;
import de.tum.cit.aet.thesis.core.topic.repository.TopicSubscriptionRepository;
import de.tum.cit.aet.thesis.core.user.entity.User;
import de.tum.cit.aet.thesis.core.user.repository.UserRepository;
import de.tum.cit.aet.thesis.core.utility.BackgroundSessionRunner;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Component;

import java.time.Clock;
import java.time.Duration;
import java.time.Instant;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.UUID;

/**
 * Scheduled task that sends every user, each day at 8:00 German time, one email with the topics that the research groups
 * they chose have published since the last one. Without new topics, there is no email.
 *
 * <p>{@link TopicSubscription#getNotifiedUntil()} says up to when a user knows the topics. It moves on only after the
 * email was delivered, so a missed or failed run is made up for by the next one.</p>
 */
@Component
public class TopicDigest {
	private static final Logger log = LoggerFactory.getLogger(TopicDigest.class);

	/** A topic gets its time shortly before it is stored. This leaves out those that are being stored right now. */
	private static final Duration SAFETY_MARGIN = Duration.ofMinutes(1);

	private final TopicSubscriptionRepository subscriptionRepository;
	private final TopicRepository topicRepository;
	private final UserRepository userRepository;
	private final MailingService mailingService;
	private final BackgroundSessionRunner sessionRunner;
	private final Clock clock;

	/**
	 * Injects the repositories, the mailing service, the session runner and the clock.
	 *
	 * @param subscriptionRepository the subscription repository
	 * @param topicRepository the topic repository
	 * @param userRepository the user repository
	 * @param mailingService the mailing service
	 * @param sessionRunner the runner that opens a persistence session for each user
	 * @param clock the clock used to decide which topics are new; injected so tests can pin it
	 */
	public TopicDigest(TopicSubscriptionRepository subscriptionRepository, TopicRepository topicRepository,
			UserRepository userRepository, MailingService mailingService, BackgroundSessionRunner sessionRunner, Clock clock) {
		this.subscriptionRepository = subscriptionRepository;
		this.topicRepository = topicRepository;
		this.userRepository = userRepository;
		this.mailingService = mailingService;
		this.sessionRunner = sessionRunner;
		this.clock = clock;
	}

	/** Sends the emails. A failure for one user does not stop the others; the next run tries it again. */
	@Scheduled(cron = "0 0 8 * * *", zone = "Europe/Berlin")
	public void sendDigests() {
		Instant now = Instant.now(clock);
		Instant until = now.minus(SAFETY_MARGIN);

		for (UUID userId : subscriptionRepository.findUserIdsWithNewTopics(until)) {
			try {
				sessionRunner.run(() -> sendDigest(userId, now, until));
			} catch (RuntimeException exception) {
				log.error("Failed to send the new topics to user {}", userId, exception);
			}
		}

		log.info("Topic digest task executed at {}", now);
	}

	private void sendDigest(UUID userId, Instant now, Instant until) {
		User user = userRepository.findById(userId).orElse(null);
		if (user == null || user.isDisabled() || user.getEmail() == null) {
			return;
		}

		Map<String, List<Topic>> topicsByGroup = new LinkedHashMap<>();
		for (TopicSubscription subscription : subscriptionRepository.findActiveByUserId(userId)) {
			List<Topic> topics = topicRepository.findPublishedBetween(
					subscription.getId().researchGroupId(), subscription.getNotifiedUntil(), until).stream()
					.filter(topic -> topic.getTopicState(now) == TopicState.OPEN && isFor(topic, subscription.getThesisType()))
					.toList();
			if (!topics.isEmpty()) {
				topicsByGroup.put(subscription.getResearchGroup().getName(), topics);
			}
		}

		if (!topicsByGroup.isEmpty()) {
			mailingService.sendTopicDigestEmail(user, topicsByGroup);
		}
		subscriptionRepository.markNotified(userId, until);
	}

	/** Like the filter of the topic list: a topic without types is for all of them. */
	private static boolean isFor(Topic topic, String thesisType) {
		return thesisType == null || topic.getThesisTypes() == null || topic.getThesisTypes().isEmpty()
				|| topic.getThesisTypes().contains(thesisType);
	}
}
