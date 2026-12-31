package de.tum.cit.aet.thesis.core.group.service;

import de.tum.cit.aet.thesis.core.exception.request.AccessDeniedException;
import de.tum.cit.aet.thesis.core.exception.request.ResourceAlreadyExistsException;
import de.tum.cit.aet.thesis.core.exception.request.ResourceNotFoundException;
import de.tum.cit.aet.thesis.core.group.controller.payload.WorkSuccessorsPayload;
import de.tum.cit.aet.thesis.core.group.dto.MemberOpenWorkDto;
import de.tum.cit.aet.thesis.core.group.entity.ResearchGroup;
import de.tum.cit.aet.thesis.core.group.repository.ResearchGroupRepository;
import de.tum.cit.aet.thesis.core.organization.entity.Department;
import de.tum.cit.aet.thesis.core.organization.entity.School;
import de.tum.cit.aet.thesis.core.security.CurrentUserProvider;
import de.tum.cit.aet.thesis.core.user.entity.User;
import de.tum.cit.aet.thesis.core.user.repository.UserRepository;
import de.tum.cit.aet.thesis.core.user.service.AccessManagementService;
import de.tum.cit.aet.thesis.core.user.service.UserService;
import de.tum.cit.aet.thesis.core.utility.HibernateHelper;
import de.tum.cit.aet.thesis.thesis.repository.ThesisRepository;
import org.springframework.beans.factory.ObjectProvider;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.PageImpl;
import org.springframework.data.domain.PageRequest;
import org.springframework.data.domain.Pageable;
import org.springframework.data.domain.Sort;
import org.springframework.stereotype.Service;

import java.time.Instant;
import java.util.ArrayList;
import java.util.HashSet;
import java.util.List;
import java.util.Set;
import java.util.UUID;

/**
 * Manages research group lifecycle, membership, and role assignments.
 */
@Service
public class ResearchGroupService {

	private final ResearchGroupRepository researchGroupRepository;
	private final UserService userService;
	private final ObjectProvider<CurrentUserProvider> currentUserProviderProvider;
	private final UserRepository userRepository;
	private final AccessManagementService accessManagementService;

	private final ThesisRepository thesisRepository;
	private final OpenWorkService openWorkService;

	/**
	 * Injects the research group repository, user service, access management, and current user provider.
	 *
	 * @param researchGroupRepository     the research group repository
	 * @param userService                 the user service
	 * @param currentUserProviderProvider the current user provider
	 * @param userRepository              the user repository
	 * @param accessManagementService     the access management service
	 * @param thesisRepository            the thesis repository
	 * @param openWorkService             the service that lists and hands over open topics and theses
	 */
	@Autowired
	public ResearchGroupService(ResearchGroupRepository researchGroupRepository,
								UserService userService, ObjectProvider<CurrentUserProvider> currentUserProviderProvider,
								UserRepository userRepository, AccessManagementService accessManagementService, ThesisRepository thesisRepository,
								OpenWorkService openWorkService) {
		this.researchGroupRepository = researchGroupRepository;
		this.userService = userService;
		this.currentUserProviderProvider = currentUserProviderProvider;
		this.userRepository = userRepository;
		this.accessManagementService = accessManagementService;
		this.thesisRepository = thesisRepository;
		this.openWorkService = openWorkService;
	}

	private CurrentUserProvider currentUserProvider() {
		return currentUserProviderProvider.getObject();
	}

	/**
	 * Returns a paginated and filtered list of research groups visible to the current user.
	 *
	 * @param heads           the head usernames to filter by
	 * @param campuses        the campuses to filter by
	 * @param includeArchived whether to include archived research groups
	 * @param searchQuery     the search query to filter results
	 * @param page            the page number for pagination
	 * @param limit           the number of items per page
	 * @param sortBy          the field to sort by
	 * @param sortOrder       the sort direction (asc or desc)
	 * @return the paginated list of research groups
	 */
	public Page<ResearchGroup> getAll(
			String[] heads,
			String[] campuses,
			boolean includeArchived,
			String searchQuery,
			int page,
			int limit,
			String sortBy,
			String sortOrder
	) {
		if (!currentUserProvider().canSeeAllResearchGroups()) {
			return new PageImpl<>(List.of(currentUserProvider().getResearchGroupOrThrow()),
					PageRequest.of(0, 1),
					1);
		}
		Sort.Order order = new Sort.Order(
				sortOrder.equals("asc") ? Sort.Direction.ASC : Sort.Direction.DESC,
				HibernateHelper.getColumnName(ResearchGroup.class, sortBy)
		);

		String searchQueryFilter = normalizeSearchQuery(searchQuery);
		String[] headsFilter = heads == null || heads.length == 0 ? null : heads;
		String[] campusesFilter = campuses == null || campuses.length == 0 ? null : campuses;

		Pageable pageable = limit == -1
				? PageRequest.of(0, Integer.MAX_VALUE, Sort.by(order))
				: PageRequest.of(page, limit, Sort.by(order));

		return researchGroupRepository.searchResearchGroup(
				headsFilter,
				campusesFilter,
				includeArchived,
				searchQueryFilter,
				pageable
		);
	}

