package de.tum.cit.aet.thesis.core.group.controller;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import de.tum.cit.aet.thesis.mock.BaseIntegrationTest;
import org.junit.jupiter.api.Nested;
import org.junit.jupiter.api.Test;
import org.springframework.http.MediaType;
import org.springframework.test.context.DynamicPropertyRegistry;
import org.springframework.test.context.DynamicPropertySource;
import org.springframework.test.web.servlet.request.MockMvcRequestBuilders;
import org.testcontainers.junit.jupiter.Testcontainers;
import tools.jackson.databind.JsonNode;

import java.util.List;
import java.util.Map;
import java.util.UUID;

@Testcontainers
class ResearchGroupSettingsControllerTest extends BaseIntegrationTest {

	@DynamicPropertySource
	static void configureDynamicProperties(DynamicPropertyRegistry registry) {
		configureProperties(registry);
	}

	@Nested
	class GetSettings {
		@Test
		void getSettings_ReturnsDefaults_WhenNoSettingsExist() throws Exception {
			TestUser head = createRandomTestUser(List.of("supervisor"));
			UUID groupId = createTestResearchGroup("Settings Default Group", head.universityId());

			String response = mockMvc.perform(MockMvcRequestBuilders.get("/v2/research-group-settings/{id}", groupId)
							.header("Authorization", createRandomAdminAuthentication()))
					.andExpect(status().isOk())
					.andReturn().getResponse().getContentAsString();

			JsonNode json = objectMapper.readTree(response);
			assertThat(json.has("rejectSettings")).isTrue();
			assertThat(json.has("phaseSettings")).isTrue();
		}

		@Test
		void getSettings_ReturnsSavedSettings() throws Exception {
			TestUser head = createRandomTestUser(List.of("supervisor"));
			UUID groupId = createTestResearchGroup("Settings Saved Group", head.universityId());

			String createPayload = objectMapper.writeValueAsString(Map.of(
					"rejectSettings", Map.of("automaticRejectEnabled", true, "rejectDuration", 30),
					"presentationSettings", Map.of("presentationSlotDuration", 45),
					"phaseSettings", Map.of("proposalPhaseActive", false)
			));

			mockMvc.perform(MockMvcRequestBuilders.post("/v2/research-group-settings/{id}", groupId)
							.header("Authorization", createRandomAdminAuthentication())
							.contentType(MediaType.APPLICATION_JSON)
							.content(createPayload))
					.andExpect(status().isOk());

			String response = mockMvc.perform(MockMvcRequestBuilders.get("/v2/research-group-settings/{id}", groupId)
							.header("Authorization", createRandomAdminAuthentication()))
					.andExpect(status().isOk())
					.andReturn().getResponse().getContentAsString();

			JsonNode json = objectMapper.readTree(response);
			assertThat(json.get("rejectSettings").get("automaticRejectEnabled").asBoolean()).isTrue();
			assertThat(json.get("rejectSettings").get("rejectDuration").asInt()).isEqualTo(30);
			assertThat(json.get("presentationSettings").get("presentationSlotDuration").asInt()).isEqualTo(45);
			assertThat(json.get("phaseSettings").get("proposalPhaseActive").asBoolean()).isFalse();
		}

		@Test
		void getSettings_AsStudent_Forbidden() throws Exception {
			TestUser head = createRandomTestUser(List.of("supervisor"));
			UUID groupId = createTestResearchGroup("Forbidden Settings", head.universityId());

			mockMvc.perform(MockMvcRequestBuilders.get("/v2/research-group-settings/{id}", groupId)
							.header("Authorization", createRandomAuthentication("student")))
					.andExpect(status().isForbidden());
		}
	}

	@Nested
	class CreateOrUpdateSettings {
		@Test
		void createSettings_WithAllOptions_Success() throws Exception {
			TestUser head = createRandomTestUser(List.of("supervisor"));
			UUID groupId = createTestResearchGroup("Full Settings Group", head.universityId());

			String payload = objectMapper.writeValueAsString(Map.of(
					"rejectSettings", Map.of("automaticRejectEnabled", true, "rejectDuration", 14),
					"presentationSettings", Map.of("presentationSlotDuration", 60),
					"phaseSettings", Map.of("proposalPhaseActive", true),
					"emailSettings", Map.of("applicationNotificationEmail", "notify@test.com"),
					"applicationEmailSettings", Map.of("includeApplicationDataInEmail", true)
			));

			String response = mockMvc.perform(MockMvcRequestBuilders.post("/v2/research-group-settings/{id}", groupId)
							.header("Authorization", createRandomAdminAuthentication())
							.contentType(MediaType.APPLICATION_JSON)
							.content(payload))
					.andExpect(status().isOk())
					.andReturn().getResponse().getContentAsString();

			JsonNode json = objectMapper.readTree(response);
			assertThat(json.get("rejectSettings").get("automaticRejectEnabled").asBoolean()).isTrue();
			assertThat(json.get("rejectSettings").get("rejectDuration").asInt()).isEqualTo(14);
			assertThat(json.get("emailSettings").get("applicationNotificationEmail").asString()).isEqualTo("notify@test.com");
			assertThat(json.get("applicationEmailSettings").get("includeApplicationDataInEmail").asBoolean()).isTrue();
		}

