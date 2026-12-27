package de.tum.cit.aet.thesis.core.topic.controller;

import static org.assertj.core.api.Assertions.assertThat;
import static org.hamcrest.Matchers.*;
import static org.hamcrest.Matchers.containsInAnyOrder;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import de.tum.cit.aet.thesis.core.application.constants.ApplicationRejectReason;
import de.tum.cit.aet.thesis.core.application.controller.payload.CreateApplicationPayload;
import de.tum.cit.aet.thesis.core.topic.controller.payload.CloseTopicPayload;
import de.tum.cit.aet.thesis.core.topic.controller.payload.PauseTopicApplicationsPayload;
import de.tum.cit.aet.thesis.core.topic.controller.payload.ReplaceTopicPayload;
import de.tum.cit.aet.thesis.core.topic.entity.Topic;
import de.tum.cit.aet.thesis.core.topic.repository.TopicRepository;
import de.tum.cit.aet.thesis.mock.BaseIntegrationTest;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Nested;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.http.MediaType;
import org.springframework.test.context.DynamicPropertyRegistry;
import org.springframework.test.context.DynamicPropertySource;
import org.springframework.test.web.servlet.ResultActions;
import org.springframework.test.web.servlet.request.MockMvcRequestBuilders;
import org.testcontainers.junit.jupiter.Testcontainers;
import tools.jackson.databind.JsonNode;

import java.sql.Timestamp;
import java.time.Instant;
import java.time.LocalDate;
import java.time.ZoneId;
import java.time.temporal.ChronoUnit;
import java.util.ArrayList;
import java.util.List;
import java.util.Set;
import java.util.UUID;

@Testcontainers
class TopicControllerTest extends BaseIntegrationTest {

	@DynamicPropertySource
	static void configureDynamicProperties(DynamicPropertyRegistry registry) {
		configureProperties(registry);
	}

	@Autowired
	private TopicRepository topicRepository;

	@Test
	void getTopics_Success() throws Exception {
		createTestTopic("Test Topic");

		mockMvc.perform(MockMvcRequestBuilders.get("/v2/topics")
						.header("Authorization", createRandomAdminAuthentication()))
				.andExpect(status().isOk())
				.andExpect(jsonPath("$.content", isA(List.class)))
				.andExpect(jsonPath("$.content", hasSize(equalTo(1))))
				.andExpect(jsonPath("$.totalElements", isA(Number.class)));
	}

	@Test
	void getTopic_Success() throws Exception {
		UUID topicId = createTestTopic("Test Topic");

		mockMvc.perform(MockMvcRequestBuilders.get("/v2/topics/{topicId}", topicId)
						.header("Authorization", createRandomAdminAuthentication()))
				.andExpect(status().isOk())
				.andExpect(jsonPath("$.topicId").value(topicId.toString()))
				.andExpect(jsonPath("$.title").value("Test Topic"));
	}

	@Test
	void createTopic_Success() throws Exception {
		TestUser advisor = createTestUser("supervisor", List.of("supervisor", "advisor"));
		UUID researchGroupId = createTestResearchGroup("Test Research Group", advisor.universityId());

		ReplaceTopicPayload payload = new ReplaceTopicPayload(
				"Test Topic",
				Set.of("MASTER", "BACHELOR"),
				"Problem Statement",
				"Requirements",
				"Goals",
				"References",
				List.of(advisor.userId()),
				List.of(advisor.userId()),
				researchGroupId,
				null,
				null,
				false
		);

		mockMvc.perform(MockMvcRequestBuilders.post("/v2/topics")
						.header("Authorization", createRandomAdminAuthentication())
						.contentType(MediaType.APPLICATION_JSON)
						.content(objectMapper.writeValueAsString(payload)))
				.andExpect(status().isOk())
				.andExpect(jsonPath("$.title").value("Test Topic"))
				.andExpect(jsonPath("$.thesisTypes", containsInAnyOrder("MASTER", "BACHELOR")));
	}

	@Test
	void createTopic_ByAdvisorOfAnotherResearchGroup_IsForbiddenAndSavesNothing() throws Exception {
		TestUser foreignAdvisor = createTestUser("foreignadvisor", List.of("supervisor", "advisor"));
		createTestResearchGroup("Foreign Research Group", foreignAdvisor.universityId());
		TestUser staff = createTestUser("targetstaff", List.of("supervisor", "advisor"));
		UUID targetGroupId = createTestResearchGroup("Target Research Group", staff.universityId());
		String title = "Foreign topic " + UUID.randomUUID();

		ReplaceTopicPayload payload = new ReplaceTopicPayload(title, Set.of("MASTER"), "Problem Statement",
				"Requirements", "Goals", "References", List.of(staff.userId()), List.of(staff.userId()),
				targetGroupId, null, null, false);

		mockMvc.perform(MockMvcRequestBuilders.post("/v2/topics")
						.header("Authorization", generateTestAuthenticationHeader(foreignAdvisor.universityId(), List.of("supervisor", "advisor")))
						.contentType(MediaType.APPLICATION_JSON)
						.content(objectMapper.writeValueAsString(payload)))
				.andExpect(status().isForbidden());

		// Nothing may be left behind by the refused request: without a transaction nothing would undo it.
		assertThat(topicRepository.findAll()).noneMatch(topic -> title.equals(topic.getTitle()));
	}

	@Test
	void createTopic_AsStudent_Forbidden() throws Exception {
		UUID researchGroupId = createTestResearchGroup("Test Research Group", createTestUser("supervisor", List.of("supervisor", "advisor")).universityId());
		ReplaceTopicPayload payload = new ReplaceTopicPayload(
				"Test Topic",
				Set.of("MASTER"),
				"Problem Statement",
				"Requirements",
				"Goals",
				"References",
				List.of(UUID.randomUUID()),
				List.of(UUID.randomUUID()),
				researchGroupId,
				null,
				null,
				false
		);

		mockMvc.perform(MockMvcRequestBuilders.post("/v2/topics")
						.header("Authorization", createRandomAuthentication("student"))
						.contentType(MediaType.APPLICATION_JSON)
						.content(objectMapper.writeValueAsString(payload)))
				.andExpect(status().isForbidden());
	}

