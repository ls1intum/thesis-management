package de.tum.cit.aet.thesis.core.group.controller;

import de.tum.cit.aet.thesis.core.application.dto.ApplicationLimitDto;
import de.tum.cit.aet.thesis.core.application.service.ApplicationLimitService;
import de.tum.cit.aet.thesis.core.dto.PaginationDto;
import de.tum.cit.aet.thesis.core.group.controller.payload.CreateResearchGroupPayload;
import de.tum.cit.aet.thesis.core.group.controller.payload.WorkSuccessorsPayload;
import de.tum.cit.aet.thesis.core.group.dto.LightResearchGroupDto;
import de.tum.cit.aet.thesis.core.group.dto.MemberOpenWorkDto;
import de.tum.cit.aet.thesis.core.group.dto.ResearchGroupDto;
import de.tum.cit.aet.thesis.core.group.entity.ResearchGroup;
import de.tum.cit.aet.thesis.core.group.service.ResearchGroupService;
import de.tum.cit.aet.thesis.core.organization.service.OrganizationService;
import de.tum.cit.aet.thesis.core.security.CurrentUserProvider;
import de.tum.cit.aet.thesis.core.user.dto.LightUserDto;
import de.tum.cit.aet.thesis.core.user.entity.User;
import de.tum.cit.aet.thesis.core.user.repository.UserRepository;
import de.tum.cit.aet.thesis.core.utility.RequestValidator;
import org.springframework.beans.factory.ObjectProvider;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.data.domain.Page;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PatchMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.Optional;
import java.util.Set;
import java.util.UUID;
import java.util.stream.Collectors;