		@Test
		void updateSettings_PartialUpdate_Success() throws Exception {
			TestUser head = createRandomTestUser(List.of("supervisor"));
			UUID groupId = createTestResearchGroup("Partial Update Group", head.universityId());

			String createPayload = objectMapper.writeValueAsString(Map.of(
					"rejectSettings", Map.of("automaticRejectEnabled", false, "rejectDuration", 7)
			));

			mockMvc.perform(MockMvcRequestBuilders.post("/v2/research-group-settings/{id}", groupId)
							.header("Authorization", createRandomAdminAuthentication())
							.contentType(MediaType.APPLICATION_JSON)
							.content(createPayload))
					.andExpect(status().isOk());

			String updatePayload = objectMapper.writeValueAsString(Map.of(
					"presentationSettings", Map.of("presentationSlotDuration", 90)
			));

			String response = mockMvc.perform(MockMvcRequestBuilders.post("/v2/research-group-settings/{id}", groupId)
							.header("Authorization", createRandomAdminAuthentication())
							.contentType(MediaType.APPLICATION_JSON)
							.content(updatePayload))
					.andExpect(status().isOk())
					.andReturn().getResponse().getContentAsString();

			JsonNode json = objectMapper.readTree(response);
			assertThat(json.get("presentationSettings").get("presentationSlotDuration").asInt()).isEqualTo(90);
		}

		@Test
		void createSettings_InvalidEmail_ReturnsBadRequest() throws Exception {
			TestUser head = createRandomTestUser(List.of("supervisor"));
			UUID groupId = createTestResearchGroup("Invalid Email Group", head.universityId());

			String payload = objectMapper.writeValueAsString(Map.of(
					"emailSettings", Map.of("applicationNotificationEmail", "not-an-email")
			));

			mockMvc.perform(MockMvcRequestBuilders.post("/v2/research-group-settings/{id}", groupId)
							.header("Authorization", createRandomAdminAuthentication())
							.contentType(MediaType.APPLICATION_JSON)
							.content(payload))
					.andExpect(status().isBadRequest());
		}

		@Test
		void saveSettings_EmailSignature_IsTrimmedAndStored() throws Exception {
			TestUser head = createRandomTestUser(List.of("supervisor"));
			UUID groupId = createTestResearchGroup("Signature Group", head.universityId());

			String payload = objectMapper.writeValueAsString(Map.of(
					"emailSettings", Map.of("emailSignature", "  Kind regards,\nThe Example Chair  ")
			));
			String response = mockMvc.perform(MockMvcRequestBuilders.post("/v2/research-group-settings/{id}", groupId)
							.header("Authorization", createRandomAdminAuthentication())
							.contentType(MediaType.APPLICATION_JSON)
							.content(payload))
					.andExpect(status().isOk())
					.andReturn().getResponse().getContentAsString();

			assertThat(objectMapper.readTree(response).get("emailSettings").get("emailSignature").asString())
					.isEqualTo("Kind regards,\nThe Example Chair");
		}

		@Test
		void saveSettings_TooLongEmailSignature_ReturnsBadRequest() throws Exception {
			TestUser head = createRandomTestUser(List.of("supervisor"));
			UUID groupId = createTestResearchGroup("Long Signature Group", head.universityId());

			String payload = objectMapper.writeValueAsString(Map.of(
					"emailSettings", Map.of("emailSignature",
							"x".repeat(ResearchGroupSettingsController.MAX_EMAIL_SIGNATURE_LENGTH + 1))
			));
			mockMvc.perform(MockMvcRequestBuilders.post("/v2/research-group-settings/{id}", groupId)
							.header("Authorization", createRandomAdminAuthentication())
							.contentType(MediaType.APPLICATION_JSON)
							.content(payload))
					.andExpect(status().isBadRequest());
		}
	}

	@Nested
	class ApplicationEmailSettings {
		@Test
		void getSettings_DefaultIncludeApplicationDataInEmail_IsFalse() throws Exception {
			TestUser head = createRandomTestUser(List.of("supervisor"));
			UUID groupId = createTestResearchGroup("App Email Default Group", head.universityId());

			String response = mockMvc.perform(MockMvcRequestBuilders.get("/v2/research-group-settings/{id}", groupId)
							.header("Authorization", createRandomAdminAuthentication()))
					.andExpect(status().isOk())
					.andReturn().getResponse().getContentAsString();

			JsonNode json = objectMapper.readTree(response);
			assertThat(json.has("applicationEmailSettings")).isTrue();
			assertThat(json.get("applicationEmailSettings").get("includeApplicationDataInEmail").asBoolean()).isFalse();
		}

		@Test
		void createSettings_WithApplicationEmailSettings_Success() throws Exception {
			TestUser head = createRandomTestUser(List.of("supervisor"));
			UUID groupId = createTestResearchGroup("App Email Create Group", head.universityId());

			String payload = objectMapper.writeValueAsString(Map.of(
					"applicationEmailSettings", Map.of("includeApplicationDataInEmail", true)
			));

			String response = mockMvc.perform(MockMvcRequestBuilders.post("/v2/research-group-settings/{id}", groupId)
							.header("Authorization", createRandomAdminAuthentication())
							.contentType(MediaType.APPLICATION_JSON)
							.content(payload))
					.andExpect(status().isOk())
					.andReturn().getResponse().getContentAsString();

			JsonNode json = objectMapper.readTree(response);
			assertThat(json.get("applicationEmailSettings").get("includeApplicationDataInEmail").asBoolean()).isTrue();
		}

