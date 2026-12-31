package de.tum.cit.aet.thesis.thesis.repository;

import de.tum.cit.aet.thesis.core.group.dto.OpenWorkItemDto;
import de.tum.cit.aet.thesis.core.group.entity.ResearchGroup;
import de.tum.cit.aet.thesis.thesis.constants.ThesisState;
import de.tum.cit.aet.thesis.thesis.constants.ThesisVisibility;
import de.tum.cit.aet.thesis.thesis.dto.ThesisStudentRow;
import de.tum.cit.aet.thesis.thesis.dto.ThesisTaskRow;
import de.tum.cit.aet.thesis.thesis.dto.ThesisTexts;
import de.tum.cit.aet.thesis.thesis.entity.Thesis;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import org.springframework.stereotype.Repository;

import java.util.Collection;
import java.util.List;
import java.util.Optional;
import java.util.Set;
import java.util.UUID;

@Repository
public interface ThesisRepository extends JpaRepository<Thesis, UUID> {
	/**
	 * Finds the thesis created from an application.
	 *
	 * @param applicationId the ID of the application
	 * @return the thesis, if one was created
	 */
	Optional<Thesis> findFirstByApplicationId(UUID applicationId);

	boolean existsByStudyProgramId(UUID studyProgramId);

	@Query("""
			SELECT DISTINCT t FROM Thesis t
			LEFT JOIN ThesisRole r ON t.id = r.thesis.id
			WHERE t.anonymizedAt IS NULL
			AND (
				:visibilities IS NULL
				OR (
					t.visibility IN :visibilities
					AND (:researchGroupIds IS NULL OR t.researchGroup.id IN :researchGroupIds)
				)
				OR (
					t.visibility = 'PRIVATE'
					AND EXISTS (
							SELECT 1
							FROM t.roles as tr
							WHERE tr.user.id = :userId
						)
				)
				OR (:userId IS NOT NULL AND r.user.id = :userId )
			)
			AND (:states IS NULL OR t.state IN :states)
			AND (:types IS NULL OR t.type IN :types)
			AND (:supervisorName IS NULL OR EXISTS (
				SELECT 1 FROM ThesisRole sr
				WHERE sr.thesis.id = t.id
					AND sr.id.role = de.tum.cit.aet.thesis.thesis.constants.ThesisRoleName.SUPERVISOR
					AND LOWER(TRIM(CONCAT(COALESCE(sr.user.firstName, ''), ' ', COALESCE(sr.user.lastName, '')))) = :supervisorName
			))
			AND (
				:searchQuery IS NULL OR (
					LOWER(t.title) LIKE %:searchQuery%
					OR LOWER(r.user.firstName || ' ' || r.user.lastName) LIKE %:searchQuery%
					OR LOWER(r.user.email) LIKE %:searchQuery%
					OR LOWER(r.user.matriculationNumber) LIKE %:searchQuery%
					OR LOWER(r.user.universityId) LIKE %:searchQuery%
				)
			)
			""")
	Page<Thesis> searchTheses(
			@Param("researchGroupIds") Set<UUID> researchGroupIds,
			@Param("userId") UUID userId,
			@Param("visibilities") Set<ThesisVisibility> visibilities,
			@Param("searchQuery") String searchQuery,
			@Param("states") Set<ThesisState> states,
			@Param("types") Set<String> types,
			@Param("supervisorName") String supervisorName,
			Pageable page
	);

	/**
	 * Reads what the dashboard needs about the unfinished theses of a user, one row per role the user holds on a thesis,
	 * in a single statement and without loading the theses as entities. Texts are cut to their first characters,
	 * which settles whether they are blank unless those characters are blank themselves and more text follows.
	 *
	 * @param userId the ID of the user
	 * @param researchGroupId the ID of the research group the theses must belong to, or {@code null} for any
	 * @return the rows, ordered by the creation of the theses
	 */
	@Query("""
			SELECT new de.tum.cit.aet.thesis.thesis.dto.ThesisTaskRow(
				t.id, t.title, t.state, t.startDate, t.endDate, r.id.role,
				SUBSTRING(t.abstractField, 1, """ + ThesisTaskRow.PREFIX_LENGTH + """
				), LENGTH(t.abstractField), SUBSTRING(t.info, 1, """ + ThesisTaskRow.PREFIX_LENGTH + """
				), LENGTH(t.info),
				(SELECT COUNT(p) FROM ThesisProposal p WHERE p.thesis.id = t.id),
				(SELECT COUNT(pr) FROM ThesisPresentation pr WHERE pr.thesis.id = t.id),
				(SELECT COUNT(pr) FROM ThesisPresentation pr WHERE pr.thesis.id = t.id AND pr.state = 'DRAFTED'),
				(SELECT s.scientificWritingGuideLink FROM ResearchGroupSettings s WHERE s.researchGroupId = t.researchGroup.id)
			)
			FROM Thesis t JOIN ThesisRole r ON r.thesis.id = t.id
			WHERE r.user.id = :userId
			AND (:researchGroupId IS NULL OR t.researchGroup.id = :researchGroupId)
			AND t.state != 'FINISHED' AND t.state != 'DROPPED_OUT'
			ORDER BY t.createdAt, t.id
			""")
	List<ThesisTaskRow> findActiveTaskRowsForUser(
			@Param("userId") UUID userId,
			@Param("researchGroupId") UUID researchGroupId
	);

