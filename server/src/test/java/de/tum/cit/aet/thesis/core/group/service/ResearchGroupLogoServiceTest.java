package de.tum.cit.aet.thesis.core.group.service;

import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.anyInt;
import static org.mockito.ArgumentMatchers.anyString;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

import de.tum.cit.aet.thesis.core.group.entity.ResearchGroup;
import de.tum.cit.aet.thesis.core.group.repository.ResearchGroupRepository;
import de.tum.cit.aet.thesis.core.security.CurrentUserProvider;
import de.tum.cit.aet.thesis.core.upload.service.UploadService;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.beans.factory.ObjectProvider;
import org.springframework.dao.DataAccessResourceFailureException;
import org.springframework.mock.web.MockMultipartFile;

import java.util.UUID;

@ExtendWith(MockitoExtension.class)
class ResearchGroupLogoServiceTest {

	private static final byte[] PNG = {(byte) 0x89, 'P', 'N', 'G', '\r', '\n', 0x1a, '\n', 0, 0, 0, 0};

	@Mock
	private ResearchGroupService researchGroupService;

	@Mock
	private ResearchGroupRepository researchGroupRepository;

	@Mock
	private UploadService uploadService;

	@Mock
	private ObjectProvider<CurrentUserProvider> currentUserProviderProvider;

	@Mock
	private CurrentUserProvider currentUserProvider;

	@InjectMocks
	private ResearchGroupLogoService logoService;

	@Test
	void updateLogo_WhenSavingFails_DeletesOnlyTheNewFile() {
		UUID groupId = UUID.randomUUID();
		ResearchGroup group = new ResearchGroup();
		group.setLogoFilename("previous.png");
		when(currentUserProviderProvider.getObject()).thenReturn(currentUserProvider);
		when(researchGroupService.findById(groupId)).thenReturn(group);
		when(uploadService.storeBytes(any(), anyString(), anyInt())).thenReturn("new.png");
		when(researchGroupRepository.save(group)).thenThrow(new DataAccessResourceFailureException("No connection"));

		assertThatThrownBy(() -> logoService.updateLogo(groupId, new MockMultipartFile("logo", PNG)))
				.isInstanceOf(DataAccessResourceFailureException.class);

		verify(uploadService).deleteFile("new.png");
		verify(uploadService, never()).deleteFile("previous.png");
	}
}
