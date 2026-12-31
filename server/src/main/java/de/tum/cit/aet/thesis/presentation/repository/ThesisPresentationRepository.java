package de.tum.cit.aet.thesis.presentation.repository;

import de.tum.cit.aet.thesis.presentation.constants.ThesisPresentationState;
import de.tum.cit.aet.thesis.presentation.constants.ThesisPresentationVisibility;
import de.tum.cit.aet.thesis.presentation.entity.ThesisPresentation;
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
public interface ThesisPresentationRepository extends JpaRepository<ThesisPresentation, UUID> {
	@Query("""
			SELECT p FROM ThesisPresentation p WHERE
			p.scheduledAt >= :from AND p.scheduledAt < :until AND
			(:states IS NULL OR p.state IN :states) AND
			(:visibilities IS NULL OR p.visibility IN :visibilities)
			AND (:researchGroupId IS NULL OR p.thesis.researchGroup.id = :researchGroupId)
			AND NOT EXISTS (
				SELECT 1 FROM ResearchGroupSettings s
				WHERE s.researchGroupId = p.thesis.researchGroup.id AND s.presentationsEnabled = FALSE
			)
			""")
	Page<ThesisPresentation> findPresentationsBetween(
			@Param("from") Instant from,
			@Param("until") Instant until,
			@Param("states") Set<ThesisPresentationState> states,
			@Param("visibilities") Set<ThesisPresentationVisibility> visibilities,
			@Param("researchGroupId") UUID researchGroupId,
			Pageable page
	);

	@Query("""
	SELECT p FROM ThesisPresentation p
	WHERE (:visibilities IS NULL OR p.visibility IN :visibilities)
	AND (:researchGroupId IS NULL OR p.thesis.researchGroup.id = :researchGroupId)
	AND NOT EXISTS (
		SELECT 1 FROM ResearchGroupSettings s
		WHERE s.researchGroupId = p.thesis.researchGroup.id AND s.presentationsEnabled = FALSE
	)
""")
	List<ThesisPresentation> findAllPresentations(
			@Param("researchGroupId") UUID researchGroupId,
			@Param("visibilities") Set<ThesisPresentationVisibility> visibilities
	);

	/**
	 * Finds the drafted presentations whose supervisors are to be reminded now. A presentation is left out once the
	 * reminder was sent for its current date.
	 *
	 * @param after only presentations after this time
	 * @param before only presentations before this time
	 * @param createdBefore only presentations created at or before this time
	 * @param nextRun presentations before this time are found even if they were created later than that
	 * @return the IDs of the presentations, the earliest presentation first
	 */
	@Query("""
			SELECT p.id FROM ThesisPresentation p
			WHERE p.state = ThesisPresentationState.DRAFTED
			AND p.scheduledAt > :after AND p.scheduledAt < :before
			AND (p.createdAt <= :createdBefore OR p.scheduledAt < :nextRun)
			AND (p.draftReminderSentFor IS NULL OR p.draftReminderSentFor <> p.scheduledAt)
			AND p.thesis.state NOT IN (ThesisState.FINISHED, ThesisState.DROPPED_OUT)
			AND p.thesis.researchGroup.archived = FALSE
			AND NOT EXISTS (
				SELECT 1 FROM ResearchGroupSettings s
				WHERE s.researchGroupId = p.thesis.researchGroup.id AND s.presentationsEnabled = FALSE
			)
			ORDER BY p.scheduledAt
			""")
	List<UUID> findIdsForDraftReminder(
			@Param("after") Instant after,
			@Param("before") Instant before,
			@Param("createdBefore") Instant createdBefore,
			@Param("nextRun") Instant nextRun
	);

	/**
	 * Records that the reminder is sent for the given date, unless it already was or the presentation has been
	 * scheduled or moved in the meantime. Only the caller that gets 1 back may send it. The date has to be in the same
	 * period as in {@link #findIdsForDraftReminder}, because the draft may have been moved after it was selected.
	 *
	 * @param presentationId the ID of the presentation
	 * @param scheduledAt the date the reminder is about
	 * @param after only if the presentation is after this time
	 * @param before only if the presentation is before this time
	 * @return 1 if the reminder is to be sent, otherwise 0
	 */
	@Modifying
	@Transactional
	@Query("""
			UPDATE ThesisPresentation p SET p.draftReminderSentFor = p.scheduledAt
			WHERE p.id = :presentationId AND p.scheduledAt = :scheduledAt
			AND p.scheduledAt > :after AND p.scheduledAt < :before
			AND p.state = ThesisPresentationState.DRAFTED
			AND (p.draftReminderSentFor IS NULL OR p.draftReminderSentFor <> p.scheduledAt)
			""")
	int claimDraftReminder(
			@Param("presentationId") UUID presentationId,
			@Param("scheduledAt") Instant scheduledAt,
			@Param("after") Instant after,
			@Param("before") Instant before
	);

	/**
	 * Takes back {@link #claimDraftReminder} after the reminder could not be sent, so the next run tries again.
	 * A reminder for another date, which the draft was moved to in the meantime, is kept.
	 *
	 * @param presentationId the ID of the presentation
	 * @param scheduledAt the date the reminder was about
	 */
	@Modifying
	@Transactional
	@Query("""
			UPDATE ThesisPresentation p SET p.draftReminderSentFor = NULL
			WHERE p.id = :presentationId AND p.draftReminderSentFor = :scheduledAt
			""")
	void releaseDraftReminder(@Param("presentationId") UUID presentationId, @Param("scheduledAt") Instant scheduledAt);

	@Modifying
	@Transactional
	void deleteAllByThesisId(UUID thesisId);
}
