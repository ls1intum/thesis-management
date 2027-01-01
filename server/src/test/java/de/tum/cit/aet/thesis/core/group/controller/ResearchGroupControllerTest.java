package de.tum.cit.aet.thesis.core.group.controller;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.hamcrest.Matchers.*;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import de.tum.cit.aet.thesis.core.application.controller.payload.CreateApplicationPayload;
import de.tum.cit.aet.thesis.core.group.controller.payload.CreateResearchGroupPayload;
import de.tum.cit.aet.thesis.core.group.controller.payload.WorkSuccessorsPayload;
import de.tum.cit.aet.thesis.core.group.repository.ResearchGroupRepository;
import de.tum.cit.aet.thesis.core.topic.controller.payload.ReplaceTopicPayload;
import de.tum.cit.aet.thesis.core.user.repository.UserRepository;
import de.tum.cit.aet.thesis.mock.BaseIntegrationTest;
import de.tum.cit.aet.thesis.thesis.constants.ThesisVisibility;
import de.tum.cit.aet.thesis.thesis.controller.payload.CreateThesisPayload;
import de.tum.cit.aet.thesis.thesis.controller.payload.UpdateThesisPayload;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Nested;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.http.MediaType;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.test.context.DynamicPropertyRegistry;
import org.springframework.test.context.DynamicPropertySource;
import org.springframework.test.web.servlet.ResultActions;
import org.springframework.test.web.servlet.request.MockMvcRequestBuilders;
import org.testcontainers.junit.jupiter.Testcontainers;
import tools.jackson.databind.JsonNode;

import java.time.Instant;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.UUID;

@Testcontainers
class ResearchGroupControllerTest extends BaseIntegrationTest {

	@DynamicPropertySource
	static void configureDynamicProperties(DynamicPropertyRegistry registry) {
		configureProperties(registry);
	}

	@Autowired
	private ResearchGroupRepository researchGroupRepository;

	@Autowired
	private UserRepository userRepository;

	@Autowired
	private JdbcTemplate testJdbcTemplate;

	@Nested
	class GetResearchGroups {
		@Test
		void getResearchGroups_AsAdmin_Success() throws Exception {
			TestUser head = createRandomTestUser(List.of("supervisor"));
			createTestResearchGroup("Test Group", head.universityId());

			mockMvc.perform(MockMvcRequestBuilders.get("/v2/research-groups")
							.header("Authorization", createRandomAdminAuthentication()))
					.andExpect(status().isOk())
					.andExpect(jsonPath("$.content", hasSize(greaterThanOrEqualTo(1))))
					.andExpect(jsonPath("$.totalElements", isA(Number.class)));
		}

		@Test
		void getResearchGroups_WithSearch_FiltersResults() throws Exception {
			TestUser head1 = createRandomTestUser(List.of("supervisor"));
			createTestResearchGroup("Alpha Group", head1.universityId());
			TestUser head2 = createRandomTestUser(List.of("supervisor"));
			createTestResearchGroup("Beta Group", head2.universityId());

			String response = mockMvc.perform(MockMvcRequestBuilders.get("/v2/research-groups")
							.header("Authorization", createRandomAdminAuthentication())
							.param("search", "Alpha"))
					.andExpect(status().isOk())
					.andReturn().getResponse().getContentAsString();

			JsonNode json = objectMapper.readTree(response);
			assertThat(json.get("content").size()).isEqualTo(1);
		}

		@Test
		void getResearchGroups_WithPagination_ReturnsPagedResults() throws Exception {
			for (int i = 0; i < 3; i++) {
				TestUser head = createRandomTestUser(List.of("supervisor"));
				createTestResearchGroup("Group " + i, head.universityId());
			}

			mockMvc.perform(MockMvcRequestBuilders.get("/v2/research-groups")
							.header("Authorization", createRandomAdminAuthentication())
							.param("page", "0")
							.param("limit", "2"))
					.andExpect(status().isOk())
					.andExpect(jsonPath("$.content", hasSize(2)))
					.andExpect(jsonPath("$.totalPages").value(2));
		}

		@Test
		void getResearchGroups_IncludeArchived_ShowsArchivedGroups() throws Exception {
			TestUser head = createRandomTestUser(List.of("supervisor"));
			UUID groupId = createTestResearchGroup("Archived Group", head.universityId());

			mockMvc.perform(MockMvcRequestBuilders.patch("/v2/research-groups/{id}/archive", groupId)
							.header("Authorization", createRandomAdminAuthentication()))
					.andExpect(status().isNoContent());

			String withoutArchived = mockMvc.perform(MockMvcRequestBuilders.get("/v2/research-groups")
							.header("Authorization", createRandomAdminAuthentication())
							.param("includeArchived", "false"))
					.andExpect(status().isOk())
					.andReturn().getResponse().getContentAsString();

			String withArchived = mockMvc.perform(MockMvcRequestBuilders.get("/v2/research-groups")
							.header("Authorization", createRandomAdminAuthentication())
							.param("includeArchived", "true"))
					.andExpect(status().isOk())
					.andReturn().getResponse().getContentAsString();

			JsonNode withoutJson = objectMapper.readTree(withoutArchived);
			JsonNode withJson = objectMapper.readTree(withArchived);
			assertThat(withJson.get("totalElements").asInt()).isGreaterThan(withoutJson.get("totalElements").asInt());
		}

		@Test
		void getResearchGroups_SearchByHeadName_FindsGroup() throws Exception {
			// Issue #523: search must also match the head user's first/last name.
			// TestUser sets both first and last name to the universityId, so we
			// can use a unique substring of the head's universityId as the query.
			TestUser headA = createRandomTestUser(List.of("supervisor"));
			UUID groupA = createTestResearchGroup("Group With Specific Head", headA.universityId());
			TestUser headB = createRandomTestUser(List.of("supervisor"));
			UUID groupB = createTestResearchGroup("Other Group", headB.universityId());

			String response = mockMvc.perform(MockMvcRequestBuilders.get("/v2/research-groups")
							.header("Authorization", createRandomAdminAuthentication())
							.param("search", headA.universityId()))
					.andExpect(status().isOk())
					.andReturn().getResponse().getContentAsString();

			JsonNode json = objectMapper.readTree(response);
			// groupA must be present, groupB must NOT be — otherwise the test
			// passes even if the search filter were silently dropped.
			assertThat(json.get("content").size()).isGreaterThanOrEqualTo(1);
			boolean foundA = false;
			boolean foundB = false;
			for (JsonNode entry : json.get("content")) {
				String id = entry.get("id").asString();
				if (groupA.toString().equals(id)) {
					foundA = true;
				}
				if (groupB.toString().equals(id)) {
					foundB = true;
				}
			}
			assertThat(foundA).as("expected to find group %s when searching by head name", groupA).isTrue();
			assertThat(foundB).as("expected to NOT find unrelated group %s", groupB).isFalse();
		}

		@Test
		void getResearchGroups_SearchEscapesLikeWildcards() throws Exception {
			// Issue #523 follow-up: a literal `%` from the user must not act as
			// a SQL ILIKE wildcard. Two groups with distinct heads exist
			// (other tests will also have inserted groups into the same
			// schema); searching for `%` must only match rows whose name,
			// abbreviation, or head name actually contains a literal `%`.
			TestUser headA = createRandomTestUser(List.of("supervisor"));
			createTestResearchGroup("Wildcards Test " + UUID.randomUUID(), headA.universityId());
			TestUser headB = createRandomTestUser(List.of("supervisor"));
			createTestResearchGroup("Another Wildcards Group " + UUID.randomUUID(), headB.universityId());

			String response = mockMvc.perform(MockMvcRequestBuilders.get("/v2/research-groups")
							.header("Authorization", createRandomAdminAuthentication())
							.param("search", "%"))
					.andExpect(status().isOk())
					.andReturn().getResponse().getContentAsString();

			JsonNode json = objectMapper.readTree(response);
			// Without escaping, `%` would match every row. With escaping, `%`
			// looks for a literal percent sign — TestUser fixtures don't
			// produce names containing `%`, so the result must be empty.
			// `@JsonInclude(NON_EMPTY)` strips an empty `content` array, so
			// we read totalElements instead.
			assertThat(json.get("totalElements").asInt())
					.as("escaped %% search must not match rows without a literal %%")
					.isZero();
		}

		@Test
		void getResearchGroups_AsNonAdmin_ReturnsOwnGroup() throws Exception {
			TestUser advisor = createRandomTestUser(List.of("advisor"));
			UUID groupId = createTestResearchGroup("Advisor Group", advisor.universityId());

			mockMvc.perform(MockMvcRequestBuilders.get("/v2/research-groups")
							.header("Authorization", generateTestAuthenticationHeader(advisor.universityId(), List.of("advisor"))))
					.andExpect(status().isOk())
					.andExpect(jsonPath("$.content", hasSize(1)));
		}
	}

	@Nested
	class GetLightResearchGroups {
		@Test
		void getLightResearchGroups_Success() throws Exception {
			TestUser head = createRandomTestUser(List.of("supervisor"));
			createTestResearchGroup("Light Group", head.universityId());

			mockMvc.perform(MockMvcRequestBuilders.get("/v2/research-groups/light")
							.header("Authorization", createRandomAdminAuthentication()))
					.andExpect(status().isOk())
					.andExpect(jsonPath("$", hasSize(greaterThanOrEqualTo(1))));
		}