	/**
	 * Returns all non-archived research groups matching the search query without access restrictions.
	 *
	 * @param searchQuery the search query to filter results
	 * @return the page of matching research groups
	 */
	public Page<ResearchGroup> getAllLight(String searchQuery) {
		String searchQueryFilter = normalizeSearchQuery(searchQuery);

		Sort.Order order = new Sort.Order(Sort.Direction.ASC, HibernateHelper.getColumnName(ResearchGroup.class, "name"));

		return researchGroupRepository.searchResearchGroup(
				null,
				null,
				false,
				searchQueryFilter,
				PageRequest.of(0, Integer.MAX_VALUE, Sort.by(order))
		);
	}

	/**
	 * Returns the active research groups accessible to the current user, including groups via active theses.
	 *
	 * @return the list of active research groups for the current user
	 */
	public List<ResearchGroup> getActiveResearchGroupsForUser() {

		User currentUser = currentUserProviderProvider.getObject().getUser();

		if (currentUser == null) {
			throw new AccessDeniedException("User is not authenticated.");
		}

		// Return all groups if the person is admin
		if (currentUser.hasAnyGroup("admin")) {
			Sort.Order order = new Sort.Order(Sort.Direction.ASC, HibernateHelper.getColumnName(ResearchGroup.class, "name"));

			Page<ResearchGroup> allResearchGroups = researchGroupRepository.searchResearchGroup(
					null,
					null,
					false,
					"",
					PageRequest.of(0, Integer.MAX_VALUE, Sort.by(order))
			);

			return allResearchGroups.stream().toList();
		}

		Set<ResearchGroup> result = new HashSet<>();
		if (currentUser.getResearchGroup() != null) {
			result.add(currentUser.getResearchGroup());
		}

		List<ResearchGroup> viaTheses = thesisRepository.findActiveStudentThesisResearchGroups(currentUser.getId());
		result.addAll(viaTheses);

		return new ArrayList<>(result);
	}

	/**
	 * Finds a research group by its ID with access control enforcement.
	 *
	 * @param researchGroupId the unique identifier of the research group
	 * @return the found research group
	 */
	public ResearchGroup findById(UUID researchGroupId) {
		return findById(researchGroupId, false);
	}

	/**
	 * Finds a research group by its abbreviation.
	 *
	 * @param abbreviation the abbreviation of the research group
	 * @return the found research group
	 */
	public ResearchGroup findByAbbreviation(String abbreviation) {
		return researchGroupRepository.findByAbbreviation(abbreviation);
	}

	/**
	 * Finds a research group by its ID, optionally bypassing access control checks.
	 *
	 * @param researchGroupId  the unique identifier of the research group
	 * @param noAuthentication whether to skip access control checks
	 * @return the found research group
	 */
	public ResearchGroup findById(UUID researchGroupId, boolean noAuthentication) {
		ResearchGroup researchGroup = researchGroupRepository.findById(researchGroupId)
				.orElseThrow(() -> new ResourceNotFoundException(
						String.format("Research Group with id %s not found.", researchGroupId)));
		if (!noAuthentication) {
			currentUserProvider().assertCanAccessResearchGroup(researchGroup);
		}
		return researchGroup;
	}