/** REST controller for managing research groups, their members, and roles. */
@RestController
@RequestMapping("/v2/research-groups")
public class ResearchGroupController {

private final ResearchGroupService researchGroupService;
private final OrganizationService organizationService;
private final UserRepository userRepository;
private final ApplicationLimitService applicationLimitService;
private final ObjectProvider<CurrentUserProvider> currentUserProviderProvider;

/**
 * Injects the research group service.
 *
 * @param researchGroupService the research group service
 * @param userRepository the user repository, used for member-count lookups
 * @param organizationService the organization service used to resolve school and department
 * @param applicationLimitService the service for the limit on open applications per student
 * @param currentUserProviderProvider the current user provider
 */
@Autowired
public ResearchGroupController(ResearchGroupService researchGroupService,
								UserRepository userRepository,
								OrganizationService organizationService,
								ApplicationLimitService applicationLimitService,
								ObjectProvider<CurrentUserProvider> currentUserProviderProvider) {
	this.researchGroupService = researchGroupService;
	this.organizationService = organizationService;
	this.userRepository = userRepository;
	this.applicationLimitService = applicationLimitService;
	this.currentUserProviderProvider = currentUserProviderProvider;
}

/**
 * Loads member counts for the given research-group IDs in a single grouped
 * query and returns them as a map. Groups with zero members are not present
 * in the resulting map.
 */
private Map<UUID, Long> loadMemberCounts(Set<UUID> researchGroupIds) {
	if (researchGroupIds.isEmpty()) {
		return Map.of();
	}
	Map<UUID, Long> counts = new HashMap<>();
	for (Object[] row : userRepository.countMembersGroupedByResearchGroup(researchGroupIds)) {
		counts.put((UUID) row[0], ((Number) row[1]).longValue());
	}
	return counts;
}

/**
 * Retrieves a paginated list of research groups filtered by heads, campuses, and search term.
 *
 * @param search the search term to filter research groups
 * @param heads the head usernames to filter by
 * @param campuses the campuses to filter by
 * @param includeArchived whether to include archived research groups
 * @param page the page number for pagination
 * @param limit the number of items per page
 * @param sortBy the field to sort by
 * @param sortOrder the sort direction (asc or desc)
 * @return the paginated list of research groups
 */
@GetMapping
public ResponseEntity<PaginationDto<ResearchGroupDto>> getResearchGroups(
	@RequestParam(required = false) String search,
	@RequestParam(required = false, defaultValue = "") String[] heads,
	@RequestParam(required = false, defaultValue = "") String[] campuses,
	@RequestParam(required = false, defaultValue = "false") boolean includeArchived,
	@RequestParam(required = false, defaultValue = "0") Integer page,
	@RequestParam(required = false, defaultValue = "50") Integer limit,
	@RequestParam(required = false, defaultValue = "name") String sortBy,
	@RequestParam(required = false, defaultValue = "desc") String sortOrder
) {
	limit = RequestValidator.clampPageSize(limit);
	Page<ResearchGroup> researchGroups = researchGroupService.getAll(
		heads,
		campuses,
		includeArchived,
		search,
		page,
		limit,
		sortBy,
		sortOrder
	);

	Set<UUID> ids = researchGroups.getContent().stream()
			.map(ResearchGroup::getId)
			.collect(Collectors.toSet());
	Map<UUID, Long> memberCounts = loadMemberCounts(ids);

	return ResponseEntity.ok(PaginationDto.fromSpringPage(
		researchGroups.map(group ->
			ResearchGroupDto.fromResearchGroupEntity(group, memberCounts.getOrDefault(group.getId(), 0L)))));
}

/**
 * Retrieves a lightweight list of all research groups with optional search filtering.
 *
 * @param search the search term to filter research groups
 * @return the list of lightweight research group representations
 */
@GetMapping("/light")
public ResponseEntity<List<LightResearchGroupDto>> getLightResearchGroups(
		@RequestParam(required = false) String search
) {
	Page<ResearchGroup> groups = researchGroupService.getAllLight(search);

	List<LightResearchGroupDto> dtos = groups.getContent()
			.stream()
			.map(LightResearchGroupDto::fromResearchGroupEntity)
			.toList();

	return ResponseEntity.ok(dtos);
}

/**
 * Retrieves a lightweight list of active research groups for the current user.
 *
 * @return the list of active lightweight research group representations
 */
@GetMapping("/light/active")
public ResponseEntity<List<LightResearchGroupDto>> getActiveLightResearchGroups(
) {
	List<ResearchGroup> activeGroups = researchGroupService.getActiveResearchGroupsForUser();

	return ResponseEntity.ok(
			activeGroups.stream()
					.map(LightResearchGroupDto::fromResearchGroupEntity)
					.distinct()
					.toList()
	);
}

/**
 * Retrieves a single research group by its identifier.
 *
 * @param researchGroupId the unique identifier of the research group
 * @return the research group details
 */
@GetMapping("/{researchGroupId}")
public ResponseEntity<ResearchGroupDto> getResearchGroup(
	@PathVariable("researchGroupId") UUID researchGroupId
) {
	ResearchGroup researchGroup = researchGroupService.findById(researchGroupId, true);
	long memberCount = userRepository.countByResearchGroupId(researchGroupId);

	return ResponseEntity.ok(ResearchGroupDto.fromResearchGroupEntity(researchGroup, memberCount));
}

	/**
	 * Retrieves the research group's limit on open applications per student, so that students see it before they
	 * apply. Public: anonymous visitors get only the limit, signed-in users also their own number of open
	 * applications in the group. Nothing about other users is revealed.
	 *
	 * @param researchGroupId the unique identifier of the research group
	 * @return the limit, and the signed-in user's open applications; empty if the group has no limit
	 */
	@GetMapping("/{researchGroupId}/application-limit")
	public ResponseEntity<ApplicationLimitDto> getApplicationLimit(@PathVariable("researchGroupId") UUID researchGroupId) {
		ResearchGroup researchGroup = researchGroupService.findById(researchGroupId, true);
		Optional<Integer> maxOpenApplications = applicationLimitService.getMaxOpenApplications(researchGroup.getId());

		if (maxOpenApplications.isEmpty()) {
			return ResponseEntity.ok(new ApplicationLimitDto(null, null));
		}

		User user = currentUserProviderProvider.getObject().getUserOrNull();
		Long openApplications = user == null
				? null
				: applicationLimitService.countOpenApplications(user.getId(), researchGroup.getId());

		return ResponseEntity.ok(new ApplicationLimitDto(maxOpenApplications.get(), openApplications));
	}

