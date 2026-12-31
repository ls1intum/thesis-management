package de.tum.cit.aet.thesis.core.group.service;

import de.tum.cit.aet.thesis.core.exception.request.ResourceInvalidParametersException;
import de.tum.cit.aet.thesis.core.group.controller.payload.WorkSuccessorsPayload;
import de.tum.cit.aet.thesis.core.group.dto.MemberOpenWorkDto;
import de.tum.cit.aet.thesis.core.group.dto.OpenWorkItemDto;
import de.tum.cit.aet.thesis.core.group.entity.ResearchGroup;
import de.tum.cit.aet.thesis.core.security.CurrentUserProvider;
import de.tum.cit.aet.thesis.core.topic.entity.Topic;
import de.tum.cit.aet.thesis.core.topic.entity.TopicRole;
import de.tum.cit.aet.thesis.core.topic.entity.key.TopicRoleId;
import de.tum.cit.aet.thesis.core.topic.repository.TopicRoleRepository;
import de.tum.cit.aet.thesis.core.user.entity.User;
import de.tum.cit.aet.thesis.core.user.repository.UserRepository;
import de.tum.cit.aet.thesis.thesis.constants.ThesisRoleName;
import de.tum.cit.aet.thesis.thesis.entity.Thesis;
import de.tum.cit.aet.thesis.thesis.entity.ThesisRole;
import de.tum.cit.aet.thesis.thesis.repository.ThesisRepository;
import de.tum.cit.aet.thesis.thesis.service.ThesisRoleAssigner;
import de.tum.cit.aet.thesis.thesis.service.ThesisRoleAssigner.RoleAssignment;
import org.springframework.beans.factory.ObjectProvider;
import org.springframework.stereotype.Service;

import java.time.Instant;
import java.util.ArrayList;
import java.util.Collection;
import java.util.EnumMap;
import java.util.EnumSet;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.UUID;

/** The open topics and theses that a person examines or supervises, and handing them over before the person leaves a group. */
@Service
public class OpenWorkService {
	private static final Set<ThesisRoleName> STAFF_ROLES = EnumSet.of(ThesisRoleName.EXAMINER, ThesisRoleName.SUPERVISOR);

	private final TopicRoleRepository topicRoleRepository;
	private final ThesisRepository thesisRepository;
	private final ThesisRoleAssigner thesisRoleAssigner;
	private final UserRepository userRepository;
	private final ObjectProvider<CurrentUserProvider> currentUserProviderProvider;

	/**
	 * Injects the repositories, the role assigner and the provider of the current user.
	 *
	 * @param topicRoleRepository the topic role repository
	 * @param thesisRepository the thesis repository
	 * @param thesisRoleAssigner the component that writes the roles of a thesis
	 * @param userRepository the user repository
	 * @param currentUserProviderProvider the current user provider
	 */
	public OpenWorkService(TopicRoleRepository topicRoleRepository, ThesisRepository thesisRepository,
			ThesisRoleAssigner thesisRoleAssigner, UserRepository userRepository,
			ObjectProvider<CurrentUserProvider> currentUserProviderProvider) {
		this.topicRoleRepository = topicRoleRepository;
		this.thesisRepository = thesisRepository;
		this.thesisRoleAssigner = thesisRoleAssigner;
		this.userRepository = userRepository;
		this.currentUserProviderProvider = currentUserProviderProvider;
	}

	/**
	 * Lists the topics that are not closed and the unfinished theses of a research group that a person examines or
	 * supervises. Theses that the current user cannot open are only counted. The caller checks the access to the group.
	 *
	 * @param userId the ID of the person
	 * @param researchGroupId the ID of the research group
	 * @return the open topics and theses, and the roles of the person on them
	 */
	public MemberOpenWorkDto findOpenWork(UUID userId, UUID researchGroupId) {
		User reader = currentUserProviderProvider.getObject().getUser();
		Set<ThesisRoleName> roles = EnumSet.noneOf(ThesisRoleName.class);

		Map<UUID, OpenWorkItemDto> topics = new LinkedHashMap<>();
		for (TopicRole role : topicRoleRepository.findOpenByUserAndResearchGroup(userId, researchGroupId)) {
			Topic topic = role.getTopic();
			topics.putIfAbsent(topic.getId(), new OpenWorkItemDto(topic.getId(), topic.getTitle()));
			roles.add(role.getId().getRole());
		}

		List<Thesis> theses = thesisRepository.findOpenWork(userId, researchGroupId);
		List<Thesis> readableTheses = theses.stream().filter(thesis -> thesis.hasReadAccess(reader)).toList();
		readableTheses.forEach(thesis -> roles.addAll(staffRolesOf(userId, thesis)));

		return new MemberOpenWorkDto(
				List.copyOf(topics.values()),
				readableTheses.stream().map(thesis -> new OpenWorkItemDto(thesis.getId(), thesis.getTitle())).toList(),
				theses.size() - readableTheses.size(),
				List.copyOf(roles)
		);
	}

