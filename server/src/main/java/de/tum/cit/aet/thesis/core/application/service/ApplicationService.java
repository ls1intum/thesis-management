package de.tum.cit.aet.thesis.core.application.service;

import de.tum.cit.aet.thesis.core.admin.service.MailingService;
import de.tum.cit.aet.thesis.core.application.constants.ApplicationRejectReason;
import de.tum.cit.aet.thesis.core.application.constants.ApplicationReviewReason;
import de.tum.cit.aet.thesis.core.application.constants.ApplicationState;
import de.tum.cit.aet.thesis.core.application.cron.model.ApplicationRejectObject;
import de.tum.cit.aet.thesis.core.application.entity.Application;
import de.tum.cit.aet.thesis.core.application.entity.ApplicationReviewer;
import de.tum.cit.aet.thesis.core.application.entity.key.ApplicationReviewerId;
import de.tum.cit.aet.thesis.core.application.repository.ApplicationRepository;
import de.tum.cit.aet.thesis.core.application.repository.ApplicationReviewerRepository;
import de.tum.cit.aet.thesis.core.exception.request.ResourceInvalidParametersException;
import de.tum.cit.aet.thesis.core.exception.request.ResourceNotFoundException;
import de.tum.cit.aet.thesis.core.group.entity.ResearchGroup;
import de.tum.cit.aet.thesis.core.group.entity.ResearchGroupSettings;
import de.tum.cit.aet.thesis.core.group.repository.ResearchGroupRepository;
import de.tum.cit.aet.thesis.core.security.CurrentUserProvider;
import de.tum.cit.aet.thesis.core.topic.entity.Topic;
import de.tum.cit.aet.thesis.core.topic.entity.TopicRole;
import de.tum.cit.aet.thesis.core.topic.repository.TopicRepository;
import de.tum.cit.aet.thesis.core.topic.service.TopicService;
import de.tum.cit.aet.thesis.core.user.entity.User;
import de.tum.cit.aet.thesis.core.utility.HibernateHelper;
import de.tum.cit.aet.thesis.interview.entity.InterviewProcess;
import de.tum.cit.aet.thesis.interview.repository.InterviewProcessRepository;
import de.tum.cit.aet.thesis.thesis.constants.ThesisRoleName;
import de.tum.cit.aet.thesis.thesis.entity.Thesis;
import de.tum.cit.aet.thesis.thesis.service.ThesisService;
import org.springframework.beans.factory.ObjectProvider;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.PageRequest;
import org.springframework.data.domain.Sort;
import org.springframework.stereotype.Service;

import java.time.Clock;
import java.time.Instant;
import java.util.ArrayList;
import java.util.Arrays;
import java.util.EnumMap;
import java.util.HashSet;
import java.util.List;
import java.util.Map;
import java.util.Optional;
import java.util.Set;
import java.util.UUID;
import java.util.stream.Collectors;

/**
 * Handles the lifecycle of thesis applications, including creation, review, acceptance, and rejection.
 */
@Service
public class ApplicationService {
	private final ApplicationRepository applicationRepository;
	private final MailingService mailingService;
	private final TopicRepository topicRepository;
	private final ThesisService thesisService;
	private final TopicService topicService;
	private final ApplicationReviewerRepository applicationReviewerRepository;
	private final ObjectProvider<CurrentUserProvider> currentUserProviderProvider;
	private final ResearchGroupRepository researchGroupRepository;
	private final InterviewProcessRepository interviewProcessRepository;
	private final ApplicationLimitService applicationLimitService;
	private final Clock clock;