	@Test
	void updateTopic_Success() throws Exception {
		UUID topicId = createTestTopic("Test Topic");
		TestUser advisor = createRandomTestUser(List.of("supervisor", "advisor"));
		UUID researchGroupId = createTestResearchGroup("Test Research Group", advisor.universityId());

		ReplaceTopicPayload updatePayload = new ReplaceTopicPayload(
				"Updated Topic",
				Set.of("MASTER"),
				"Updated Problem Statement",
				"Updated Requirements",
				"Updated Goals",
				"Updated References",
				List.of(advisor.userId()),
				List.of(advisor.userId()),
				researchGroupId,
				null,
				null,
				false
		);

		mockMvc.perform(MockMvcRequestBuilders.put("/v2/topics/{topicId}", topicId)
						.header("Authorization", createRandomAdminAuthentication())
						.contentType(MediaType.APPLICATION_JSON)
						.content(objectMapper.writeValueAsString(updatePayload)))
				.andExpect(status().isOk())
				.andExpect(jsonPath("$.title").value("Updated Topic"))
				.andExpect(jsonPath("$.problemStatement").value("Updated Problem Statement"))
				.andExpect(jsonPath("$.requirements").value("Updated Requirements"))
				.andExpect(jsonPath("$.goals").value("Updated Goals"))
				.andExpect(jsonPath("$.references").value("Updated References"));
	}

	@Test
	void closeTopic_Success() throws Exception {
		UUID topicId = createTestTopic("Test Topic");

		CloseTopicPayload closePayload = new CloseTopicPayload(
				ApplicationRejectReason.TOPIC_FILLED,
				true
		);

		mockMvc.perform(MockMvcRequestBuilders.delete("/v2/topics/{topicId}", topicId)
						.header("Authorization", createRandomAdminAuthentication())
						.contentType(MediaType.APPLICATION_JSON)
						.content(objectMapper.writeValueAsString(closePayload)))
				.andExpect(status().isOk())
				.andExpect(jsonPath("$.closedAt").value(notNullValue(String.class)));
	}

	@Test
	void closeTopic_WithPendingApplications_RejectsAll() throws Exception {
		createTestEmailTemplate("APPLICATION_CREATED_CHAIR");
		createTestEmailTemplate("APPLICATION_CREATED_STUDENT");
		createTestEmailTemplate("APPLICATION_REJECTED_TOPIC_FILLED");

		UUID topicId = createTestTopic("Close With Apps Topic");

		// Create two applications for this topic
		String student1Auth = createRandomAuthentication("student");
		CreateApplicationPayload appPayload1 = new CreateApplicationPayload(
				topicId, null, "MASTER", Instant.now(), "Motivation 1", null,
		true);
		mockMvc.perform(MockMvcRequestBuilders.post("/v2/applications")
						.header("Authorization", student1Auth)
						.contentType(MediaType.APPLICATION_JSON)
						.content(objectMapper.writeValueAsString(appPayload1)))
				.andExpect(status().isOk());

		String student2Auth = createRandomAuthentication("student");
		CreateApplicationPayload appPayload2 = new CreateApplicationPayload(
				topicId, null, "MASTER", Instant.now(), "Motivation 2", null,
		true);
		mockMvc.perform(MockMvcRequestBuilders.post("/v2/applications")
						.header("Authorization", student2Auth)
						.contentType(MediaType.APPLICATION_JSON)
						.content(objectMapper.writeValueAsString(appPayload2)))
				.andExpect(status().isOk());

		CloseTopicPayload closePayload = new CloseTopicPayload(
				ApplicationRejectReason.TOPIC_FILLED, true
		);

		mockMvc.perform(MockMvcRequestBuilders.delete("/v2/topics/{topicId}", topicId)
						.header("Authorization", createRandomAdminAuthentication())
						.contentType(MediaType.APPLICATION_JSON)
						.content(objectMapper.writeValueAsString(closePayload)))
				.andExpect(status().isOk())
				.andExpect(jsonPath("$.closedAt").value(notNullValue(String.class)));
	}

	@Test
	void closeTopic_AsStudent_Forbidden() throws Exception {
		UUID topicId = createTestTopic("Close Forbidden Topic");

		CloseTopicPayload closePayload = new CloseTopicPayload(
				ApplicationRejectReason.TOPIC_FILLED, false
		);

		mockMvc.perform(MockMvcRequestBuilders.delete("/v2/topics/{topicId}", topicId)
						.header("Authorization", createRandomAuthentication("student"))
						.contentType(MediaType.APPLICATION_JSON)
						.content(objectMapper.writeValueAsString(closePayload)))
				.andExpect(status().isForbidden());
	}

	@Test
	void getTopics_WithPagination_Success() throws Exception {
		// Create multiple test topics
		createTestTopic("Topic 1");
		createTestTopic("Topic 2");
		createTestTopic("Topic 3");

		mockMvc.perform(MockMvcRequestBuilders.get("/v2/topics")
						.header("Authorization", createRandomAdminAuthentication())
						.param("page", "0")
						.param("limit", "2")
						.param("sortBy", "createdAt")
						.param("sortOrder", "desc"))
				.andExpect(status().isOk())
				.andExpect(jsonPath("$.content", hasSize(2)))
				.andExpect(jsonPath("$.totalElements").value(3))
				.andExpect(jsonPath("$.totalPages").value(2));
	}

	@Test
	void getTopics_WithSearch_Success() throws Exception {
		createTestTopic("Specific Topic Title");

		mockMvc.perform(MockMvcRequestBuilders.get("/v2/topics")
						.header("Authorization", createRandomAdminAuthentication())
						.param("search", "Specific")
						.param("page", "0")
						.param("limit", "10"))
				.andExpect(status().isOk())
				.andExpect(jsonPath("$.content", hasSize(equalTo(1))))
				.andExpect(jsonPath("$.content[0].title", containsString("Specific")));
	}

	@Test
	void getTopics_VerifyResponseStructure() throws Exception {
		createTestTopic("Structure Test Topic");

		String response = mockMvc.perform(MockMvcRequestBuilders.get("/v2/topics")
						.header("Authorization", createRandomAdminAuthentication()))
				.andExpect(status().isOk())
				.andReturn().getResponse().getContentAsString();

		JsonNode json = objectMapper.readTree(response);
		assertThat(json.has("content")).isTrue();
		assertThat(json.has("totalElements")).isTrue();
		assertThat(json.has("totalPages")).isTrue();

		JsonNode firstTopic = json.get("content").get(0);
		// Fields present in TopicOverviewDto
		assertThat(firstTopic.has("topicId")).isTrue();
		assertThat(firstTopic.has("title")).isTrue();
		assertThat(firstTopic.has("state")).isTrue();
		assertThat(firstTopic.has("supervisors")).isTrue();
		assertThat(firstTopic.has("examiners")).isTrue();

		// Fields excluded from overview (only in detail TopicDto)
		assertThat(firstTopic.has("problemStatement")).isFalse();
		assertThat(firstTopic.has("requirements")).isFalse();
		assertThat(firstTopic.has("goals")).isFalse();
		assertThat(firstTopic.has("references")).isFalse();
		assertThat(firstTopic.has("closedAt")).isFalse();
		assertThat(firstTopic.has("publishedAt")).isFalse();
		assertThat(firstTopic.has("updatedAt")).isFalse();
	}

