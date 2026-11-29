package de.tum.cit.aet.thesis.thesis.repository;

import de.tum.cit.aet.thesis.thesis.entity.ThesisFeedback;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import org.springframework.stereotype.Repository;
import org.springframework.transaction.annotation.Transactional;

import java.util.Collection;
import java.util.List;
import java.util.UUID;


@Repository
public interface ThesisFeedbackRepository extends JpaRepository<ThesisFeedback, UUID> {
	List<ThesisFeedback> findAllByThesisIdInOrderByRequestedAtAsc(List<UUID> thesisIds);

	/**
	 * Which of the given entries already have a follow-up, read from the database rather than from a
	 * thesis loaded before a (possibly minute-long) review started.
	 *
	 * @param ids candidate parent entries
	 * @return the ids among them that some entry already follows up
	 */
	@Query("SELECT f.followsUpId FROM ThesisFeedback f WHERE f.followsUpId IN :ids")
	List<UUID> findFollowedUpIds(@Param("ids") Collection<UUID> ids);

	/**
	 * Which of the given entries are completed right now. A scalar query on purpose: loading the
	 * entities would hand back instances the persistence context already holds — in the automatic
	 * flow, loaded before a minute-long review — with whatever completion state they had then.
	 *
	 * @param ids candidate parent entries
	 * @return the ids among them whose {@code completed_at} is set
	 */
	@Query("SELECT f.id FROM ThesisFeedback f WHERE f.id IN :ids AND f.completedAt IS NOT NULL")
	List<UUID> findCompletedIds(@Param("ids") Collection<UUID> ids);

	@Modifying
	@Transactional
	void deleteAllByThesisId(UUID thesisId);
}
