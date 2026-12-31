package de.tum.cit.aet.thesis.core.topic.repository;

import de.tum.cit.aet.thesis.core.group.dto.OpenWorkItemDto;
import de.tum.cit.aet.thesis.core.topic.entity.Topic;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import org.springframework.stereotype.Repository;
import org.springframework.transaction.annotation.Transactional;

import java.time.Instant;
import java.util.List;
import java.util.Set;
import java.util.UUID;

@Repository
public interface TopicRepository extends JpaRepository<Topic, UUID> {
	@Query(value = """
			SELECT t.* FROM topics t WHERE ( :researchGroupIds IS NULL OR t.research_group_id IN (:researchGroupIds)) AND
					(:searchQuery IS NULL OR t.title ILIKE CONCAT('%', :searchQuery, '%')) AND
					(t.thesis_types IS NULL OR CAST(:types AS TEXT[]) IS NULL OR t.thesis_types && CAST(:types AS TEXT[])) AND
					(:supervisorName IS NULL OR EXISTS (
						SELECT 1 FROM topic_roles tr
						JOIN users u ON u.user_id = tr.user_id
						WHERE tr.topic_id = t.topic_id
							AND tr.role = 'SUPERVISOR'
							AND LOWER(TRIM(COALESCE(u.first_name, '') || ' ' || COALESCE(u.last_name, ''))) = LOWER(TRIM(:supervisorName))
					)) AND
					(
						CAST(:states AS TEXT[]) IS NULL
						OR (
							('CLOSED'  = ANY(CAST(:states AS TEXT[])) AND t.closed_at IS NOT NULL)
						OR ('DRAFT'   = ANY(CAST(:states AS TEXT[])) AND t.closed_at IS NULL AND t.published_at IS NULL)
						OR ('OPEN'    = ANY(CAST(:states AS TEXT[])) AND t.closed_at IS NULL AND t.published_at IS NOT NULL
							AND (t.application_deadline IS NULL OR t.application_deadline >= :earliestOpenDeadline)
							AND NOT (t.applications_paused_at IS NOT NULL
								AND (t.applications_resume_at IS NULL OR t.applications_resume_at > NOW())))
						OR ('PAUSED'  = ANY(CAST(:states AS TEXT[])) AND t.closed_at IS NULL AND t.published_at IS NOT NULL
							AND (t.application_deadline IS NULL OR t.application_deadline >= :earliestOpenDeadline)
							AND t.applications_paused_at IS NOT NULL
							AND (t.applications_resume_at IS NULL OR t.applications_resume_at > NOW()))
						OR ('EXPIRED' = ANY(CAST(:states AS TEXT[])) AND t.closed_at IS NULL AND t.published_at IS NOT NULL
							AND t.application_deadline IS NOT NULL AND t.application_deadline < :earliestOpenDeadline)
						)
					)
			""", nativeQuery = true)
	Page<Topic> searchTopics(
			@Param("researchGroupIds") Set<UUID> researchGroupIds,
			@Param("types") String[] types,
			@Param("states") String[] states,
			@Param("searchQuery") String searchQuery,
			@Param("supervisorName") String supervisorName,
			@Param("earliestOpenDeadline") Instant earliestOpenDeadline,
			Pageable page
	);

	@Query("SELECT DISTINCT t FROM Topic t " +
			"WHERE (:searchQuery IS NULL OR LOWER(t.title) LIKE :searchQuery) " +
			"AND t.closedAt IS NULL " +
			"AND t.publishedAt IS NOT NULL " +
			"AND NOT EXISTS (SELECT 1 FROM ResearchGroupSettings s " +
			"      WHERE s.researchGroupId = t.researchGroup.id AND s.interviewsEnabled = FALSE) " +
			"AND (t.applicationDeadline IS NULL OR t.applicationDeadline >= :earliestOpenDeadline) " +
			"AND ( :userId IS NULL " +
			"      OR ( :excludeSupervised = true " +
			"           AND EXISTS (SELECT 1 FROM TopicRole r " +
			"           WHERE r.topic = t AND r.id.userId = :userId AND r.id.role = 'SUPERVISOR')) " +
			"      OR ( :excludeSupervised = false " +
			"           AND EXISTS (SELECT 1 FROM TopicRole r " +
			"           WHERE r.topic = t AND r.id.userId = :userId " +
			"           AND (r.id.role = 'SUPERVISOR' OR r.id.role = 'EXAMINER')) )" +
			"    )")
	Page<Topic> findOpenTopicsForUserByRoles(
			@Param("searchQuery") String searchQuery,
			@Param("userId") UUID userId,
			@Param("excludeSupervised") boolean excludeSupervised,
			@Param("earliestOpenDeadline") Instant earliestOpenDeadline,
			Pageable pageable
	);

	@Query("""
				SELECT COUNT(*)
				FROM Topic t
				WHERE t.closedAt IS NULL
				AND t.publishedAt IS NOT NULL
				AND (t.applicationDeadline IS NULL OR t.applicationDeadline >= :earliestOpenDeadline)
				AND (:researchGroupId IS NULL OR t.researchGroup.id = :researchGroupId)
			""")
	long countOpenTopics(
			@Param("researchGroupId") UUID researchGroupId,
			@Param("earliestOpenDeadline") Instant earliestOpenDeadline
	);

	@Query("""
			SELECT t FROM Topic t
			WHERE t.closedAt IS NULL AND t.publishedAt IS NOT NULL
			AND (:researchGroupId IS NULL OR t.researchGroup.id = :researchGroupId)
			""")
	List<Topic> findPublishedTopics(
			@Param("researchGroupId") UUID researchGroupId
	);

	/**
	 * Reads the topics of a research group that a user examines or supervises and that are not closed. Drafts, paused
	 * and expired topics are included, because somebody still has to take care of them.
	 *
	 * @param userId the ID of the examiner or supervisor
	 * @param researchGroupId the ID of the research group
	 * @return the topics, ordered by their creation
	 */
	@Query("""
			SELECT new de.tum.cit.aet.thesis.core.group.dto.OpenWorkItemDto(t.id, t.title)
			FROM Topic t
			WHERE t.researchGroup.id = :researchGroupId
			AND t.closedAt IS NULL
			AND EXISTS (
				SELECT 1 FROM TopicRole r
				WHERE r.topic = t AND r.id.userId = :userId AND r.id.role IN ('EXAMINER', 'SUPERVISOR')
			)
			ORDER BY t.createdAt, t.id
			""")
	List<OpenWorkItemDto> findOpenWork(@Param("userId") UUID userId, @Param("researchGroupId") UUID researchGroupId);

	/**
	 * Sets when applications for an open topic were paused and when they resume. Only these columns are written,
	 * so a close that happened after the topic was loaded is kept, and a closed topic is left unchanged.
	 *
	 * @param topicId the topic
	 * @param pausedAt when applications were paused, or null to resume them
	 * @param resumeAt when applications resume, or null
	 * @param updatedAt the time of the change
	 * @return 1 if the topic was updated, 0 if it is closed
	 */
	@Modifying
	@Transactional
	@Query("""
			UPDATE Topic t
			SET t.applicationsPausedAt = :pausedAt, t.applicationsResumeAt = :resumeAt, t.updatedAt = :updatedAt
			WHERE t.id = :topicId AND t.closedAt IS NULL
			""")
	int updateApplicationsPause(
			@Param("topicId") UUID topicId,
			@Param("pausedAt") Instant pausedAt,
			@Param("resumeAt") Instant resumeAt,
			@Param("updatedAt") Instant updatedAt
	);
}