	@Nested
	class TopicStateFiltering {
		@Test
		void getTopics_FilterByOpenState_ReturnsOpenTopics() throws Exception {
			createTestTopic("Open Topic");

			mockMvc.perform(MockMvcRequestBuilders.get("/v2/topics")
							.header("Authorization", createRandomAdminAuthentication())
							.param("states", "OPEN"))
					.andExpect(status().isOk())
					.andExpect(jsonPath("$.content", hasSize(greaterThanOrEqualTo(1))));
		}

		@Test
		void getTopics_FilterByClosedState_ReturnsClosedTopics() throws Exception {
			UUID topicId = createTestTopic("Close Me Topic");

			CloseTopicPayload closePayload = new CloseTopicPayload(
					ApplicationRejectReason.TOPIC_FILLED, false
			);

			mockMvc.perform(MockMvcRequestBuilders.delete("/v2/topics/{topicId}", topicId)
							.header("Authorization", createRandomAdminAuthentication())
							.contentType(MediaType.APPLICATION_JSON)
							.content(objectMapper.writeValueAsString(closePayload)))
					.andExpect(status().isOk());

			String response = mockMvc.perform(MockMvcRequestBuilders.get("/v2/topics")
							.header("Authorization", createRandomAdminAuthentication())
							.param("states", "CLOSED"))
					.andExpect(status().isOk())
					.andReturn().getResponse().getContentAsString();

			JsonNode json = objectMapper.readTree(response);
			assertThat(json.get("content").size()).isGreaterThanOrEqualTo(1);
		}

		@Test
		void getTopics_FilterByDraftState_AsAdmin_ReturnsDrafts() throws Exception {
			TestUser advisor = createRandomTestUser(List.of("supervisor", "advisor"));
			UUID researchGroupId = createTestResearchGroup("Draft Group", advisor.universityId());

			ReplaceTopicPayload draftPayload = new ReplaceTopicPayload(
					"Draft Topic",
					Set.of("MASTER"),
					"Problem Statement", "Requirements", "Goals", "References",
					List.of(advisor.userId()), List.of(advisor.userId()),
					researchGroupId, null, null, true
			);

			mockMvc.perform(MockMvcRequestBuilders.post("/v2/topics")
							.header("Authorization", createRandomAdminAuthentication())
							.contentType(MediaType.APPLICATION_JSON)
							.content(objectMapper.writeValueAsString(draftPayload)))
					.andExpect(status().isOk());

			String response = mockMvc.perform(MockMvcRequestBuilders.get("/v2/topics")
							.header("Authorization", createRandomAdminAuthentication())
							.param("states", "DRAFT"))
					.andExpect(status().isOk())
					.andReturn().getResponse().getContentAsString();

			JsonNode json = objectMapper.readTree(response);
			assertThat(json.get("content").size()).isGreaterThanOrEqualTo(1);
		}
	}

	@Nested
	class InterviewTopics {
		@Test
		void getInterviewTopics_AsAdmin_Success() throws Exception {
			// Admin needs a research group to avoid NPE in getPossibleInterviewTopics
			TestUser adminUser = createRandomTestUser(List.of("supervisor", "admin"));
			UUID rg = createTestResearchGroup("Admin Interview RG", adminUser.universityId());

			ReplaceTopicPayload payload = new ReplaceTopicPayload(
					"Interview Eligible Topic", Set.of("MASTER"),
					"PS", "Req", "Goals", "Refs",
					List.of(adminUser.userId()), List.of(adminUser.userId()),
					rg, null, null, false
			);
			mockMvc.perform(MockMvcRequestBuilders.post("/v2/topics")
							.header("Authorization", generateTestAuthenticationHeader(adminUser.universityId(), List.of("supervisor", "admin")))
							.contentType(MediaType.APPLICATION_JSON)
							.content(objectMapper.writeValueAsString(payload)))
					.andExpect(status().isOk());

			mockMvc.perform(MockMvcRequestBuilders.get("/v2/topics/interview-topics")
							.header("Authorization", generateTestAuthenticationHeader(adminUser.universityId(), List.of("supervisor", "admin"))))
					.andExpect(status().isOk())
					.andExpect(jsonPath("$.content", isA(List.class)))
					.andExpect(jsonPath("$.content", hasSize(greaterThanOrEqualTo(1))));
		}

		@Test
		void getInterviewTopics_AsStudent_Forbidden() throws Exception {
			mockMvc.perform(MockMvcRequestBuilders.get("/v2/topics/interview-topics")
							.header("Authorization", createRandomAuthentication("student")))
					.andExpect(status().isForbidden());
		}

		@Test
		void getInterviewTopics_AsAdvisor_Success() throws Exception {
			TestUser advisor = createRandomTestUser(List.of("supervisor", "advisor"));
			UUID rg = createTestResearchGroup("Interview RG", advisor.universityId());

			ReplaceTopicPayload payload = new ReplaceTopicPayload(
					"Advisor Interview Topic", Set.of("MASTER"),
					"PS", "Req", "Goals", "Refs",
					List.of(advisor.userId()), List.of(advisor.userId()),
					rg, null, null, false
			);
			mockMvc.perform(MockMvcRequestBuilders.post("/v2/topics")
							.header("Authorization", createRandomAdminAuthentication())
							.contentType(MediaType.APPLICATION_JSON)
							.content(objectMapper.writeValueAsString(payload)))
					.andExpect(status().isOk());

			String advisorAuth = generateTestAuthenticationHeader(advisor.universityId(), List.of("supervisor", "advisor"));

			String response = mockMvc.perform(MockMvcRequestBuilders.get("/v2/topics/interview-topics")
							.header("Authorization", advisorAuth))
					.andExpect(status().isOk())
					.andReturn().getResponse().getContentAsString();

			JsonNode json = objectMapper.readTree(response);
			assertThat(json.get("content").size()).isGreaterThanOrEqualTo(1);
		}
	}

