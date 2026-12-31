package de.tum.cit.aet.thesis.core.group.controller;

import de.tum.cit.aet.thesis.core.exception.UploadException;
import de.tum.cit.aet.thesis.core.group.dto.ResearchGroupDto;
import de.tum.cit.aet.thesis.core.group.repository.ResearchGroupRepository;
import de.tum.cit.aet.thesis.core.group.service.ResearchGroupLogoService;
import de.tum.cit.aet.thesis.core.upload.service.UploadService;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.core.io.Resource;
import org.springframework.http.CacheControl;
import org.springframework.http.MediaType;
import org.springframework.http.MediaTypeFactory;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RequestPart;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.web.multipart.MultipartFile;

import java.time.Duration;
import java.util.Optional;
import java.util.UUID;

/** REST controller for the logos of research groups. Everybody can see them, as they are part of the landing page. */
@Slf4j
@RestController
@RequestMapping("/v2/research-groups/{researchGroupId}/logo")
@RequiredArgsConstructor
public class ResearchGroupLogoController {
	private final ResearchGroupLogoService researchGroupLogoService;
	private final ResearchGroupRepository researchGroupRepository;
	private final UploadService uploadService;

	/**
	 * Returns the logo of a research group.
	 *
	 * @param researchGroupId the research group
	 * @param version the version from the data of the group; browsers keep the image if it is the current one
	 * @return the image, or 404 if there is none
	 */
	@GetMapping
	public ResponseEntity<Resource> getLogo(
			@PathVariable UUID researchGroupId,
			@RequestParam(required = false) String version
	) {
		Optional<String> filename = researchGroupRepository.findLogoFilenameById(researchGroupId);
		if (filename.isEmpty()) {
			return ResponseEntity.notFound().build();
		}

		Resource logo;
		try {
			logo = uploadService.load(filename.get());
		} catch (UploadException e) {
			// Such as after the database was restored without the uploaded files
			log.warn("Logo file '{}' of research group {} is missing: {}", filename.get(), researchGroupId, e.getMessage());
			return ResponseEntity.notFound().build();
		}

		boolean isCurrentVersion = version != null && !version.isEmpty() && filename.get().startsWith(version);

		return ResponseEntity.ok()
				.contentType(MediaTypeFactory.getMediaType(filename.get()).orElse(MediaType.APPLICATION_OCTET_STREAM))
				.cacheControl(isCurrentVersion
						? CacheControl.maxAge(Duration.ofDays(365)).cachePublic().immutable()
						: CacheControl.noCache())
				.body(logo);
	}

	/**
	 * Stores the logo of a research group, which replaces the previous one.
	 *
	 * @param researchGroupId the research group
	 * @param logo a PNG, JPG, GIF or WebP image
	 * @return the updated research group
	 */
	@PutMapping(consumes = MediaType.MULTIPART_FORM_DATA_VALUE)
	@PreAuthorize("hasAnyRole('admin', 'group-admin')")
	public ResponseEntity<ResearchGroupDto> updateLogo(
			@PathVariable UUID researchGroupId,
			@RequestPart("logo") MultipartFile logo
	) {
		return ResponseEntity.ok(ResearchGroupDto.fromResearchGroupEntity(
				researchGroupLogoService.updateLogo(researchGroupId, logo)));
	}

	/**
	 * Removes the logo of a research group.
	 *
	 * @param researchGroupId the research group
	 * @return an empty response
	 */
	@DeleteMapping
	@PreAuthorize("hasAnyRole('admin', 'group-admin')")
	public ResponseEntity<Void> removeLogo(@PathVariable UUID researchGroupId) {
		researchGroupLogoService.removeLogo(researchGroupId);

		return ResponseEntity.noContent().build();
	}
}
