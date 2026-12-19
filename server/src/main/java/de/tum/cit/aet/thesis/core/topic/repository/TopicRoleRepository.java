package de.tum.cit.aet.thesis.core.topic.repository;

import de.tum.cit.aet.thesis.core.topic.entity.TopicRole;
import de.tum.cit.aet.thesis.core.topic.entity.key.TopicRoleId;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;
import org.springframework.stereotype.Repository;
import org.springframework.transaction.annotation.Transactional;

import java.util.UUID;


@Repository
public interface TopicRoleRepository extends JpaRepository<TopicRole, TopicRoleId> {
	@Modifying
	@Transactional
	@Query("DELETE FROM TopicRole tr WHERE tr.id.userId = :userId")
	void deleteAllByIdUserId(UUID userId);
}