	/**
	 * Creates a research group with the given user as head. A taken name or abbreviation is refused before anything is
	 * written. The head's roles are granted next, which can be repeated without harm, and the head is linked to the
	 * group last.
	 *
	 * @param headUsername the university ID of the head
	 * @param name the name
	 * @param abbreviation the abbreviation
	 * @param description the description
	 * @param websiteUrl the website URL
	 * @param campus the campus
	 * @param school the school
	 * @param department the department
	 * @return the created research group
	 */
	public ResearchGroup createResearchGroup(
			String headUsername,
			String name,
			String abbreviation,
			String description,
			String websiteUrl,
			String campus,
			School school,
			Department department
	) {
		//Get the User by universityId else create the user
		User head = userService.findOrCreateByUniversityId(headUsername);
		if (head.getResearchGroup() != null) {
			throw new AccessDeniedException("User is already assigned to a research group.");
		}

		// Checked before the head's roles change: a refused creation must leave the user's permissions as they were.
		if (researchGroupRepository.existsByName(name)) {
			throw new ResourceAlreadyExistsException("A research group with this name already exists.");
		}
		if (abbreviation != null && researchGroupRepository.findByAbbreviation(abbreviation) != null) {
			throw new ResourceAlreadyExistsException("A research group with this abbreviation already exists.");
		}

		accessManagementService.assignSupervisorRole(head);
		accessManagementService.assignGroupAdminRole(head);

		ResearchGroup researchGroup = new ResearchGroup();
		researchGroup.setHead(head);
		researchGroup.setName(name);
		researchGroup.setAbbreviation(abbreviation);
		researchGroup.setDescription(description);
		researchGroup.setWebsiteUrl(websiteUrl);
		researchGroup.setCampus(campus);
		researchGroup.setSchool(school);
		researchGroup.setDepartment(department);
		researchGroup.setCreatedAt(Instant.now());
		researchGroup.setUpdatedAt(Instant.now());
		researchGroup.setCreatedBy(currentUserProvider().getUser());
		researchGroup.setUpdatedBy(currentUserProvider().getUser());
		researchGroup.setArchived(false);

		ResearchGroup savedResearchGroup = researchGroupRepository.save(researchGroup);

		head.setResearchGroup(savedResearchGroup);
		userRepository.save(head);

		return savedResearchGroup;
	}

	/**
	 * Normalises a free-text search query before binding it into the repository's
	 * native ILIKE query. Returns null for blank input so the SQL short-circuits;
	 * otherwise lower-cases and escapes the LIKE wildcards `\`, `%`, `_` so
	 * user-supplied characters can never act as patterns. The native query uses
	 * the default `\` escape so no `ESCAPE` clause is needed.
	 */
	static String normalizeSearchQuery(String searchQuery) {
		if (searchQuery == null || searchQuery.isBlank()) {
			return null;
		}
		return searchQuery
				.toLowerCase()
				.replace("\\", "\\\\")
				.replace("%", "\\%")
				.replace("_", "\\_");
	}

