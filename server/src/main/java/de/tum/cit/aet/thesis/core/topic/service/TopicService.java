package de.tum.cit.aet.thesis.core.topic.service;

import de.tum.cit.aet.thesis.core.exception.request.ResourceInvalidParametersException;
import de.tum.cit.aet.thesis.core.exception.request.ResourceNotFoundException;
import de.tum.cit.aet.thesis.core.group.entity.ResearchGroup;
import de.tum.cit.aet.thesis.core.group.repository.ResearchGroupRepository;
import de.tum.cit.aet.thesis.core.security.CurrentUserProvider;
import de.tum.cit.aet.thesis.core.topic.constants.TopicState;
import de.tum.cit.aet.thesis.core.topic.entity.Topic;
import de.tum.cit.aet.thesis.core.topic.entity.TopicRole;
import de.tum.cit.aet.thesis.core.topic.entity.key.TopicRoleId;
import de.tum.cit.aet.thesis.core.topic.repository.TopicRepository;
import de.tum.cit.aet.thesis.core.topic.repository.TopicRoleRepository;
import de.tum.cit.aet.thesis.core.user.entity.User;
import de.tum.cit.aet.thesis.core.user.repository.UserRepository;
import de.tum.cit.aet.thesis.core.utility.HibernateHelper;
import de.tum.cit.aet.thesis.interview.dto.TopicInterviewProcessDto;
import de.tum.cit.aet.thesis.interview.repository.InterviewProcessRepository;
import de.tum.cit.aet.thesis.thesis.constants.ThesisRoleName;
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
import java.util.Collections;
import java.util.Comparator;
import java.util.HashMap;
import java.util.HashSet;
import java.util.List;
import java.util.Map;
import java.util.Objects;
import java.util.Set;
import java.util.UUID;

/** Manages thesis topics, including creation, updates, role assignments, and search. */
@Service
public class TopicService {
	private static final String TOPIC_CLOSED_MESSAGE = "This topic has been closed in the meantime.";

	private final TopicRepository topicRepository;
	private final TopicRoleRepository topicRoleRepository;
	private final UserRepository userRepository;
	private final ObjectProvider<CurrentUserProvider> currentUserProviderProvider;
	private final ResearchGroupRepository researchGroupRepository;
	private final InterviewProcessRepository interviewProcessRepository;
	private final Clock clock;

	/**
	 * Injects the topic, user, and research group repositories along with the current user provider.
	 *
	 * @param topicRepository the topic repository
	 * @param topicRoleRepository the topic role repository
	 * @param userRepository the user repository
	 * @param currentUserProviderProvider the current user provider
	 * @param researchGroupRepository the research group repository
	 * @param interviewProcessRepository the interview process repository
	 * @param clock the clock used to read the current time; injected so tests can pin it
	 */
	@Autowired
	public TopicService(
			TopicRepository topicRepository,
			TopicRoleRepository topicRoleRepository,
			UserRepository userRepository,
			ObjectProvider<CurrentUserProvider> currentUserProviderProvider,
			ResearchGroupRepository researchGroupRepository,
			InterviewProcessRepository interviewProcessRepository,
			Clock clock) {
		this.topicRepository = topicRepository;
		this.topicRoleRepository = topicRoleRepository;
		this.userRepository = userRepository;
	this.currentUserProviderProvider = currentUserProviderProvider;
		this.researchGroupRepository = researchGroupRepository;
		this.interviewProcessRepository = interviewProcessRepository;
		this.clock = clock;
	}

	private CurrentUserProvider currentUserProvider() {
		return currentUserProviderProvider.getObject();
	}