	/**
	 * Prepares handing over the open work of a person. Everything is validated and nothing is written, so an invalid
	 * request changes nothing.
	 *
	 * @param leaving the person who leaves the group
	 * @param researchGroup the research group
	 * @param payload the chosen successors, may be {@code null}
	 * @param newHead the person who becomes head of the group and is not a member yet, or {@code null}
	 * @return the prepared handover
	 * @throws ResourceInvalidParametersException if a successor cannot take over the role
	 */
	public Handover prepare(User leaving, ResearchGroup researchGroup, WorkSuccessorsPayload payload, User newHead) {
		Map<ThesisRoleName, User> successors = new EnumMap<>(ThesisRoleName.class);
		if (payload != null) {
			putSuccessor(successors, ThesisRoleName.EXAMINER, payload.examiner(), leaving, researchGroup, newHead);
			putSuccessor(successors, ThesisRoleName.SUPERVISOR, payload.supervisor(), leaving, researchGroup, newHead);
		}
		if (successors.isEmpty()) {
			return new Handover(leaving, successors, List.of(), List.of());
		}

		User reader = currentUserProviderProvider.getObject().getUser();
		List<TopicRole> topicRoles = topicRoleRepository
				.findOpenByUserAndResearchGroup(leaving.getId(), researchGroup.getId()).stream()
				.filter(role -> successors.containsKey(role.getId().getRole()))
				.toList();
		// Other theses stay as they are: people must not give themselves access to a thesis that they cannot open
		List<Thesis> theses = thesisRepository.findOpenWork(leaving.getId(), researchGroup.getId()).stream()
				.filter(thesis -> thesis.hasReadAccess(reader))
				.toList();

		for (Thesis thesis : theses) {
			for (ThesisRoleName role : staffRolesOf(leaving.getId(), thesis)) {
				User successor = successors.get(role);
				if (successor != null && thesis.getStudents().stream().anyMatch(student -> student.getId().equals(successor.getId()))) {
					throw new ResourceInvalidParametersException(String.format(
							"%s %s is a student of the thesis \"%s\" and cannot take it over.",
							successor.getFirstName(), successor.getLastName(), thesis.getTitle()));
				}
			}
		}

		return new Handover(leaving, successors, topicRoles, theses);
	}

	/**
	 * Hands over the open work. New roles are written before the old ones are removed, so a topic or thesis never loses
	 * a role if this fails part-way, and doing it again completes it.
	 *
	 * @param handover the prepared handover
	 */
	public void handOver(Handover handover) {
		handover.topicRoles().forEach(role -> replaceTopicRole(role, handover.successors().get(role.getId().getRole())));
		handover.theses().forEach(thesis -> thesisRoleAssigner.replace(thesis, rolesAfter(handover, thesis)));
	}

	/**
	 * A validated handover.
	 *
	 * @param leaving the person who hands over
	 * @param successors who takes over which role
	 * @param topicRoles the roles on topics that are handed over
	 * @param theses the theses that are handed over
	 */
	public record Handover(User leaving, Map<ThesisRoleName, User> successors, List<TopicRole> topicRoles, List<Thesis> theses) {
	}

	private void putSuccessor(Map<ThesisRoleName, User> successors, ThesisRoleName role, String universityId,
			User leaving, ResearchGroup researchGroup, User newHead) {
		if (universityId == null || universityId.isBlank()) {
			return;
		}
		if (newHead != null && universityId.equals(newHead.getUniversityId())) {
			// Becomes a member with both roles together with this change
			successors.put(role, newHead);
			return;
		}

		User successor = userRepository.findByUniversityId(universityId)
				.filter(user -> user.getResearchGroup() != null && user.getResearchGroup().getId().equals(researchGroup.getId()))
				.filter(user -> !user.getId().equals(leaving.getId()))
				.orElseThrow(() -> new ResourceInvalidParametersException("Only another member of the group can take over."));

		if (role == ThesisRoleName.EXAMINER && !successor.hasAnyGroup("supervisor")) {
			throw new ResourceInvalidParametersException("The new examiner is not an examiner of the group.");
		}
		if (role == ThesisRoleName.SUPERVISOR && !successor.hasAnyGroup("advisor", "supervisor")) {
			throw new ResourceInvalidParametersException("The new supervisor is not a supervisor of the group.");
		}
		successors.put(role, successor);
	}

	private void replaceTopicRole(TopicRole old, User successor) {
		TopicRoleId id = new TopicRoleId();
		id.setTopicId(old.getId().getTopicId());
		id.setUserId(successor.getId());
		id.setRole(old.getId().getRole());

		if (!topicRoleRepository.existsById(id)) {
			TopicRole role = new TopicRole();
			role.setId(id);
			role.setTopic(old.getTopic());
			role.setUser(successor);
			role.setPosition(old.getPosition());
			role.setAssignedAt(Instant.now());
			role.setAssignedBy(currentUserProviderProvider.getObject().getUser());
			topicRoleRepository.save(role);
		}
		topicRoleRepository.deleteById(old.getId());
	}

	private static List<RoleAssignment> rolesAfter(Handover handover, Thesis thesis) {
		List<RoleAssignment> assignments = new ArrayList<>();

		for (ThesisRoleName roleName : ThesisRoleName.values()) {
			// A successor who already has the role keeps it once
			Map<UUID, User> holders = new LinkedHashMap<>();
			for (ThesisRole role : thesis.getRoles()) {
				if (role.getId().getRole() == roleName) {
					boolean isLeaving = role.getId().getUserId().equals(handover.leaving().getId());
					User successor = isLeaving ? handover.successors().get(roleName) : null;
					User holder = successor != null ? successor : role.getUser();
					holders.putIfAbsent(holder.getId(), holder);
				}
			}
			addInOrder(assignments, roleName, holders.values());
		}

		return assignments;
	}

	private static void addInOrder(List<RoleAssignment> assignments, ThesisRoleName roleName, Collection<User> holders) {
		int position = 0;
		for (User holder : holders) {
			assignments.add(new RoleAssignment(holder, roleName, position++));
		}
	}

	private static List<ThesisRoleName> staffRolesOf(UUID userId, Thesis thesis) {
		return thesis.getRoles().stream()
				.filter(role -> role.getId().getUserId().equals(userId))
				.map(role -> role.getId().getRole())
				.filter(STAFF_ROLES::contains)
				.toList();
	}
}