		@Test
		void updateSettings_ToggleApplicationEmailSettings() throws Exception {
			TestUser head = createRandomTestUser(List.of("supervisor"));
			UUID groupId = createTestResearchGroup("App Email Toggle Group", head.universityId());

			// Enable
			String enablePayload = objectMapper.writeValueAsString(Map.of(
					"applicationEmailSettings", Map.of("includeApplicationDataInEmail", true)
			));

			mockMvc.perform(MockMvcRequestBuilders.post("/v2/research-group-settings/{id}", groupId)
							.header("Authorization", createRandomAdminAuthentication())
							.contentType(MediaType.APPLICATION_JSON)
							.content(enablePayload))
					.andExpect(status().isOk());

			// Disable
			String disablePayload = objectMapper.writeValueAsString(Map.of(
					"applicationEmailSettings", Map.of("includeApplicationDataInEmail", false)
			));

			String response = mockMvc.perform(MockMvcRequestBuilders.post("/v2/research-group-settings/{id}", groupId)
							.header("Authorization", createRandomAdminAuthentication())
							.contentType(MediaType.APPLICATION_JSON)
							.content(disablePayload))
					.andExpect(status().isOk())
					.andReturn().getResponse().getContentAsString();

			JsonNode json = objectMapper.readTree(response);
			assertThat(json.get("applicationEmailSettings").get("includeApplicationDataInEmail").asBoolean()).isFalse();
		}

		@Test
		void updateSettings_ApplicationEmailDoesNotAffectOtherSettings() throws Exception {
			TestUser head = createRandomTestUser(List.of("supervisor"));
			UUID groupId = createTestResearchGroup("App Email Isolated Group", head.universityId());

			// First set reject settings
			String rejectPayload = objectMapper.writeValueAsString(Map.of(
					"rejectSettings", Map.of("automaticRejectEnabled", true, "rejectDuration", 14)
			));

			mockMvc.perform(MockMvcRequestBuilders.post("/v2/research-group-settings/{id}", groupId)
							.header("Authorization", createRandomAdminAuthentication())
							.contentType(MediaType.APPLICATION_JSON)
							.content(rejectPayload))
					.andExpect(status().isOk());

			// Then update only application email settings
			String emailPayload = objectMapper.writeValueAsString(Map.of(
					"applicationEmailSettings", Map.of("includeApplicationDataInEmail", true)
			));

			String response = mockMvc.perform(MockMvcRequestBuilders.post("/v2/research-group-settings/{id}", groupId)
							.header("Authorization", createRandomAdminAuthentication())
							.contentType(MediaType.APPLICATION_JSON)
							.content(emailPayload))
					.andExpect(status().isOk())
					.andReturn().getResponse().getContentAsString();

			JsonNode json = objectMapper.readTree(response);
			// Application email settings should be updated
			assertThat(json.get("applicationEmailSettings").get("includeApplicationDataInEmail").asBoolean()).isTrue();
			// Reject settings should be preserved
			assertThat(json.get("rejectSettings").get("automaticRejectEnabled").asBoolean()).isTrue();
			assertThat(json.get("rejectSettings").get("rejectDuration").asInt()).isEqualTo(14);
		}
	}

	@Nested
	class FeatureSettings {
		private JsonNode saveFeatures(UUID groupId, Map<String, Object> features) throws Exception {
			String response = mockMvc.perform(MockMvcRequestBuilders.post("/v2/research-group-settings/{id}", groupId)
							.header("Authorization", createRandomAdminAuthentication())
							.contentType(MediaType.APPLICATION_JSON)
							.content(objectMapper.writeValueAsString(Map.of("featureSettings", features))))
					.andExpect(status().isOk())
					.andReturn().getResponse().getContentAsString();
			return objectMapper.readTree(response).path("featureSettings");
		}

		private JsonNode activeGroup(UUID groupId) throws Exception {
			String response = mockMvc.perform(MockMvcRequestBuilders.get("/v2/research-groups/light/active")
							.header("Authorization", createRandomAdminAuthentication()))
					.andExpect(status().isOk())
					.andReturn().getResponse().getContentAsString();
			for (JsonNode group : objectMapper.readTree(response)) {
				if (groupId.toString().equals(group.path("id").asString())) {
					return group;
				}
			}
			throw new AssertionError("The group is missing");
		}

		@Test
		void presentationsAndInterviewsAreOnUntilTheyAreTurnedOff() throws Exception {
			TestUser head = createRandomTestUser(List.of("supervisor"));
			UUID groupId = createTestResearchGroup("Feature Group", head.universityId());
			assertThat(activeGroup(groupId).path("presentationsEnabled").asBoolean()).isTrue();
			assertThat(activeGroup(groupId).path("interviewsEnabled").asBoolean()).isTrue();

			JsonNode withoutPresentations = saveFeatures(groupId, Map.of("presentationsEnabled", false));
			assertThat(withoutPresentations.path("presentationsEnabled").asBoolean(true)).isFalse();
			assertThat(withoutPresentations.path("interviewsEnabled").asBoolean()).isTrue();

			JsonNode withoutBoth = saveFeatures(groupId, Map.of("interviewsEnabled", false));
			assertThat(withoutBoth.path("presentationsEnabled").asBoolean(true)).isFalse();
			assertThat(withoutBoth.path("interviewsEnabled").asBoolean(true)).isFalse();
			assertThat(activeGroup(groupId).path("presentationsEnabled").asBoolean(true)).isFalse();
			assertThat(activeGroup(groupId).path("interviewsEnabled").asBoolean(true)).isFalse();
		}
	}