		@Test
		void getLightResearchGroups_WithSearch_FiltersResults() throws Exception {
			TestUser head = createRandomTestUser(List.of("supervisor"));
			createTestResearchGroup("Unique Name XYZ", head.universityId());

			String response = mockMvc.perform(MockMvcRequestBuilders.get("/v2/research-groups/light")
							.header("Authorization", createRandomAdminAuthentication())
							.param("search", "Unique Name XYZ"))
					.andExpect(status().isOk())
					.andReturn().getResponse().getContentAsString();

			JsonNode json = objectMapper.readTree(response);
			assertThat(json.size()).isEqualTo(1);
		}
	}

	@Nested
	class GetActiveLightResearchGroups {
		@Test
		void getActiveLightResearchGroups_AsAdmin_ReturnsAll() throws Exception {
			TestUser head = createRandomTestUser(List.of("supervisor"));
			createTestResearchGroup("Active Group", head.universityId());

			mockMvc.perform(MockMvcRequestBuilders.get("/v2/research-groups/light/active")
							.header("Authorization", createRandomAdminAuthentication()))
					.andExpect(status().isOk())
					.andExpect(jsonPath("$", hasSize(greaterThanOrEqualTo(1))));
		}

		@Test
		void getActiveLightResearchGroups_AsMember_ReturnsOwnGroup() throws Exception {
			TestUser advisor = createRandomTestUser(List.of("advisor"));
			createTestResearchGroup("Member Group", advisor.universityId());

			mockMvc.perform(MockMvcRequestBuilders.get("/v2/research-groups/light/active")
							.header("Authorization", generateTestAuthenticationHeader(advisor.universityId(), List.of("advisor"))))
					.andExpect(status().isOk())
					.andExpect(jsonPath("$", hasSize(1)));
		}
	}

	@Nested
	class GetResearchGroupById {
		@Test
		void getResearchGroup_Success() throws Exception {
			TestUser head = createRandomTestUser(List.of("supervisor"));
			UUID groupId = createTestResearchGroup("Specific Group", head.universityId());

			mockMvc.perform(MockMvcRequestBuilders.get("/v2/research-groups/{id}", groupId)
							.header("Authorization", createRandomAdminAuthentication()))
					.andExpect(status().isOk())
					.andExpect(jsonPath("$.id").value(groupId.toString()));
		}

		@Test
		void getResearchGroup_NotFound() throws Exception {
			mockMvc.perform(MockMvcRequestBuilders.get("/v2/research-groups/{id}", UUID.randomUUID())
							.header("Authorization", createRandomAdminAuthentication()))
					.andExpect(status().isNotFound());
		}

		@Test
		void getResearchGroup_IncludesMemberCount() throws Exception {
			// Issue #524: ResearchGroupDto must include memberCount, populated
			// for both the single-group and list endpoints.
			TestUser head = createRandomTestUser(List.of("supervisor"));
			UUID groupId = createTestResearchGroup("Group With Members", head.universityId());

			// Assign three users to the group: the head and two additional members.
			TestUser member1 = createRandomTestUser(List.of("advisor"));
			TestUser member2 = createRandomTestUser(List.of("advisor"));
			testJdbcTemplate.update(
					"UPDATE users SET research_group_id = ?::uuid WHERE user_id IN (?::uuid, ?::uuid, ?::uuid)",
					groupId.toString(),
					head.userId().toString(),
					member1.userId().toString(),
					member2.userId().toString());

			// Single-group endpoint exposes the count.
			String single = mockMvc.perform(MockMvcRequestBuilders.get("/v2/research-groups/{id}", groupId)
							.header("Authorization", createRandomAdminAuthentication()))
					.andExpect(status().isOk())
					.andReturn().getResponse().getContentAsString();
			JsonNode singleJson = objectMapper.readTree(single);
			assertThat(singleJson.has("memberCount"))
					.as("expected memberCount field on single-group response")
					.isTrue();
			assertThat(singleJson.get("memberCount").asInt()).isEqualTo(3);

			// List endpoint also exposes the count for the same group.
			String list = mockMvc.perform(MockMvcRequestBuilders.get("/v2/research-groups")
							.header("Authorization", createRandomAdminAuthentication())
							.param("search", "Group With Members"))
					.andExpect(status().isOk())
					.andReturn().getResponse().getContentAsString();
			JsonNode listJson = objectMapper.readTree(list);
			JsonNode found = null;
			for (JsonNode entry : listJson.get("content")) {
				if (groupId.toString().equals(entry.get("id").asString())) {
					found = entry;
					break;
				}
			}
			assertThat(found).as("expected the test group to be in the list response").isNotNull();
			assertThat(found.has("memberCount")).isTrue();
			assertThat(found.get("memberCount").asInt()).isEqualTo(3);
		}
	}

	@Nested
	class GetApplicationLimit {
		private void enableApplicationLimit(UUID groupId, int maxOpenApplications) throws Exception {
			mockMvc.perform(MockMvcRequestBuilders.post("/v2/research-group-settings/{id}", groupId)
							.header("Authorization", createRandomAdminAuthentication())
							.contentType(MediaType.APPLICATION_JSON)
							.content(objectMapper.writeValueAsString(Map.of("applicationLimitSettings",
									Map.of("applicationLimitEnabled", true, "maxOpenApplications", maxOpenApplications)))))
					.andExpect(status().isOk());
		}

		private UUID createSuggestedApplication(String authorization, UUID groupId, String state) throws Exception {
			createTestEmailTemplate("APPLICATION_CREATED_CHAIR");
			createTestEmailTemplate("APPLICATION_CREATED_STUDENT");
			CreateApplicationPayload payload = new CreateApplicationPayload(
					null, "Suggested Thesis", "MASTER", Instant.now(), "Motivation", groupId, true);

			String response = mockMvc.perform(MockMvcRequestBuilders.post("/v2/applications")
							.header("Authorization", authorization)
							.contentType(MediaType.APPLICATION_JSON)
							.content(objectMapper.writeValueAsString(payload)))
					.andExpect(status().isOk())
					.andReturn().getResponse().getContentAsString();
			UUID applicationId = UUID.fromString(objectMapper.readTree(response).get("applicationId").asString());

			// Only one suggested topic can be pending (not assessed) at a time, so move it to its final state right away.
			testJdbcTemplate.update("UPDATE applications SET state = ? WHERE application_id = ?::uuid",
					state, applicationId.toString());
			return applicationId;
		}

		@Test
		void getApplicationLimit_WithoutLimit_ReturnsNothing() throws Exception {
			TestUser head = createRandomTestUser(List.of("supervisor"));
			UUID groupId = createTestResearchGroup("No Limit Group", head.universityId());

			String response = mockMvc.perform(MockMvcRequestBuilders.get("/v2/research-groups/{id}/application-limit", groupId)
							.header("Authorization", createRandomAuthentication("student")))
					.andExpect(status().isOk())
					.andReturn().getResponse().getContentAsString();

			JsonNode json = objectMapper.readTree(response);
			assertThat(json.has("maxOpenApplications")).isFalse();
			assertThat(json.has("openApplications")).isFalse();
		}

		@Test
		void getApplicationLimit_Anonymous_ReturnsOnlyLimit() throws Exception {
			TestUser head = createRandomTestUser(List.of("supervisor"));
			UUID groupId = createTestResearchGroup("Anonymous Limit Group", head.universityId());
			enableApplicationLimit(groupId, 3);
			createSuggestedApplication(createRandomAuthentication("student"), groupId, "NOT_ASSESSED");

			String response = mockMvc.perform(MockMvcRequestBuilders.get("/v2/research-groups/{id}/application-limit", groupId))
					.andExpect(status().isOk())
					.andReturn().getResponse().getContentAsString();

			JsonNode json = objectMapper.readTree(response);
			assertThat(json.get("maxOpenApplications").asInt()).isEqualTo(3);
			assertThat(json.has("openApplications")).isFalse();
		}

		@Test
		void getApplicationLimit_AsStudent_CountsOnlyOwnOpenApplicationsInGroup() throws Exception {
			TestUser head = createRandomTestUser(List.of("supervisor"));
			UUID groupId = createTestResearchGroup("Counted Limit Group", head.universityId());
			TestUser otherHead = createRandomTestUser(List.of("supervisor"));
			UUID otherGroupId = createTestResearchGroup("Other Limit Group", otherHead.universityId());

			String student = createRandomAuthentication("student");
			// Not counted: another research group, and closed applications in this group.
			createSuggestedApplication(student, otherGroupId, "INTERVIEWING");
			createSuggestedApplication(student, groupId, "REJECTED");
			createSuggestedApplication(student, groupId, "ACCEPTED");
			// Counted: open applications in this group.
			createSuggestedApplication(student, groupId, "INTERVIEWING");
			createSuggestedApplication(student, groupId, "NOT_ASSESSED");
			// Not counted: another student's open application in this group.
			createSuggestedApplication(createRandomAuthentication("student"), groupId, "NOT_ASSESSED");
			enableApplicationLimit(groupId, 3);

			String response = mockMvc.perform(MockMvcRequestBuilders.get("/v2/research-groups/{id}/application-limit", groupId)
							.header("Authorization", student))
					.andExpect(status().isOk())
					.andReturn().getResponse().getContentAsString();

			JsonNode json = objectMapper.readTree(response);
			assertThat(json.get("maxOpenApplications").asInt()).isEqualTo(3);
			assertThat(json.get("openApplications").asLong()).isEqualTo(2);
		}