	/**
	 * Returns a paginated and filtered list of topics based on type, state, and research group.
	 *
	 * @param onlyOwnResearchGroup whether to filter by the current user's research group
	 * @param types the topic types to filter by
	 * @param states the topic states to filter by
	 * @param searchQuery the search query string
	 * @param page the page number
	 * @param limit the number of items per page
	 * @param sortBy the field to sort by
	 * @param sortOrder the sort direction (asc or desc)
	 * @param researchGroupIds the research group IDs to filter by
	 * @param supervisorName the full name ("first last") of a supervisor to filter by, case-insensitive
	 * @return a page of topics matching the filters
	 */
	public Page<Topic> getAll(
			boolean onlyOwnResearchGroup,
			String[] types,
			String[] states,
			String searchQuery,
			int page,
			int limit,
			String sortBy,
			String sortOrder,
			UUID[] researchGroupIds,
			String supervisorName
	) {
		Sort.Order order = new Sort.Order(
				sortOrder.equals("asc") ? Sort.Direction.ASC : Sort.Direction.DESC,
				HibernateHelper.getColumnName(Topic.class, sortBy)
		);

		ResearchGroup researchGroup = onlyOwnResearchGroup ?
			currentUserProvider().getResearchGroupOrThrow() : null;
		String searchQueryFilter = searchQuery == null || searchQuery.isEmpty() ? null : searchQuery.toLowerCase();
		String[] typesFilter = types == null || types.length == 0 ? null : types;


		// Students and anonymous visitors only see open topics. Paused topics are hidden from them like drafts.
		Set<String> privilegedStates = Set.of(TopicState.CLOSED.name(), TopicState.DRAFT.name(),
				TopicState.EXPIRED.name(), TopicState.PAUSED.name());
		if (states != null && Arrays.stream(states).anyMatch(privilegedStates::contains)) {
			CurrentUserProvider cup = currentUserProvider();
			if (!cup.isAdmin() && !cup.getUser().hasAnyGroup("supervisor", "advisor")) {
				throw new org.springframework.security.access.AccessDeniedException("Only privileged users can query non-OPEN topic states.");
			}
			cup.assertCanAccessResearchGroup(researchGroup);
		}
		String[] statesFilter = (states != null && states.length > 0) ? states : new String[] { TopicState.OPEN.name() };

		String supervisorNameFilter = (supervisorName == null || supervisorName.isBlank())
				? null : supervisorName.trim();

		return topicRepository.searchTopics(
				researchGroup == null
						? (researchGroupIds == null ? null
								: new HashSet<>(Arrays.asList(researchGroupIds)))
						: new HashSet<UUID>(Collections.singleton(researchGroup.getId())),
				typesFilter,
				statesFilter,
				searchQueryFilter,
				supervisorNameFilter,
				Topic.earliestOpenDeadline(clock.instant()),
				PageRequest.of(page, limit, Sort.by(order))
		);
	}

	/**
	 * Returns open topics eligible for interview processes for the current user's research group.
	 *
	 * @param searchQuery the search query to filter topics
	 * @param page the page number
	 * @param limit the number of items per page
	 * @param excludeSupervised whether to exclude topics supervised by the current user
	 * @return a page of topics with interview process information
	 */
	public Page<TopicInterviewProcessDto> getPossibleInterviewTopics(
			String searchQuery,
			int page,
			int limit,
			boolean excludeSupervised
	) {
		if (currentUserProvider().getResearchGroupOrThrow().getId() == null && !currentUserProvider().isAdmin()) {
			throw new IllegalStateException("Current user is not assigned to any research group.");
		}

		UUID userId = currentUserProvider().isAdmin() ?
				null : currentUserProvider().getUser().getId();

		Sort.Order order = new Sort.Order(
				Sort.Direction.DESC,
				HibernateHelper.getColumnName(Topic.class, "title")
		);

		Page<Topic> topics = topicRepository.findOpenTopicsForUserByRoles(
				searchQuery,
				userId,
				excludeSupervised,
				Topic.earliestOpenDeadline(clock.instant()),
				PageRequest.of(page, limit <= 0 ? Integer.MAX_VALUE : limit, Sort.by(order))
		);

		return topics.map(topic ->
			TopicInterviewProcessDto.from(topic, interviewProcessRepository.existsByTopicId(topic.getId()))
		);
	}

	/**
	 * Returns all open topics belonging to the specified research group.
	 *
	 * @param researchGroupId the research group ID
	 * @return the list of open topics for the research group
	 */
	public List<Topic> getOpenFromResearchGroup(UUID researchGroupId) {
		return topicRepository.searchTopics(
				Collections.singleton(researchGroupId),
				null,
				new String[] { TopicState.OPEN.name() },
				null,
				null,
				Topic.earliestOpenDeadline(clock.instant()),
				PageRequest.of(0, Integer.MAX_VALUE, Sort.unsorted())
		).toList();
	}