	@Nested
	class ApplicationDigestSettings {
		private JsonNode saveDigest(UUID groupId, Map<String, Object> digestSettings) throws Exception {
			String response = mockMvc.perform(MockMvcRequestBuilders.post("/v2/research-group-settings/{id}", groupId)
							.header("Authorization", createRandomAdminAuthentication())
							.contentType(MediaType.APPLICATION_JSON)
							.content(objectMapper.writeValueAsString(Map.of("applicationDigestSettings", digestSettings))))
					.andExpect(status().isOk())
					.andReturn().getResponse().getContentAsString();
			return objectMapper.readTree(response).path("applicationDigestSettings");
		}

		@Test
		void getSettings_DigestIsOffAndDailyByDefault() throws Exception {
			TestUser head = createRandomTestUser(List.of("supervisor"));
			UUID groupId = createTestResearchGroup("Digest Default Group", head.universityId());

			String response = mockMvc.perform(MockMvcRequestBuilders.get("/v2/research-group-settings/{id}", groupId)
							.header("Authorization", createRandomAdminAuthentication()))
					.andExpect(status().isOk())
					.andReturn().getResponse().getContentAsString();

			JsonNode digest = objectMapper.readTree(response).path("applicationDigestSettings");
			assertThat(digest.path("applicationDigestEnabled").asBoolean()).isFalse();
			assertThat(digest.path("applicationDigestInterval").asString()).isEqualTo("DAILY");
		}

		@Test
		void updateSettings_TurningTheDigestOffKeepsTheInterval() throws Exception {
			TestUser head = createRandomTestUser(List.of("supervisor"));
			UUID groupId = createTestResearchGroup("Digest Toggle Group", head.universityId());

			JsonNode enabled = saveDigest(groupId, Map.of("applicationDigestEnabled", true, "applicationDigestInterval", "WEEKLY"));
			assertThat(enabled.path("applicationDigestEnabled").asBoolean()).isTrue();
			assertThat(enabled.path("applicationDigestInterval").asString()).isEqualTo("WEEKLY");

			JsonNode disabled = saveDigest(groupId, Map.of("applicationDigestEnabled", false));
			assertThat(disabled.path("applicationDigestEnabled").asBoolean()).isFalse();
			assertThat(disabled.path("applicationDigestInterval").asString()).isEqualTo("WEEKLY");
		}

		@Test
		void updateSettings_DigestDoesNotAffectOtherSettings() throws Exception {
			TestUser head = createRandomTestUser(List.of("supervisor"));
			UUID groupId = createTestResearchGroup("Digest Isolated Group", head.universityId());

			mockMvc.perform(MockMvcRequestBuilders.post("/v2/research-group-settings/{id}", groupId)
							.header("Authorization", createRandomAdminAuthentication())
							.contentType(MediaType.APPLICATION_JSON)
							.content(objectMapper.writeValueAsString(Map.of(
									"emailSettings", Map.of("applicationNotificationEmail", "copy@example.com"),
									"applicationEmailSettings", Map.of("includeApplicationDataInEmail", true)))))
					.andExpect(status().isOk());

			saveDigest(groupId, Map.of("applicationDigestEnabled", true, "applicationDigestInterval", "DAILY"));

			String response = mockMvc.perform(MockMvcRequestBuilders.get("/v2/research-group-settings/{id}", groupId)
							.header("Authorization", createRandomAdminAuthentication()))
					.andExpect(status().isOk())
					.andReturn().getResponse().getContentAsString();
			JsonNode json = objectMapper.readTree(response);
			assertThat(json.get("emailSettings").get("applicationNotificationEmail").asString()).isEqualTo("copy@example.com");
			assertThat(json.get("applicationEmailSettings").get("includeApplicationDataInEmail").asBoolean()).isTrue();
			assertThat(json.path("applicationDigestSettings").path("applicationDigestEnabled").asBoolean()).isTrue();
		}

		@Test
		void updateSettings_UnknownInterval_ReturnsBadRequest() throws Exception {
			TestUser head = createRandomTestUser(List.of("supervisor"));
			UUID groupId = createTestResearchGroup("Digest Invalid Group", head.universityId());

			mockMvc.perform(MockMvcRequestBuilders.post("/v2/research-group-settings/{id}", groupId)
							.header("Authorization", createRandomAdminAuthentication())
							.contentType(MediaType.APPLICATION_JSON)
							.content("{\"applicationDigestSettings\":{\"applicationDigestEnabled\":true,"
									+ "\"applicationDigestInterval\":\"HOURLY\"}}"))
					.andExpect(status().isBadRequest());
		}