		@Test
		void getApplicationLimit_AsStudentWithoutApplications_ReturnsZero() throws Exception {
			TestUser head = createRandomTestUser(List.of("supervisor"));
			UUID groupId = createTestResearchGroup("Zero Limit Group", head.universityId());
			enableApplicationLimit(groupId, 1);

			String response = mockMvc.perform(MockMvcRequestBuilders.get("/v2/research-groups/{id}/application-limit", groupId)
							.header("Authorization", createRandomAuthentication("student")))
					.andExpect(status().isOk())
					.andReturn().getResponse().getContentAsString();

			JsonNode json = objectMapper.readTree(response);
			assertThat(json.get("maxOpenApplications").asInt()).isEqualTo(1);
			assertThat(json.get("openApplications").asLong()).isZero();
		}

		@Test
		void getApplicationLimit_UnknownGroup_ReturnsNotFound() throws Exception {
			mockMvc.perform(MockMvcRequestBuilders.get("/v2/research-groups/{id}/application-limit", UUID.randomUUID()))
					.andExpect(status().isNotFound());
		}
	}

	@Nested
	class GetResearchGroupMembers {
		@Test
		void getMembers_AsAdmin_Success() throws Exception {
			TestUser head = createRandomTestUser(List.of("supervisor"));
			UUID groupId = createTestResearchGroup("Members Group", head.universityId());

			mockMvc.perform(MockMvcRequestBuilders.get("/v2/research-groups/{id}/members", groupId)
							.header("Authorization", createRandomAdminAuthentication()))
					.andExpect(status().isOk())
					.andExpect(jsonPath("$.content", isA(List.class)));
		}

		@Test
		void getMembers_AsStudent_Forbidden() throws Exception {
			TestUser head = createRandomTestUser(List.of("supervisor"));
			UUID groupId = createTestResearchGroup("Forbidden Group", head.universityId());

			mockMvc.perform(MockMvcRequestBuilders.get("/v2/research-groups/{id}/members", groupId)
							.header("Authorization", createRandomAuthentication("student")))
					.andExpect(status().isForbidden());
		}
	}

	@Nested
	class CreateResearchGroup {
		@Test
		void createResearchGroup_AsAdmin_Success() throws Exception {
			TestUser head = createRandomTestUser(List.of("student"));

			CreateResearchGroupPayload payload = new CreateResearchGroupPayload(
					head.universityId(), "New Research Group " + UUID.randomUUID(),
					"NRG-" + UUID.randomUUID().toString().substring(0, 6),
					"Garching", "A test description", "https://example.com"
			);

			String response = mockMvc.perform(MockMvcRequestBuilders.post("/v2/research-groups")
							.header("Authorization", createRandomAdminAuthentication())
							.contentType(MediaType.APPLICATION_JSON)
							.content(objectMapper.writeValueAsString(payload)))
					.andExpect(status().isOk())
					.andReturn().getResponse().getContentAsString();

			JsonNode json = objectMapper.readTree(response);
			assertThat(json.get("name").asString()).contains("New Research Group");
			assertThat(json.get("id").asString()).isNotBlank();
		}

		@Test
		void createResearchGroup_AsStudent_Forbidden() throws Exception {
			TestUser head = createRandomTestUser(List.of("student"));

			CreateResearchGroupPayload payload = new CreateResearchGroupPayload(
					head.universityId(), "Forbidden Group", "FG",
					null, null, null
			);

			mockMvc.perform(MockMvcRequestBuilders.post("/v2/research-groups")
							.header("Authorization", createRandomAuthentication("student"))
							.contentType(MediaType.APPLICATION_JSON)
							.content(objectMapper.writeValueAsString(payload)))
					.andExpect(status().isForbidden());
		}

		@Test
		void createResearchGroup_WithTakenName_IsRefusedAndKeepsTheHeadsRoles() throws Exception {
			UUID existing = createTestResearchGroup("Taken name", createRandomTestUser(List.of("supervisor")).universityId());
			String name = researchGroupRepository.findById(existing).orElseThrow().getName();
			TestUser candidate = createRandomTestUser(List.of("student"));

			CreateResearchGroupPayload payload = new CreateResearchGroupPayload(
					candidate.universityId(), name, "TN-" + UUID.randomUUID().toString().substring(0, 6),
					null, null, null
			);
			mockMvc.perform(MockMvcRequestBuilders.post("/v2/research-groups")
							.header("Authorization", createRandomAdminAuthentication())
							.contentType(MediaType.APPLICATION_JSON)
							.content(objectMapper.writeValueAsString(payload)))
					.andExpect(status().isConflict());

			// Without a transaction nothing undoes a role change, so the refusal has to come before it.
			var user = userRepository.findById(candidate.userId()).orElseThrow();
			assertThat(user.hasAnyGroup("student")).isTrue();
			assertThat(user.hasAnyGroup("supervisor", "advisor", "group-admin")).isFalse();
			assertThat(user.getResearchGroup()).isNull();
		}

		@Test
		void createResearchGroup_WithTakenAbbreviation_IsRefusedAndKeepsTheHeadsRoles() throws Exception {
			String abbreviation = "TA-" + UUID.randomUUID().toString().substring(0, 6);
			UUID existing = createTestResearchGroup("Abbreviation owner " + UUID.randomUUID(),
					createRandomTestUser(List.of("supervisor")).universityId());
			researchGroupRepository.findById(existing).ifPresent(group -> {
				group.setAbbreviation(abbreviation);
				researchGroupRepository.save(group);
			});
			TestUser candidate = createRandomTestUser(List.of("student"));

			CreateResearchGroupPayload payload = new CreateResearchGroupPayload(
					candidate.universityId(), "Another name " + UUID.randomUUID(), abbreviation, null, null, null
			);
			mockMvc.perform(MockMvcRequestBuilders.post("/v2/research-groups")
							.header("Authorization", createRandomAdminAuthentication())
							.contentType(MediaType.APPLICATION_JSON)
							.content(objectMapper.writeValueAsString(payload)))
					.andExpect(status().isConflict());

			var user = userRepository.findById(candidate.userId()).orElseThrow();
			assertThat(user.hasAnyGroup("supervisor", "advisor", "group-admin")).isFalse();
		}

		@Test
		void createResearchGroup_DuplicateHead_ReturnsError() throws Exception {
			TestUser head = createRandomTestUser(List.of("supervisor"));
			createTestResearchGroup("First Group", head.universityId());

			CreateResearchGroupPayload payload = new CreateResearchGroupPayload(
					head.universityId(), "Second Group " + UUID.randomUUID(),
					"SG-" + UUID.randomUUID().toString().substring(0, 6),
					null, null, null
			);

			mockMvc.perform(MockMvcRequestBuilders.post("/v2/research-groups")
							.header("Authorization", createRandomAdminAuthentication())
							.contentType(MediaType.APPLICATION_JSON)
							.content(objectMapper.writeValueAsString(payload)))
					.andExpect(status().isForbidden());
		}
	}

	@Nested
	class UpdateResearchGroup {
		@Test
		void updateResearchGroup_Success() throws Exception {
			TestUser head = createRandomTestUser(List.of("supervisor"));
			UUID groupId = createTestResearchGroup("Original Group", head.universityId());

			CreateResearchGroupPayload payload = new CreateResearchGroupPayload(
					head.universityId(), "Updated Group " + UUID.randomUUID(),
					UUID.randomUUID().toString(), null, "Updated description", null
			);

			String response = mockMvc.perform(MockMvcRequestBuilders.put("/v2/research-groups/{id}", groupId)
							.header("Authorization", createRandomAdminAuthentication())
							.contentType(MediaType.APPLICATION_JSON)
							.content(objectMapper.writeValueAsString(payload)))
					.andExpect(status().isOk())
					.andReturn().getResponse().getContentAsString();

			JsonNode json = objectMapper.readTree(response);
			assertThat(json.get("name").asString()).contains("Updated Group");
			assertThat(json.get("description").asString()).isEqualTo("Updated description");
		}

		@Test
		void updateResearchGroup_ChangeHead_Success() throws Exception {
			TestUser oldHead = createRandomTestUser(List.of("supervisor"));
			UUID groupId = createTestResearchGroup("Head Change Group", oldHead.universityId());

			// Create new head user
			TestUser newHead = createRandomTestUser(List.of("supervisor"));

			CreateResearchGroupPayload payload = new CreateResearchGroupPayload(
					newHead.universityId(), "Head Change Group " + UUID.randomUUID(),
					UUID.randomUUID().toString(), null, "Changed head", null
			);

			String response = mockMvc.perform(MockMvcRequestBuilders.put("/v2/research-groups/{id}", groupId)
							.header("Authorization", createRandomAdminAuthentication())
							.contentType(MediaType.APPLICATION_JSON)
							.content(objectMapper.writeValueAsString(payload)))
					.andExpect(status().isOk())
					.andReturn().getResponse().getContentAsString();

			JsonNode json = objectMapper.readTree(response);
			assertThat(json.get("head").get("userId").asString()).isEqualTo(newHead.userId().toString());
		}

