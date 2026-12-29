package de.tum.cit.aet.thesis.interview.repository;

import de.tum.cit.aet.thesis.interview.entity.InterviewProcess;
import de.tum.cit.aet.thesis.interview.entity.InterviewSlot;
import de.tum.cit.aet.thesis.interview.entity.Interviewee;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import org.springframework.stereotype.Repository;
import org.springframework.transaction.annotation.Transactional;

import java.util.List;
import java.util.UUID;

@Repository
public interface InterviewProcessRepository extends JpaRepository<InterviewProcess, UUID> {
	@Query("SELECT CASE WHEN COUNT(ip) > 0 THEN true ELSE false END " +
			"FROM InterviewProcess ip " +
			"WHERE ip.topic.id = :topicId")
	boolean existsByTopicId(@Param("topicId") UUID topicId);

	@Query("SELECT ip FROM InterviewProcess ip " +
			"WHERE ip.topic.id = :topicId")
	InterviewProcess findByTopicId(@Param("topicId") UUID topicId);

	@Query("SELECT DISTINCT ip FROM InterviewProcess ip " +
			"JOIN ip.topic t " +
			"WHERE (:searchQuery IS NULL OR LOWER(t.title) LIKE :searchQuery) " +
			"AND ( :userId IS NULL " +
			"      OR ( :excludeSupervised = true " +
			"           AND EXISTS (SELECT 1 FROM TopicRole r " +
			"           WHERE r.topic = t AND r.id.userId = :userId AND r.id.role = 'SUPERVISOR')) " +
			"      OR ( :excludeSupervised = false " +
			"           AND EXISTS (SELECT 1 FROM TopicRole r " +
			"           WHERE r.topic = t AND r.id.userId = :userId " +
			"           AND (r.id.role = 'SUPERVISOR' OR r.id.role = 'EXAMINER')) )" +
			"    )")
	Page<InterviewProcess> searchMyInterviewProcesses(
			@Param("userId") UUID userId,
			@Param("searchQuery") String searchQuery,
			@Param("excludeSupervised") boolean excludeSupervised,
			Pageable pageable);

	@Query("""
		SELECT DISTINCT s
		FROM InterviewSlot s
		JOIN s.interviewProcess ip
		JOIN ip.topic t
		WHERE EXISTS (
			SELECT 1
			FROM TopicRole r
			WHERE r.topic = t
			AND r.id.userId = :userId
			AND (r.id.role = 'SUPERVISOR' OR r.id.role = 'EXAMINER')
		)
	""")
	List<InterviewSlot> findAllMyInterviewSlots(@Param("userId") UUID userId);

	/**
	 * Books a slot unless somebody else was faster or the interviewee has another slot already.
	 *
	 * @param slotId the ID of the slot
	 * @param interviewee the interviewee who gets the slot
	 * @return 1 if the slot was booked, otherwise 0
	 */
	@Modifying
	@Transactional
	@Query("""
		UPDATE InterviewSlot s SET s.interviewee = :interviewee
		WHERE s.id = :slotId
		AND s.interviewee IS NULL
		AND NOT EXISTS (SELECT 1 FROM InterviewSlot other WHERE other.interviewee = :interviewee)
	""")
	int bookSlotIfFree(@Param("slotId") UUID slotId, @Param("interviewee") Interviewee interviewee);
}