	@Nested
	class TopicDraftAndPublish {
		@Test
		void createTopic_AsDraft_Success() throws Exception {
			TestUser advisor = createRandomTestUser(List.of("supervisor", "advisor"));
			UUID rg = createTestResearchGroup("Draft RG", advisor.universityId());

			ReplaceTopicPayload draftPayload = new ReplaceTopicPayload(
					"Draft Topic Test", Set.of("MASTER"),
					"PS", "Req", "Goals", "Refs",
					List.of(advisor.userId()), List.of(advisor.userId()),
					rg, null, null, true
			);

			String response = mockMvc.perform(MockMvcRequestBuilders.post("/v2/topics")
							.header("Authorization", createRandomAdminAuthentication())
							.contentType(MediaType.APPLICATION_JSON)
							.content(objectMapper.writeValueAsString(draftPayload)))
					.andExpect(status().isOk())
					.andReturn().getResponse().getContentAsString();

			JsonNode json = objectMapper.readTree(response);
			assertThat(json.get("state").asString()).isEqualTo("DRAFT");
			assertThat(json.has("publishedAt")).isFalse();
		}

		@Test
		void updateTopic_PublishDraft_SetsPublishedAt() throws Exception {
			TestUser advisor = createRandomTestUser(List.of("supervisor", "advisor"));
			UUID rg = createTestResearchGroup("Publish RG", advisor.universityId());

			// Create as draft
			ReplaceTopicPayload draftPayload = new ReplaceTopicPayload(
					"To Publish Topic", Set.of("MASTER"),
					"PS", "Req", "Goals", "Refs",
					List.of(advisor.userId()), List.of(advisor.userId()),
					rg, null, null, true
			);
			String createResponse = mockMvc.perform(MockMvcRequestBuilders.post("/v2/topics")
							.header("Authorization", createRandomAdminAuthentication())
							.contentType(MediaType.APPLICATION_JSON)
							.content(objectMapper.writeValueAsString(draftPayload)))
					.andExpect(status().isOk())
					.andReturn().getResponse().getContentAsString();
			UUID topicId = UUID.fromString(objectMapper.readTree(createResponse).get("topicId").asString());

			// Publish (set isDraft to false)
			ReplaceTopicPayload publishPayload = new ReplaceTopicPayload(
					"To Publish Topic", Set.of("MASTER"),
					"PS", "Req", "Goals", "Refs",
					List.of(advisor.userId()), List.of(advisor.userId()),
					rg, null, null, false
			);
			String updateResponse = mockMvc.perform(MockMvcRequestBuilders.put("/v2/topics/{topicId}", topicId)
							.header("Authorization", createRandomAdminAuthentication())
							.contentType(MediaType.APPLICATION_JSON)
							.content(objectMapper.writeValueAsString(publishPayload)))
					.andExpect(status().isOk())
					.andReturn().getResponse().getContentAsString();

			JsonNode json = objectMapper.readTree(updateResponse);
			assertThat(json.get("state").asString()).isEqualTo("OPEN");
			assertThat(json.has("publishedAt")).isTrue();
		}
	}

	@Nested
	class TopicResearchGroupFiltering {
		@Test
		void getTopics_FilterByResearchGroupId_ReturnsOnlyMatchingTopics() throws Exception {
			TestUser advisor1 = createRandomTestUser(List.of("supervisor", "advisor"));
			UUID rg1 = createTestResearchGroup("RG Filter 1", advisor1.universityId());

			ReplaceTopicPayload payload1 = new ReplaceTopicPayload(
					"RG1 Topic", Set.of("MASTER"),
					"PS", "Req", "Goals", "Refs",
					List.of(advisor1.userId()), List.of(advisor1.userId()),
					rg1, null, null, false
			);
			mockMvc.perform(MockMvcRequestBuilders.post("/v2/topics")
							.header("Authorization", createRandomAdminAuthentication())
							.contentType(MediaType.APPLICATION_JSON)
							.content(objectMapper.writeValueAsString(payload1)))
					.andExpect(status().isOk());

			createTestTopic("Other RG Topic");

			String response = mockMvc.perform(MockMvcRequestBuilders.get("/v2/topics")
							.header("Authorization", createRandomAdminAuthentication())
							.param("researchGroupIds", rg1.toString()))
					.andExpect(status().isOk())
					.andReturn().getResponse().getContentAsString();

			JsonNode json = objectMapper.readTree(response);
			assertThat(json.get("content").size()).isEqualTo(1);
			assertThat(json.get("content").get(0).get("title").asString()).isEqualTo("RG1 Topic");
		}

		@Test
		void getTopics_FilterByType_ReturnsMatchingTopics() throws Exception {
			TestUser advisor = createRandomTestUser(List.of("supervisor", "advisor"));
			UUID rg = createTestResearchGroup("Type Filter Group", advisor.universityId());

			ReplaceTopicPayload payload = new ReplaceTopicPayload(
					"Bachelor Only Topic", Set.of("BACHELOR"),
					"PS", "Req", "Goals", "Refs",
					List.of(advisor.userId()), List.of(advisor.userId()),
					rg, null, null, false
			);
			mockMvc.perform(MockMvcRequestBuilders.post("/v2/topics")
							.header("Authorization", createRandomAdminAuthentication())
							.contentType(MediaType.APPLICATION_JSON)
							.content(objectMapper.writeValueAsString(payload)))
					.andExpect(status().isOk());

			String response = mockMvc.perform(MockMvcRequestBuilders.get("/v2/topics")
							.header("Authorization", createRandomAdminAuthentication())
							.param("type", "BACHELOR"))
					.andExpect(status().isOk())
					.andReturn().getResponse().getContentAsString();

			JsonNode json = objectMapper.readTree(response);
			assertThat(json.get("content").size()).isGreaterThanOrEqualTo(1);
		}
	}

	@Nested
	class TopicSupervisorFiltering {
		// Test users are created with given_name = family_name = universityId,
		// so a supervisor's full name reads as "<universityId> <universityId>".
		private String fullName(TestUser user) {
			return user.universityId() + " " + user.universityId();
		}

		private UUID createTopicWithSupervisor(String title, TestUser supervisor, UUID researchGroupId) throws Exception {
			ReplaceTopicPayload payload = new ReplaceTopicPayload(
					title, Set.of("MASTER"),
					"PS", "Req", "Goals", "Refs",
					List.of(supervisor.userId()), List.of(supervisor.userId()),
					researchGroupId, null, null, false
			);
			String response = mockMvc.perform(MockMvcRequestBuilders.post("/v2/topics")
							.header("Authorization", createRandomAdminAuthentication())
							.contentType(MediaType.APPLICATION_JSON)
							.content(objectMapper.writeValueAsString(payload)))
					.andExpect(status().isOk())
					.andReturn().getResponse().getContentAsString();
			return UUID.fromString(objectMapper.readTree(response).get("topicId").asString());
		}