		@Test
		void updateResearchGroup_Archived_ReturnsForbidden() throws Exception {
			TestUser head = createRandomTestUser(List.of("supervisor"));
			UUID groupId = createTestResearchGroup("To Archive", head.universityId());

			mockMvc.perform(MockMvcRequestBuilders.patch("/v2/research-groups/{id}/archive", groupId)
							.header("Authorization", createRandomAdminAuthentication()))
					.andExpect(status().isNoContent());

			CreateResearchGroupPayload payload = new CreateResearchGroupPayload(
					head.universityId(), "Trying Update", UUID.randomUUID().toString(),
					null, null, null
			);

			mockMvc.perform(MockMvcRequestBuilders.put("/v2/research-groups/{id}", groupId)
							.header("Authorization", createRandomAdminAuthentication())
							.contentType(MediaType.APPLICATION_JSON)
							.content(objectMapper.writeValueAsString(payload)))
					.andExpect(status().isForbidden());
		}
	}

	@Nested
	class ArchiveResearchGroup {
		@Test
		void archiveResearchGroup_AsAdmin_Success() throws Exception {
			TestUser head = createRandomTestUser(List.of("supervisor"));
			UUID groupId = createTestResearchGroup("To Archive Group", head.universityId());

			mockMvc.perform(MockMvcRequestBuilders.patch("/v2/research-groups/{id}/archive", groupId)
							.header("Authorization", createRandomAdminAuthentication()))
					.andExpect(status().isNoContent());

			assertThat(researchGroupRepository.findById(groupId).get().isArchived()).isTrue();
		}

		@Test
		void archiveResearchGroup_AsStudent_Forbidden() throws Exception {
			TestUser head = createRandomTestUser(List.of("supervisor"));
			UUID groupId = createTestResearchGroup("Student Archive", head.universityId());

			mockMvc.perform(MockMvcRequestBuilders.patch("/v2/research-groups/{id}/archive", groupId)
							.header("Authorization", createRandomAuthentication("student")))
					.andExpect(status().isForbidden());
		}
	}

	@Nested
	class AssignUserToResearchGroup {
		@Test
		void assignUser_Success() throws Exception {
			TestUser head = createRandomTestUser(List.of("supervisor"));
			UUID groupId = createTestResearchGroup("Assign Group", head.universityId());
			TestUser newUser = createRandomTestUser(List.of("student"));

			mockMvc.perform(MockMvcRequestBuilders.put("/v2/research-groups/{id}/assign/{username}", groupId, newUser.universityId())
							.header("Authorization", createRandomAdminAuthentication()))
					.andExpect(status().isOk())
					.andExpect(jsonPath("$.universityId").value(newUser.universityId()));
		}

		@Test
		void assignUser_AlreadyAssigned_ReturnsForbidden() throws Exception {
			TestUser head = createRandomTestUser(List.of("supervisor"));
			UUID groupId = createTestResearchGroup("Duplicate Assign", head.universityId());
			TestUser newUser = createRandomTestUser(List.of("student"));

			mockMvc.perform(MockMvcRequestBuilders.put("/v2/research-groups/{id}/assign/{username}", groupId, newUser.universityId())
							.header("Authorization", createRandomAdminAuthentication()))
					.andExpect(status().isOk());

			TestUser head2 = createRandomTestUser(List.of("supervisor"));
			UUID groupId2 = createTestResearchGroup("Another Group", head2.universityId());

			mockMvc.perform(MockMvcRequestBuilders.put("/v2/research-groups/{id}/assign/{username}", groupId2, newUser.universityId())
							.header("Authorization", createRandomAdminAuthentication()))
					.andExpect(status().isForbidden());
		}

		@Test
		void assignUser_ArchivedGroup_ReturnsForbidden() throws Exception {
			TestUser head = createRandomTestUser(List.of("supervisor"));
			UUID groupId = createTestResearchGroup("Archived Assign", head.universityId());

			mockMvc.perform(MockMvcRequestBuilders.patch("/v2/research-groups/{id}/archive", groupId)
							.header("Authorization", createRandomAdminAuthentication()))
					.andExpect(status().isNoContent());

			TestUser newUser = createRandomTestUser(List.of("student"));

			mockMvc.perform(MockMvcRequestBuilders.put("/v2/research-groups/{id}/assign/{username}", groupId, newUser.universityId())
							.header("Authorization", createRandomAdminAuthentication()))
					.andExpect(status().isForbidden());
		}
	}

	@Nested
	class GetOpenWorkOfMember {
		private TestUser head;
		private TestUser member;
		private UUID groupId;

		@BeforeEach
		void createGroupWithMember() throws Exception {
			createTestEmailTemplate("THESIS_CREATED");
			head = createRandomTestUser(List.of("supervisor", "advisor"));
			groupId = createTestResearchGroup("Open Work Group", head.universityId());
			member = createRandomTestUser(List.of("student"));

			mockMvc.perform(MockMvcRequestBuilders.put("/v2/research-groups/{id}/assign/{username}", groupId, member.universityId())
							.header("Authorization", createRandomAdminAuthentication()))
					.andExpect(status().isOk());
			mockMvc.perform(MockMvcRequestBuilders.put("/v2/research-groups/{id}/member/{userId}/role", groupId, member.userId())
							.param("role", "supervisor")
							.header("Authorization", createRandomAdminAuthentication()))
					.andExpect(status().isOk());
		}

		private UUID createTopic(String title, TestUser examiner, TestUser supervisor, boolean isDraft) throws Exception {
			ReplaceTopicPayload payload = new ReplaceTopicPayload(title, Set.of("MASTER"), "Problem Statement",
					"Requirements", "Goals", "References", List.of(examiner.userId()), List.of(supervisor.userId()),
					groupId, null, null, isDraft);

			return create("/v2/topics", payload, "topicId");
		}

		private UUID createThesis(String title, TestUser student, TestUser examiner, TestUser supervisor) throws Exception {
			CreateThesisPayload payload = new CreateThesisPayload(title, "MASTER", "ENGLISH",
					List.of(student.userId()), List.of(supervisor.userId()), List.of(examiner.userId()), groupId);

			return create("/v2/theses", payload, "thesisId");
		}

		private UUID create(String url, Object payload, String idField) throws Exception {
			String response = mockMvc.perform(MockMvcRequestBuilders.post(url)
							.header("Authorization", createRandomAdminAuthentication())
							.contentType(MediaType.APPLICATION_JSON)
							.content(objectMapper.writeValueAsString(payload)))
					.andExpect(status().isOk())
					.andReturn().getResponse().getContentAsString();

			return UUID.fromString(objectMapper.readTree(response).get(idField).asString());
		}

		private ResultActions getOpenWork(String authorization) throws Exception {
			return mockMvc.perform(MockMvcRequestBuilders
					.get("/v2/research-groups/{id}/members/{userId}/open-work", groupId, member.userId())
					.header("Authorization", authorization));
		}

		private String authenticationOfHead() {
			return generateTestAuthenticationHeader(head.universityId(), List.of("supervisor", "advisor", "group-admin"));
		}

		@Test
		void getOpenWork_ListsOpenTopicsAndThesesOfMember() throws Exception {
			UUID supervised = createTopic("Supervised topic", head, member, false);
			UUID draftWithBothRoles = createTopic("Draft topic", member, member, true);
			createTopic("Topic of the head", head, head, false);
			UUID closed = createTopic("Closed topic", member, member, false);
			testJdbcTemplate.update("UPDATE topics SET closed_at = now() WHERE topic_id = ?", closed);

			TestUser student = createRandomTestUser(List.of("student"));
			UUID examined = createThesis("Examined thesis", student, member, head);
			UUID supervisedThesis = createThesis("Supervised thesis", student, head, member);
			createThesis("Thesis of the head", student, head, head);
			createThesis("Own thesis", member, head, head);
			UUID finished = createThesis("Finished thesis", student, member, member);
			testJdbcTemplate.update("UPDATE theses SET state = 'FINISHED' WHERE thesis_id = ?", finished);
			UUID droppedOut = createThesis("Dropped out thesis", student, member, member);
			testJdbcTemplate.update("UPDATE theses SET state = 'DROPPED_OUT' WHERE thesis_id = ?", droppedOut);

			getOpenWork(authenticationOfHead())
					.andExpect(status().isOk())
					.andExpect(jsonPath("$.topics[*].id", contains(supervised.toString(), draftWithBothRoles.toString())))
					.andExpect(jsonPath("$.topics[*].title", contains("Supervised topic", "Draft topic")))
					.andExpect(jsonPath("$.theses[*].id", contains(examined.toString(), supervisedThesis.toString())))
					.andExpect(jsonPath("$.theses[*].title", contains("Examined thesis", "Supervised thesis")));
		}

		@Test
		void getOpenWork_OfAnotherGroup_IsNotListed() throws Exception {
			UUID topicId = createTopic("Moved topic", member, member, false);
			UUID thesisId = createThesis("Moved thesis", createRandomTestUser(List.of("student")), member, member);
			UUID otherGroupId = createDefaultResearchGroup();
			testJdbcTemplate.update("UPDATE topics SET research_group_id = ? WHERE topic_id = ?", otherGroupId, topicId);
			testJdbcTemplate.update("UPDATE theses SET research_group_id = ? WHERE thesis_id = ?", otherGroupId, thesisId);

			getOpenWork(createRandomAdminAuthentication())
					.andExpect(status().isOk())
					.andExpect(jsonPath("$.topics").doesNotExist())
					.andExpect(jsonPath("$.theses").doesNotExist());
		}