	/**
	 * Injects all required repositories, services, and the current user provider for application management.
	 *
	 * @param applicationRepository the application repository
	 * @param mailingService the mailing service
	 * @param topicRepository the topic repository
	 * @param thesisService the thesis service
	 * @param topicService the topic service
	 * @param applicationReviewerRepository the application reviewer repository
	 * @param currentUserProviderProvider the current user provider
	 * @param researchGroupRepository the research group repository
	 * @param interviewProcessRepository the interview process repository
	 * @param applicationLimitService the service that applies the research groups' limits on open applications
	 * @param clock the clock used to read the current time; injected so tests can pin
	 *              it for deterministic deadline math
	 */
	@Autowired
	public ApplicationService(
			ApplicationRepository applicationRepository,
			MailingService mailingService,
			TopicRepository topicRepository,
			ThesisService thesisService,
			TopicService topicService,
			ApplicationReviewerRepository applicationReviewerRepository,
			ObjectProvider<CurrentUserProvider> currentUserProviderProvider,
			ResearchGroupRepository researchGroupRepository,
			InterviewProcessRepository interviewProcessRepository,
			ApplicationLimitService applicationLimitService,
			Clock clock
	) {
		this.applicationRepository = applicationRepository;
		this.mailingService = mailingService;
		this.topicRepository = topicRepository;
		this.thesisService = thesisService;
		this.topicService = topicService;
		this.applicationReviewerRepository = applicationReviewerRepository;
		this.currentUserProviderProvider = currentUserProviderProvider;
		this.researchGroupRepository = researchGroupRepository;
		this.interviewProcessRepository = interviewProcessRepository;
		this.applicationLimitService = applicationLimitService;
		this.clock = clock;
	}

	private CurrentUserProvider currentUserProvider() {
		return currentUserProviderProvider.getObject();
	}

	/**
	 * Returns a paginated and filtered list of applications for the current user's research group.
	 *
	 * @param userId the user ID to filter applications by ownership
	 * @param reviewerId the reviewer ID to filter applications by reviewer
	 * @param searchQuery the search query to filter results
	 * @param states the application states to filter by
	 * @param previous the previous application states to filter by
	 * @param topics the topic identifiers to filter by
	 * @param types the thesis types to filter by
	 * @param includeSuggestedTopics whether to include suggested topics
	 * @param page the page number for pagination
	 * @param limit the number of items per page
	 * @param sortBy the field to sort by
	 * @param sortOrder the sort direction (asc or desc)
	 * @return the paginated list of applications
	 */
	public Page<Application> getAll(
			UUID userId,
			UUID reviewerId,
			String searchQuery,
			ApplicationState[] states,
			String[] previous,
			String[] topics,
			String[] types,
			boolean includeSuggestedTopics,
			int page,
			int limit,
			String sortBy,
			String sortOrder
	) {
		Sort.Order order = new Sort.Order(sortOrder.equals("asc") ? Sort.Direction.ASC : Sort.Direction.DESC,
				HibernateHelper.validateSortField(Application.class, sortBy));

		ResearchGroup researchGroup = currentUserProvider().getResearchGroupOrThrow();
		String searchQueryFilter = searchQuery == null || searchQuery.isEmpty() ? null : searchQuery.toLowerCase();
		Set<ApplicationState> statesFilter = states == null || states.length == 0 ? null : new HashSet<>(Arrays.asList(states));
		Set<UUID> topicsFilter = topics == null || topics.length == 0 ? null : Arrays.stream(topics).map(t -> {
			try {
				return UUID.fromString(t);
			} catch (IllegalArgumentException e) {
				throw new ResourceInvalidParametersException("Invalid topic ID: " + t);
			}
		}).collect(Collectors.toSet());
		Set<String> typesFilter = types == null || types.length == 0 ? null : new HashSet<>(Arrays.asList(types));
		Set<UUID> previousFilter = previous == null || previous.length == 0 ? null : Arrays.stream(previous).map(t -> {
			try {
				return UUID.fromString(t);
			} catch (IllegalArgumentException e) {
				throw new ResourceInvalidParametersException("Invalid application ID: " + t);
			}
		}).collect(Collectors.toSet());

		return applicationRepository.searchApplications(
				researchGroup == null ? null : researchGroup.getId(),
				userId,
				statesFilter != null && !statesFilter.contains(ApplicationState.REJECTED) ? reviewerId : null,
				searchQueryFilter,
				statesFilter,
				previousFilter,
				topicsFilter,
				typesFilter,
				includeSuggestedTopics,
				PageRequest.of(page, limit, Sort.by(order))
		);
	}

