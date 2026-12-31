package de.tum.cit.aet.thesis.core.topic.repository;

import de.tum.cit.aet.thesis.core.topic.entity.TopicRole;
import de.tum.cit.aet.thesis.core.topic.entity.key.TopicRoleId;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import org.springframework.stereotype.Repository;
import org.springframework.transaction.annotation.Transactional;

import java.util.List;
import java.util.UUID;


@Repository
public interface TopicRoleRepository extends JpaRepository<TopicRole, TopicRoleId> {
	@Modifying
	@Transactional
	@Query("DELETE FROM TopicRole tr WHERE tr.id.userId = :userId")
	void deleteAllByIdUserId(UUID userId);

	/**
	 * Reads the roles of an examiner or supervisor on the topics of a research group that are not closed.
	 *
	 * @param userId the ID of the examiner or supervisor
	 * @param researchGroupId the ID of the research group
	 * @return the roles with their topics, ordered by the creation of the topics
	 */
	@Query("""
			SELECT r FROM TopicRole r JOIN FETCH r.topic t
			WHERE r.id.userId = :userId AND r.id.role IN ('EXAMINER', 'SUPERVISOR')
			AND t.researchGroup.id = :researchGroupId
			AND t.closedAt IS NULL
			ORDER BY t.createdAt, t.id
			""")
	List<TopicRole> findOpenByUserAndResearchGroup(@Param("userId") UUID userId, @Param("researchGroupId") UUID researchGroupId);
}