		@Test
		void getTopics_FilterBySupervisorName_ReturnsOnlyMatchingTopics() throws Exception {
			TestUser advisorA = createRandomTestUser(List.of("supervisor", "advisor"));
			TestUser advisorB = createRandomTestUser(List.of("supervisor", "advisor"));
			UUID rg = createTestResearchGroup("Supervisor Filter Group", advisorA.universityId());

			UUID topicIdA = createTopicWithSupervisor("Advisor A Topic", advisorA, rg);
			createTopicWithSupervisor("Advisor B Topic", advisorB, rg);

			String response = mockMvc.perform(MockMvcRequestBuilders.get("/v2/topics")
							.header("Authorization", createRandomAdminAuthentication())
							.param("supervisor", fullName(advisorA)))
					.andExpect(status().isOk())
					.andReturn().getResponse().getContentAsString();

			JsonNode json = objectMapper.readTree(response);
			assertThat(json.get("content").size()).isEqualTo(1);
			assertThat(json.get("content").get(0).get("topicId").asString())
					.isEqualTo(topicIdA.toString());
		}

		@Test
		void getTopics_FilterBySupervisorName_IsCaseInsensitiveAndTrimmed() throws Exception {
			TestUser advisor = createRandomTestUser(List.of("supervisor", "advisor"));
			UUID rg = createTestResearchGroup("Supervisor Case Group", advisor.universityId());

			createTopicWithSupervisor("Case Insensitive Topic", advisor, rg);

			String response = mockMvc.perform(MockMvcRequestBuilders.get("/v2/topics")
							.header("Authorization", createRandomAdminAuthentication())
							.param("supervisor", "  " + fullName(advisor).toUpperCase() + "  "))
					.andExpect(status().isOk())
					.andReturn().getResponse().getContentAsString();

			JsonNode json = objectMapper.readTree(response);
			assertThat(json.get("content").size()).isEqualTo(1);
			assertThat(json.get("content").get(0).get("title").asString())
					.isEqualTo("Case Insensitive Topic");
		}

		@Test
		void getTopics_FilterBySupervisorName_UnknownName_ReturnsEmpty() throws Exception {
			TestUser advisor = createRandomTestUser(List.of("supervisor", "advisor"));
			UUID rg = createTestResearchGroup("Supervisor NoMatch Group", advisor.universityId());
			createTopicWithSupervisor("Some Topic", advisor, rg);

			mockMvc.perform(MockMvcRequestBuilders.get("/v2/topics")
							.header("Authorization", createRandomAdminAuthentication())
							.param("supervisor", "Nobody Here"))
					.andExpect(status().isOk())
					// DTOs use @JsonInclude(NON_EMPTY) so empty content arrays are omitted entirely
					.andExpect(jsonPath("$.totalElements").value(0));
		}

		@Test
		void getTopics_FilterBySupervisorName_MatchesTopicsWithMultipleSupervisors() throws Exception {
			TestUser advisorA = createRandomTestUser(List.of("supervisor", "advisor"));
			TestUser advisorB = createRandomTestUser(List.of("supervisor", "advisor"));
			UUID rg = createTestResearchGroup("Multi Supervisor Group", advisorA.universityId());

			// Topic with both A and B as supervisors
			ReplaceTopicPayload payload = new ReplaceTopicPayload(
					"Shared Topic", Set.of("MASTER"),
					"PS", "Req", "Goals", "Refs",
					List.of(advisorA.userId()),
					List.of(advisorA.userId(), advisorB.userId()),
					rg, null, null, false
			);
			mockMvc.perform(MockMvcRequestBuilders.post("/v2/topics")
							.header("Authorization", createRandomAdminAuthentication())
							.contentType(MediaType.APPLICATION_JSON)
							.content(objectMapper.writeValueAsString(payload)))
					.andExpect(status().isOk());

			// Filtering by either A or B should find the shared topic
			for (TestUser supervisor : List.of(advisorA, advisorB)) {
				String response = mockMvc.perform(MockMvcRequestBuilders.get("/v2/topics")
								.header("Authorization", createRandomAdminAuthentication())
								.param("supervisor", fullName(supervisor)))
						.andExpect(status().isOk())
						.andReturn().getResponse().getContentAsString();
				JsonNode json = objectMapper.readTree(response);
				assertThat(json.get("content").size()).isEqualTo(1);
				assertThat(json.get("content").get(0).get("title").asString()).isEqualTo("Shared Topic");
			}
		}

		@Test
		void getTopics_FilterBySupervisorName_IgnoresExaminerOnlyMatches() throws Exception {
			TestUser examiner = createRandomTestUser(List.of("supervisor"));
			TestUser advisor = createRandomTestUser(List.of("supervisor", "advisor"));
			UUID rg = createTestResearchGroup("Examiner Only Group", advisor.universityId());

			// examiner is only in the EXAMINER role, advisor is the SUPERVISOR
			ReplaceTopicPayload payload = new ReplaceTopicPayload(
					"Examiner Only Topic", Set.of("MASTER"),
					"PS", "Req", "Goals", "Refs",
					List.of(examiner.userId()),
					List.of(advisor.userId()),
					rg, null, null, false
			);
			mockMvc.perform(MockMvcRequestBuilders.post("/v2/topics")
							.header("Authorization", createRandomAdminAuthentication())
							.contentType(MediaType.APPLICATION_JSON)
							.content(objectMapper.writeValueAsString(payload)))
					.andExpect(status().isOk());

			mockMvc.perform(MockMvcRequestBuilders.get("/v2/topics")
							.header("Authorization", createRandomAdminAuthentication())
							.param("supervisor", fullName(examiner)))
					.andExpect(status().isOk())
					.andExpect(jsonPath("$.totalElements").value(0));
		}
	}

	@Nested
	class PauseTopicApplications {
		private TestUser advisor;
		private UUID researchGroupId;
		private String advisorAuth;

		@BeforeEach
		void setUpResearchGroup() throws Exception {
			advisor = createRandomTestUser(List.of("supervisor", "advisor"));
			researchGroupId = createTestResearchGroup("Pause RG", advisor.universityId());
			advisorAuth = generateTestAuthenticationHeader(advisor.universityId(), List.of("supervisor", "advisor"));
		}

