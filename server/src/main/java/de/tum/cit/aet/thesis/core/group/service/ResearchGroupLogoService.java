package de.tum.cit.aet.thesis.core.group.service;

import de.tum.cit.aet.thesis.core.exception.UploadException;
import de.tum.cit.aet.thesis.core.exception.request.ResourceInvalidParametersException;
import de.tum.cit.aet.thesis.core.group.entity.ResearchGroup;
import de.tum.cit.aet.thesis.core.group.repository.ResearchGroupRepository;
import de.tum.cit.aet.thesis.core.security.CurrentUserProvider;
import de.tum.cit.aet.thesis.core.upload.constants.ImageType;
import de.tum.cit.aet.thesis.core.upload.service.UploadService;
import lombok.RequiredArgsConstructor;
import org.springframework.beans.factory.ObjectProvider;
import org.springframework.stereotype.Service;
import org.springframework.web.multipart.MultipartFile;

import java.io.IOException;
import java.util.UUID;

/** Stores, replaces and removes the logos of research groups. */
@Service
@RequiredArgsConstructor
public class ResearchGroupLogoService {
	/** The settings page has the same limit. */
	static final int MAX_LOGO_SIZE = 2 * 1024 * 1024;

	private final ResearchGroupService researchGroupService;
	private final ResearchGroupRepository researchGroupRepository;
	private final UploadService uploadService;
	private final ObjectProvider<CurrentUserProvider> currentUserProviderProvider;

	/**
	 * Stores the logo of a research group, which replaces the previous one.
	 *
	 * @param researchGroupId the research group
	 * @param file the image
	 * @return the updated research group
	 */
	public ResearchGroup updateLogo(UUID researchGroupId, MultipartFile file) {
		ResearchGroup researchGroup = findChangeableGroup(researchGroupId);

		if (file.getSize() > MAX_LOGO_SIZE) {
			throw new ResourceInvalidParametersException("The logo must not be larger than 2 MB.");
		}
		byte[] content = readContent(file);
		ImageType type = ImageType.detect(content).orElseThrow(() ->
				new ResourceInvalidParametersException("The logo must be a PNG, JPG, GIF or WebP image."));

		// Files are named after their content. With the additional extension, a logo never shares its file with the same
		// picture elsewhere, such as an avatar, which is deleted together with the user.
		return replaceLogo(researchGroup, uploadService.storeBytes(content, "logo." + type.getExtension(), MAX_LOGO_SIZE));
	}

	/**
	 * Removes the logo of a research group. Does nothing if it has none.
	 *
	 * @param researchGroupId the research group
	 */
	public void removeLogo(UUID researchGroupId) {
		replaceLogo(findChangeableGroup(researchGroupId), null);
	}

	private ResearchGroup findChangeableGroup(UUID researchGroupId) {
		// Also refuses archived groups
		ResearchGroup researchGroup = researchGroupService.findById(researchGroupId);
		currentUserProviderProvider.getObject().assertIsAdminOfResearchGroup(researchGroup);
		return researchGroup;
	}

	private ResearchGroup replaceLogo(ResearchGroup researchGroup, String filename) {
		String previous = researchGroup.getLogoFilename();

		researchGroup.setLogoFilename(filename);
		researchGroup.setUpdatedBy(currentUserProviderProvider.getObject().getUser());
		ResearchGroup saved = researchGroupRepository.save(researchGroup);

		// Another group may use the same image, and the same image may have been uploaded again
		if (previous != null && !researchGroupRepository.existsByLogoFilename(previous)) {
			uploadService.deleteFile(previous);
		}

		return saved;
	}

	private static byte[] readContent(MultipartFile file) {
		try {
			return file.getBytes();
		} catch (IOException e) {
			throw new UploadException("Failed to read the logo", e);
		}
	}
}