	/**
	 * Retrieves a paginated list of members belonging to a research group.
	 *
	 * @param researchGroupId the unique identifier of the research group
	 * @param page the page number for pagination
	 * @param limit the number of items per page
	 * @param sortBy the field to sort by
	 * @param sortOrder the sort direction (asc or desc)
	 * @return the paginated list of research group members
	 */
	@GetMapping("/{researchGroupId}/members")
	@PreAuthorize("hasAnyRole('admin', 'group-admin')")
	public ResponseEntity<PaginationDto<LightUserDto>> getResearchGroupMembers(
		@PathVariable("researchGroupId") UUID researchGroupId,
		@RequestParam(required = false, defaultValue = "0") Integer page,
		@RequestParam(required = false, defaultValue = "50") Integer limit,
		@RequestParam(required = false, defaultValue = "joinedAt") String sortBy,
		@RequestParam(required = false, defaultValue = "desc") String sortOrder
	) {
	limit = RequestValidator.clampPageSize(limit);
	Page<User> users = researchGroupService.getAllResearchGroupMembers(researchGroupId, page, limit, sortBy, sortOrder);

	return ResponseEntity.ok(PaginationDto.fromSpringPage(users.map(LightUserDto::fromUserEntity)));
	}

/**
 * Creates a new research group with the specified head, name, and details.
 *
 * @param payload the payload containing the research group details
 * @return the created research group
 */
@PostMapping
@PreAuthorize("hasRole('admin')")
public ResponseEntity<ResearchGroupDto> createResearchGroup(
	@RequestBody CreateResearchGroupPayload payload
) {
	OrganizationService.SchoolAndDepartment organization = organizationService.resolveSchoolAndDepartment(
		payload.schoolId(), payload.departmentId(), null, null);

	ResearchGroup researchGroup = researchGroupService.createResearchGroup(
		RequestValidator.validateNotNull(payload.headUsername()),
		RequestValidator.validateNotNull(payload.name()),
		RequestValidator.validateNotNull(payload.abbreviation()),
		RequestValidator.validateStringMaxLengthAllowNull(payload.description(), 500),
		payload.websiteUrl(),
		payload.campus(),
		organization.school(),
		organization.department()
	);

	return ResponseEntity.ok(ResearchGroupDto.fromResearchGroupEntity(researchGroup));
}

/**
 * Updates an existing research group with new details.
 *
 * @param researchGroupId the unique identifier of the research group to update
 * @param payload the payload containing the updated research group details
 * @return the updated research group
 */
@PutMapping("/{researchGroupId}")
@PreAuthorize("hasAnyRole('admin', 'group-admin')")
public ResponseEntity<ResearchGroupDto> updateResearchGroup(
	@PathVariable("researchGroupId") UUID researchGroupId,
	@RequestBody CreateResearchGroupPayload payload
) {
	ResearchGroup researchGroup = researchGroupService.findById(researchGroupId);
	OrganizationService.SchoolAndDepartment organization = organizationService.resolveSchoolAndDepartment(
		payload.schoolId(), payload.departmentId(), researchGroup.getSchool(), researchGroup.getDepartment());

	researchGroup = researchGroupService.updateResearchGroup(
		researchGroup,
		payload.headUsername(),
		RequestValidator.validateNotNull(payload.name()),
		RequestValidator.validateNotNull(payload.abbreviation()),
		RequestValidator.validateStringMaxLengthAllowNull(payload.description(), 500),
		payload.websiteUrl(),
		payload.campus(),
		organization.school(),
		organization.department(),
		payload.successors()
	);

	return ResponseEntity.ok(ResearchGroupDto.fromResearchGroupEntity(researchGroup));
}

/**
 * Archives a research group, making it inactive.
 *
 * @param researchGroupId the unique identifier of the research group to archive
 * @return an empty response indicating success
 */
@PatchMapping("/{researchGroupId}/archive")
@PreAuthorize("hasRole('admin')")
public ResponseEntity<Void> archiveResearchGroup(
	@PathVariable("researchGroupId") UUID researchGroupId
) {
	ResearchGroup researchGroup = researchGroupService.findById(researchGroupId);
	researchGroupService.archiveResearchGroup(researchGroup);

	return ResponseEntity.noContent().build();
}

/**
 * Assigns a user to a research group by username.
 *
 * @param researchGroupId the unique identifier of the research group
 * @param username the username of the user to assign
 * @return the assigned user details
 */
@PutMapping("/{researchGroupId}/assign/{username}")
@PreAuthorize("hasAnyRole('admin', 'group-admin')")
public ResponseEntity<LightUserDto> assignUserToResearchGroup(
	@PathVariable("researchGroupId") UUID researchGroupId,
	@PathVariable("username") String username
) {
	User user = researchGroupService.assignUserToResearchGroup(username, researchGroupId);

	return ResponseEntity.ok(LightUserDto.fromUserEntity(user));
}

