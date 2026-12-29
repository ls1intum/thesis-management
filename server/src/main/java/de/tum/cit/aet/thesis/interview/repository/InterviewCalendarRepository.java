package de.tum.cit.aet.thesis.interview.repository;

import de.tum.cit.aet.thesis.interview.entity.InterviewCalendar;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import org.springframework.stereotype.Repository;
import org.springframework.transaction.annotation.Transactional;

import java.util.Optional;
import java.util.UUID;

@Repository
public interface InterviewCalendarRepository extends JpaRepository<InterviewCalendar, UUID> {
	Optional<InterviewCalendar> findByToken(String token);

	/** Keeps the existing token, also if two requests arrive at the same time. */
	@Modifying
	@Transactional
	@Query(value = "INSERT INTO interview_calendars (user_id, token, created_at) VALUES (:userId, :token, NOW()) "
			+ "ON CONFLICT (user_id) DO NOTHING", nativeQuery = true)
	void createIfMissing(@Param("userId") UUID userId, @Param("token") String token);

	@Modifying
	@Transactional
	@Query(value = "INSERT INTO interview_calendars (user_id, token, created_at) VALUES (:userId, :token, NOW()) "
			+ "ON CONFLICT (user_id) DO UPDATE SET token = EXCLUDED.token, created_at = EXCLUDED.created_at", nativeQuery = true)
	void replace(@Param("userId") UUID userId, @Param("token") String token);

	@Modifying
	@Transactional
	@Query("DELETE FROM InterviewCalendar c WHERE c.userId = :userId")
	void deleteByUserId(@Param("userId") UUID userId);
}