	/**
	 * Updates the mutable attributes of a research group and re-assigns its head.
	 *
	 * @param researchGroup the research group to update
	 * @param headUsername the university ID of the new head
	 * @param name the new name
	 * @param abbreviation the new abbreviation
	 * @param description the new description
	 * @param websiteUrl the new website URL
	 * @param campus the new campus
	 * @param school the school the group belongs to, may be {@code null}
	 * @param department the department of that school, may be {@code null}
	 * @param successors who takes over the open work of the previous head if the head changes, may be {@code null}
	 * @return the updated research group
	 */
	public ResearchGroup updateResearchGroup(
			ResearchGroup researchGroup,
			String headUsername,
			String name,
			String abbreviation,
			String description,
			String websiteUrl,
			String campus,
			School school,
			Department department,
			WorkSuccessorsPayload successors
	) {
		if (researchGroup.isArchived()) {
			throw new AccessDeniedException("Cannot update an archived research group.");
		}
		//If user has group-admin rights he still needs to be part of the specific research group
		currentUserProvider().assertIsAdminOfResearchGroup(researchGroup);

		// Checked before anything is written: a refused change must not hand over work or change roles
		if (researchGroupRepository.existsByNameAndIdNot(name, researchGroup.getId())) {
			throw new ResourceAlreadyExistsException("A research group with this name already exists.");
		}
		if (researchGroupRepository.existsByAbbreviationAndIdNot(abbreviation, researchGroup.getId())) {
			throw new ResourceAlreadyExistsException("A research group with this abbreviation already exists.");
		}

		User oldHead = researchGroup.getHead();
		//When headUsername is not provided, keep the existing head unchanged. Admin
		//edit forms omit it when the user did not touch the head autocomplete, so
		//they no longer need the current head's universityId to submit other fields.
		User head = headUsername == null || headUsername.isBlank()
				? oldHead
				: userService.findOrCreateByUniversityId(headUsername);

		//Update head only on change
		if (!oldHead.getId().equals(head.getId())) {
			if (head.getResearchGroup() != null && !head.getResearchGroup().getId().equals(researchGroup.getId())) {
				throw new AccessDeniedException("User is already assigned to another research group.");
			}

			OpenWorkService.Handover handover = openWorkService.prepare(oldHead, researchGroup, successors, head);

			//Give new head supervisor as role and remove the role from the old head
			accessManagementService.assignSupervisorRole(head);
			accessManagementService.assignGroupAdminRole(head);

			//While the old head still has access, because it may be the old head who does this
			openWorkService.handOver(handover);

			//Remove ResearchGroup from old head and set it to the new head
			oldHead.setResearchGroup(null);
			researchGroup.setHead(head);
			accessManagementService.removeResearchGroupRoles(oldHead);
		}

		researchGroup.setName(name);
		researchGroup.setAbbreviation(abbreviation);
		researchGroup.setDescription(description);
		researchGroup.setWebsiteUrl(websiteUrl);
		researchGroup.setCampus(campus);
		researchGroup.setSchool(school);
		researchGroup.setDepartment(department);
		researchGroup.setUpdatedAt(Instant.now());
		researchGroup.setUpdatedBy(currentUserProvider().getUser());

		ResearchGroup savedResearchGroup = researchGroupRepository.save(researchGroup);

		head.setResearchGroup(savedResearchGroup);
		userRepository.save(oldHead);
		userRepository.save(head);

		return savedResearchGroup;
	}

	/**
	 * Returns a paginated list of members belonging to the specified research group.
	 *
	 * @param researchGroupId the unique identifier of the research group
	 * @param page            the page number for pagination
	 * @param limit           the number of items per page
	 * @param sortBy          the field to sort by
	 * @param sortOrder       the sort direction (asc or desc)
	 * @return the paginated list of research group members
	 */
	public Page<User> getAllResearchGroupMembers(UUID researchGroupId, Integer page, Integer limit, String sortBy, String sortOrder) {
		ResearchGroup researchGroup = findById(researchGroupId);
		currentUserProvider().assertCanAccessResearchGroup(researchGroup);

		Sort.Order order = new Sort.Order(sortOrder.equals("asc") ? Sort.Direction.ASC : Sort.Direction.DESC,
				HibernateHelper.validateSortField(User.class, sortBy));

		return userRepository
				.searchUsers(researchGroupId, null, null, PageRequest.of(page, limit, Sort.by(order)));
	}

	/**
	 * Archives the given research group, preventing further modifications to it.
	 *
	 * @param researchGroup the research group to archive
	 */
	public void archiveResearchGroup(ResearchGroup researchGroup) {
		currentUserProvider().assertCanAccessResearchGroup(researchGroup);
		researchGroup.setUpdatedAt(Instant.now());
		researchGroup.setUpdatedBy(currentUserProvider().getUser());
		researchGroup.setArchived(true);

		researchGroupRepository.save(researchGroup);
	}

	/**
	 * Assigns a user to a research group and grants them the advisor role.
	 *
	 * @param username        the username of the user to assign
	 * @param researchGroupId the unique identifier of the research group
	 * @return the assigned user
	 */
	public User assignUserToResearchGroup(String username, UUID researchGroupId) {

		ResearchGroup researchGroup = findById(researchGroupId);
		//If user has group-admin rights he still needs to be part of the specific research group
		currentUserProvider().assertCanAccessResearchGroup(researchGroup);

		User user = userService.findOrCreateByUniversityId(username);

		if (user.getResearchGroup() != null) {
			throw new AccessDeniedException("User is already assigned to a research group.");
		}

		if (researchGroup != null && researchGroup.isArchived()) {
			throw new AccessDeniedException("Cannot assign user to an archived research group.");
		}

		user.setResearchGroup(researchGroup);

		accessManagementService.assignAdvisorRole(user);

		userRepository.save(user);
		return user;
	}