	/**
	 * Returns all not-yet-reviewed suggested applications for the given research group.
	 *
	 * @param researchGroupId the unique identifier of the research group
	 * @return the list of unreviewed suggested applications
	 */
	public List<Application> getNotAssesedSuggestedOfResearchGroup(UUID researchGroupId) {
		return applicationRepository.findNotReviewedSuggestedByResearchGroup(researchGroupId);
	}

	/**
	 * Creates a new thesis application and records the privacy consent timestamp.
	 *
	 * <p>The consent timestamp ({@link Application#getConsentTimestamp()}) is set to
	 * {@link Instant#now()} at the moment the application is persisted. This provides
	 * server-side proof that the student accepted the privacy statement, as required by
	 * GDPR Art. 7(1). The consent flag is validated in
	 * {@link de.tum.cit.aet.thesis.core.application.controller.ApplicationController#createApplication}
	 * before this method is called.</p>
	 *
	 * @param user             the authenticated user submitting the application
	 * @param researchGroupId  the target research group ID (used if no topic is provided)
	 * @param topicId          the topic to apply for (may be null for custom thesis titles)
	 * @param thesisTitle      the suggested thesis title (may be null if applying for a topic)
	 * @param thesisType       the type of thesis
	 * @param desiredStartDate the desired start date
	 * @param motivation       the applicant's motivation text
	 * @return the persisted application with consent timestamp set
	 */
	public Application createApplication(User user, UUID researchGroupId, UUID topicId, String thesisTitle,
										String thesisType, Instant desiredStartDate, String motivation) {
		Topic topic = topicId == null ? null : topicService.findById(topicId);
		Instant now = Instant.now(clock);

		if (topic != null) {
			assertTopicAcceptsApplications(topic, now);
		}

		Application application = new Application();
		application.setUser(user);

		application.setTopic(topic);
		application.setThesisTitle(thesisTitle);
		application.setThesisType(thesisType);
		application.setMotivation(motivation);
		application.setComment("");
		application.setState(ApplicationState.NOT_ASSESSED);
		application.setDesiredStartDate(desiredStartDate);
		application.setCreatedAt(now);

		// Record the server-side consent timestamp as proof of privacy statement acceptance (GDPR Art. 7(1)).
		application.setConsentTimestamp(now);

		ResearchGroup researchGroup = topic != null
				? topic.getResearchGroup()
				: researchGroupRepository.findById(researchGroupId).orElseThrow(() -> new ResourceNotFoundException(
				String.format("Research Group with id %s not found.", researchGroupId)));
		application.setResearchGroup(researchGroup);

		applicationLimitService.assertCanAddOpenApplication(user, researchGroup);

		// Saved with the application, so it is in the next digest exactly when the members got no email about it.
		ResearchGroupSettings settings = researchGroup.getResearchGroupSettings();
		if (settings != null && settings.isApplicationDigestEnabled()) {
			application.setDigestPendingSince(now);
		}

		application = applicationRepository.save(application);

		mailingService.sendApplicationCreatedEmail(application);

		return application;
	}

	/**
	 * Throws if the topic does not accept new applications: it is a draft, closed, past its
	 * application deadline, or its applications are paused.
	 *
	 * @param topic the topic to apply for
	 * @param now the current time
	 */
	private void assertTopicAcceptsApplications(Topic topic, Instant now) {
		if (topic.getPublishedAt() == null) {
			throw new ResourceInvalidParametersException("This topic is not open for applications.");
		}

		if (topic.getClosedAt() != null) {
			throw new ResourceInvalidParametersException("This topic is already closed. You cannot submit new applications for it.");
		}

		if (topic.isApplicationDeadlinePassed(now)) {
			throw new ResourceInvalidParametersException("The application deadline for this topic has passed. You cannot submit new applications for it.");
		}

		if (topic.isApplicationsPaused(now)) {
			throw new ResourceInvalidParametersException("This topic is currently not accepting new applications.");
		}
	}

