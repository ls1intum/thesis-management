package de.tum.cit.aet.thesis.core.topic.repository;

import de.tum.cit.aet.thesis.core.topic.entity.Topic;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import org.springframework.stereotype.Repository;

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
							AND (t.application_deadline IS NULL OR t.application_deadline >= NOW())
							AND NOT (t.applications_paused_at IS NOT NULL
								AND (t.applications_resume_at IS NULL OR t.applications_resume_at > NOW())))
						OR ('PAUSED'  = ANY(CAST(:states AS TEXT[])) AND t.closed_at IS NULL AND t.published_at IS NOT NULL
							AND (t.application_deadline IS NULL OR t.application_deadline >= NOW())
							AND t.applications_paused_at IS NOT NULL
							AND (t.applications_resume_at IS NULL OR t.applications_resume_at > NOW()))
						OR ('EXPIRED' = ANY(CAST(:states AS TEXT[])) AND t.closed_at IS NULL AND t.published_at IS NOT NULL
							AND t.application_deadline IS NOT NULL AND t.application_deadline < NOW())
						)
					)
			""", nativeQuery = true)
	Page<Topic> searchTopics(
			@Param("researchGroupIds") Set<UUID> researchGroupIds,
			@Param("types") String[] types,
			@Param("states") String[] states,
			@Param("searchQuery") String searchQuery,
			@Param("supervisorName") String supervisorName,
			Pageable page
	);

	@Query("SELECT DISTINCT t FROM Topic t " +
			"WHERE (:searchQuery IS NULL OR LOWER(t.title) LIKE :searchQuery) " +
			"AND t.closedAt IS NULL " +
			"AND t.publishedAt IS NOT NULL " +
			"AND (t.applicationDeadline IS NULL OR t.applicationDeadline >= CURRENT_TIMESTAMP) " +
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
			Pageable pageable
	);

	@Query("""
				SELECT COUNT(*)
				FROM Topic t
				WHERE t.closedAt IS NULL
				AND t.publishedAt IS NOT NULL
				AND (t.applicationDeadline IS NULL OR t.applicationDeadline >= CURRENT_TIMESTAMP)
				AND (:researchGroupId IS NULL OR t.researchGroup.id = :researchGroupId)
			""")
	long countOpenTopics(@Param("researchGroupId") UUID researchGroupId);

	@Query("""
			SELECT t FROM Topic t
			WHERE t.closedAt IS NULL AND t.publishedAt IS NOT NULL
			AND (:researchGroupId IS NULL OR t.researchGroup.id = :researchGroupId)
			""")
	List<Topic> findPublishedTopics(
			@Param("researchGroupId") UUID researchGroupId
	);
}