		@Test
		void updateSettings_GroupAdminOfAnotherGroup_Forbidden() throws Exception {
			TestUser head = createRandomTestUser(List.of("supervisor"));
			UUID groupId = createTestResearchGroup("Digest Target Group", head.universityId());
			TestUser otherHead = createRandomTestUser(List.of("supervisor"));
			createTestResearchGroup("Digest Other Group", otherHead.universityId());

			mockMvc.perform(MockMvcRequestBuilders.post("/v2/research-group-settings/{id}", groupId)
							.header("Authorization", generateTestAuthenticationHeader(otherHead.universityId(),
									List.of("supervisor", "group-admin")))
							.contentType(MediaType.APPLICATION_JSON)
							.content(objectMapper.writeValueAsString(Map.of("applicationDigestSettings",
									Map.of("applicationDigestEnabled", true, "applicationDigestInterval", "DAILY")))))
					.andExpect(status().isForbidden());
		}
	}

	@Nested
	class GradingSchemeSettings {
		@Test
		void getSettings_DefaultGradingSchemeIsEmpty() throws Exception {
			TestUser head = createRandomTestUser(List.of("supervisor"));
			UUID groupId = createTestResearchGroup("Grading Default Group", head.universityId());

			String response = mockMvc.perform(MockMvcRequestBuilders.get("/v2/research-group-settings/{id}", groupId)
							.header("Authorization", createRandomAdminAuthentication()))
					.andExpect(status().isOk())
					.andReturn().getResponse().getContentAsString();

			JsonNode json = objectMapper.readTree(response);
			// With @JsonInclude(NON_EMPTY), empty components list is omitted
			assertThat(!json.has("gradingSchemeSettings") || !json.get("gradingSchemeSettings").has("components")
					|| json.get("gradingSchemeSettings").get("components").size() == 0).isTrue();
		}

		@Test
		void createGradingScheme_WithValidComponents_Success() throws Exception {
			TestUser head = createRandomTestUser(List.of("supervisor"));
			UUID groupId = createTestResearchGroup("Grading Create Group", head.universityId());

			String payload = objectMapper.writeValueAsString(Map.of(
					"gradingSchemeSettings", Map.of(
							"components", List.of(
									Map.of("name", "Thesis Content", "weight", 40, "isBonus", false),
									Map.of("name", "Methodology", "weight", 30, "isBonus", false),
									Map.of("name", "Presentation", "weight", 30, "isBonus", false)
							)
					)
			));

			String response = mockMvc.perform(MockMvcRequestBuilders.post("/v2/research-group-settings/{id}", groupId)
							.header("Authorization", createRandomAdminAuthentication())
							.contentType(MediaType.APPLICATION_JSON)
							.content(payload))
					.andExpect(status().isOk())
					.andReturn().getResponse().getContentAsString();

			JsonNode json = objectMapper.readTree(response);
			JsonNode components = json.get("gradingSchemeSettings").get("components");
			assertThat(components.size()).isEqualTo(3);
			assertThat(components.get(0).get("name").asString()).isEqualTo("Thesis Content");
			assertThat(components.get(0).get("weight").asDouble()).isEqualTo(40.0);
			assertThat(components.get(0).get("isBonus").asBoolean()).isFalse();
			assertThat(components.get(0).get("position").asInt()).isEqualTo(0);
			assertThat(components.get(1).get("name").asString()).isEqualTo("Methodology");
			assertThat(components.get(1).get("weight").asDouble()).isEqualTo(30.0);
			assertThat(components.get(1).get("position").asInt()).isEqualTo(1);
			assertThat(components.get(2).get("name").asString()).isEqualTo("Presentation");
			assertThat(components.get(2).get("weight").asDouble()).isEqualTo(30.0);
			assertThat(components.get(2).get("position").asInt()).isEqualTo(2);
		}

		@Test
		void createGradingScheme_WithBonusComponent_Success() throws Exception {
			TestUser head = createRandomTestUser(List.of("supervisor"));
			UUID groupId = createTestResearchGroup("Grading Bonus Group", head.universityId());

			String payload = objectMapper.writeValueAsString(Map.of(
					"gradingSchemeSettings", Map.of(
							"components", List.of(
									Map.of("name", "Content", "weight", 50, "isBonus", false),
									Map.of("name", "Methods", "weight", 50, "isBonus", false),
									Map.of("name", "Extra Credit", "weight", 0, "isBonus", true)
							)
					)
			));

			String response = mockMvc.perform(MockMvcRequestBuilders.post("/v2/research-group-settings/{id}", groupId)
							.header("Authorization", createRandomAdminAuthentication())
							.contentType(MediaType.APPLICATION_JSON)
							.content(payload))
					.andExpect(status().isOk())
					.andReturn().getResponse().getContentAsString();

			JsonNode json = objectMapper.readTree(response);
			JsonNode components = json.get("gradingSchemeSettings").get("components");
			assertThat(components.size()).isEqualTo(3);
			assertThat(components.get(2).get("name").asString()).isEqualTo("Extra Credit");
			assertThat(components.get(2).get("isBonus").asBoolean()).isTrue();
		}

		@Test
		void createGradingScheme_WeightsNotSumTo100_ReturnsBadRequest() throws Exception {
			TestUser head = createRandomTestUser(List.of("supervisor"));
			UUID groupId = createTestResearchGroup("Grading Invalid Weight Group", head.universityId());

			String payload = objectMapper.writeValueAsString(Map.of(
					"gradingSchemeSettings", Map.of(
							"components", List.of(
									Map.of("name", "Content", "weight", 40, "isBonus", false),
									Map.of("name", "Methods", "weight", 30, "isBonus", false)
							)
					)
			));

			mockMvc.perform(MockMvcRequestBuilders.post("/v2/research-group-settings/{id}", groupId)
							.header("Authorization", createRandomAdminAuthentication())
							.contentType(MediaType.APPLICATION_JSON)
							.content(payload))
					.andExpect(status().isBadRequest());
		}