	/**
	 * Updates an application that has not been assessed yet. The application stays in its research group: a topic
	 * of another research group, or another research group for a suggested topic, is rejected, because the
	 * application carries the group's internal comment and reviewers and the other group was never notified. The
	 * student submits a new application there instead, which that group's limit on open applications applies to.
	 * Edits within the research group are never blocked by the limit.
	 *
	 * @param application      the application to update
	 * @param researchGroupId  the research group for a suggested topic; null keeps the current one
	 * @param topicId          the topic, or null for a suggested topic
	 * @param thesisTitle      the suggested thesis title
	 * @param thesisType       the type of thesis
	 * @param desiredStartDate the desired start date
	 * @param motivation       the applicant's motivation text
	 * @return the updated application
	 */
	public Application updateApplication(Application application, UUID researchGroupId, UUID topicId, String thesisTitle,
			String thesisType, Instant desiredStartDate, String motivation) {
		currentUserProvider().assertCanAccessResearchGroup(application.getResearchGroup());
		Topic topic = topicId == null ? null : topicService.findById(topicId);

		// Keeping the current topic is always allowed, also for older applications whose topic belongs to another group,
		// and while the topic is paused.
		boolean keepsTopic = topic != null && application.getTopic() != null && topic.getId().equals(application.getTopic().getId());
		UUID targetResearchGroupId = topic != null ? topic.getResearchGroup().getId() : researchGroupId;
		if (!keepsTopic && targetResearchGroupId != null && !targetResearchGroupId.equals(application.getResearchGroup().getId())) {
			throw new ResourceInvalidParametersException(
					"An application cannot be moved to another research group. Please submit a new application to that research group instead.");
		}

		// Moving an application to another topic counts as a new application for that topic.
		if (topic != null && !keepsTopic) {
			assertTopicAcceptsApplications(topic, Instant.now(clock));
		}

		application.setTopic(topic);
		application.setThesisTitle(thesisTitle);
		application.setThesisType(thesisType);
		application.setMotivation(motivation);
		application.setDesiredStartDate(desiredStartDate);

		application = applicationRepository.save(application);

		return application;
	}

	/**
	 * Accepts an application and creates the thesis for it. The thesis is created first, and fails without leaving
	 * any trace when the roles are invalid; only then is the application marked as accepted, so an application is never
	 * accepted without a thesis. Closing the topic and rejecting the remaining applications of the topic follow.
	 *
	 * @param reviewingUser the user accepting the application
	 * @param application the application to accept
	 * @param thesisTitle the title of the new thesis
	 * @param thesisType the type of the new thesis
	 * @param language the language of the new thesis
	 * @param supervisorIds the IDs of the supervisors of the new thesis
	 * @param examinerIds the IDs of the examiners of the new thesis
	 * @param notifyUser whether the applicant is notified
	 * @param closeTopic whether to close the topic, reject its other applications and complete its interviews
	 * @return the applications rejected with the topic followed by the accepted application
	 */
	public List<Application> accept(
			User reviewingUser,
			Application application,
			String thesisTitle,
			String thesisType,
			String language,
			List<UUID> supervisorIds,
			List<UUID> examinerIds,
			boolean notifyUser,
			boolean closeTopic
	) {
		currentUserProvider().assertCanAccessResearchGroup(application.getResearchGroup());
		List<Application> result = new ArrayList<>();

		// The thesis is not announced yet: its notification follows the acceptance, so nobody is told about a thesis
		// whose application is still open.
		Thesis thesis = thesisService.createThesis(
				thesisTitle,
				thesisType,
				language,
				examinerIds,
				supervisorIds,
				List.of(application.getUser().getId()),
				List.of(),
				application,
				false,
				application.getResearchGroup().getId()
		);

		application.setState(ApplicationState.ACCEPTED);
		application.setReviewedAt(Instant.now());

		// Saves the application together with the reviewer, so it is accepted before the topic's other applications
		// are rejected below.
		application = reviewApplication(application, reviewingUser, ApplicationReviewReason.INTERESTED);

		Topic topic = application.getTopic();

		if (topic != null && closeTopic) {
			result.addAll(rejectApplicationsForTopic(reviewingUser, topic, ApplicationRejectReason.TOPIC_FILLED, true));
			completeInterviewProcess(topic);

			// Set last: the topic is a managed entity, so any save before this would already write the closing.
			topic.setClosedAt(Instant.now());
			application.setTopic(topicRepository.save(topic));
		}

		if (notifyUser) {
			mailingService.sendThesisCreatedEmail(currentUserProvider().getUser(), thesis);
			mailingService.sendApplicationAcceptanceEmail(application, thesis);
		}

		result.add(applicationRepository.save(application));

		return result;
	}