		@Test
		void getOpenWork_ListsPrivateThesesThatTheGroupAdminCanOpen() throws Exception {
			UUID thesis = createThesis("Private thesis", createRandomTestUser(List.of("student")), member, member);
			testJdbcTemplate.update("UPDATE theses SET visibility = 'PRIVATE' WHERE thesis_id = ?", thesis);

			getOpenWork(authenticationOfHead())
					.andExpect(status().isOk())
					.andExpect(jsonPath("$.theses[*].id", contains(thesis.toString())));
			mockMvc.perform(MockMvcRequestBuilders.get("/v2/theses/{id}", thesis).header("Authorization", authenticationOfHead()))
					.andExpect(status().isOk());
			// The comments stay between the people of the thesis
			mockMvc.perform(MockMvcRequestBuilders.get("/v2/theses/{id}/comments", thesis).header("Authorization", authenticationOfHead()))
					.andExpect(status().isForbidden());
		}

		private ResultActions removeMember(String authorization, String examiner, String supervisor) throws Exception {
			return mockMvc.perform(MockMvcRequestBuilders.put("/v2/research-groups/{id}/remove/{userId}", groupId, member.userId())
					.header("Authorization", authorization)
					.contentType(MediaType.APPLICATION_JSON)
					.content(objectMapper.writeValueAsString(new WorkSuccessorsPayload(examiner, supervisor))));
		}

		private ResultActions changeHead(String authorization, TestUser newHead, WorkSuccessorsPayload successors) throws Exception {
			return mockMvc.perform(MockMvcRequestBuilders.put("/v2/research-groups/{id}", groupId)
					.header("Authorization", authorization)
					.contentType(MediaType.APPLICATION_JSON)
					.content(objectMapper.writeValueAsString(new CreateResearchGroupPayload(newHead.universityId(),
							"New head " + UUID.randomUUID(), UUID.randomUUID().toString(), null, null, null, null, null, successors))));
		}

		private TestUser addSupervisor() throws Exception {
			TestUser user = createRandomTestUser(List.of("student"));
			mockMvc.perform(MockMvcRequestBuilders.put("/v2/research-groups/{id}/assign/{username}", groupId, user.universityId())
							.header("Authorization", createRandomAdminAuthentication()))
					.andExpect(status().isOk());
			return user;
		}

		/** The holders of the staff roles in their order, such as "EXAMINER:id". */
		private List<String> staffOf(String table, String idColumn, UUID id) {
			return testJdbcTemplate.queryForList("SELECT role || ':' || user_id FROM " + table + " WHERE " + idColumn
					+ " = ? AND role <> 'STUDENT' ORDER BY role, position", String.class, id);
		}

		private List<String> staffOfTopic(UUID topicId) {
			return staffOf("topic_roles", "topic_id", topicId);
		}

		private List<String> staffOfThesis(UUID thesisId) {
			return staffOf("thesis_roles", "thesis_id", thesisId);
		}

		private boolean isMember(TestUser user) {
			return Boolean.TRUE.equals(testJdbcTemplate.queryForObject(
					"SELECT research_group_id IS NOT NULL FROM users WHERE user_id = ?", Boolean.class, user.userId()));
		}

		@Test
		void getOpenWork_NamesTheRolesOfTheListedWork() throws Exception {
			createTopic("Supervised topic", head, member, false);
			getOpenWork(authenticationOfHead()).andExpect(jsonPath("$.roles", contains("SUPERVISOR")));

			createThesis("Examined thesis", createRandomTestUser(List.of("student")), member, head);
			getOpenWork(authenticationOfHead()).andExpect(jsonPath("$.roles", containsInAnyOrder("SUPERVISOR", "EXAMINER")));
		}

		@Test
		void removeMember_HandsOverOpenWorkToTheSuccessors() throws Exception {
			TestUser colleague = addSupervisor();
			TestUser student = createRandomTestUser(List.of("student"));
			UUID topic = createTopic("Topic with both roles", member, member, false);
			UUID thesis = createThesis("Thesis with both roles", student, member, member);
			UUID alreadyExaminedByHead = createThesis("Thesis of the head", student, head, member);
			UUID finished = createThesis("Finished thesis", student, member, member);
			testJdbcTemplate.update("UPDATE theses SET state = 'FINISHED' WHERE thesis_id = ?", finished);
			UUID closed = createTopic("Closed topic", member, member, false);
			testJdbcTemplate.update("UPDATE topics SET closed_at = now() WHERE topic_id = ?", closed);

			removeMember(authenticationOfHead(), head.universityId(), colleague.universityId()).andExpect(status().isOk());

			List<String> successors = List.of("EXAMINER:" + head.userId(), "SUPERVISOR:" + colleague.userId());
			List<String> unchanged = List.of("EXAMINER:" + member.userId(), "SUPERVISOR:" + member.userId());
			assertThat(staffOfTopic(topic)).isEqualTo(successors);
			assertThat(staffOfThesis(thesis)).isEqualTo(successors);
			assertThat(staffOfThesis(alreadyExaminedByHead)).isEqualTo(successors);
			assertThat(staffOfThesis(finished)).isEqualTo(unchanged);
			assertThat(staffOfTopic(closed)).isEqualTo(unchanged);
			assertThat(testJdbcTemplate.queryForObject("SELECT count(*) FROM thesis_roles WHERE thesis_id = ? AND role = 'STUDENT'",
					Integer.class, thesis)).isEqualTo(1);
			assertThat(isMember(member)).isFalse();
		}

		@Test
		void removeMember_KeepsTheRoleWithoutSuccessor() throws Exception {
			UUID topic = createTopic("Topic with both roles", member, member, false);
			UUID thesis = createThesis("Thesis with both roles", createRandomTestUser(List.of("student")), member, member);

			removeMember(authenticationOfHead(), null, head.universityId()).andExpect(status().isOk());

			List<String> expected = List.of("EXAMINER:" + member.userId(), "SUPERVISOR:" + head.userId());
			assertThat(staffOfTopic(topic)).isEqualTo(expected);
			assertThat(staffOfThesis(thesis)).isEqualTo(expected);
		}

		@Test
		void removeMember_SuccessorWhoAlreadyHasTheRole_HoldsItOnce() throws Exception {
			UUID topic = createTopic("Topic", head, member, false);
			testJdbcTemplate.update("INSERT INTO topic_roles (topic_id, user_id, role, position, assigned_at, assigned_by) "
					+ "VALUES (?, ?, 'SUPERVISOR', 1, now(), ?)", topic, head.userId(), head.userId());
			UUID thesis = createThesis("Thesis", createRandomTestUser(List.of("student")), head, member);
			testJdbcTemplate.update("INSERT INTO thesis_roles (thesis_id, user_id, role, position, assigned_at, assigned_by) "
					+ "VALUES (?, ?, 'SUPERVISOR', 1, now(), ?)", thesis, head.userId(), head.userId());

			removeMember(authenticationOfHead(), null, head.universityId()).andExpect(status().isOk());

			List<String> expected = List.of("EXAMINER:" + head.userId(), "SUPERVISOR:" + head.userId());
			assertThat(staffOfTopic(topic)).isEqualTo(expected);
			assertThat(staffOfThesis(thesis)).isEqualTo(expected);
		}

		@Test
		void removeMember_UnsuitableSuccessor_ChangesNothing() throws Exception {
			TestUser colleague = addSupervisor();
			TestUser outsider = createRandomTestUser(List.of("supervisor", "advisor"));
			UUID thesis = createThesis("Thesis", createRandomTestUser(List.of("student")), member, member);
			UUID thesisOfColleague = createThesis("Thesis of the colleague", colleague, member, member);

			// Not an examiner, not in the group, the member themselves, and the student of a thesis
			removeMember(authenticationOfHead(), colleague.universityId(), null).andExpect(status().isBadRequest());
			removeMember(authenticationOfHead(), null, outsider.universityId()).andExpect(status().isBadRequest());
			removeMember(authenticationOfHead(), null, member.universityId()).andExpect(status().isBadRequest());
			removeMember(authenticationOfHead(), null, colleague.universityId()).andExpect(status().isBadRequest());

			List<String> unchanged = List.of("EXAMINER:" + member.userId(), "SUPERVISOR:" + member.userId());
			assertThat(staffOfThesis(thesis)).isEqualTo(unchanged);
			assertThat(staffOfThesis(thesisOfColleague)).isEqualTo(unchanged);
			assertThat(isMember(member)).isTrue();
		}

		@Test
		void removeMember_HandsOverPrivateTheses() throws Exception {
			UUID thesis = createThesis("Private thesis", createRandomTestUser(List.of("student")), member, member);
			testJdbcTemplate.update("UPDATE theses SET visibility = 'PRIVATE' WHERE thesis_id = ?", thesis);

			removeMember(authenticationOfHead(), head.universityId(), head.universityId()).andExpect(status().isOk());

			assertThat(staffOfThesis(thesis)).containsExactly("EXAMINER:" + head.userId(), "SUPERVISOR:" + head.userId());
		}