		@Test
		void createGradingScheme_EmptyComponentName_ReturnsBadRequest() throws Exception {
			TestUser head = createRandomTestUser(List.of("supervisor"));
			UUID groupId = createTestResearchGroup("Grading Empty Name Group", head.universityId());

			String payload = objectMapper.writeValueAsString(Map.of(
					"gradingSchemeSettings", Map.of(
							"components", List.of(
									Map.of("name", "", "weight", 100, "isBonus", false)
							)
					)
			));

			mockMvc.perform(MockMvcRequestBuilders.post("/v2/research-group-settings/{id}", groupId)
							.header("Authorization", createRandomAdminAuthentication())
							.contentType(MediaType.APPLICATION_JSON)
							.content(payload))
					.andExpect(status().isBadRequest());
		}

		@Test
		void updateGradingScheme_ReplacesExistingComponents() throws Exception {
			TestUser head = createRandomTestUser(List.of("supervisor"));
			UUID groupId = createTestResearchGroup("Grading Replace Group", head.universityId());

			// Create initial scheme
			String initial = objectMapper.writeValueAsString(Map.of(
					"gradingSchemeSettings", Map.of(
							"components", List.of(
									Map.of("name", "Old Component", "weight", 100, "isBonus", false)
							)
					)
			));

			mockMvc.perform(MockMvcRequestBuilders.post("/v2/research-group-settings/{id}", groupId)
							.header("Authorization", createRandomAdminAuthentication())
							.contentType(MediaType.APPLICATION_JSON)
							.content(initial))
					.andExpect(status().isOk());

			// Replace with new scheme
			String updated = objectMapper.writeValueAsString(Map.of(
					"gradingSchemeSettings", Map.of(
							"components", List.of(
									Map.of("name", "New A", "weight", 60, "isBonus", false),
									Map.of("name", "New B", "weight", 40, "isBonus", false)
							)
					)
			));

			String response = mockMvc.perform(MockMvcRequestBuilders.post("/v2/research-group-settings/{id}", groupId)
							.header("Authorization", createRandomAdminAuthentication())
							.contentType(MediaType.APPLICATION_JSON)
							.content(updated))
					.andExpect(status().isOk())
					.andReturn().getResponse().getContentAsString();

			JsonNode json = objectMapper.readTree(response);
			JsonNode components = json.get("gradingSchemeSettings").get("components");
			assertThat(components.size()).isEqualTo(2);
			assertThat(components.get(0).get("name").asString()).isEqualTo("New A");
			assertThat(components.get(1).get("name").asString()).isEqualTo("New B");
		}

		@Test
		void updateGradingScheme_DoesNotAffectOtherSettings() throws Exception {
			TestUser head = createRandomTestUser(List.of("supervisor"));
			UUID groupId = createTestResearchGroup("Grading Isolated Group", head.universityId());

			// Set reject settings first
			String rejectPayload = objectMapper.writeValueAsString(Map.of(
					"rejectSettings", Map.of("automaticRejectEnabled", true, "rejectDuration", 14)
			));

			mockMvc.perform(MockMvcRequestBuilders.post("/v2/research-group-settings/{id}", groupId)
							.header("Authorization", createRandomAdminAuthentication())
							.contentType(MediaType.APPLICATION_JSON)
							.content(rejectPayload))
					.andExpect(status().isOk());

			// Set grading scheme
			String gradingPayload = objectMapper.writeValueAsString(Map.of(
					"gradingSchemeSettings", Map.of(
							"components", List.of(
									Map.of("name", "Content", "weight", 100, "isBonus", false)
							)
					)
			));

			String response = mockMvc.perform(MockMvcRequestBuilders.post("/v2/research-group-settings/{id}", groupId)
							.header("Authorization", createRandomAdminAuthentication())
							.contentType(MediaType.APPLICATION_JSON)
							.content(gradingPayload))
					.andExpect(status().isOk())
					.andReturn().getResponse().getContentAsString();

			JsonNode json = objectMapper.readTree(response);
			assertThat(json.get("gradingSchemeSettings").get("components").size()).isEqualTo(1);
			assertThat(json.get("rejectSettings").get("automaticRejectEnabled").asBoolean()).isTrue();
			assertThat(json.get("rejectSettings").get("rejectDuration").asInt()).isEqualTo(14);
		}

		@Test
		void getGradingScheme_AsSupervisor_Success() throws Exception {
			TestUser head = createRandomTestUser(List.of("supervisor"));
			UUID groupId = createTestResearchGroup("Grading Supervisor Access Group", head.universityId());

			// Create scheme as admin
			String payload = objectMapper.writeValueAsString(Map.of(
					"gradingSchemeSettings", Map.of(
							"components", List.of(
									Map.of("name", "Content", "weight", 60, "isBonus", false),
									Map.of("name", "Methods", "weight", 40, "isBonus", false)
							)
					)
			));

			mockMvc.perform(MockMvcRequestBuilders.post("/v2/research-group-settings/{id}", groupId)
							.header("Authorization", createRandomAdminAuthentication())
							.contentType(MediaType.APPLICATION_JSON)
							.content(payload))
					.andExpect(status().isOk());

			// Fetch as supervisor via grading-scheme endpoint
			String supervisorAuth = generateTestAuthenticationHeader(head.universityId(), List.of("supervisor"));
			String response = mockMvc.perform(MockMvcRequestBuilders.get("/v2/research-group-settings/{id}/grading-scheme", groupId)
							.header("Authorization", supervisorAuth))
					.andExpect(status().isOk())
					.andReturn().getResponse().getContentAsString();

			JsonNode json = objectMapper.readTree(response);
			assertThat(json.get("components").size()).isEqualTo(2);
			assertThat(json.get("components").get(0).get("name").asString()).isEqualTo("Content");
			assertThat(json.get("components").get(1).get("name").asString()).isEqualTo("Methods");
		}