	/**
	 * Rejects an application without a personal message, see
	 * {@link #reject(User, Application, ApplicationRejectReason, boolean, boolean, String)}.
	 *
	 * @param reviewingUser the user rejecting the application
	 * @param application the application to reject
	 * @param reason the reason for the rejection
	 * @param notifyUser whether the applicant is notified
	 * @param authenticated whether the caller's access to the research group is checked; {@code false} for automatic rejections
	 * @return the rejected applications
	 */
	public List<Application> reject(User reviewingUser, Application application,
			ApplicationRejectReason reason, boolean notifyUser, boolean authenticated) {
		return reject(reviewingUser, application, reason, notifyUser, authenticated, null);
	}

	/**
	 * Rejects an application, and for {@code FAILED_STUDENT_REQUIREMENTS} all other unassessed applications of the
	 * applicant to the same research group. Other research groups decide for themselves. Every application is saved on its own and only unassessed ones are touched, so repeating a rejection
	 * after a failure completes it.
	 *
	 * @param reviewingUser the user rejecting the application
	 * @param application the application to reject
	 * @param reason the reason for the rejection
	 * @param notifyUser whether the applicant is notified
	 * @param authenticated whether the caller's access to the research group is checked; {@code false} for automatic rejections
	 * @param message personal message of the reviewing user, or null; it is only added to the email and never stored
	 * @return the rejected applications
	 */
	public List<Application> reject(User reviewingUser, Application application,
			ApplicationRejectReason reason, boolean notifyUser, boolean authenticated, String message) {
		// if auto is provided and true, skip access check (used for automatic rejects)
		if (authenticated) {
			currentUserProvider().assertCanAccessResearchGroup(application.getResearchGroup());
		}
		application.setState(ApplicationState.REJECTED);
		application.setRejectReason(reason);
		application.setReviewedAt(Instant.now());

		application = authenticated
				? reviewApplication(application, reviewingUser, ApplicationReviewReason.NOT_INTERESTED)
				: reviewApplicationWithoutAuth(application, reviewingUser, ApplicationReviewReason.NOT_INTERESTED);

		List<Application> result = new ArrayList<>();

		if (reason == ApplicationRejectReason.FAILED_STUDENT_REQUIREMENTS) {
			List<Application> applications = applicationRepository.findAllByUser(application.getUser());

			for (Application item : applications) {
				if (item.getState() == ApplicationState.NOT_ASSESSED && belongToSameGroup(item, application)) {
					item.setState(ApplicationState.REJECTED);
					item.setRejectReason(reason);
					item.setReviewedAt(Instant.now());

					item = authenticated
							? reviewApplication(item, reviewingUser, ApplicationReviewReason.NOT_INTERESTED)
							: reviewApplicationWithoutAuth(item, reviewingUser, ApplicationReviewReason.NOT_INTERESTED);

					result.add(applicationRepository.save(item));
				}
			}
		}

		if (notifyUser) {
			mailingService.sendApplicationRejectionEmail(application, reason, reviewingUser, message);
		}

		result.add(applicationRepository.save(application));

		return result;
	}

