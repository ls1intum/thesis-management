package de.tum.cit.aet.thesis.core.group.controller;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.hamcrest.Matchers.containsString;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.content;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.header;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import de.tum.cit.aet.thesis.core.exception.UploadException;
import de.tum.cit.aet.thesis.core.group.repository.ResearchGroupRepository;
import de.tum.cit.aet.thesis.core.upload.service.UploadService;
import de.tum.cit.aet.thesis.mock.BaseIntegrationTest;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.CsvSource;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.http.HttpMethod;
import org.springframework.mock.web.MockMultipartFile;
import org.springframework.test.context.DynamicPropertyRegistry;
import org.springframework.test.context.DynamicPropertySource;
import org.springframework.test.web.servlet.ResultActions;
import org.springframework.test.web.servlet.request.MockMvcRequestBuilders;
import org.testcontainers.junit.jupiter.Testcontainers;

import java.nio.charset.StandardCharsets;
import java.util.Arrays;
import java.util.List;
import java.util.UUID;

@Testcontainers
class ResearchGroupLogoControllerTest extends BaseIntegrationTest {
	private static final String PATH = "/v2/research-groups/{id}/logo";
	private static final byte[] PNG = bytes("\u0089PNG\r\n\u001a\n first");
	private static final byte[] OTHER_PNG = bytes("\u0089PNG\r\n\u001a\n second");

	@DynamicPropertySource
	static void configureDynamicProperties(DynamicPropertyRegistry registry) {
		configureProperties(registry);
	}

	@Autowired
	private ResearchGroupRepository researchGroupRepository;

	@Autowired
	private UploadService uploadService;

	private TestUser head;
	private UUID groupId;

	@BeforeEach
	void createGroup() throws Exception {
		head = createRandomTestUser(List.of("supervisor"));
		groupId = createTestResearchGroup("Logo Group", head.universityId());
	}

	private static byte[] bytes(String text) {
		return text.getBytes(StandardCharsets.ISO_8859_1);
	}

	private String groupAdmin(TestUser user) {
		return generateTestAuthenticationHeader(user.universityId(), List.of("supervisor", "group-admin"));
	}

	private ResultActions upload(UUID id, String filename, byte[] logo, String authorization) throws Exception {
		return mockMvc.perform(MockMvcRequestBuilders.multipart(HttpMethod.PUT, PATH, id)
				.file(new MockMultipartFile("logo", filename, "image/png", logo))
				.header("Authorization", authorization));
	}

	private void uploadAsHead(byte[] logo) throws Exception {
		upload(groupId, "logo.png", logo, groupAdmin(head)).andExpect(status().isOk());
	}

	private ResultActions remove(UUID id, String authorization) throws Exception {
		return mockMvc.perform(MockMvcRequestBuilders.delete(PATH, id).header("Authorization", authorization));
	}

	private String storedFilename(UUID id) {
		return researchGroupRepository.findLogoFilenameById(id).orElse(null);
	}

	private void assertIsDeleted(String filename) {
		assertThatThrownBy(() -> uploadService.load(filename)).isInstanceOf(UploadException.class);
	}

	@Test
	void upload_AsGroupAdmin_IsPublicAndCachedByVersion() throws Exception {
		uploadAsHead(PNG);
		String version = storedFilename(groupId).substring(0, 16);

		mockMvc.perform(MockMvcRequestBuilders.get("/v2/research-groups/{id}", groupId))
				.andExpect(jsonPath("$.logoVersion").value(version));
		mockMvc.perform(MockMvcRequestBuilders.get("/v2/research-groups/light"))
				.andExpect(jsonPath("$[?(@.id == '" + groupId + "')].logoVersion").value(version));

		mockMvc.perform(MockMvcRequestBuilders.get(PATH, groupId).param("version", version))
				.andExpect(status().isOk())
				.andExpect(content().contentType("image/png"))
				.andExpect(content().bytes(PNG))
				.andExpect(header().string("X-Content-Type-Options", "nosniff"))
				.andExpect(header().string("Cache-Control", containsString("immutable")));
		mockMvc.perform(MockMvcRequestBuilders.get(PATH, groupId).param("version", "outdated"))
				.andExpect(status().isOk())
				.andExpect(header().string("Cache-Control", "no-cache"));
	}

	@ParameterizedTest
	@CsvSource({"\u00ff\u00d8\u00ff\u00e0, image/jpeg", "GIF89a, image/gif", "RIFF1234WEBPVP8, image/webp"})
	void upload_OtherImages_HaveTheTypeOfTheirContent(String logo, String contentType) throws Exception {
		uploadAsHead(bytes(logo));

		mockMvc.perform(MockMvcRequestBuilders.get(PATH, groupId))
				.andExpect(status().isOk())
				.andExpect(content().contentType(contentType));
	}

	@Test
	void replace_DeletesThePreviousFile() throws Exception {
		uploadAsHead(PNG);
		String previous = storedFilename(groupId);

		uploadAsHead(OTHER_PNG);

		assertThat(storedFilename(groupId)).isNotEqualTo(previous);
		assertIsDeleted(previous);
		mockMvc.perform(MockMvcRequestBuilders.get(PATH, groupId)).andExpect(content().bytes(OTHER_PNG));
	}

