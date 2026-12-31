package de.tum.cit.aet.thesis.core.group.repository;

import de.tum.cit.aet.thesis.core.group.entity.ResearchGroup;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import org.springframework.stereotype.Repository;

import java.util.List;
import java.util.Optional;
import java.util.UUID;

@Repository
public interface ResearchGroupRepository extends JpaRepository<ResearchGroup, UUID> {

// `:searchQuery` is normalised in ResearchGroupService.normalizeSearchQuery
// to escape `%`, `_` and `\` with a leading backslash; ESCAPE '\' makes
// the ILIKE clauses treat that backslash as the literal-pattern escape
// character so user-supplied wildcards can never act as patterns.
@Query(value = """
		SELECT r.* FROM research_groups r
		WHERE (:searchQuery IS NULL OR r.name ILIKE CONCAT('%', :searchQuery, '%') ESCAPE '\\'
			OR r.abbreviation ILIKE CONCAT('%', :searchQuery, '%') ESCAPE '\\'
			OR EXISTS (SELECT 1 FROM users h WHERE h.user_id = r.head_user_id
				AND (h.first_name ILIKE CONCAT('%', :searchQuery, '%') ESCAPE '\\'
					OR h.last_name ILIKE CONCAT('%', :searchQuery, '%') ESCAPE '\\'
					OR CONCAT(h.first_name, ' ', h.last_name) ILIKE CONCAT('%', :searchQuery, '%') ESCAPE '\\')))
			AND (CAST(:heads AS UUID[]) IS NULL OR r.head_user_id = ANY(CAST(:heads AS UUID[])))
			AND (CAST(:campuses AS TEXT[]) IS NULL OR r.campus IS NULL
			OR r.campus = ANY(CAST(:campuses AS TEXT[])))
			AND (:includeArchived = TRUE OR r.archived = FALSE)
		""",
	countQuery = """
		SELECT COUNT(*) FROM research_groups r
		WHERE (:searchQuery IS NULL OR r.name ILIKE CONCAT('%', :searchQuery, '%') ESCAPE '\\'
			OR r.abbreviation ILIKE CONCAT('%', :searchQuery, '%') ESCAPE '\\'
			OR EXISTS (SELECT 1 FROM users h WHERE h.user_id = r.head_user_id
				AND (h.first_name ILIKE CONCAT('%', :searchQuery, '%') ESCAPE '\\'
					OR h.last_name ILIKE CONCAT('%', :searchQuery, '%') ESCAPE '\\'
					OR CONCAT(h.first_name, ' ', h.last_name) ILIKE CONCAT('%', :searchQuery, '%') ESCAPE '\\')))
			AND (CAST(:heads AS UUID[]) IS NULL OR r.head_user_id = ANY(CAST(:heads AS UUID[])))
			AND (CAST(:campuses AS TEXT[]) IS NULL OR r.campus IS NULL
			OR r.campus = ANY(CAST(:campuses AS TEXT[])))
			AND (:includeArchived = TRUE OR r.archived = FALSE)
		""",
	nativeQuery = true)
Page<ResearchGroup> searchResearchGroup(
	@Param("heads") String[] heads,
	@Param("campuses") String[] campuses,
	@Param("includeArchived")
	boolean includeArchived,
	@Param("searchQuery") String searchQuery,
	Pageable page
);

	@Query("SELECT r FROM ResearchGroup r WHERE r.abbreviation = :abbreviation")
	ResearchGroup findByAbbreviation(String abbreviation);

	boolean existsByName(String name);

	boolean existsByNameAndIdNot(String name, UUID id);

	boolean existsByAbbreviationAndIdNot(String abbreviation, UUID id);

	boolean existsByLogoFilename(String logoFilename);

	@Query("SELECT r.logoFilename FROM ResearchGroup r WHERE r.id = :researchGroupId")
	Optional<String> findLogoFilenameById(@Param("researchGroupId") UUID researchGroupId);

	boolean existsByHeadId(UUID headId);

	boolean existsBySchoolId(UUID schoolId);

	List<ResearchGroup> findAllBySchoolIsNull();

	boolean existsByDepartmentId(UUID departmentId);

	/**
	 * Returns the research group with its settings loaded, for use outside a request (scheduled jobs).
	 *
	 * @param researchGroupId the research group
	 * @return the research group, if it exists
	 */
	@Query("SELECT r FROM ResearchGroup r LEFT JOIN FETCH r.researchGroupSettings WHERE r.id = :researchGroupId")
	Optional<ResearchGroup> findByIdWithSettings(@Param("researchGroupId") UUID researchGroupId);
}