	private static boolean belongToSameGroup(Application first, Application second) {
		return first.getResearchGroup() != null && second.getResearchGroup() != null
				&& first.getResearchGroup().getId().equals(second.getResearchGroup().getId());
	}

	/**
	 * Rejects the unassessed applications of a topic that are older than the configured duration. Applications are
	 * rejected one by one, so a failure stops this run and the next run continues with the remaining ones.
	 *
	 * @param topic the topic whose applications to check
	 * @param afterDuration the duration in weeks after which applications are rejected
	 * @param referenceDate the reference date to calculate the rejection timing, may be {@code null}
	 * @param researchGroupId the ID of the research group the topic belongs to
	 */
	public void rejectAllApplicationsAutomatically(Topic topic, int afterDuration, Instant referenceDate, UUID researchGroupId) {
		List<Application> applications = applicationRepository.findAllByTopic(topic);

		int minimalRejectDuration = 14;
		int referenceDuration = Math.max(afterDuration * 7, minimalRejectDuration);

		for (Application application : applications) {
			Instant referenceDateLocal = referenceDate == null ? application.getCreatedAt() : referenceDate;

			// Check if the application is older than two weeks and the reference date + duration is in the past
			if (application.getState() == ApplicationState.NOT_ASSESSED
					&& Instant.now().isAfter(application.getCreatedAt()
							.plus(java.time.Duration.ofDays(minimalRejectDuration)))
					&& Instant.now().isAfter(referenceDateLocal
							.plus(java.time.Duration.ofDays(referenceDuration)))) {
				ResearchGroup topicGroup = researchGroupRepository.findById(researchGroupId)
						.orElseThrow(() -> new ResourceNotFoundException(
								"Research Group not found: " + researchGroupId));
				User reviewingUser = topicGroup.getHead();

				Optional<TopicRole> examiner = topic.getRoles().stream().filter((role) -> role.getId().getRole() == ThesisRoleName.EXAMINER).findFirst();

				if (examiner.isPresent()) {
					reviewingUser = examiner.orElseThrow().getUser();
				}

				reject(reviewingUser, application, ApplicationRejectReason.GENERAL, true, false);
			}
		}
	}

	/**
	 * Returns a list of applications that are scheduled to be automatically rejected based on the configured duration.
	 *
	 * @param topic the topic whose applications to check
	 * @param afterDuration the duration in weeks after which applications are rejected
	 * @param referenceDate the reference date to calculate rejection timing
	 * @return the list of applications pending automatic rejection
	 */
	public List<ApplicationRejectObject> getListOfApplicationsThatWillBeRejected(Topic topic, int afterDuration, Instant referenceDate) {
		List<Application> applications = applicationRepository.findAllByTopic(topic);
		List<ApplicationRejectObject> result = new ArrayList<>();

		int minimalRejectDuration = 14;
		int referenceDuration = Math.max(afterDuration * 7, minimalRejectDuration);
		int timeTillRejection = 7;

		for (Application application : applications) {
			Instant applicationReferenceDate = referenceDate;
			if (applicationReferenceDate == null) {
				applicationReferenceDate = application.getCreatedAt();
			}

			if (application.getState() == ApplicationState.NOT_ASSESSED) {
				Instant rejectionOption1 = application.getCreatedAt().plus(java.time.Duration.ofDays(minimalRejectDuration));
				Instant rejectionOption2 = applicationReferenceDate.plus(java.time.Duration.ofDays(referenceDuration));
				Instant dateOfRejection = rejectionOption1.isAfter(rejectionOption2) ? rejectionOption1 : rejectionOption2;

				if (Instant.now().isAfter(dateOfRejection.minus(java.time.Duration.ofDays(timeTillRejection)))) {
					result.add(new ApplicationRejectObject(
							application.getUser().getFirstName() + " " + application.getUser().getLastName(),
							topic.getTitle(), dateOfRejection, application.getId()));
				}
			}
		}

		return result;
	}