	/**
	 * Returns all published topics that belong to the given research group.
	 *
	 * @param researchGroupId the identifier of the research group
	 * @return the published topics of the research group
	 */
	public List<Topic> getPublishedFromResearchGroup(UUID researchGroupId) {
		return topicRepository.findPublishedTopics(researchGroupId);
	}

	/**
	 * Creates a topic with its examiners and supervisors. The roles are validated before the topic is written.
	 *
	 * @param title the title
	 * @param thesisTypes the thesis types the topic is offered for
	 * @param problemStatement the problem statement
	 * @param requirements the requirements
	 * @param goals the goals
	 * @param references the references
	 * @param examinerIds the IDs of the examiners
	 * @param supervisorIds the IDs of the supervisors
	 * @param researchGroupId the ID of the research group the topic belongs to
	 * @param intendedStart the intended start of the thesis, may be {@code null}
	 * @param applicationDeadline the application deadline, may be {@code null}
	 * @param isDraft whether the topic is kept unpublished
	 * @return the created topic
	 */
	public Topic createTopic(
			String title,
			Set<String> thesisTypes,
			String problemStatement,
			String requirements,
			String goals,
			String references,
			List<UUID> examinerIds,
			List<UUID> supervisorIds,
			UUID researchGroupId,
			Instant intendedStart,
			Instant applicationDeadline,
			Boolean isDraft
	) {
		User creator = currentUserProvider().getUser();
		ResearchGroup researchGroup = researchGroupRepository.findById(researchGroupId).orElseThrow(
				() -> new ResourceNotFoundException("Research group not found")
		);
		// Checked before anything is written: without a transaction nothing would undo a topic saved for a foreign group.
		currentUserProvider().assertCanAccessResearchGroup(researchGroup);

		// Validated before the topic is written, so invalid roles do not leave a topic without roles.
		List<TopicRoleAssignment> roleAssignments = resolveRoleAssignments(supervisorIds, examinerIds);

		Topic topic = new Topic();

		topic.setTitle(title);
		topic.setThesisTypes(thesisTypes);
		topic.setProblemStatement(problemStatement);
		topic.setRequirements(requirements);
		topic.setGoals(goals);
		topic.setReferences(references);
		topic.setUpdatedAt(Instant.now());
		topic.setCreatedAt(Instant.now());
		if (!isDraft) {
			topic.setPublishedAt(Instant.now());
		}
		topic.setCreatedBy(creator);
		topic.setResearchGroup(researchGroup);
		topic.setIntendedStart(intendedStart);
		topic.setApplicationDeadline(applicationDeadline);

		topic = topicRepository.save(topic);

		replaceTopicRoles(topic, roleAssignments);

		return topic;
	}

