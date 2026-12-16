package de.tum.cit.aet.thesis.core.application.repository;

import de.tum.cit.aet.thesis.core.application.constants.ApplicationState;
import de.tum.cit.aet.thesis.core.application.entity.Application;
import de.tum.cit.aet.thesis.core.topic.entity.Topic;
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
import java.util.Set;
import java.util.UUID;

@Repository
public interface ApplicationRepository extends JpaRepository<Application, UUID> {
	@Query("""
			SELECT DISTINCT a FROM Application a WHERE
			(:userId IS NULL OR a.user.id = :userId) AND
			(:researchGroupId IS NULL OR a.researchGroup.id = :researchGroupId) AND
			(:states IS NULL OR a.state IN :states OR (:previousIds IS NOT NULL AND a.id IN :previousIds)) AND
			(:reviewerId IS NULL OR NOT EXISTS (
				SELECT ar FROM ApplicationReviewer ar
				WHERE a.id = ar.application.id
				AND ar.user.id = :reviewerId
				AND ar.reason = 'NOT_INTERESTED'
			) OR (:previousIds IS NOT NULL AND a.id IN :previousIds)) AND
			(:includeSuggestedTopics = true OR a.topic IS NOT NULL) AND
			(:topics IS NULL OR a.topic.id IN :topics OR (:includeSuggestedTopics = true AND a.topic IS NULL)) AND
			(:types IS NULL OR a.thesisType IN :types) AND
			(:searchQuery IS NULL OR (
				LOWER(a.user.firstName) || ' ' || LOWER(a.user.lastName) LIKE %:searchQuery% OR
				LOWER(a.user.email) LIKE %:searchQuery% OR
				LOWER(a.user.matriculationNumber) LIKE %:searchQuery% OR
				LOWER(a.user.universityId) LIKE %:searchQuery%
			))
			""")
	Page<Application> searchApplications(
			@Param("researchGroupId") UUID researchGroupId,
			@Param("userId") UUID userId,
			@Param("reviewerId") UUID reviewerId,
			@Param("searchQuery") String searchQuery,
			@Param("states") Set<ApplicationState> states,
			@Param("previousIds") Set<UUID> previousIds,
			@Param("topics") Set<UUID> topics,
			@Param("types") Set<String> types,
			@Param("includeSuggestedTopics") boolean includeSuggestedTopics,
			Pageable page
	);

	@Query
			("SELECT a FROM Application a WHERE a.state = 'NOT_ASSESSED' AND a.topic IS NULL AND a.researchGroup.id = :researchGroupID")
	List<Application> findNotReviewedSuggestedByResearchGroup(@Param("researchGroupID") UUID researchGroupID);

	@Query("""
			SELECT COUNT(DISTINCT a) FROM Application a
			LEFT JOIN Topic t ON (a.topic.id = t.id)
			LEFT JOIN TopicRole r ON (t.id = r.topic.id)
			WHERE (a.researchGroup.id IS NULL OR a.researchGroup.id = :researchGroupId) AND
					(t.researchGroup.id IS NULL OR t.researchGroup.id = :researchGroupId) AND
					(a.topic IS NULL OR :userId IS NULL OR r.user.id = :userId) AND
					a.state = 'NOT_ASSESSED' AND
					(:userId IS NULL OR NOT EXISTS(
						SELECT ar FROM ApplicationReviewer ar
						WHERE ar.application.id = a.id AND ar.user.id = :userId
					))
			""")
	long countUnreviewedApplications(@Param("userId") UUID userId,
									@Param("researchGroupId") UUID researchGroupId);

	@Query("""
			SELECT EXISTS (
				SELECT a FROM Application a
				WHERE a.user.id = :userId AND a.state = 'NOT_ASSESSED' AND
					(
						(a.topic IS NULL AND :topicId IS NULL) OR
						(a.topic IS NOT NULL AND a.topic.id = :topicId)
					)
			)
			""")
	boolean existsPendingApplication(
			@Param("userId") UUID userId,
			@Param("topicId") UUID topicId
	);

	/**
	 * Counts the applications of one user in one research group, grouped by state. Applications with and
	 * without a topic both count.
	 *
	 * @param userId the user who submitted the applications
	 * @param researchGroupId the research group the applications belong to
	 * @return one row per state that occurs, each holding the {@link ApplicationState} and the count as {@link Long}
	 */
	@Query("""
			SELECT a.state, COUNT(a) FROM Application a
			WHERE a.user.id = :userId AND a.researchGroup.id = :researchGroupId
			GROUP BY a.state
			""")
	List<Object[]> countByUserAndResearchGroupGroupedByState(
			@Param("userId") UUID userId,
			@Param("researchGroupId") UUID researchGroupId
	);

	/**
	 * Counts the open applications (not assessed or interviewing) of a user in a research group, with or
	 * without topic.
	 *
	 * @param userId the applicant
	 * @param researchGroupId the research group
	 * @return the number of open applications
	 */
	@Query("""
			SELECT COUNT(a) FROM Application a
			WHERE a.user.id = :userId AND a.researchGroup.id = :researchGroupId
				AND a.state IN ('NOT_ASSESSED', 'INTERVIEWING')
			""")
	long countOpenApplications(@Param("userId") UUID userId, @Param("researchGroupId") UUID researchGroupId);

	@Query("SELECT a.id FROM Application a WHERE a.state = 'REJECTED' AND a.reviewedAt < :cutoffDate")
	List<UUID> findExpiredRejectedApplicationIds(@Param("cutoffDate") Instant cutoffDate);

	@Modifying
	@Transactional
	@Query("DELETE FROM Application a WHERE a.id = :id")
	void deleteApplicationById(@Param("id") UUID id);

	List<Application> findAllByTopic(Topic topic);

	List<Application> findAllByUser(User user);

	@Query("""
			SELECT DISTINCT a FROM Application a
			LEFT JOIN FETCH a.reviewers r
			LEFT JOIN FETCH r.user
			WHERE a.user.id = :userId
			""")
	List<Application> findAllByUserIdWithReviewers(@Param("userId") UUID userId);

	List<Application> findAllByUserId(UUID userId);

	@Modifying
	@Transactional
	@Query("DELETE FROM Application a WHERE a.user.id = :userId")
	void deleteAllByUserId(@Param("userId") UUID userId);

	@Query("SELECT DISTINCT a.researchGroup.id FROM Application a WHERE a.digestPendingSince IS NOT NULL")
	List<UUID> findResearchGroupIdsWithDigestPending();

	/**
	 * Returns the applications of a research group that wait for its application digest, oldest first, with their
	 * topic (and its roles) loaded, so the digest can be composed outside a request.
	 *
	 * @param researchGroupId the research group
	 * @return the waiting applications
	 */
	@Query("""
			SELECT a FROM Application a
			LEFT JOIN FETCH a.topic
			WHERE a.researchGroup.id = :researchGroupId AND a.digestPendingSince IS NOT NULL
			ORDER BY a.createdAt ASC, a.id ASC
			""")
	List<Application> findDigestPendingByResearchGroupId(@Param("researchGroupId") UUID researchGroupId);

	/**
	 * Marks applications as sent in a digest. Native, because the mapped column is not updatable through the entity.
	 *
	 * @param applicationIds the applications that were sent
	 * @return the number of applications that were still waiting
	 */
	@Modifying
	@Transactional
	@Query(value = "UPDATE applications SET digest_pending_since = NULL "
			+ "WHERE application_id IN (:applicationIds) AND digest_pending_since IS NOT NULL", nativeQuery = true)
	int clearDigestPending(@Param("applicationIds") Collection<UUID> applicationIds);
}