	/**
	 * Rejects those of the given unassessed applications that are older than the given duration, at least 14 days.
	 *
	 * @param applications the applications to check
	 * @param afterDuration the age in days after which an application is rejected
	 * @param researchGroupId the ID of the research group whose head is the reviewer
	 */
	public void rejectListOfApplicationsIfOlderThan(
			List<Application> applications, int afterDuration, UUID researchGroupId) {
		ResearchGroup topicGroup = researchGroupRepository.findById(researchGroupId)
				.orElseThrow(() -> new ResourceNotFoundException(
						"Research Group not found: " + researchGroupId));
		User reviewingUser = topicGroup.getHead();

		for (Application application : applications) {
			// Check if the application is older than rejection duration, but minimal 14 days
			if (application.getState() == ApplicationState.NOT_ASSESSED
					&& Instant.now().isAfter(application.getCreatedAt()
							.plus(java.time.Duration.ofDays(Math.max(afterDuration, 14))))) {
				reject(reviewingUser, application, ApplicationRejectReason.GENERAL, true, false);
			}
		}
	}

	/**
	 * Closes a topic, rejects its open applications and completes its interview process. The topic is saved last, so
	 * closing it again after a failure completes the remaining steps.
	 *
	 * @param topic the topic to close
	 * @param reason the reason for rejecting the open applications
	 * @param notifyUser whether the applicants are notified
	 * @return the closed topic
	 */
	public Topic closeTopic(Topic topic, ApplicationRejectReason reason, boolean notifyUser) {
		currentUserProvider().assertCanAccessResearchGroup(topic.getResearchGroup());
		rejectApplicationsForTopic(currentUserProvider().getUser(), topic, reason, notifyUser);

		completeInterviewProcess(topic);

		// Set last: the topic is a managed entity, so any save before this would already write the closing, and a
		// closed topic is no longer processed by the automatic rejection.
		topic.setClosedAt(Instant.now());

		return topicRepository.save(topic);
	}

	private void completeInterviewProcess(Topic topic) {
		InterviewProcess interviewProcess = interviewProcessRepository.findByTopicId(topic.getId());
		if (interviewProcess != null) {
			interviewProcess.setCompleted(true);
			interviewProcessRepository.save(interviewProcess);
		}
	}

	/**
	 * Rejects all applications of a topic that are not yet assessed or in an interview.
	 *
	 * @param closer the user closing the topic
	 * @param topic the topic whose applications are rejected
	 * @param reason the reason for the rejections
	 * @param notifyUser whether the applicants are notified
	 * @return the rejected applications
	 */
	public List<Application> rejectApplicationsForTopic(User closer, Topic topic, ApplicationRejectReason reason, boolean notifyUser) {
		currentUserProvider().assertCanAccessResearchGroup(topic.getResearchGroup());
		List<Application> applications = applicationRepository.findAllByTopic(topic);
		List<Application> result = new ArrayList<>();

		for (Application application : applications) {
			if (!(application.getState() == ApplicationState.NOT_ASSESSED || application.getState() == ApplicationState.INTERVIEWING)) {
				continue;
			}

			result.addAll(reject(closer, application, reason, notifyUser, true));
		}

		return result;
	}

	/**
	 * Records the review of an application by a reviewer, checking the access to the research group.
	 *
	 * @param application the reviewed application
	 * @param reviewer the reviewing user
	 * @param reason the review result
	 * @return the saved application
	 */
	public Application reviewApplication(Application application, User reviewer, ApplicationReviewReason reason) {
		currentUserProvider().assertCanAccessResearchGroup(application.getResearchGroup());

		return reviewApplicationWithoutAuth(application, reviewer, reason);
	}