	/**
	 * Reads the unfinished theses of a research group that a user examines or supervises, without the private ones that
	 * the reader has no role in.
	 *
	 * @param userId the ID of the examiner or supervisor
	 * @param researchGroupId the ID of the research group
	 * @param readerId the ID of the user who reads the list, or {@code null} for one who may see private theses
	 * @return the theses, ordered by their creation
	 */
	@Query("""
			SELECT new de.tum.cit.aet.thesis.core.group.dto.OpenWorkItemDto(t.id, t.title)
			FROM Thesis t
			WHERE t.researchGroup.id = :researchGroupId
			AND t.state NOT IN ('FINISHED', 'DROPPED_OUT')
			AND EXISTS (
				SELECT 1 FROM ThesisRole r
				WHERE r.thesis = t AND r.id.userId = :userId AND r.id.role IN ('EXAMINER', 'SUPERVISOR')
			)
			AND (
				:readerId IS NULL
				OR t.visibility != 'PRIVATE'
				OR EXISTS (SELECT 1 FROM ThesisRole own WHERE own.thesis = t AND own.id.userId = :readerId)
			)
			ORDER BY t.createdAt, t.id
			""")
	List<OpenWorkItemDto> findOpenWork(
			@Param("userId") UUID userId,
			@Param("researchGroupId") UUID researchGroupId,
			@Param("readerId") UUID readerId
	);

	/**
	 * Counts the unfinished theses of a research group that a user examines or supervises, including private ones.
	 *
	 * @param userId the ID of the examiner or supervisor
	 * @param researchGroupId the ID of the research group
	 * @return the number of theses
	 */
	@Query("""
			SELECT COUNT(t)
			FROM Thesis t
			WHERE t.researchGroup.id = :researchGroupId
			AND t.state NOT IN ('FINISHED', 'DROPPED_OUT')
			AND EXISTS (
				SELECT 1 FROM ThesisRole r
				WHERE r.thesis = t AND r.id.userId = :userId AND r.id.role IN ('EXAMINER', 'SUPERVISOR')
			)
			""")
	long countOpenWork(@Param("userId") UUID userId, @Param("researchGroupId") UUID researchGroupId);

	/**
	 * Reads the names of the students of several theses in one statement, without loading users or theses as entities.
	 *
	 * @param thesisIds the IDs of the theses
	 * @return one row per student, in the order of the students on their thesis
	 */
	@Query("""
			SELECT new de.tum.cit.aet.thesis.thesis.dto.ThesisStudentRow(r.thesis.id, u.firstName, u.lastName)
			FROM ThesisRole r JOIN r.user u
			WHERE r.thesis.id IN :thesisIds AND r.id.role = 'STUDENT'
			ORDER BY r.position, u.id
			""")
	List<ThesisStudentRow> findStudentNames(@Param("thesisIds") Collection<UUID> thesisIds);

	/**
	 * Reads the abstract and the additional information of a thesis together.
	 *
	 * @param thesisId the ID of the thesis
	 * @return both texts
	 */
	@Query("SELECT new de.tum.cit.aet.thesis.thesis.dto.ThesisTexts(t.abstractField, t.info) FROM Thesis t WHERE t.id = :thesisId")
	ThesisTexts findTextsById(@Param("thesisId") UUID thesisId);

	@Query("""
	SELECT DISTINCT t.researchGroup FROM Thesis t
	JOIN t.roles r
	WHERE r.id.userId = :userId
	AND r.id.role = 'STUDENT'
	AND t.state <> 'FINISHED'
""")
	List<ResearchGroup> findActiveStudentThesisResearchGroups(@Param("userId") UUID userId);

	@Query("""
			SELECT DISTINCT t FROM Thesis t
			JOIN t.roles r
			WHERE r.id.userId = :userId
			AND r.id.role = 'STUDENT'
			""")
	List<Thesis> findAllByStudentUserId(@Param("userId") UUID userId);

	@Query("""
			SELECT t FROM Thesis t
			JOIN FETCH t.researchGroup rg
			LEFT JOIN FETCH rg.head
			WHERE t.state IN (de.tum.cit.aet.thesis.thesis.constants.ThesisState.FINISHED, de.tum.cit.aet.thesis.thesis.constants.ThesisState.DROPPED_OUT)
			AND t.anonymizedAt IS NULL
			""")
	List<Thesis> findAnonymizationCandidates();
}
