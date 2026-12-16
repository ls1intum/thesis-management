package de.tum.cit.aet.thesis.core.user.repository;

import de.tum.cit.aet.thesis.core.user.entity.User;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import org.springframework.stereotype.Repository;
import org.springframework.transaction.annotation.Transactional;

import java.time.Instant;
import java.util.Collection;
import java.util.List;
import java.util.Optional;
import java.util.Set;
import java.util.UUID;

@Repository
public interface UserRepository extends JpaRepository<User, UUID> {
	boolean existsByStudyProgramId(UUID studyProgramId);

	Optional<User> findByUniversityId(String universityId);

	List<User> findAllByUniversityIdIn(List<String> universityIds);

	@Query("SELECT u FROM User u LEFT JOIN FETCH u.researchGroup WHERE u.universityId = :universityId")
	Optional<User> findByUniversityIdWithResearchGroup(@Param("universityId") String universityId);

	@Query("""
			SELECT DISTINCT u
			FROM User u
			LEFT JOIN UserGroup g ON (u.id = g.id.userId)
			WHERE (:researchGroupId IS NULL
				OR NOT ('advisor' IN :groups
						OR 'supervisor' IN :groups)
				OR u.researchGroup.id = :researchGroupId)
			AND ((:groups IS NULL)
					OR ('student' IN :groups AND (g.id.group IN :groups OR g.id.group IS NULL))
					OR g.id.group IN :groups)
			AND (:searchQuery IS NULL
				OR LOWER(u.firstName) || ' ' || LOWER(u.lastName) LIKE %:searchQuery%
				OR LOWER(u.email) LIKE %:searchQuery%
				OR LOWER(u.matriculationNumber) LIKE %:searchQuery%
				OR LOWER(u.universityId) LIKE %:searchQuery%)
			""")
	Page<User> searchUsers(@Param("researchGroupId") UUID researchGroupId,
						@Param("searchQuery") String searchQuery, @Param("groups") Set<String> groups, Pageable page);

	@Query("SELECT DISTINCT u FROM User u LEFT JOIN UserGroup g ON (u.id = g.id.userId) WHERE g"
			+ ".id.group IN :roles AND (:researchGroupId IS NULL OR u.researchGroup.id = "
			+ ":researchGroupId)")
	List<User> getRoleMembers(@Param("roles") Set<String> roles,
							@Param("researchGroupId") UUID researchGroupId);

	/**
	 * Returns the members of a research group with any of the given roles, with their notification settings loaded,
	 * so emails can be filtered by them outside a request (scheduled jobs).
	 *
	 * @param roles the roles
	 * @param researchGroupId the research group
	 * @return the members
	 */
	@Query("""
			SELECT DISTINCT u FROM User u
			LEFT JOIN FETCH u.notificationSettings
			WHERE u.researchGroup.id = :researchGroupId
			AND EXISTS (SELECT g FROM UserGroup g WHERE g.id.userId = u.id AND g.id.group IN :roles)
			""")
	List<User> getRoleMembersWithNotificationSettings(@Param("roles") Set<String> roles,
							@Param("researchGroupId") UUID researchGroupId);

	// Explicit JPQL (rather than a derived `countByResearchGroup_Id` method
	// name) to make the property path unambiguous for Spring Data: User has
	// a `researchGroup` association, not a `researchGroupId` property.
	@Query("SELECT COUNT(u) FROM User u WHERE u.researchGroup.id = :researchGroupId")
	long countByResearchGroupId(@Param("researchGroupId") UUID researchGroupId);

	@Query("SELECT u.researchGroup.id, COUNT(u) FROM User u "
			+ "WHERE u.researchGroup.id IN :researchGroupIds "
			+ "GROUP BY u.researchGroup.id")
	List<Object[]> countMembersGroupedByResearchGroup(@Param("researchGroupIds") Set<UUID> researchGroupIds);