		@Test
		void groupAdminWhoIsAlsoStudent_CannotManageAnotherGroup() throws Exception {
			TestUser otherHead = createRandomTestUser(List.of("supervisor"));
			createTestResearchGroup("Other Group", otherHead.universityId());
			String authorization = generateTestAuthenticationHeader(otherHead.universityId(), List.of("student", "group-admin"));
			// The roles come from the database, and becoming the head removed this one
			testJdbcTemplate.update("INSERT INTO user_groups (user_id, \"group\") VALUES (?, 'student') ON CONFLICT DO NOTHING", otherHead.userId());

			getOpenWork(authorization).andExpect(status().isForbidden());
			removeMember(authorization, null, null).andExpect(status().isForbidden());
			changeHead(authorization, otherHead, null).andExpect(status().isForbidden());
			assertThat(isMember(member)).isTrue();
		}

		@Test
		void changeHead_WithTakenNameOrAbbreviation_ChangesNothing() throws Exception {
			TestUser newHead = createRandomTestUser(List.of("student"));
			UUID thesis = createThesis("Thesis of the head", createRandomTestUser(List.of("student")), head, head);
			UUID other = createTestResearchGroup("Taken Group", createRandomTestUser(List.of("supervisor")).universityId());
			var taken = testJdbcTemplate.queryForMap("SELECT name, abbreviation FROM research_groups WHERE research_group_id = ?", other);
			String free = UUID.randomUUID().toString();

			for (List<Object> names : List.of(List.of(taken.get("name"), free), List.of(free, taken.get("abbreviation")))) {
				mockMvc.perform(MockMvcRequestBuilders.put("/v2/research-groups/{id}", groupId)
								.header("Authorization", authenticationOfHead())
								.contentType(MediaType.APPLICATION_JSON)
								.content(objectMapper.writeValueAsString(new CreateResearchGroupPayload(newHead.universityId(),
										(String) names.get(0), (String) names.get(1), null, null, null, null, null,
										new WorkSuccessorsPayload(newHead.universityId(), newHead.universityId())))))
						.andExpect(status().isConflict());
			}

			assertThat(staffOfThesis(thesis)).containsExactly("EXAMINER:" + head.userId(), "SUPERVISOR:" + head.userId());
			assertThat(isMember(newHead)).isFalse();
		}

		@Test
		void changeHead_ToAMember_PromotesTheMember() throws Exception {
			TestUser colleague = addSupervisor();
			UUID thesis = createThesis("Thesis of the head", createRandomTestUser(List.of("student")), head, head);

			changeHead(authenticationOfHead(), colleague, new WorkSuccessorsPayload(colleague.universityId(), null))
					.andExpect(status().isOk())
					.andExpect(jsonPath("$.head.userId").value(colleague.userId().toString()));

			assertThat(staffOfThesis(thesis)).containsExactly("EXAMINER:" + colleague.userId(), "SUPERVISOR:" + head.userId());
			assertThat(isMember(colleague)).isTrue();
			assertThat(isMember(head)).isFalse();
			assertThat(testJdbcTemplate.queryForList("SELECT \"group\" FROM user_groups WHERE user_id = ?", String.class,
					colleague.userId())).containsExactlyInAnyOrder("supervisor", "advisor", "group-admin");
		}

		@Test
		void changeHead_ToAMemberOfAnotherGroup_Forbidden() throws Exception {
			TestUser otherHead = createRandomTestUser(List.of("supervisor"));
			createTestResearchGroup("Other Group", otherHead.universityId());

			changeHead(authenticationOfHead(), otherHead, null).andExpect(status().isForbidden());

			assertThat(isMember(head)).isTrue();
		}

		@Test
		void configureThesis_AsGroupAdminWithoutRoleOnIt() throws Exception {
			TestUser student = createRandomTestUser(List.of("student"));
			UUID thesis = createThesis("Private thesis", student, member, member);
			testJdbcTemplate.update("UPDATE theses SET visibility = 'PRIVATE' WHERE thesis_id = ?", thesis);
			TestUser otherHead = createRandomTestUser(List.of("supervisor", "advisor"));
			createTestResearchGroup("Other Group", otherHead.universityId());
			String content = objectMapper.writeValueAsString(new UpdateThesisPayload("Private thesis", "MASTER", "ENGLISH",
					ThesisVisibility.PRIVATE, Set.of(), null, null, List.of(student.userId()), List.of(head.userId()),
					List.of(member.userId()), List.of(), groupId));

			for (String authorization : List.of(
					generateTestAuthenticationHeader(otherHead.universityId(), List.of("supervisor", "advisor", "group-admin")),
					generateTestAuthenticationHeader(addSupervisor().universityId(), List.of("advisor")))) {
				mockMvc.perform(MockMvcRequestBuilders.put("/v2/theses/{id}", thesis).header("Authorization", authorization)
						.contentType(MediaType.APPLICATION_JSON).content(content)).andExpect(status().isForbidden());
			}
			mockMvc.perform(MockMvcRequestBuilders.delete("/v2/theses/{id}", thesis).header("Authorization", authenticationOfHead()))
					.andExpect(status().isForbidden());
			assertThat(staffOfThesis(thesis)).containsExactly("EXAMINER:" + member.userId(), "SUPERVISOR:" + member.userId());

			mockMvc.perform(MockMvcRequestBuilders.put("/v2/theses/{id}", thesis).header("Authorization", authenticationOfHead())
					.contentType(MediaType.APPLICATION_JSON).content(content)).andExpect(status().isOk());
			assertThat(staffOfThesis(thesis)).containsExactly("EXAMINER:" + member.userId(), "SUPERVISOR:" + head.userId());
		}

		@Test
		void configureThesis_OnlyAdminsChangeTheResearchGroup() throws Exception {
			TestUser student = createRandomTestUser(List.of("student"));
			UUID thesis = createThesis("Thesis", student, member, member);
			UUID otherGroupId = createTestResearchGroup("Other Group", createRandomTestUser(List.of("supervisor")).universityId());
			String content = objectMapper.writeValueAsString(new UpdateThesisPayload("Thesis", "MASTER", "ENGLISH",
					ThesisVisibility.INTERNAL, Set.of(), null, null, List.of(student.userId()), List.of(member.userId()),
					List.of(member.userId()), List.of(), otherGroupId));

			// With the student role, they can access all research groups
			for (String authorization : List.of(
					generateTestAuthenticationHeader(head.universityId(), List.of("supervisor", "group-admin", "student")),
					generateTestAuthenticationHeader(member.universityId(), List.of("supervisor", "advisor", "student")))) {
				mockMvc.perform(MockMvcRequestBuilders.put("/v2/theses/{id}", thesis).header("Authorization", authorization)
						.contentType(MediaType.APPLICATION_JSON).content(content)).andExpect(status().isForbidden());
			}
			assertThat(testJdbcTemplate.queryForObject("SELECT research_group_id FROM theses WHERE thesis_id = ?", UUID.class, thesis))
					.isEqualTo(groupId);

			mockMvc.perform(MockMvcRequestBuilders.put("/v2/theses/{id}", thesis).header("Authorization", createRandomAdminAuthentication())
					.contentType(MediaType.APPLICATION_JSON).content(content)).andExpect(status().isOk());
		}

		private ResultActions listTheses(String authorization) throws Exception {
			return mockMvc.perform(MockMvcRequestBuilders.get("/v2/theses").param("fetchAll", "true")
					.header("Authorization", authorization)).andExpect(status().isOk());
		}

		@Test
		void listOfTheses_ContainsPrivateThesesOnlyForAdminsOfTheGroup() throws Exception {
			UUID thesis = createThesis("Private thesis", createRandomTestUser(List.of("student")), member, member);
			testJdbcTemplate.update("UPDATE theses SET visibility = 'PRIVATE' WHERE thesis_id = ?", thesis);
			TestUser otherHead = createRandomTestUser(List.of("supervisor", "advisor"));
			UUID otherGroup = createTestResearchGroup("Other Group", otherHead.universityId());

			listTheses(authenticationOfHead()).andExpect(jsonPath("$.content[*].thesisId", contains(thesis.toString())));
			// The list of examiners and supervisors is always limited to their group, that of other group admins is not
			testJdbcTemplate.update("DELETE FROM user_groups WHERE user_id = ? AND \"group\" IN ('supervisor', 'advisor')", head.userId());
			mockMvc.perform(MockMvcRequestBuilders.get("/v2/theses").param("fetchAll", "true")
							.param("researchGroupIds", otherGroup.toString())
							.header("Authorization", generateTestAuthenticationHeader(head.universityId(), List.of("student", "group-admin"))))
					.andExpect(status().isOk())
					.andExpect(jsonPath("$.content").doesNotExist());

			for (String authorization : List.of(
					generateTestAuthenticationHeader(otherHead.universityId(), List.of("supervisor", "advisor", "group-admin")),
					generateTestAuthenticationHeader(addSupervisor().universityId(), List.of("advisor")))) {
				listTheses(authorization).andExpect(jsonPath("$.content").doesNotExist());
				mockMvc.perform(MockMvcRequestBuilders.get("/v2/theses/{id}", thesis).header("Authorization", authorization))
						.andExpect(status().isForbidden());
			}
		}

		@Test
		void changeHead_ByTheHead_HandsOverToTheNewHeadAndToMembers() throws Exception {
			TestUser newHead = createRandomTestUser(List.of("student"));
			UUID topic = createTopic("Topic of the head", head, head, false);
			UUID thesis = createThesis("Thesis of the head", createRandomTestUser(List.of("student")), head, head);

			changeHead(authenticationOfHead(), newHead, new WorkSuccessorsPayload(newHead.universityId(), member.universityId()))
					.andExpect(status().isOk())
					.andExpect(jsonPath("$.head.userId").value(newHead.userId().toString()));

			List<String> expected = List.of("EXAMINER:" + newHead.userId(), "SUPERVISOR:" + member.userId());
			assertThat(staffOfTopic(topic)).isEqualTo(expected);
			assertThat(staffOfThesis(thesis)).isEqualTo(expected);
			assertThat(isMember(head)).isFalse();
			assertThat(isMember(newHead)).isTrue();
		}

