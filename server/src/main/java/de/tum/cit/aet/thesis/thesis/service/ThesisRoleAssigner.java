package de.tum.cit.aet.thesis.thesis.service;

import de.tum.cit.aet.thesis.core.exception.request.ResourceInvalidParametersException;
import de.tum.cit.aet.thesis.core.security.CurrentUserProvider;
import de.tum.cit.aet.thesis.core.user.entity.User;
import de.tum.cit.aet.thesis.core.user.repository.UserRepository;
import de.tum.cit.aet.thesis.thesis.constants.ThesisRoleName;
import de.tum.cit.aet.thesis.thesis.entity.Thesis;
import de.tum.cit.aet.thesis.thesis.entity.ThesisRole;
import de.tum.cit.aet.thesis.thesis.entity.key.ThesisRoleId;
import de.tum.cit.aet.thesis.thesis.repository.ThesisRoleRepository;
import org.springframework.beans.factory.ObjectProvider;
import org.springframework.stereotype.Component;

import java.time.Instant;
import java.util.ArrayList;
import java.util.Comparator;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.Objects;
import java.util.UUID;

/**
 * Assigns the examiners, supervisors and students of a thesis.
 *
 * <p>Assigning is split into two steps so it does not need a database transaction spanning both: {@link #resolve}
 * validates a request and writes nothing, and {@link #replace} then makes the resolved roles the complete set of
 * roles of the thesis. {@code replace} writes the new roles before it removes the obsolete ones, so a failure part-way
 * never leaves a thesis without a role, and running it again with the same roles completes the replacement.
 */
@Component
public class ThesisRoleAssigner {
	private final ThesisRoleRepository thesisRoleRepository;
	private final UserRepository userRepository;
	private final ObjectProvider<CurrentUserProvider> currentUserProviderProvider;

	/**
	 * Injects the repositories and the provider of the current user.
	 *
	 * @param thesisRoleRepository the thesis role repository
	 * @param userRepository the user repository
	 * @param currentUserProviderProvider the current user provider
	 */
	public ThesisRoleAssigner(
			ThesisRoleRepository thesisRoleRepository,
			UserRepository userRepository,
			ObjectProvider<CurrentUserProvider> currentUserProviderProvider
	) {
		this.thesisRoleRepository = thesisRoleRepository;
		this.userRepository = userRepository;
		this.currentUserProviderProvider = currentUserProviderProvider;
	}

	/**
	 * A validated role of a user on a thesis, ready to be written.
	 *
	 * @param user the user holding the role
	 * @param role the role
	 * @param position the position of the user among the holders of the role
	 */
	public record RoleAssignment(User user, ThesisRoleName role, int position) {
	}

	/**
	 * Validates a role assignment request and resolves it to the roles to write. Nothing is written, so an invalid
	 * request cannot leave a thesis with a half-replaced set of roles.
	 *
	 * @param examinerIds the IDs of the examiners, in order
	 * @param supervisorIds the IDs of the supervisors, in order
	 * @param studentIds the IDs of the students, in order
	 * @return the roles to write
	 * @throws ResourceInvalidParametersException if a group is empty, a user is unknown or lacks the required group
	 */
	public List<RoleAssignment> resolve(List<UUID> examinerIds, List<UUID> supervisorIds, List<UUID> studentIds) {
		List<User> examiners = userRepository.findAllById(examinerIds);
		List<User> supervisors = userRepository.findAllById(supervisorIds);
		List<User> students = userRepository.findAllById(studentIds);

		examiners.sort(Comparator.comparing(user -> examinerIds.indexOf(user.getId())));
		supervisors.sort(Comparator.comparing(user -> supervisorIds.indexOf(user.getId())));
		students.sort(Comparator.comparing(user -> studentIds.indexOf(user.getId())));

		if (examiners.isEmpty() || examiners.size() != examinerIds.size()) {
			throw new ResourceInvalidParametersException("No examiners selected or examiners not found");
		}

		if (supervisors.isEmpty() || supervisors.size() != supervisorIds.size()) {
			throw new ResourceInvalidParametersException("No supervisors selected or supervisors not found");
		}

		if (students.isEmpty() || students.size() != studentIds.size()) {
			throw new ResourceInvalidParametersException("No students selected or students not found");
		}

		List<RoleAssignment> assignments = new ArrayList<>();

		for (int i = 0; i < examiners.size(); i++) {
			User examiner = examiners.get(i);

			if (!examiner.hasAnyGroup("supervisor")) {
				throw new ResourceInvalidParametersException("User is not an examiner");
			}

			assignments.add(new RoleAssignment(examiner, ThesisRoleName.EXAMINER, i));
		}

		for (int i = 0; i < supervisors.size(); i++) {
			User supervisor = supervisors.get(i);

			if (!supervisor.hasAnyGroup("advisor", "supervisor")) {
				throw new ResourceInvalidParametersException("User is not a supervisor");
			}

			assignments.add(new RoleAssignment(supervisor, ThesisRoleName.SUPERVISOR, i));
		}

		for (int i = 0; i < students.size(); i++) {
			assignments.add(new RoleAssignment(students.get(i), ThesisRoleName.STUDENT, i));
		}

		return assignments;
	}

	/**
	 * Makes the given assignments the complete set of roles of a thesis. Roles that stay keep who assigned them and
	 * when; the thesis is updated to hold the resulting roles.
	 *
	 * @param thesis the thesis whose roles are replaced
	 * @param assignments the roles the thesis has afterwards
	 */
	public void replace(Thesis thesis, List<RoleAssignment> assignments) {
		CurrentUserProvider currentUserProvider = currentUserProviderProvider.getObject();
		currentUserProvider.assertCanAccessResearchGroup(thesis.getResearchGroup());
		User assigner = currentUserProvider.getUser();
		if (assigner == null) {
			throw new ResourceInvalidParametersException("Assigner and user must be provided.");
		}

		Map<ThesisRoleId, ThesisRole> existingById = new HashMap<>();
		if (thesis.getRoles() != null) {
			for (ThesisRole existing : thesis.getRoles()) {
				existingById.put(existing.getId(), existing);
			}
		}

		List<ThesisRole> roles = new ArrayList<>();
		for (RoleAssignment assignment : assignments) {
			ThesisRoleId thesisRoleId = new ThesisRoleId();
			thesisRoleId.setThesisId(thesis.getId());
			thesisRoleId.setUserId(assignment.user().getId());
			thesisRoleId.setRole(assignment.role());

			ThesisRole kept = existingById.remove(thesisRoleId);
			if (kept != null && Objects.equals(kept.getPosition(), assignment.position())) {
				roles.add(kept);
				continue;
			}

			ThesisRole thesisRole = new ThesisRole();
			thesisRole.setId(thesisRoleId);
			thesisRole.setUser(assignment.user());
			thesisRole.setAssignedBy(kept != null ? kept.getAssignedBy() : assigner);
			thesisRole.setAssignedAt(kept != null ? kept.getAssignedAt() : Instant.now());
			thesisRole.setThesis(thesis);
			thesisRole.setPosition(assignment.position());
			roles.add(thesisRoleRepository.save(thesisRole));
		}

		// What is left in the map is no longer assigned.
		if (!existingById.isEmpty()) {
			thesisRoleRepository.deleteAllById(existingById.keySet());
		}

		roles.sort(Comparator.comparingInt(ThesisRole::getPosition));
		thesis.setRoles(roles);
	}
}
