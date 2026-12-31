package de.tum.cit.aet.thesis.core.topic.repository;

import de.tum.cit.aet.thesis.core.topic.entity.TopicSubscription;
import de.tum.cit.aet.thesis.core.topic.entity.key.TopicSubscriptionId;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import org.springframework.stereotype.Repository;
import org.springframework.transaction.annotation.Transactional;

import java.time.Instant;
import java.util.Collection;
import java.util.List;
import java.util.UUID;

@Repository
public interface TopicSubscriptionRepository extends JpaRepository<TopicSubscription, TopicSubscriptionId> {
	@Query("""
			SELECT s FROM TopicSubscription s JOIN FETCH s.researchGroup g
			WHERE s.id.userId = :userId AND g.archived = FALSE
			ORDER BY g.name
			""")
	List<TopicSubscription> findActiveByUserId(@Param("userId") UUID userId);

	/** Users with a topic that was published since their last email. The topic may be closed or of another type. */
	@Query("""
			SELECT DISTINCT s.id.userId FROM TopicSubscription s JOIN Topic t ON t.researchGroup = s.researchGroup
			WHERE t.publishedAt > s.notifiedUntil AND t.publishedAt <= :until
			""")
	List<UUID> findUserIdsWithNewTopics(@Param("until") Instant until);

	/** An existing subscription only gets the thesis type, so its new topics are still sent. */
	@Modifying
	@Transactional
	@Query(value = "INSERT INTO topic_subscriptions (user_id, research_group_id, thesis_type, notified_until) "
			+ "VALUES (:userId, :researchGroupId, CAST(:thesisType AS TEXT), :now) "
			+ "ON CONFLICT (user_id, research_group_id) DO UPDATE SET thesis_type = EXCLUDED.thesis_type", nativeQuery = true)
	void subscribe(@Param("userId") UUID userId, @Param("researchGroupId") UUID researchGroupId,
			@Param("thesisType") String thesisType, @Param("now") Instant now);

	@Modifying
	@Transactional
	@Query("UPDATE TopicSubscription s SET s.notifiedUntil = :until WHERE s.id.userId = :userId AND s.notifiedUntil < :until")
	void markNotified(@Param("userId") UUID userId, @Param("until") Instant until);

	@Modifying
	@Transactional
	@Query("DELETE FROM TopicSubscription s WHERE s.id.userId = :userId AND s.id.researchGroupId = :researchGroupId")
	void unsubscribe(@Param("userId") UUID userId, @Param("researchGroupId") UUID researchGroupId);

	@Modifying
	@Transactional
	@Query("DELETE FROM TopicSubscription s WHERE s.id.userId = :userId AND s.id.researchGroupId NOT IN :researchGroupIds")
	void unsubscribeFromOthers(@Param("userId") UUID userId, @Param("researchGroupIds") Collection<UUID> researchGroupIds);

	@Modifying
	@Transactional
	@Query("DELETE FROM TopicSubscription s WHERE s.id.userId = :userId")
	void deleteByUserId(@Param("userId") UUID userId);
}