		@Test
		void changeHead_UnsuitableSuccessor_KeepsTheHead() throws Exception {
			TestUser newHead = createRandomTestUser(List.of("student"));
			TestUser outsider = createRandomTestUser(List.of("supervisor", "advisor"));

			changeHead(authenticationOfHead(), newHead, new WorkSuccessorsPayload(outsider.universityId(), null))
					.andExpect(status().isBadRequest());

			assertThat(isMember(head)).isTrue();
			assertThat(isMember(newHead)).isFalse();
			assertThat(testJdbcTemplate.queryForList("SELECT \"group\" FROM user_groups WHERE user_id = ?", String.class,
					newHead.userId())).containsExactly("student");
		}

		@Test
		void getOpenWork_WithoutOpenWork_ReturnsNothing() throws Exception {
			getOpenWork(authenticationOfHead())
					.andExpect(status().isOk())
					.andExpect(jsonPath("$.topics").doesNotExist())
					.andExpect(jsonPath("$.theses").doesNotExist());
		}

		@Test
		void getOpenWork_AsAdminOfAnotherGroup_Forbidden() throws Exception {
			TestUser otherHead = createRandomTestUser(List.of("supervisor"));
			createTestResearchGroup("Other Group", otherHead.universityId());

			getOpenWork(generateTestAuthenticationHeader(otherHead.universityId(), List.of("supervisor", "group-admin")))
					.andExpect(status().isForbidden());
		}

		@Test
		void getOpenWork_AsMemberWithoutAdminRole_Forbidden() throws Exception {
			getOpenWork(generateTestAuthenticationHeader(member.universityId(), List.of("supervisor", "advisor")))
					.andExpect(status().isForbidden());
		}

		@Test
		void getOpenWork_OfPersonOutsideTheGroup_Forbidden() throws Exception {
			TestUser outsider = createRandomTestUser(List.of("student"));

			mockMvc.perform(MockMvcRequestBuilders
							.get("/v2/research-groups/{id}/members/{userId}/open-work", groupId, outsider.userId())
							.header("Authorization", authenticationOfHead()))
					.andExpect(status().isForbidden());
		}
	}

	@Nested
	class RemoveUserFromResearchGroup {
		@Test
		void removeUser_Success() throws Exception {
			TestUser head = createRandomTestUser(List.of("supervisor"));
			UUID groupId = createTestResearchGroup("Remove Group", head.universityId());
			TestUser member = createRandomTestUser(List.of("student"));

			mockMvc.perform(MockMvcRequestBuilders.put("/v2/research-groups/{id}/assign/{username}", groupId, member.universityId())
							.header("Authorization", createRandomAdminAuthentication()))
					.andExpect(status().isOk());

			mockMvc.perform(MockMvcRequestBuilders.put("/v2/research-groups/{id}/remove/{userId}", groupId, member.userId())
							.header("Authorization", createRandomAdminAuthentication()))
					.andExpect(status().isOk());
		}

		@Test
		void removeHead_ReturnsForbidden() throws Exception {
			TestUser head = createRandomTestUser(List.of("supervisor"));
			UUID groupId = createTestResearchGroup("Head Remove", head.universityId());

			mockMvc.perform(MockMvcRequestBuilders.put("/v2/research-groups/{id}/remove/{userId}", groupId, head.userId())
							.header("Authorization", createRandomAdminAuthentication()))
					.andExpect(status().isForbidden());
		}
	}

	@Nested
	class UpdateMemberRole {
		@Test
		void updateRole_ToAdvisor_Success() throws Exception {
			TestUser head = createRandomTestUser(List.of("supervisor"));
			UUID groupId = createTestResearchGroup("Role Group", head.universityId());
			TestUser member = createRandomTestUser(List.of("student"));

			mockMvc.perform(MockMvcRequestBuilders.put("/v2/research-groups/{id}/assign/{username}", groupId, member.universityId())
							.header("Authorization", createRandomAdminAuthentication()))
					.andExpect(status().isOk());

			mockMvc.perform(MockMvcRequestBuilders.put("/v2/research-groups/{id}/member/{userId}/role", groupId, member.userId())
							.header("Authorization", createRandomAdminAuthentication())
							.param("role", "advisor"))
					.andExpect(status().isOk());
		}

		@Test
		void updateRole_ToSupervisor_Success() throws Exception {
			TestUser head = createRandomTestUser(List.of("supervisor"));
			UUID groupId = createTestResearchGroup("Supervisor Role Group", head.universityId());
			TestUser member = createRandomTestUser(List.of("student"));

			mockMvc.perform(MockMvcRequestBuilders.put("/v2/research-groups/{id}/assign/{username}", groupId, member.universityId())
							.header("Authorization", createRandomAdminAuthentication()))
					.andExpect(status().isOk());

			mockMvc.perform(MockMvcRequestBuilders.put("/v2/research-groups/{id}/member/{userId}/role", groupId, member.userId())
							.header("Authorization", createRandomAdminAuthentication())
							.param("role", "supervisor"))
					.andExpect(status().isOk());
		}

		@Test
		void updateRole_InvalidRole_ThrowsException() throws Exception {
			TestUser head = createRandomTestUser(List.of("supervisor"));
			UUID groupId = createTestResearchGroup("Invalid Role Group", head.universityId());
			TestUser member = createRandomTestUser(List.of("student"));

			mockMvc.perform(MockMvcRequestBuilders.put("/v2/research-groups/{id}/assign/{username}", groupId, member.universityId())
							.header("Authorization", createRandomAdminAuthentication()))
					.andExpect(status().isOk());

			String adminAuth = createRandomAdminAuthentication();
			assertThatThrownBy(() ->
					mockMvc.perform(MockMvcRequestBuilders.put("/v2/research-groups/{id}/member/{userId}/role", groupId, member.userId())
									.header("Authorization", adminAuth)
									.param("role", "invalid"))
			).hasCauseInstanceOf(IllegalArgumentException.class);
		}
	}

	@Nested
	class ToggleGroupAdmin {
		@Test
		void toggleGroupAdmin_AddRole_Success() throws Exception {
			TestUser head = createRandomTestUser(List.of("supervisor"));
			UUID groupId = createTestResearchGroup("Admin Toggle Group", head.universityId());
			TestUser member = createRandomTestUser(List.of("student"));

			mockMvc.perform(MockMvcRequestBuilders.put("/v2/research-groups/{id}/assign/{username}", groupId, member.universityId())
							.header("Authorization", createRandomAdminAuthentication()))
					.andExpect(status().isOk());

			mockMvc.perform(MockMvcRequestBuilders.put("/v2/research-groups/{id}/member/{userId}/group-admin", groupId, member.userId())
							.header("Authorization", createRandomAdminAuthentication()))
					.andExpect(status().isOk());
		}

		@Test
		void toggleGroupAdmin_RemoveRole_Success() throws Exception {
			TestUser head = createRandomTestUser(List.of("supervisor"));
			UUID groupId = createTestResearchGroup("Admin Remove Toggle Group", head.universityId());
			TestUser member = createRandomTestUser(List.of("student"));

			mockMvc.perform(MockMvcRequestBuilders.put("/v2/research-groups/{id}/assign/{username}", groupId, member.universityId())
							.header("Authorization", createRandomAdminAuthentication()))
					.andExpect(status().isOk());

			// Add group-admin role
			mockMvc.perform(MockMvcRequestBuilders.put("/v2/research-groups/{id}/member/{userId}/group-admin", groupId, member.userId())
							.header("Authorization", createRandomAdminAuthentication()))
					.andExpect(status().isOk());

			// Toggle again to remove it
			mockMvc.perform(MockMvcRequestBuilders.put("/v2/research-groups/{id}/member/{userId}/group-admin", groupId, member.userId())
							.header("Authorization", createRandomAdminAuthentication()))
					.andExpect(status().isOk());
		}
	}

	@Nested
	class RemoveUserEdgeCases {
		@Test
		void removeUser_FromArchivedGroup_ReturnsForbidden() throws Exception {
			TestUser head = createRandomTestUser(List.of("supervisor"));
			UUID groupId = createTestResearchGroup("Archived Remove Group", head.universityId());
			TestUser member = createRandomTestUser(List.of("student"));

			mockMvc.perform(MockMvcRequestBuilders.put("/v2/research-groups/{id}/assign/{username}", groupId, member.universityId())
							.header("Authorization", createRandomAdminAuthentication()))
					.andExpect(status().isOk());

			mockMvc.perform(MockMvcRequestBuilders.patch("/v2/research-groups/{id}/archive", groupId)
							.header("Authorization", createRandomAdminAuthentication()))
					.andExpect(status().isNoContent());

			mockMvc.perform(MockMvcRequestBuilders.put("/v2/research-groups/{id}/remove/{userId}", groupId, member.userId())
							.header("Authorization", createRandomAdminAuthentication()))
					.andExpect(status().isForbidden());
		}
	}