		private UUID createTopic(String title, Instant applicationDeadline) throws Exception {
			ReplaceTopicPayload payload = new ReplaceTopicPayload(
					title, Set.of("MASTER"),
					"PS", "Req", "Goals", "Refs",
					List.of(advisor.userId()), List.of(advisor.userId()),
					researchGroupId, null, applicationDeadline, false
			);
			String response = mockMvc.perform(MockMvcRequestBuilders.post("/v2/topics")
							.header("Authorization", advisorAuth)
							.contentType(MediaType.APPLICATION_JSON)
							.content(objectMapper.writeValueAsString(payload)))
					.andExpect(status().isOk())
					.andReturn().getResponse().getContentAsString();
			return UUID.fromString(objectMapper.readTree(response).get("topicId").asString());
		}

		private ResultActions pause(UUID topicId, String authorization, Instant resumeAt) throws Exception {
			return mockMvc.perform(MockMvcRequestBuilders.put("/v2/topics/{topicId}/pause", topicId)
					.header("Authorization", authorization)
					.contentType(MediaType.APPLICATION_JSON)
					.content(objectMapper.writeValueAsString(new PauseTopicApplicationsPayload(resumeAt))));
		}

		private ResultActions resume(UUID topicId, String authorization) throws Exception {
			return mockMvc.perform(MockMvcRequestBuilders.put("/v2/topics/{topicId}/resume", topicId)
					.header("Authorization", authorization));
		}

		private ResultActions apply(UUID topicId, String authorization) throws Exception {
			CreateApplicationPayload payload = new CreateApplicationPayload(
					topicId, null, "MASTER", Instant.now(), "Motivation", null, true);
			return mockMvc.perform(MockMvcRequestBuilders.post("/v2/applications")
					.header("Authorization", authorization)
					.contentType(MediaType.APPLICATION_JSON)
					.content(objectMapper.writeValueAsString(payload)));
		}

		private List<String> listTopicIds(String authorization, String states, boolean onlyOwnResearchGroup) throws Exception {
			var request = MockMvcRequestBuilders.get("/v2/topics")
					.param("onlyOwnResearchGroup", String.valueOf(onlyOwnResearchGroup))
					.param("limit", "100");
			if (authorization != null) {
				request.header("Authorization", authorization);
			}
			if (states != null) {
				request.param("states", states);
			}
			String response = mockMvc.perform(request)
					.andExpect(status().isOk())
					.andReturn().getResponse().getContentAsString();
			List<String> ids = new ArrayList<>();
			JsonNode content = objectMapper.readTree(response).get("content");
			if (content != null) {
				content.forEach(topic -> ids.add(topic.get("topicId").asString()));
			}
			return ids;
		}

		@Test
		void pause_WithoutResumeDate_PausesTopic() throws Exception {
			UUID topicId = createTopic("Pause Without Date", null);

			pause(topicId, advisorAuth, null)
					.andExpect(status().isOk())
					.andExpect(jsonPath("$.state").value("PAUSED"))
					.andExpect(jsonPath("$.applicationsPausedAt").value(notNullValue(String.class)))
					.andExpect(jsonPath("$.applicationsResumeAt").doesNotExist());

			mockMvc.perform(MockMvcRequestBuilders.get("/v2/topics/{topicId}", topicId))
					.andExpect(status().isOk())
					.andExpect(jsonPath("$.state").value("PAUSED"))
					.andExpect(jsonPath("$.closedAt").doesNotExist());
		}

		@Test
		void pause_WithFutureResumeDate_ReturnsResumeDate() throws Exception {
			UUID topicId = createTopic("Pause With Date", null);
			Instant resumeAt = Instant.now().plus(7, ChronoUnit.DAYS).truncatedTo(ChronoUnit.SECONDS);

			String response = pause(topicId, advisorAuth, resumeAt)
					.andExpect(status().isOk())
					.andExpect(jsonPath("$.state").value("PAUSED"))
					.andReturn().getResponse().getContentAsString();

			assertThat(Instant.parse(objectMapper.readTree(response).get("applicationsResumeAt").asString()))
					.isEqualTo(resumeAt);
		}

		@Test
		void pause_WithResumeDateNotInFuture_ReturnsBadRequest() throws Exception {
			UUID topicId = createTopic("Pause Past Date", null);

			pause(topicId, advisorAuth, Instant.now().minus(1, ChronoUnit.DAYS))
					.andExpect(status().isBadRequest())
					.andExpect(jsonPath("$.message").value("The resume date must be in the future."));

			mockMvc.perform(MockMvcRequestBuilders.get("/v2/topics/{topicId}", topicId))
					.andExpect(jsonPath("$.state").value("OPEN"));
		}

		@Test
		void pause_TopicNotOpen_ReturnsBadRequest() throws Exception {
			UUID pausedTopicId = createTopic("Already Paused", null);
			pause(pausedTopicId, advisorAuth, null).andExpect(status().isOk());
			pause(pausedTopicId, advisorAuth, null).andExpect(status().isBadRequest());

			UUID closedTopicId = createTopic("Closed Before Pause", null);
			mockMvc.perform(MockMvcRequestBuilders.delete("/v2/topics/{topicId}", closedTopicId)
							.header("Authorization", advisorAuth)
							.contentType(MediaType.APPLICATION_JSON)
							.content(objectMapper.writeValueAsString(new CloseTopicPayload(ApplicationRejectReason.TOPIC_OUTDATED, false))))
					.andExpect(status().isOk());
			pause(closedTopicId, advisorAuth, null)
					.andExpect(status().isBadRequest())
					.andExpect(jsonPath("$.message").value("Applications can only be paused for open topics."));
		}

		@Test
		void updateApplicationsPause_TopicClosedAfterLoading_KeepsTopicClosed() throws Exception {
			UUID topicId = createTopic("Closed While Pausing", null);
			Topic loadedBeforeClose = topicRepository.findById(topicId).orElseThrow();
			mockMvc.perform(MockMvcRequestBuilders.delete("/v2/topics/{topicId}", topicId)
							.header("Authorization", advisorAuth)
							.contentType(MediaType.APPLICATION_JSON)
							.content(objectMapper.writeValueAsString(new CloseTopicPayload(ApplicationRejectReason.TOPIC_OUTDATED, false))))
					.andExpect(status().isOk());

			Instant now = Instant.now();
			assertThat(topicRepository.updateApplicationsPause(loadedBeforeClose.getId(), now, null, now)).isZero();

			Topic stored = topicRepository.findById(topicId).orElseThrow();
			assertThat(stored.getClosedAt()).isNotNull();
			assertThat(stored.getApplicationsPausedAt()).isNull();
		}