	@Test
	void upload_SameImageAgain_KeepsTheImageAndItsVersion() throws Exception {
		uploadAsHead(PNG);
		String previous = storedFilename(groupId);
		uploadAsHead(PNG);

		assertIsDeleted(previous);
		assertThat(storedFilename(groupId)).startsWith(previous.substring(0, 64));
		mockMvc.perform(MockMvcRequestBuilders.get(PATH, groupId)).andExpect(content().bytes(PNG));
	}

	@Test
	void remove_DeletesTheFile() throws Exception {
		uploadAsHead(PNG);
		String previous = storedFilename(groupId);

		remove(groupId, createRandomAdminAuthentication()).andExpect(status().isNoContent());

		assertIsDeleted(previous);
		mockMvc.perform(MockMvcRequestBuilders.get(PATH, groupId)).andExpect(status().isNotFound());
		mockMvc.perform(MockMvcRequestBuilders.get("/v2/research-groups/{id}", groupId))
				.andExpect(jsonPath("$.logoVersion").doesNotExist());
	}

	@Test
	void remove_KeepsTheSameImageOfAnotherGroup() throws Exception {
		UUID otherId = createTestResearchGroup("Other Group", createRandomTestUser(List.of("supervisor")).universityId());
		uploadAsHead(PNG);
		upload(otherId, "logo.png", PNG, createRandomAdminAuthentication()).andExpect(status().isOk());
		// Not even for a moment: the other group may have stored its file, but not saved its name yet
		assertThat(storedFilename(otherId)).isNotEqualTo(storedFilename(groupId))
				.startsWith(storedFilename(groupId).substring(0, 64));

		remove(groupId, groupAdmin(head)).andExpect(status().isNoContent());

		mockMvc.perform(MockMvcRequestBuilders.get(PATH, otherId)).andExpect(content().bytes(PNG));
	}

	@Test
	void logo_DoesNotShareItsFileWithOtherUploads() throws Exception {
		uploadAsHead(PNG);

		// Such as the same picture as avatar of a user who is deleted
		uploadService.deleteFile(uploadService.storeBytes(PNG, "png", PNG.length));

		mockMvc.perform(MockMvcRequestBuilders.get(PATH, groupId)).andExpect(content().bytes(PNG));
	}

	@Test
	void upload_OtherContent_IsRefusedWhateverItsName() throws Exception {
		uploadAsHead(PNG);

		for (String other : List.of("", "%PDF-1.7", "<svg xmlns=\"http://www.w3.org/2000/svg\"/>", "RIFF1234WAVE")) {
			upload(groupId, "renamed.png", bytes(other), groupAdmin(head)).andExpect(status().isBadRequest());
		}

		mockMvc.perform(MockMvcRequestBuilders.get(PATH, groupId)).andExpect(content().bytes(PNG));
	}

	@Test
	void upload_TooLarge_IsRefused() throws Exception {
		upload(groupId, "logo.png", Arrays.copyOf(PNG, 2 * 1024 * 1024 + 1), groupAdmin(head))
				.andExpect(status().isBadRequest());

		assertThat(storedFilename(groupId)).isNull();
	}

	@Test
	void change_WithoutAdminRoleInTheGroup_Forbidden() throws Exception {
		uploadAsHead(PNG);

		TestUser otherHead = createRandomTestUser(List.of("supervisor"));
		createTestResearchGroup("Other Group", otherHead.universityId());
		TestUser member = createRandomTestUser(List.of("student"));
		mockMvc.perform(MockMvcRequestBuilders.put("/v2/research-groups/{id}/assign/{username}", groupId, member.universityId())
						.header("Authorization", createRandomAdminAuthentication()))
				.andExpect(status().isOk());

		for (String authorization : List.of(
				groupAdmin(otherHead),
				generateTestAuthenticationHeader(member.universityId(), List.of("advisor")))) {
			upload(groupId, "logo.png", OTHER_PNG, authorization).andExpect(status().isForbidden());
			remove(groupId, authorization).andExpect(status().isForbidden());
		}
		mockMvc.perform(MockMvcRequestBuilders.delete(PATH, groupId)).andExpect(status().isUnauthorized());

		mockMvc.perform(MockMvcRequestBuilders.get(PATH, groupId)).andExpect(content().bytes(PNG));
	}

	@Test
	void change_OfAnArchivedGroup_Forbidden() throws Exception {
		String admin = createRandomAdminAuthentication();
		mockMvc.perform(MockMvcRequestBuilders.patch("/v2/research-groups/{id}/archive", groupId).header("Authorization", admin))
				.andExpect(status().isNoContent());

		upload(groupId, "logo.png", PNG, admin).andExpect(status().isForbidden());
		remove(groupId, admin).andExpect(status().isForbidden());
	}

	@Test
	void get_WithoutLogoOrGroup_NotFound() throws Exception {
		mockMvc.perform(MockMvcRequestBuilders.get(PATH, groupId)).andExpect(status().isNotFound());
		mockMvc.perform(MockMvcRequestBuilders.get(PATH, UUID.randomUUID())).andExpect(status().isNotFound());
	}
}
