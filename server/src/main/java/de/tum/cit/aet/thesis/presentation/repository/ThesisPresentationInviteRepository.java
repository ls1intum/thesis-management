package de.tum.cit.aet.thesis.presentation.repository;

import de.tum.cit.aet.thesis.presentation.entity.ThesisPresentationInvite;
import de.tum.cit.aet.thesis.presentation.entity.key.ThesisPresentationInviteId;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import org.springframework.stereotype.Repository;
import org.springframework.transaction.annotation.Transactional;

import java.util.List;
import java.util.UUID;


@Repository
public interface ThesisPresentationInviteRepository extends JpaRepository<ThesisPresentationInvite, ThesisPresentationInviteId> {
	/**
	 * Reads the invited addresses of a presentation without loading the invites as entities, so nothing stays in
	 * the persistence context that refers to the presentation.
	 *
	 * @param presentationId the ID of the presentation
	 * @return the invited addresses
	 */
	@Query("SELECT i.id.email FROM ThesisPresentationInvite i WHERE i.id.presentationId = :presentationId")
	List<String> findEmailsByPresentationId(@Param("presentationId") UUID presentationId);

	@Modifying
	@Transactional
	@Query("DELETE FROM ThesisPresentationInvite i WHERE i.id.presentationId = :presentationId")
	void deleteByPresentationId(@Param("presentationId") UUID presentationId);

	@Modifying
	@Transactional
	void deleteAllByPresentationThesisId(UUID thesisId);
}