	/**
	 * Updates a topic and replaces its examiners and supervisors. Everything is validated before the first write; the
	 * topic is saved first and the roles are replaced afterwards, so submitting the same update again completes it
	 * after a failure.
	 *
	 * @param topic the topic to update
	 * @param title the title
	 * @param thesisTypes the thesis types the topic is offered for
	 * @param problemStatement the problem statement
	 * @param requirements the requirements
	 * @param goals the goals
	 * @param references the references
	 * @param examinerIds the IDs of the examiners
	 * @param supervisorIds the IDs of the supervisors
	 * @param researchGroupId the ID of the research group the topic belongs to
	 * @param intendedStart the intended start of the thesis, may be {@code null}
	 * @param applicationDeadline the application deadline, may be {@code null}
	 * @param isDraft whether the topic is kept unpublished
	 * @return the updated topic
	 */
	public Topic updateTopic(
			Topic topic,
			String title,
			Set<String> thesisTypes,
			String problemStatement,
			String requirements,
			String goals,
			String references,
			List<UUID> examinerIds,
			List<UUID> supervisorIds,
			UUID researchGroupId,
			Instant intendedStart,
			Instant applicationDeadline,
			Boolean isDraft
	) {
		ResearchGroup researchGroup = researchGroupRepository.findById(researchGroupId).orElseThrow(
				() -> new ResourceNotFoundException("Research group not found")
		);
		// The caller must be allowed to edit THIS topic — either as an admin, as
		// the topic's creator/supervisor/examiner, or as a member of the topic's
		// current research group. Without this guard, any advisor / supervisor
		// could edit an arbitrary topic and "move" it to a research group they
		// belong to.
		User caller = currentUserProvider().getUser();
		UUID callerId = caller.getId();
		boolean callerIsTopicOwner =
				(topic.getCreatedBy() != null && callerId.equals(topic.getCreatedBy().getId()))
						|| topic.getSupervisors().stream().anyMatch(u -> callerId.equals(u.getId()))
						|| topic.getExaminers().stream().anyMatch(u -> callerId.equals(u.getId()));
		if (!currentUserProvider().isAdmin() && !callerIsTopicOwner) {
			currentUserProvider().assertCanAccessResearchGroup(topic.getResearchGroup());
		}
		currentUserProvider().assertCanAccessResearchGroup(researchGroup);
		List<TopicRoleAssignment> roleAssignments = resolveRoleAssignments(supervisorIds, examinerIds);
		topic.setTitle(title);
		topic.setThesisTypes(thesisTypes);
		topic.setProblemStatement(problemStatement);
		topic.setRequirements(requirements);
		topic.setGoals(goals);
		topic.setReferences(references);
		topic.setUpdatedAt(Instant.now());
		if (!isDraft && topic.getPublishedAt() == null) {
			topic.setPublishedAt(Instant.now());
		}
		topic.setResearchGroup(researchGroup);
		topic.setIntendedStart(intendedStart);
		topic.setApplicationDeadline(applicationDeadline);

		topic = topicRepository.save(topic);

		replaceTopicRoles(topic, roleAssignments);

		return topic;
	}

	/**
	 * Pauses new applications for an open topic. Existing applications and interviews are not affected.
	 * Without a resume date the topic stays paused until {@link #resumeApplications(Topic)} is called;
	 * with one, it accepts applications again on that date without further action.
	 *
	 * @param topic the topic to pause
	 * @param resumeAt the optional time at which the topic accepts applications again; must be in the future
	 * @return the updated topic
	 */
	public Topic pauseApplications(Topic topic, Instant resumeAt) {
		currentUserProvider().assertCanAccessResearchGroup(topic.getResearchGroup());
		Instant now = Instant.now(clock);

		if (topic.getTopicState(now) != TopicState.OPEN) {
			throw new ResourceInvalidParametersException("Applications can only be paused for open topics.");
		}

		if (resumeAt != null && !resumeAt.isAfter(now)) {
			throw new ResourceInvalidParametersException("The resume date must be in the future.");
		}

		// Writes only the pause columns, so a close by someone else since the topic was loaded is not undone.
		if (topicRepository.updateApplicationsPause(topic.getId(), now, resumeAt, now) == 0) {
			throw new ResourceInvalidParametersException(TOPIC_CLOSED_MESSAGE);
		}
		topic.setApplicationsPausedAt(now);
		topic.setApplicationsResumeAt(resumeAt);
		topic.setUpdatedAt(now);

		return topic;
	}

	/**
	 * Resumes new applications for a paused topic before its resume date, or for a topic paused without one.
	 *
	 * @param topic the topic to resume
	 * @return the updated topic
	 */
	public Topic resumeApplications(Topic topic) {
		currentUserProvider().assertCanAccessResearchGroup(topic.getResearchGroup());

		Instant now = Instant.now(clock);
		if (topic.getTopicState(now) != TopicState.PAUSED) {
			throw new ResourceInvalidParametersException("Applications for this topic are not paused.");
		}

		if (topicRepository.updateApplicationsPause(topic.getId(), null, null, now) == 0) {
			throw new ResourceInvalidParametersException(TOPIC_CLOSED_MESSAGE);
		}
		topic.setApplicationsPausedAt(null);
		topic.setApplicationsResumeAt(null);
		topic.setUpdatedAt(now);

		return topic;
	}