		@Test
		void pauseAndResume_AsStudent_Forbidden() throws Exception {
			UUID topicId = createTopic("Student Cannot Pause", null);
			String studentAuth = createRandomAuthentication("student");

			pause(topicId, studentAuth, null).andExpect(status().isForbidden());

			pause(topicId, advisorAuth, null).andExpect(status().isOk());
			resume(topicId, studentAuth).andExpect(status().isForbidden());

			mockMvc.perform(MockMvcRequestBuilders.get("/v2/topics/{topicId}", topicId))
					.andExpect(jsonPath("$.state").value("PAUSED"));
		}

		@Test
		void pauseAndResume_AsAdvisorOfOtherResearchGroup_Forbidden() throws Exception {
			UUID topicId = createTopic("Other Group Cannot Pause", null);
			TestUser otherAdvisor = createRandomTestUser(List.of("supervisor", "advisor"));
			createTestResearchGroup("Other Pause RG", otherAdvisor.universityId());
			String otherAuth = generateTestAuthenticationHeader(otherAdvisor.universityId(), List.of("supervisor", "advisor"));

			pause(topicId, otherAuth, null).andExpect(status().isForbidden());

			pause(topicId, advisorAuth, null).andExpect(status().isOk());
			resume(topicId, otherAuth).andExpect(status().isForbidden());
		}

		@Test
		void pauseAndResume_AsAdmin_Success() throws Exception {
			UUID topicId = createTopic("Admin Can Pause", null);
			String adminAuth = createRandomAdminAuthentication();

			pause(topicId, adminAuth, null).andExpect(status().isOk());
			resume(topicId, adminAuth)
					.andExpect(status().isOk())
					.andExpect(jsonPath("$.state").value("OPEN"));
		}

		@Test
		void resume_PausedTopic_AcceptsApplicationsAgain() throws Exception {
			createTestEmailTemplate("APPLICATION_CREATED_CHAIR");
			createTestEmailTemplate("APPLICATION_CREATED_STUDENT");
			UUID topicId = createTopic("Resume Me", null);
			pause(topicId, advisorAuth, Instant.now().plus(7, ChronoUnit.DAYS)).andExpect(status().isOk());

			resume(topicId, advisorAuth)
					.andExpect(status().isOk())
					.andExpect(jsonPath("$.state").value("OPEN"))
					.andExpect(jsonPath("$.applicationsPausedAt").doesNotExist())
					.andExpect(jsonPath("$.applicationsResumeAt").doesNotExist());

			apply(topicId, createRandomAuthentication("student")).andExpect(status().isOk());
		}

		@Test
		void resume_TopicNotPaused_ReturnsBadRequest() throws Exception {
			UUID topicId = createTopic("Not Paused", null);

			resume(topicId, advisorAuth)
					.andExpect(status().isBadRequest())
					.andExpect(jsonPath("$.message").value("Applications for this topic are not paused."));
		}

		@Test
		void getTopics_PausedTopic_HiddenFromStudentsAndVisitors_ListedForManagers() throws Exception {
			UUID openTopicId = createTopic("Still Open", null);
			UUID pausedTopicId = createTopic("Paused For Now", null);
			pause(pausedTopicId, advisorAuth, null).andExpect(status().isOk());
			String studentAuth = createRandomAuthentication("student");

			// Topic list for students and anonymous visitors (landing page, topic selection)
			assertThat(listTopicIds(studentAuth, null, true))
					.contains(openTopicId.toString()).doesNotContain(pausedTopicId.toString());
			assertThat(listTopicIds(studentAuth, "OPEN", false))
					.contains(openTopicId.toString()).doesNotContain(pausedTopicId.toString());
			assertThat(listTopicIds(null, null, false))
					.contains(openTopicId.toString()).doesNotContain(pausedTopicId.toString());

			// Students and visitors cannot ask for paused topics explicitly
			mockMvc.perform(MockMvcRequestBuilders.get("/v2/topics")
							.header("Authorization", studentAuth)
							.param("states", "OPEN,PAUSED"))
					.andExpect(status().isForbidden());
			mockMvc.perform(MockMvcRequestBuilders.get("/v2/topics")
							.param("onlyOwnResearchGroup", "false")
							.param("states", "PAUSED"))
					.andExpect(status().isForbidden());

			// Manage Topics lists open and paused topics, marked with their state
			String response = mockMvc.perform(MockMvcRequestBuilders.get("/v2/topics")
							.header("Authorization", advisorAuth)
							.param("states", "OPEN,PAUSED"))
					.andExpect(status().isOk())
					.andReturn().getResponse().getContentAsString();
			JsonNode content = objectMapper.readTree(response).get("content");
			assertThat(content.size()).isEqualTo(2);
			for (JsonNode topic : content) {
				String expectedState = topic.get("topicId").asString().equals(pausedTopicId.toString()) ? "PAUSED" : "OPEN";
				assertThat(topic.get("state").asString()).isEqualTo(expectedState);
			}
			assertThat(listTopicIds(advisorAuth, "PAUSED", true)).containsExactly(pausedTopicId.toString());
			assertThat(listTopicIds(advisorAuth, "OPEN", true)).containsExactly(openTopicId.toString());
		}

		@Test
		void createApplication_PausedTopic_ReturnsBadRequest_ExistingApplicationsUnaffected() throws Exception {
			createTestEmailTemplate("APPLICATION_CREATED_CHAIR");
			createTestEmailTemplate("APPLICATION_CREATED_STUDENT");
			UUID topicId = createTopic("No New Applications", null);
			String existingApplicantAuth = createRandomAuthentication("student");
			String applicationResponse = apply(topicId, existingApplicantAuth)
					.andExpect(status().isOk())
					.andReturn().getResponse().getContentAsString();
			UUID applicationId = UUID.fromString(objectMapper.readTree(applicationResponse).get("applicationId").asString());

			pause(topicId, advisorAuth, null).andExpect(status().isOk());

			apply(topicId, createRandomAuthentication("student"))
					.andExpect(status().isBadRequest())
					.andExpect(jsonPath("$.message").value("This topic is currently not accepting new applications."));

			// The existing applicant can still edit their application, and supervisors can still review it.
			CreateApplicationPayload update = new CreateApplicationPayload(
					topicId, null, "MASTER", Instant.now(), "Updated motivation", null, true);
			mockMvc.perform(MockMvcRequestBuilders.put("/v2/applications/{applicationId}", applicationId)
							.header("Authorization", existingApplicantAuth)
							.contentType(MediaType.APPLICATION_JSON)
							.content(objectMapper.writeValueAsString(update)))
					.andExpect(status().isOk());
			mockMvc.perform(MockMvcRequestBuilders.get("/v2/applications/{applicationId}", applicationId)
							.header("Authorization", advisorAuth))
					.andExpect(status().isOk())
					.andExpect(jsonPath("$.state").value("NOT_ASSESSED"));
		}