		@Test
		void getGradingScheme_AsStudent_Forbidden() throws Exception {
			TestUser head = createRandomTestUser(List.of("supervisor"));
			UUID groupId = createTestResearchGroup("Grading Student Forbidden Group", head.universityId());

			mockMvc.perform(MockMvcRequestBuilders.get("/v2/research-group-settings/{id}/grading-scheme", groupId)
							.header("Authorization", createRandomAuthentication("student")))
					.andExpect(status().isForbidden());
		}

		@Test
		void clearGradingScheme_EmptyComponentsList() throws Exception {
			TestUser head = createRandomTestUser(List.of("supervisor"));
			UUID groupId = createTestResearchGroup("Grading Clear Group", head.universityId());

			// Create scheme
			String createPayload = objectMapper.writeValueAsString(Map.of(
					"gradingSchemeSettings", Map.of(
							"components", List.of(
									Map.of("name", "Content", "weight", 100, "isBonus", false)
							)
					)
			));

			mockMvc.perform(MockMvcRequestBuilders.post("/v2/research-group-settings/{id}", groupId)
							.header("Authorization", createRandomAdminAuthentication())
							.contentType(MediaType.APPLICATION_JSON)
							.content(createPayload))
					.andExpect(status().isOk());

			// Clear scheme with empty list
			String clearPayload = objectMapper.writeValueAsString(Map.of(
					"gradingSchemeSettings", Map.of(
							"components", List.of()
					)
			));

			String response = mockMvc.perform(MockMvcRequestBuilders.post("/v2/research-group-settings/{id}", groupId)
							.header("Authorization", createRandomAdminAuthentication())
							.contentType(MediaType.APPLICATION_JSON)
							.content(clearPayload))
					.andExpect(status().isOk())
					.andReturn().getResponse().getContentAsString();

			JsonNode json = objectMapper.readTree(response);
			// With @JsonInclude(NON_EMPTY), empty components list is omitted
			assertThat(!json.has("gradingSchemeSettings") || !json.get("gradingSchemeSettings").has("components")
					|| json.get("gradingSchemeSettings").get("components").size() == 0).isTrue();
		}
	}

	@Nested
	class ApplicationLimitSettings {
		private String saveApplicationLimit(UUID groupId, Object applicationLimitEnabled, Object maxOpenApplications,
				int expectedStatus) throws Exception {
			String payload = objectMapper.writeValueAsString(Map.of(
					"applicationLimitSettings", Map.of(
							"applicationLimitEnabled", applicationLimitEnabled,
							"maxOpenApplications", maxOpenApplications)
			));

			return mockMvc.perform(MockMvcRequestBuilders.post("/v2/research-group-settings/{id}", groupId)
							.header("Authorization", createRandomAdminAuthentication())
							.contentType(MediaType.APPLICATION_JSON)
							.content(payload))
					.andExpect(status().is(expectedStatus))
					.andReturn().getResponse().getContentAsString();
		}

		private JsonNode getApplicationLimitSettings(UUID groupId) throws Exception {
			String response = mockMvc.perform(MockMvcRequestBuilders.get("/v2/research-group-settings/{id}", groupId)
							.header("Authorization", createRandomAdminAuthentication()))
					.andExpect(status().isOk())
					.andReturn().getResponse().getContentAsString();

			return objectMapper.readTree(response).get("applicationLimitSettings");
		}

		@Test
		void getSettings_DefaultApplicationLimit_IsDisabled() throws Exception {
			TestUser head = createRandomTestUser(List.of("supervisor"));
			UUID groupId = createTestResearchGroup("Limit Default Group", head.universityId());

			JsonNode limit = getApplicationLimitSettings(groupId);
			assertThat(limit.get("applicationLimitEnabled").asBoolean()).isFalse();
			assertThat(limit.get("maxOpenApplications").asInt()).isEqualTo(3);
		}

		@Test
		void saveSettings_ApplicationLimit_IsStored() throws Exception {
			TestUser head = createRandomTestUser(List.of("supervisor"));
			UUID groupId = createTestResearchGroup("Limit Saved Group", head.universityId());

			String response = saveApplicationLimit(groupId, true, 2, 200);

			JsonNode saved = objectMapper.readTree(response).get("applicationLimitSettings");
			assertThat(saved.get("applicationLimitEnabled").asBoolean()).isTrue();
			assertThat(saved.get("maxOpenApplications").asInt()).isEqualTo(2);

			JsonNode limit = getApplicationLimitSettings(groupId);
			assertThat(limit.get("applicationLimitEnabled").asBoolean()).isTrue();
			assertThat(limit.get("maxOpenApplications").asInt()).isEqualTo(2);
		}