	/**
	 * Lists the open topics and theses that a member of a research group examines or supervises, so that a group admin
	 * sees them before removing the member.
	 *
	 * @param researchGroupId the unique identifier of the research group
	 * @param userId the unique identifier of the member
	 * @return the open topics and theses of the member in this group
	 */
	@GetMapping("/{researchGroupId}/members/{userId}/open-work")
	@PreAuthorize("hasAnyRole('admin', 'group-admin')")
	public ResponseEntity<MemberOpenWorkDto> getOpenWorkOfMember(
		@PathVariable("researchGroupId") UUID researchGroupId,
		@PathVariable("userId") UUID userId
	) {
		return ResponseEntity.ok(researchGroupService.getOpenWorkOfMember(userId, researchGroupId));
	}

	/**
	 * Removes a user from a research group.
	 *
	 * @param researchGroupId the unique identifier of the research group
	 * @param userId the unique identifier of the user to remove
	 * @param successors who takes over the open topics and theses; without them, they stay assigned to the user
	 * @return the removed user details
	 */
	@PutMapping("/{researchGroupId}/remove/{userId}")
	@PreAuthorize("hasAnyRole('admin', 'group-admin')")
	public ResponseEntity<LightUserDto> removeUserFromResearchGroup(
		@PathVariable("researchGroupId") UUID researchGroupId,
		@PathVariable("userId") UUID userId,
		@RequestBody(required = false) WorkSuccessorsPayload successors
	) {
		User user = researchGroupService.removeUserFromResearchGroup(userId, researchGroupId, successors);

		//User can be removed no matter if they have open topic/thesis or not
		return ResponseEntity.ok(LightUserDto.fromUserEntity(user));
	}

/**
 * Updates the role of a member within a research group.
 *
 * @param researchGroupId the unique identifier of the research group
 * @param userId the unique identifier of the member
 * @param role the new role to assign
 * @return the updated user details
 */
@PutMapping("/{researchGroupId}/member/{userId}/role")
@PreAuthorize("hasAnyRole('admin', 'group-admin')")
public ResponseEntity<LightUserDto> updateResearchGroupMemberRole(
		@PathVariable UUID researchGroupId,
		@PathVariable UUID userId,
		@RequestParam("role") String role
) {
	User user = researchGroupService.updateResearchGroupMemberRole(researchGroupId, userId, role);
	return ResponseEntity.ok(LightUserDto.fromUserEntity(user));
}

/**
 * Toggles the group admin role for a member of a research group.
 *
 * @param researchGroupId the unique identifier of the research group
 * @param userId the unique identifier of the member
 * @return the updated user details
 */
@PutMapping("/{researchGroupId}/member/{userId}/group-admin")
@PreAuthorize("hasAnyRole('admin', 'group-admin')")
public ResponseEntity<LightUserDto> updateResearchGroupAdminRole(
		@PathVariable UUID researchGroupId,
		@PathVariable UUID userId
) {
	User user = researchGroupService.changeResearchGroupAdminRole(researchGroupId, userId);
	return ResponseEntity.ok(LightUserDto.fromUserEntity(user));
}
}
