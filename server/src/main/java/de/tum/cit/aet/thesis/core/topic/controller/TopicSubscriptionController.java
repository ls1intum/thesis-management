package de.tum.cit.aet.thesis.core.topic.controller;

import de.tum.cit.aet.thesis.core.constants.StringLimits;
import de.tum.cit.aet.thesis.core.topic.controller.payload.UpdateTopicSubscriptionsPayload;
import de.tum.cit.aet.thesis.core.topic.dto.TopicSubscriptionsDto;
import de.tum.cit.aet.thesis.core.topic.service.TopicSubscriptionService;
import de.tum.cit.aet.thesis.core.user.service.AuthenticationService;
import de.tum.cit.aet.thesis.core.utility.RequestValidator;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import java.util.UUID;

/** REST controller for the emails about new topics. Every user only sees and changes their own subscriptions. */
@RestController
@RequestMapping("/v2/topic-subscriptions")
public class TopicSubscriptionController {
	private final TopicSubscriptionService subscriptionService;
	private final AuthenticationService authenticationService;

	/**
	 * Injects the services.
	 *
	 * @param subscriptionService the subscription service
	 * @param authenticationService the service that knows the current user
	 */
	public TopicSubscriptionController(TopicSubscriptionService subscriptionService, AuthenticationService authenticationService) {
		this.subscriptionService = subscriptionService;
		this.authenticationService = authenticationService;
	}

	/**
	 * Returns the subscriptions of the current user.
	 *
	 * @param authentication the authentication of the current request
	 * @return the subscriptions
	 */
	@GetMapping
	public ResponseEntity<TopicSubscriptionsDto> getSubscriptions(Authentication authentication) {
		return ResponseEntity.ok(TopicSubscriptionsDto.fromSubscriptions(
				subscriptionService.getSubscriptions(userId(authentication))));
	}

	/**
	 * Replaces the subscriptions of the current user.
	 *
	 * @param payload the chosen research groups and the thesis type
	 * @param authentication the authentication of the current request
	 * @return the new subscriptions
	 */
	@PutMapping
	public ResponseEntity<TopicSubscriptionsDto> replaceSubscriptions(
			@RequestBody UpdateTopicSubscriptionsPayload payload,
			Authentication authentication
	) {
		return ResponseEntity.ok(TopicSubscriptionsDto.fromSubscriptions(subscriptionService.replaceSubscriptions(
				userId(authentication),
				RequestValidator.validateNotNull(payload.researchGroupIds()),
				RequestValidator.validateStringMaxLengthAllowNull(payload.thesisType(), StringLimits.SHORTTEXT.getLimit())
		)));
	}

	/**
	 * Adds a research group to the subscriptions of the current user.
	 *
	 * @param researchGroupId the research group
	 * @param authentication the authentication of the current request
	 * @return all subscriptions
	 */
	@PutMapping("/{researchGroupId}")
	public ResponseEntity<TopicSubscriptionsDto> subscribe(@PathVariable UUID researchGroupId, Authentication authentication) {
		return ResponseEntity.ok(TopicSubscriptionsDto.fromSubscriptions(
				subscriptionService.subscribe(userId(authentication), researchGroupId)));
	}

	/**
	 * Removes a research group from the subscriptions of the current user.
	 *
	 * @param researchGroupId the research group
	 * @param authentication the authentication of the current request
	 * @return the subscriptions that are left
	 */
	@DeleteMapping("/{researchGroupId}")
	public ResponseEntity<TopicSubscriptionsDto> unsubscribe(@PathVariable UUID researchGroupId, Authentication authentication) {
		return ResponseEntity.ok(TopicSubscriptionsDto.fromSubscriptions(
				subscriptionService.unsubscribe(userId(authentication), researchGroupId)));
	}

	private UUID userId(Authentication authentication) {
		return authenticationService.getAuthenticatedUser(authentication).getId();
	}
}