	/**
	 * Records the review of an application by a reviewer without checking access; used for automatic rejections.
	 * The review is written before the application, so the application is only saved with a review that exists.
	 *
	 * @param application the reviewed application
	 * @param reviewer the reviewing user
	 * @param reason the review result, {@code NOT_REVIEWED} removes the review
	 * @return the saved application
	 */
	public Application reviewApplicationWithoutAuth(Application application, User reviewer, ApplicationReviewReason reason) {
		ApplicationReviewer entity = application.getReviewer(reviewer).orElseGet(() -> {
			ApplicationReviewerId id = new ApplicationReviewerId();
			id.setApplicationId(application.getId());
			id.setUserId(reviewer.getId());

			ApplicationReviewer element = new ApplicationReviewer();
			element.setId(id);
			element.setApplication(application);
			element.setUser(reviewer);

			return element;
		});

		ApplicationReviewerId entityId = entity.getId();

		entity.setReason(reason);
		entity.setReviewedAt(Instant.now());

		application.setReviewers(new ArrayList<>(application.getReviewers().stream().filter(element -> !element.getId().equals(entityId)).toList()));

		if (reason == ApplicationReviewReason.NOT_REVIEWED) {
			applicationReviewerRepository.delete(entity);
		} else {
			entity = applicationReviewerRepository.save(entity);

			application.getReviewers().add(entity);
		}

		return applicationRepository.save(application);
	}

	/**
	 * Replaces the internal comment of an application.
	 *
	 * @param application the application to update
	 * @param comment the new comment
	 * @return the saved application
	 */
	public Application updateComment(Application application, String comment) {
		currentUserProvider().assertCanAccessResearchGroup(application.getResearchGroup());
		application.setComment(comment);
		return applicationRepository.save(application);
	}

	/**
	 * Checks whether the user already has a pending application for the given topic.
	 *
	 * @param user the user to check for existing applications
	 * @param topicId the unique identifier of the topic
	 * @return true if a pending application exists, false otherwise
	 */
	public boolean applicationExists(User user, UUID topicId) {
		return applicationRepository.existsPendingApplication(user.getId(), topicId);
	}

	/**
	 * Finds an application by its ID and verifies the current user has access to its research group.
	 *
	 * @param applicationId the unique identifier of the application
	 * @return the found application
	 */
	public Application findById(UUID applicationId) {
		Application application = applicationRepository.findById(applicationId)
				.orElseThrow(() -> new ResourceNotFoundException(String.format("Application with id %s not found.", applicationId)));
		currentUserProvider().assertCanAccessResearchGroup(application.getResearchGroup());
		return application;
	}

	/**
	 * Counts the applications that the student of the given application submitted to the same research group,
	 * per state. Applications with and without a topic count; applications to other research groups never do.
	 *
	 * @param application the application whose student and research group define what is counted
	 * @return the number of applications for every {@link ApplicationState}, zero for states without applications
	 */
	public Map<ApplicationState, Long> countApplicationsOfStudentInResearchGroup(Application application) {
		currentUserProvider().assertCanAccessResearchGroup(application.getResearchGroup());

		Map<ApplicationState, Long> counts = new EnumMap<>(ApplicationState.class);
		for (ApplicationState state : ApplicationState.values()) {
			counts.put(state, 0L);
		}

		List<Object[]> rows = applicationRepository.countByUserAndResearchGroupGroupedByState(
				application.getUser().getId(),
				application.getResearchGroup().getId()
		);
		for (Object[] row : rows) {
			counts.put((ApplicationState) row[0], (Long) row[1]);
		}

		return counts;
	}

	/**
	 * Deletes an application by its ID, preventing deletion of accepted applications linked to theses.
	 *
	 * @param applicationId the application identifier
	 */
	public void deleteApplication(UUID applicationId) {
		Application application = findById(applicationId);

		if (application.getState() == ApplicationState.ACCEPTED) {
			throw new ResourceInvalidParametersException(
					"Accepted applications cannot be deleted because they are linked to a thesis.");
		}

		applicationReviewerRepository.deleteAll(application.getReviewers());
		application.getReviewers().clear();
		applicationRepository.delete(application);
	}
}