	/**
	 * Lists the open topics and theses of the research group that a member examines or supervises. They stay assigned
	 * to the member after the removal from the group, unless somebody takes them over. Refused in the same cases as the removal itself, except for the head.
	 *
	 * @param userId          the unique identifier of the member
	 * @param researchGroupId the unique identifier of the research group
	 * @return the open topics and theses
	 */
	public MemberOpenWorkDto getOpenWorkOfMember(UUID userId, UUID researchGroupId) {
		findMember(userId, researchGroupId);

		return openWorkService.findOpenWork(userId, researchGroupId);
	}

	private User findMember(UUID userId, UUID researchGroupId) {
		User user = userService.findById(userId);

		ResearchGroup researchGroup = findById(researchGroupId);
		currentUserProvider().assertIsAdminOfResearchGroup(researchGroup);

		if (user.getResearchGroup() == null || !user.getResearchGroup().getId().equals(researchGroupId)) {
			throw new AccessDeniedException("User is not assigned to this research group.");
		}

		return user;
	}

	/**
	 * Removes a user from a research group and revokes their research group roles. Their open topics and theses are handed
	 * over first, so that a failed removal can simply be repeated.
	 *
	 * @param userId          the unique identifier of the user to remove
	 * @param researchGroupId the unique identifier of the research group
	 * @param successors      who takes over the open topics and theses, may be {@code null}
	 * @return the removed user
	 */
	public User removeUserFromResearchGroup(UUID userId, UUID researchGroupId, WorkSuccessorsPayload successors) {
		User user = findMember(userId, researchGroupId);

		if (user.getResearchGroup().isArchived()) {
			throw new AccessDeniedException("Cannot remove user from an archived research group.");
		}
		if (user.getResearchGroup().getHead() == user) {
			throw new AccessDeniedException("Cannot remove the head of the research group.");
		}

		openWorkService.handOver(openWorkService.prepare(user, user.getResearchGroup(), successors, null));

		accessManagementService.removeResearchGroupRoles(user);
		user.setResearchGroup(null);

		userRepository.save(user);

		return user;
	}

	/**
	 * Updates the role of a research group member to the specified advisor or supervisor role.
	 *
	 * @param researchGroupId the unique identifier of the research group
	 * @param userId          the unique identifier of the member
	 * @param role            the new role to assign (advisor or supervisor)
	 * @return the updated user
	 */
	public User updateResearchGroupMemberRole(
			UUID researchGroupId,
			UUID userId,
			String role
	) {
		User user = userService.findById(userId);
		ResearchGroup researchGroup = findById(researchGroupId);
		currentUserProvider().assertCanAccessResearchGroup(researchGroup);

		if (!user.getResearchGroup().getId().equals(researchGroup.getId())) {
			throw new AccessDeniedException("User is not assigned to this research group.");
		}

		if (user.getResearchGroup().isArchived()) {
			throw new AccessDeniedException("Cannot update role of a user in an archived research group.");
		}

		if ("advisor".equalsIgnoreCase(role)) {
			accessManagementService.assignAdvisorRole(user);
		} else if ("supervisor".equalsIgnoreCase(role)) {
			accessManagementService.assignSupervisorRole(user);
		} else {
			throw new IllegalArgumentException("Invalid role: " + role);
		}

		userRepository.save(user);

		return user;
	}

	/**
	 * Toggles the group-admin role for the specified user in the research group.
	 *
	 * @param researchGroupId the unique identifier of the research group
	 * @param userId          the unique identifier of the user
	 * @return the updated user
	 */
	public User changeResearchGroupAdminRole(UUID researchGroupId, UUID userId) {
		User user = userService.findById(userId);

		ResearchGroup researchGroup = findById(researchGroupId);
		//If the user has group-admin rights he still needs to be part of the specific research group
		currentUserProvider().assertCanAccessResearchGroup(researchGroup);

		if (user.getResearchGroup() == null || !user.getResearchGroup().getId().equals(researchGroupId)) {
			throw new AccessDeniedException("User is not a member of this research group.");
		}

		if (user.hasAnyGroup("group-admin")) {
			accessManagementService.removeGroupAdminRole(user);
		} else {
			accessManagementService.assignGroupAdminRole(user);
		}

		return user;
	}
}