	/**
	 * Finds a topic by its ID or throws a ResourceNotFoundException if not found.
	 *
	 * @param topicId the topic ID
	 * @return the topic
	 */
	public Topic findById(UUID topicId) {
		return topicRepository.findById(topicId)
				.orElseThrow(() -> new ResourceNotFoundException(String.format("Topic with id %s not found.", topicId)));
	}

	/** A validated role of a user on a topic, ready to be written. */
	private record TopicRoleAssignment(User user, ThesisRoleName role, int position) {
	}

	/** Validates the examiners and supervisors of a topic without writing anything. */
	private List<TopicRoleAssignment> resolveRoleAssignments(List<UUID> supervisorIds, List<UUID> examinerIds) {
		List<User> supervisors = userRepository.findAllById(supervisorIds);
		List<User> examiners = userRepository.findAllById(examinerIds);

		supervisors.sort(Comparator.comparing(user -> supervisorIds.indexOf(user.getId())));
		examiners.sort(Comparator.comparing(user -> examinerIds.indexOf(user.getId())));

		if (supervisors.isEmpty() || supervisors.size() != supervisorIds.size()) {
			throw new ResourceInvalidParametersException("No supervisors selected or supervisors not found");
		}

		if (examiners.isEmpty() || examiners.size() != examinerIds.size()) {
			throw new ResourceInvalidParametersException("No examiners selected or examiners not found");
		}

		List<TopicRoleAssignment> assignments = new ArrayList<>();

		for (int i = 0; i < examiners.size(); i++) {
			User examiner = examiners.get(i);

			if (!examiner.hasAnyGroup("supervisor")) {
				throw new ResourceInvalidParametersException("User is not an examiner");
			}

			assignments.add(new TopicRoleAssignment(examiner, ThesisRoleName.EXAMINER, i));
		}

		for (int i = 0; i < supervisors.size(); i++) {
			User supervisor = supervisors.get(i);

			if (!supervisor.hasAnyGroup("advisor", "supervisor")) {
				throw new ResourceInvalidParametersException("User is not a supervisor");
			}

			assignments.add(new TopicRoleAssignment(supervisor, ThesisRoleName.SUPERVISOR, i));
		}

		return assignments;
	}

	/**
	 * Makes the given assignments the complete set of roles of a topic. Roles are written (inserted or updated by
	 * their key) before the obsolete ones are removed, so a failure part-way never leaves the topic without examiner
	 * or supervisor, and running the same replacement again finishes the job.
	 */
	private void replaceTopicRoles(Topic topic, List<TopicRoleAssignment> assignments) {
		currentUserProvider().assertCanAccessResearchGroup(topic.getResearchGroup());
		User assigner = currentUserProvider().getUser();
		if (assigner == null) {
			throw new ResourceInvalidParametersException("Assigner and user must be provided.");
		}

		Map<TopicRoleId, TopicRole> existingById = new HashMap<>();
		if (topic.getRoles() != null) {
			for (TopicRole existing : topic.getRoles()) {
				existingById.put(existing.getId(), existing);
			}
		}

		List<TopicRole> roles = new ArrayList<>();
		for (TopicRoleAssignment assignment : assignments) {
			TopicRoleId topicRoleId = new TopicRoleId();
			topicRoleId.setTopicId(topic.getId());
			topicRoleId.setUserId(assignment.user().getId());
			topicRoleId.setRole(assignment.role());

			TopicRole kept = existingById.remove(topicRoleId);
			if (kept != null && Objects.equals(kept.getPosition(), assignment.position())) {
				roles.add(kept);
				continue;
			}

			TopicRole topicRole = new TopicRole();
			topicRole.setId(topicRoleId);
			topicRole.setUser(assignment.user());
			topicRole.setAssignedBy(kept != null ? kept.getAssignedBy() : assigner);
			topicRole.setAssignedAt(kept != null ? kept.getAssignedAt() : Instant.now());
			topicRole.setTopic(topic);
			topicRole.setPosition(assignment.position());
			roles.add(topicRoleRepository.save(topicRole));
		}

		// What is left in the map is no longer assigned.
		if (!existingById.isEmpty()) {
			topicRoleRepository.deleteAllById(existingById.keySet());
		}

		roles.sort(Comparator.comparingInt(TopicRole::getPosition));
		topic.setRoles(roles);
	}
}