		@Test
		void updateApplication_MoveToPausedTopic_ReturnsBadRequest() throws Exception {
			createTestEmailTemplate("APPLICATION_CREATED_CHAIR");
			createTestEmailTemplate("APPLICATION_CREATED_STUDENT");
			UUID openTopicId = createTopic("Apply Here First", null);
			UUID pausedTopicId = createTopic("Paused Target", null);
			pause(pausedTopicId, advisorAuth, null).andExpect(status().isOk());

			String studentAuth = createRandomAuthentication("student");
			String applicationResponse = apply(openTopicId, studentAuth)
					.andExpect(status().isOk())
					.andReturn().getResponse().getContentAsString();
			UUID applicationId = UUID.fromString(objectMapper.readTree(applicationResponse).get("applicationId").asString());

			CreateApplicationPayload moveToPaused = new CreateApplicationPayload(
					pausedTopicId, null, "MASTER", Instant.now(), "Motivation", null, true);
			mockMvc.perform(MockMvcRequestBuilders.put("/v2/applications/{applicationId}", applicationId)
							.header("Authorization", studentAuth)
							.contentType(MediaType.APPLICATION_JSON)
							.content(objectMapper.writeValueAsString(moveToPaused)))
					.andExpect(status().isBadRequest())
					.andExpect(jsonPath("$.message").value("This topic is currently not accepting new applications."));
		}

		@Test
		void resumeDatePassed_TopicIsOpenAgainWithoutFurtherAction() throws Exception {
			createTestEmailTemplate("APPLICATION_CREATED_CHAIR");
			createTestEmailTemplate("APPLICATION_CREATED_STUDENT");
			UUID topicId = createTopic("Resumes On Its Own", null);
			pause(topicId, advisorAuth, Instant.now().plus(1, ChronoUnit.DAYS)).andExpect(status().isOk());

			// Let the resume date pass. The pause endpoint only accepts future dates, so move it in the database.
			jdbcTemplateUpdate("UPDATE topics SET applications_resume_at = ? WHERE topic_id = ?",
					Timestamp.from(Instant.now().minus(1, ChronoUnit.DAYS)), topicId);

			mockMvc.perform(MockMvcRequestBuilders.get("/v2/topics/{topicId}", topicId))
					.andExpect(status().isOk())
					.andExpect(jsonPath("$.state").value("OPEN"))
					.andExpect(jsonPath("$.applicationsPausedAt").doesNotExist())
					.andExpect(jsonPath("$.applicationsResumeAt").doesNotExist());
			String studentAuth = createRandomAuthentication("student");
			assertThat(listTopicIds(studentAuth, null, true)).contains(topicId.toString());
			assertThat(listTopicIds(advisorAuth, "PAUSED", true)).doesNotContain(topicId.toString());
			apply(topicId, studentAuth).andExpect(status().isOk());
		}

		@Test
		void deadlinePassedWhilePaused_TopicIsExpired() throws Exception {
			UUID topicId = createTopic("Expires While Paused", Instant.now().plus(7, ChronoUnit.DAYS));
			pause(topicId, advisorAuth, null).andExpect(status().isOk());

			jdbcTemplateUpdate("UPDATE topics SET application_deadline = ? WHERE topic_id = ?",
					Timestamp.from(Instant.now().minus(2, ChronoUnit.DAYS)), topicId);

			mockMvc.perform(MockMvcRequestBuilders.get("/v2/topics/{topicId}", topicId))
					.andExpect(status().isOk())
					.andExpect(jsonPath("$.state").value("EXPIRED"))
					.andExpect(jsonPath("$.applicationsPausedAt").doesNotExist());
			assertThat(listTopicIds(advisorAuth, "EXPIRED", true)).containsExactly(topicId.toString());
			assertThat(listTopicIds(advisorAuth, "PAUSED", true)).isEmpty();
			resume(topicId, advisorAuth).andExpect(status().isBadRequest());
		}

		@Test
		void deadlineIsToday_TopicIsStillListedAsOpen() throws Exception {
			ZoneId berlin = ZoneId.of("Europe/Berlin");
			Instant today = LocalDate.now(berlin).atStartOfDay(berlin).toInstant();
			String lastDay = createTopic("Last Day", today).toString();
			String missed = createTopic("Missed By A Day", today.minusMillis(1)).toString();
			String paused = createTopic("Paused On The Last Day", today).toString();
			pause(UUID.fromString(paused), advisorAuth, null).andExpect(status().isOk());

			assertThat(listTopicIds(createRandomAuthentication("student"), null, false)).contains(lastDay).doesNotContain(missed);
			assertThat(listTopicIds(advisorAuth, "OPEN", true)).containsExactly(lastDay);
			assertThat(listTopicIds(advisorAuth, "PAUSED", true)).containsExactly(paused);
			assertThat(listTopicIds(advisorAuth, "EXPIRED", true)).containsExactly(missed);

			mockMvc.perform(MockMvcRequestBuilders.get("/v2/topics/interview-topics").header("Authorization", advisorAuth))
					.andExpect(status().isOk())
					.andExpect(jsonPath("$.content[*].topicId", containsInAnyOrder(lastDay, paused)));
		}

		@Test
		void closeTopic_PausedTopic_ClosesAsBefore() throws Exception {
			UUID topicId = createTopic("Close While Paused", null);
			pause(topicId, advisorAuth, null).andExpect(status().isOk());

			mockMvc.perform(MockMvcRequestBuilders.delete("/v2/topics/{topicId}", topicId)
							.header("Authorization", advisorAuth)
							.contentType(MediaType.APPLICATION_JSON)
							.content(objectMapper.writeValueAsString(new CloseTopicPayload(ApplicationRejectReason.TOPIC_FILLED, false))))
					.andExpect(status().isOk())
					.andExpect(jsonPath("$.state").value("CLOSED"));
		}
	}
}