	@Query("""
				SELECT DISTINCT u FROM User u
				WHERE u.id IN (
					SELECT tr.user.id FROM ThesisRole tr
					JOIN tr.thesis t
					WHERE t.researchGroup.id = :researchGroupId
					AND t.state NOT IN ('FINISHED', 'DROPPED_OUT')
					AND tr.id.role = 'STUDENT'
				)
			""")
	List<User> findStudentsWithActiveThesesByResearchGroupId(@Param("researchGroupId") UUID researchGroupId);

	List<User> findAllByDeletionRequestedAtIsNotNull();

	List<User> findAllByDeletionScheduledForIsNotNull();

	/**
	 * Disables the given users by writing only the disabled column. A full-row save of users loaded earlier would
	 * also write back their other, possibly outdated, columns such as the avatar.
	 */
	@Modifying
	@Transactional
	@Query("UPDATE User u SET u.disabled = TRUE WHERE u.id IN :userIds")
	void disableAllById(@Param("userIds") Collection<UUID> userIds);

	@Modifying
	@Transactional
	@Query("UPDATE User u SET u.deletionScheduledFor = NULL WHERE u.id = :userId")
	void clearDeletionScheduledFor(@Param("userId") UUID userId);

	@Query("""
			SELECT DISTINCT u FROM User u
			JOIN UserGroup g ON u.id = g.id.userId AND g.id.group = 'student'
			WHERE u.disabled = FALSE
			AND COALESCE(u.lastLoginAt, u.joinedAt) < :cutoff
			AND COALESCE(u.updatedAt, u.joinedAt) < :cutoff
			AND NOT EXISTS (
				SELECT 1 FROM UserGroup ug2
				WHERE ug2.id.userId = u.id AND ug2.id.group IN ('admin', 'supervisor', 'advisor')
			)
			AND NOT EXISTS (
				SELECT 1 FROM ThesisRole tr
				JOIN tr.thesis t
				WHERE tr.user.id = u.id
				AND (
					t.createdAt >= :cutoff
					OR t.endDate >= :cutoff
					OR EXISTS (
						SELECT 1 FROM ThesisStateChange sc
						WHERE sc.thesis = t AND sc.changedAt >= :cutoff
					)
				)
			)
			AND NOT EXISTS (
				SELECT 1 FROM Application a
				WHERE a.user.id = u.id AND a.createdAt >= :cutoff
			)
			""")
	List<User> findInactiveStudentCandidates(@Param("cutoff") Instant cutoff);

	/**
	 * Checks whether a user appears in any publicly visible context: as a supervisor or examiner
	 * on a non-anonymized thesis, as a student on a finished PUBLIC thesis, as a role holder on an
	 * open topic, or as a research group head.
	 * Used to decide whether the avatar endpoint may serve the user's image without authentication.
	 */
	@Query("""
			SELECT CASE WHEN COUNT(*) > 0 THEN TRUE ELSE FALSE END FROM User u
			WHERE u.id = :userId AND (
				EXISTS (
					SELECT 1 FROM ThesisRole tr
					JOIN tr.thesis t
					WHERE tr.user.id = :userId
					AND tr.id.role <> de.tum.cit.aet.thesis.thesis.constants.ThesisRoleName.STUDENT
					AND t.anonymizedAt IS NULL
				)
				OR EXISTS (
					SELECT 1 FROM ThesisRole tr
					JOIN tr.thesis t
					WHERE tr.user.id = :userId
					AND t.visibility = de.tum.cit.aet.thesis.thesis.constants.ThesisVisibility.PUBLIC
					AND t.state = de.tum.cit.aet.thesis.thesis.constants.ThesisState.FINISHED
					AND t.anonymizedAt IS NULL
				)
				OR EXISTS (
					SELECT 1 FROM TopicRole topr
					JOIN topr.topic top
					WHERE topr.user.id = :userId
					AND top.closedAt IS NULL
					AND top.publishedAt IS NOT NULL
				)
				OR EXISTS (
					SELECT 1 FROM ResearchGroup rg
					WHERE rg.head.id = :userId
				)
			)
			""")
	boolean isUserPubliclyVisible(@Param("userId") UUID userId);
}