		@Test
		void saveSettings_ApplicationLimitBelowOne_ReturnsBadRequestAndKeepsSettings() throws Exception {
			TestUser head = createRandomTestUser(List.of("supervisor"));
			UUID groupId = createTestResearchGroup("Limit Invalid Group", head.universityId());
			saveApplicationLimit(groupId, true, 2, 200);

			saveApplicationLimit(groupId, true, 0, 400);
			saveApplicationLimit(groupId, false, -1, 400);

			JsonNode limit = getApplicationLimitSettings(groupId);
			assertThat(limit.get("applicationLimitEnabled").asBoolean()).isTrue();
			assertThat(limit.get("maxOpenApplications").asInt()).isEqualTo(2);
		}

		@Test
		void saveSettings_ApplicationLimitWithoutMaximum_ReturnsBadRequest() throws Exception {
			TestUser head = createRandomTestUser(List.of("supervisor"));
			UUID groupId = createTestResearchGroup("Limit Missing Maximum Group", head.universityId());

			String payload = objectMapper.writeValueAsString(Map.of(
					"applicationLimitSettings", Map.of("applicationLimitEnabled", true)
			));

			mockMvc.perform(MockMvcRequestBuilders.post("/v2/research-group-settings/{id}", groupId)
							.header("Authorization", createRandomAdminAuthentication())
							.contentType(MediaType.APPLICATION_JSON)
							.content(payload))
					.andExpect(status().isBadRequest());

			assertThat(getApplicationLimitSettings(groupId).get("applicationLimitEnabled").asBoolean()).isFalse();
		}

		@Test
		void saveSettings_OtherSettings_KeepApplicationLimit() throws Exception {
			TestUser head = createRandomTestUser(List.of("supervisor"));
			UUID groupId = createTestResearchGroup("Limit Untouched Group", head.universityId());
			saveApplicationLimit(groupId, true, 4, 200);

			String payload = objectMapper.writeValueAsString(Map.of(
					"rejectSettings", Map.of("automaticRejectEnabled", true, "rejectDuration", 6)
			));
			mockMvc.perform(MockMvcRequestBuilders.post("/v2/research-group-settings/{id}", groupId)
							.header("Authorization", createRandomAdminAuthentication())
							.contentType(MediaType.APPLICATION_JSON)
							.content(payload))
					.andExpect(status().isOk());

			JsonNode limit = getApplicationLimitSettings(groupId);
			assertThat(limit.get("applicationLimitEnabled").asBoolean()).isTrue();
			assertThat(limit.get("maxOpenApplications").asInt()).isEqualTo(4);
		}

		@Test
		void saveSettings_ApplicationLimit_AsStudent_Forbidden() throws Exception {
			TestUser head = createRandomTestUser(List.of("supervisor"));
			UUID groupId = createTestResearchGroup("Limit Forbidden Group", head.universityId());

			String payload = objectMapper.writeValueAsString(Map.of(
					"applicationLimitSettings", Map.of("applicationLimitEnabled", true, "maxOpenApplications", 1)
			));
			mockMvc.perform(MockMvcRequestBuilders.post("/v2/research-group-settings/{id}", groupId)
							.header("Authorization", createRandomAuthentication("student"))
							.contentType(MediaType.APPLICATION_JSON)
							.content(payload))
					.andExpect(status().isForbidden());

			assertThat(getApplicationLimitSettings(groupId).get("applicationLimitEnabled").asBoolean()).isFalse();
		}
	}

	@Nested
	class GetPhaseSettings {
		@Test
		void getPhaseSettings_ReturnsDefaults() throws Exception {
			TestUser head = createRandomTestUser(List.of("supervisor"));
			UUID groupId = createTestResearchGroup("Phase Settings Group", head.universityId());

			String response = mockMvc.perform(MockMvcRequestBuilders.get("/v2/research-group-settings/{id}/phase-settings", groupId)
							.header("Authorization", createRandomAdminAuthentication()))
					.andExpect(status().isOk())
					.andReturn().getResponse().getContentAsString();

			JsonNode json = objectMapper.readTree(response);
			assertThat(json.has("proposalPhaseActive")).isTrue();
		}

		@Test
		void getPhaseSettings_ReturnsSavedPhaseSettings() throws Exception {
			TestUser head = createRandomTestUser(List.of("supervisor"));
			UUID groupId = createTestResearchGroup("Saved Phase Group", head.universityId());

			String payload = objectMapper.writeValueAsString(Map.of(
					"phaseSettings", Map.of("proposalPhaseActive", false)
			));

			mockMvc.perform(MockMvcRequestBuilders.post("/v2/research-group-settings/{id}", groupId)
							.header("Authorization", createRandomAdminAuthentication())
							.contentType(MediaType.APPLICATION_JSON)
							.content(payload))
					.andExpect(status().isOk());

			String response = mockMvc.perform(MockMvcRequestBuilders.get("/v2/research-group-settings/{id}/phase-settings", groupId)
							.header("Authorization", createRandomAdminAuthentication()))
					.andExpect(status().isOk())
					.andReturn().getResponse().getContentAsString();

			JsonNode json = objectMapper.readTree(response);
			assertThat(json.get("proposalPhaseActive").asBoolean()).isFalse();
		}
	}
}