	@Nested
	class UpdateRoleEdgeCases {
		@Test
		void updateRole_ArchivedGroup_ReturnsForbidden() throws Exception {
			TestUser head = createRandomTestUser(List.of("supervisor"));
			UUID groupId = createTestResearchGroup("Archived Role Group", head.universityId());
			TestUser member = createRandomTestUser(List.of("student"));

			mockMvc.perform(MockMvcRequestBuilders.put("/v2/research-groups/{id}/assign/{username}", groupId, member.universityId())
							.header("Authorization", createRandomAdminAuthentication()))
					.andExpect(status().isOk());

			mockMvc.perform(MockMvcRequestBuilders.patch("/v2/research-groups/{id}/archive", groupId)
							.header("Authorization", createRandomAdminAuthentication()))
					.andExpect(status().isNoContent());

			mockMvc.perform(MockMvcRequestBuilders.put("/v2/research-groups/{id}/member/{userId}/role", groupId, member.userId())
							.header("Authorization", createRandomAdminAuthentication())
							.param("role", "supervisor"))
					.andExpect(status().isForbidden());
		}
	}

	@Nested
	class UpdateResearchGroupEdgeCases {
		@Test
		void updateResearchGroup_ArchivedGroup_ReturnsForbidden() throws Exception {
			TestUser head = createRandomTestUser(List.of("supervisor"));
			UUID groupId = createTestResearchGroup("Archived Update Group", head.universityId());

			mockMvc.perform(MockMvcRequestBuilders.patch("/v2/research-groups/{id}/archive", groupId)
							.header("Authorization", createRandomAdminAuthentication()))
					.andExpect(status().isNoContent());

			String adminAuth = createRandomAdminAuthentication();
			mockMvc.perform(MockMvcRequestBuilders.put("/v2/research-groups/{id}", groupId)
							.header("Authorization", adminAuth)
							.contentType(MediaType.APPLICATION_JSON)
							.content("{\"name\": \"New Name\", \"headUsername\": \"" + head.universityId() + "\"}"))
					.andExpect(status().isForbidden());
		}

		@Test
		void assignUser_ToArchivedGroup_ReturnsForbidden() throws Exception {
			TestUser head = createRandomTestUser(List.of("supervisor"));
			UUID groupId = createTestResearchGroup("Archived Assign Group", head.universityId());
			TestUser member = createRandomTestUser(List.of("student"));

			mockMvc.perform(MockMvcRequestBuilders.patch("/v2/research-groups/{id}/archive", groupId)
							.header("Authorization", createRandomAdminAuthentication()))
					.andExpect(status().isNoContent());

			mockMvc.perform(MockMvcRequestBuilders.put("/v2/research-groups/{id}/assign/{username}", groupId, member.universityId())
							.header("Authorization", createRandomAdminAuthentication()))
					.andExpect(status().isForbidden());
		}
	}

	@Nested
	class ResearchGroupSearchFilters {
		@Test
		void getResearchGroups_WithSearchQuery_FiltersResults() throws Exception {
			TestUser head = createRandomTestUser(List.of("supervisor"));
			createTestResearchGroup("UniqueSearchXyz Group", head.universityId());
			TestUser head2 = createRandomTestUser(List.of("supervisor"));
			createTestResearchGroup("Other Group", head2.universityId());

			String response = mockMvc.perform(MockMvcRequestBuilders.get("/v2/research-groups")
							.header("Authorization", createRandomAdminAuthentication())
							.param("search", "UniqueSearchXyz"))
					.andExpect(status().isOk())
					.andReturn().getResponse().getContentAsString();

			JsonNode json = objectMapper.readTree(response);
			assertThat(json.get("content").size()).as("Only the matching group should be returned").isEqualTo(1);
			assertThat(json.get("content").get(0).get("name").asString()).contains("UniqueSearchXyz");
		}

		@Test
		void getLightResearchGroups_WithSearchQuery_FiltersResults() throws Exception {
			TestUser head = createRandomTestUser(List.of("supervisor"));
			createTestResearchGroup("UniqueLightXyz Group", head.universityId());
			TestUser head2 = createRandomTestUser(List.of("supervisor"));
			createTestResearchGroup("Different Group", head2.universityId());

			String response = mockMvc.perform(MockMvcRequestBuilders.get("/v2/research-groups/light")
							.header("Authorization", createRandomAdminAuthentication())
							.param("search", "UniqueLightXyz"))
					.andExpect(status().isOk())
					.andReturn().getResponse().getContentAsString();

			JsonNode json = objectMapper.readTree(response);
			assertThat(json.size()).as("Only the matching group should be returned").isEqualTo(1);
			assertThat(json.get(0).get("name").asString()).contains("UniqueLightXyz");
		}
	}

	@Nested
	class MembersSorting {
		@Test
		void getMembers_SortByFirstName_VerifiesOrder() throws Exception {
			TestUser head = createRandomTestUser(List.of("supervisor"));
			UUID groupId = createTestResearchGroup("Member Sort Group", head.universityId());

			// Add a second member so we can verify sort order
			TestUser member = createRandomTestUser(List.of("advisor"));
			mockMvc.perform(MockMvcRequestBuilders.put("/v2/research-groups/{id}/assign/{username}", groupId, member.universityId())
							.header("Authorization", createRandomAdminAuthentication()))
					.andExpect(status().isOk());

			String ascResponse = mockMvc.perform(MockMvcRequestBuilders.get("/v2/research-groups/{id}/members", groupId)
							.header("Authorization", createRandomAdminAuthentication())
							.param("sortBy", "firstName")
							.param("sortOrder", "asc"))
					.andExpect(status().isOk())
					.andReturn().getResponse().getContentAsString();

			JsonNode ascContent = objectMapper.readTree(ascResponse).get("content");
			assertThat(ascContent.size()).isGreaterThanOrEqualTo(2);
			for (int i = 1; i < ascContent.size(); i++) {
				String prev = ascContent.get(i - 1).get("firstName").asString();
				String curr = ascContent.get(i).get("firstName").asString();
				assertThat(prev.compareToIgnoreCase(curr)).as("Members should be sorted ascending by firstName").isLessThanOrEqualTo(0);
			}

			String descResponse = mockMvc.perform(MockMvcRequestBuilders.get("/v2/research-groups/{id}/members", groupId)
							.header("Authorization", createRandomAdminAuthentication())
							.param("sortBy", "firstName")
							.param("sortOrder", "desc"))
					.andExpect(status().isOk())
					.andReturn().getResponse().getContentAsString();

			JsonNode descContent = objectMapper.readTree(descResponse).get("content");
			assertThat(descContent.size()).isGreaterThanOrEqualTo(2);
			for (int i = 1; i < descContent.size(); i++) {
				String prev = descContent.get(i - 1).get("firstName").asString();
				String curr = descContent.get(i).get("firstName").asString();
				assertThat(prev.compareToIgnoreCase(curr)).as("Members should be sorted descending by firstName").isGreaterThanOrEqualTo(0);
			}
		}

		@Test
		void getResearchGroups_SortOrder_VerifiesOrder() throws Exception {
			TestUser head1 = createRandomTestUser(List.of("supervisor"));
			TestUser head2 = createRandomTestUser(List.of("supervisor"));
			createTestResearchGroup("AAA Sort Group", head1.universityId());
			createTestResearchGroup("ZZZ Sort Group", head2.universityId());

			String ascResponse = mockMvc.perform(MockMvcRequestBuilders.get("/v2/research-groups")
							.header("Authorization", createRandomAdminAuthentication())
							.param("sortBy", "name")
							.param("sortOrder", "asc"))
					.andExpect(status().isOk())
					.andReturn().getResponse().getContentAsString();

			JsonNode ascContent = objectMapper.readTree(ascResponse).get("content");
			assertThat(ascContent.size()).isGreaterThanOrEqualTo(2);
			String firstName = ascContent.get(0).get("name").asString();
			String lastName = ascContent.get(ascContent.size() - 1).get("name").asString();
			assertThat(firstName.compareToIgnoreCase(lastName)).as("First item should come before last in asc order").isLessThanOrEqualTo(0);

			String descResponse = mockMvc.perform(MockMvcRequestBuilders.get("/v2/research-groups")
							.header("Authorization", createRandomAdminAuthentication())
							.param("sortBy", "name")
							.param("sortOrder", "desc"))
					.andExpect(status().isOk())
					.andReturn().getResponse().getContentAsString();

			JsonNode descContent = objectMapper.readTree(descResponse).get("content");
			assertThat(descContent.size()).isGreaterThanOrEqualTo(2);
			String firstDesc = descContent.get(0).get("name").asString();
			String lastDesc = descContent.get(descContent.size() - 1).get("name").asString();
			assertThat(firstDesc.compareToIgnoreCase(lastDesc)).as("First item should come after last in desc order").isGreaterThanOrEqualTo(0);
		}

		@Test
		void getResearchGroups_WithLimitMinusOne_ReturnsAllResults() throws Exception {
			TestUser head = createRandomTestUser(List.of("supervisor"));
			createTestResearchGroup("Unlimited RG", head.universityId());

			mockMvc.perform(MockMvcRequestBuilders.get("/v2/research-groups")
							.header("Authorization", createRandomAdminAuthentication())
							.param("limit", "-1"))
					.andExpect(status().isOk())
					.andExpect(jsonPath("$.content").isArray())
					.andExpect(jsonPath("$.content", hasSize(greaterThanOrEqualTo(1))));
		}
	}
}
