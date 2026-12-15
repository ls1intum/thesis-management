package de.tum.cit.aet.thesis.core.application.controller;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import de.tum.cit.aet.thesis.core.application.constants.ApplicationRejectReason;
import de.tum.cit.aet.thesis.core.application.constants.ApplicationReviewReason;
import de.tum.cit.aet.thesis.core.application.constants.ApplicationState;
import de.tum.cit.aet.thesis.core.application.controller.payload.AcceptApplicationPayload;
import de.tum.cit.aet.thesis.core.application.controller.payload.CreateApplicationPayload;
import de.tum.cit.aet.thesis.core.application.controller.payload.RejectApplicationPayload;
import de.tum.cit.aet.thesis.core.application.controller.payload.ReviewApplicationPayload;
import de.tum.cit.aet.thesis.core.application.controller.payload.UpdateApplicationCommentPayload;
import de.tum.cit.aet.thesis.core.application.repository.ApplicationRepository;
import de.tum.cit.aet.thesis.core.application.repository.ApplicationReviewerRepository;
import de.tum.cit.aet.thesis.core.topic.controller.payload.CloseTopicPayload;
import de.tum.cit.aet.thesis.core.topic.controller.payload.ReplaceTopicPayload;
import de.tum.cit.aet.thesis.interview.controller.payload.CreateInterviewProcessPayload;
import de.tum.cit.aet.thesis.interview.repository.InterviewProcessRepository;
import de.tum.cit.aet.thesis.mock.BaseIntegrationTest;
import de.tum.cit.aet.thesis.thesis.repository.ThesisRepository;
import org.junit.jupiter.api.Nested;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.http.MediaType;
import org.springframework.test.context.DynamicPropertyRegistry;
import org.springframework.test.context.DynamicPropertySource;
import org.springframework.test.web.servlet.request.MockMvcRequestBuilders;
import org.testcontainers.junit.jupiter.Testcontainers;
import tools.jackson.databind.JsonNode;

import jakarta.mail.internet.MimeMessage;

import java.time.Instant;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.UUID;

@Testcontainers
class ApplicationControllerTest extends BaseIntegrationTest {

	@DynamicPropertySource
	static void configureDynamicProperties(DynamicPropertyRegistry registry) {
		configureProperties(registry);
	}

	@Autowired
	private ApplicationRepository applicationRepository;

	@Autowired
	private ApplicationReviewerRepository applicationReviewerRepository;

	@Autowired
	private ThesisRepository thesisRepository;

	@Autowired
	private InterviewProcessRepository interviewProcessRepository;

	@Nested
	class ApplicationCreation {
		@Test
		void createApplication_Unauthenticated_ReturnsUnauthorized() throws Exception {
			mockMvc.perform(MockMvcRequestBuilders.post("/v2/applications")
							.contentType(MediaType.APPLICATION_JSON)
							.content("{}"))
					.andExpect(status().isUnauthorized());
		}

		@Test
		void createApplication_Success() throws Exception {
			createTestEmailTemplate("APPLICATION_CREATED_CHAIR");
			createTestEmailTemplate("APPLICATION_CREATED_STUDENT");

			UUID researchGroupId = createDefaultResearchGroup();
			CreateApplicationPayload payload = new CreateApplicationPayload(
					null, "Test Thesis", "MASTER", Instant.now(), "Test motivation", researchGroupId,
			true);

			String response = mockMvc.perform(MockMvcRequestBuilders.post("/v2/applications")
							.header("Authorization", createRandomAdminAuthentication())
							.contentType(MediaType.APPLICATION_JSON)
							.content(objectMapper.writeValueAsString(payload)))
					.andExpect(status().isOk())
					.andReturn().getResponse().getContentAsString();

			JsonNode json = objectMapper.readTree(response);
			assertThat(json.get("thesisTitle").asString()).isEqualTo("Test Thesis");
			assertThat(json.get("thesisType").asString()).isEqualTo("MASTER");
			assertThat(json.get("motivation").asString()).isEqualTo("Test motivation");
			assertThat(json.get("state").asString()).isEqualTo(ApplicationState.NOT_ASSESSED.getValue());
			assertThat(json.get("applicationId").asString()).isNotBlank();

			assertThat(applicationRepository.count()).isEqualTo(1);
		}

		@Test
		void createApplication_WithTopic_Success() throws Exception {
			createTestEmailTemplate("APPLICATION_CREATED_CHAIR");
			createTestEmailTemplate("APPLICATION_CREATED_STUDENT");

			UUID topicId = createTestTopic("Test Topic");

			CreateApplicationPayload payload = new CreateApplicationPayload(
					topicId, null, "MASTER", Instant.now(), "Motivation for topic", null,
			true);

			String response = mockMvc.perform(MockMvcRequestBuilders.post("/v2/applications")
							.header("Authorization", createRandomAdminAuthentication())
							.contentType(MediaType.APPLICATION_JSON)
							.content(objectMapper.writeValueAsString(payload)))
					.andExpect(status().isOk())
					.andReturn().getResponse().getContentAsString();

			JsonNode json = objectMapper.readTree(response);
			assertThat(json.get("topic")).isNotNull();
			assertThat(json.get("motivation").asString()).isEqualTo("Motivation for topic");
			assertThat(json.get("state").asString()).isEqualTo(ApplicationState.NOT_ASSESSED.getValue());
		}

		@Test
		void createApplication_MissingTopicAndTitle_ReturnsBadRequest() throws Exception {
			UUID researchGroupId = createDefaultResearchGroup();
			CreateApplicationPayload payload = new CreateApplicationPayload(
					null, null, "MASTER", Instant.now(), "Motivation", researchGroupId,
			true);

			mockMvc.perform(MockMvcRequestBuilders.post("/v2/applications")
							.header("Authorization", createRandomAdminAuthentication())
							.contentType(MediaType.APPLICATION_JSON)
							.content(objectMapper.writeValueAsString(payload)))
					.andExpect(status().isBadRequest());

			assertThat(applicationRepository.count()).isZero();
		}

		@Test
		void createApplication_DuplicateApplication_ReturnsConflict() throws Exception {
			createTestEmailTemplate("APPLICATION_CREATED_CHAIR");
			createTestEmailTemplate("APPLICATION_CREATED_STUDENT");

			UUID topicId = createTestTopic("Test Topic");
			String auth = createRandomAdminAuthentication();

			CreateApplicationPayload payload = new CreateApplicationPayload(
					topicId, null, "MASTER", Instant.now(), "First application", null,
			true);

			mockMvc.perform(MockMvcRequestBuilders.post("/v2/applications")
							.header("Authorization", auth)
							.contentType(MediaType.APPLICATION_JSON)
							.content(objectMapper.writeValueAsString(payload)))
					.andExpect(status().isOk());

			mockMvc.perform(MockMvcRequestBuilders.post("/v2/applications")
							.header("Authorization", auth)
							.contentType(MediaType.APPLICATION_JSON)
							.content(objectMapper.writeValueAsString(payload)))
					.andExpect(status().isConflict());

			assertThat(applicationRepository.count()).isEqualTo(1);
		}

		@Test
		void createApplication_VerifyDatabaseState() throws Exception {
			createTestEmailTemplate("APPLICATION_CREATED_CHAIR");
			createTestEmailTemplate("APPLICATION_CREATED_STUDENT");

			UUID researchGroupId = createDefaultResearchGroup();
			CreateApplicationPayload payload = new CreateApplicationPayload(
					null, "Database Check Thesis", "BACHELOR", Instant.now(), "Verify DB state", researchGroupId,
			true);

			String response = mockMvc.perform(MockMvcRequestBuilders.post("/v2/applications")
							.header("Authorization", createRandomAdminAuthentication())
							.contentType(MediaType.APPLICATION_JSON)
							.content(objectMapper.writeValueAsString(payload)))
					.andExpect(status().isOk())
					.andReturn().getResponse().getContentAsString();

			UUID applicationId = UUID.fromString(objectMapper.readTree(response).get("applicationId").asString());

			var application = applicationRepository.findById(applicationId).orElseThrow();
			assertThat(application.getThesisTitle()).isEqualTo("Database Check Thesis");
			assertThat(application.getThesisType()).isEqualTo("BACHELOR");
			assertThat(application.getMotivation()).isEqualTo("Verify DB state");
			assertThat(application.getState()).isEqualTo(ApplicationState.NOT_ASSESSED);
			assertThat(application.getComment()).isEmpty();
			assertThat(application.getCreatedAt()).isNotNull();
			assertThat(application.getUser()).isNotNull();
			assertThat(application.getConsentTimestamp()).isNotNull();
			// Consent timestamp should be close to creation time (within 5 seconds)
			assertThat(application.getConsentTimestamp())
					.isAfter(application.getCreatedAt().minusSeconds(5))
					.isBefore(application.getCreatedAt().plusSeconds(5));
		}

		@Test
		void createApplication_WithoutConsent_ReturnsBadRequest() throws Exception {
			UUID researchGroupId = createDefaultResearchGroup();
			CreateApplicationPayload payload = new CreateApplicationPayload(
					null, "No Consent Thesis", "MASTER", Instant.now(), "Test motivation", researchGroupId,
			false);

			String response = mockMvc.perform(MockMvcRequestBuilders.post("/v2/applications")
							.header("Authorization", createRandomAdminAuthentication())
							.contentType(MediaType.APPLICATION_JSON)
							.content(objectMapper.writeValueAsString(payload)))
					.andExpect(status().isBadRequest())
					.andReturn().getResponse().getContentAsString();

			JsonNode error = objectMapper.readTree(response);
			assertThat(error.get("message").asString()).contains("privacy statement");

			assertThat(applicationRepository.count()).isZero();
		}

		@Test
		void createApplication_WithNullConsent_ReturnsBadRequest() throws Exception {
			UUID researchGroupId = createDefaultResearchGroup();
			CreateApplicationPayload payload = new CreateApplicationPayload(
					null, "Null Consent Thesis", "MASTER", Instant.now(), "Test motivation", researchGroupId,
			null);

			String response = mockMvc.perform(MockMvcRequestBuilders.post("/v2/applications")
							.header("Authorization", createRandomAdminAuthentication())
							.contentType(MediaType.APPLICATION_JSON)
							.content(objectMapper.writeValueAsString(payload)))
					.andExpect(status().isBadRequest())
					.andReturn().getResponse().getContentAsString();

			JsonNode error = objectMapper.readTree(response);
			assertThat(error.get("message").asString()).contains("privacy statement");

			assertThat(applicationRepository.count()).isZero();
		}
	}

	@Nested
	class ApplicationRetrieval {
		@Test
		void getApplications_Success_AsAdmin() throws Exception {
			// Use different users since a user can only have one pending application with topicId=null
			String studentAuth1 = createRandomAuthentication("student");
			createTestApplication(studentAuth1, "Application 1");
			String studentAuth2 = createRandomAuthentication("student");
			createTestApplication(studentAuth2, "Application 2");

			String response = mockMvc.perform(MockMvcRequestBuilders.get("/v2/applications")
							.header("Authorization", createRandomAdminAuthentication())
							.param("fetchAll", "true"))
					.andExpect(status().isOk())
					.andReturn().getResponse().getContentAsString();

			JsonNode json = objectMapper.readTree(response);
			assertThat(json.get("content").isArray()).isTrue();
			assertThat(json.get("content").size()).isEqualTo(2);
			assertThat(json.get("totalElements").asInt()).isEqualTo(2);
		}

		@Test
		void getApplications_FilterByState() throws Exception {
			String adminAuth = createRandomAdminAuthentication();
			createTestApplication(adminAuth, "Application 1");

			String response = mockMvc.perform(MockMvcRequestBuilders.get("/v2/applications")
							.header("Authorization", createRandomAdminAuthentication())
							.param("fetchAll", "true")
							.param("state", "NOT_ASSESSED"))
					.andExpect(status().isOk())
					.andReturn().getResponse().getContentAsString();

			JsonNode json = objectMapper.readTree(response);
			assertThat(json.get("content").size()).isEqualTo(1);

			String responseEmpty = mockMvc.perform(MockMvcRequestBuilders.get("/v2/applications")
							.header("Authorization", createRandomAdminAuthentication())
							.param("fetchAll", "true")
							.param("state", "ACCEPTED"))
					.andExpect(status().isOk())
					.andReturn().getResponse().getContentAsString();

			JsonNode jsonEmpty = objectMapper.readTree(responseEmpty);
			assertThat(jsonEmpty.path("content").size()).isZero();
		}

		@Test
		void getApplications_FilterByPreviousIds() throws Exception {
			String studentAuth = createRandomAuthentication("student");
			UUID applicationId = createTestApplication(studentAuth, "Previous App");

			// Reject the application so it no longer matches NOT_ASSESSED state
			createTestEmailTemplate("APPLICATION_REJECTED");
			RejectApplicationPayload rejectPayload = new RejectApplicationPayload(
					ApplicationRejectReason.GENERAL, false
			);
			mockMvc.perform(MockMvcRequestBuilders.put("/v2/applications/{applicationId}/reject", applicationId)
							.header("Authorization", createRandomAdminAuthentication())
							.contentType(MediaType.APPLICATION_JSON)
							.content(objectMapper.writeValueAsString(rejectPayload)))
					.andExpect(status().isOk());

			// Without previous param, filtering by NOT_ASSESSED should return nothing
			String responseWithout = mockMvc.perform(MockMvcRequestBuilders.get("/v2/applications")
							.header("Authorization", createRandomAdminAuthentication())
							.param("fetchAll", "true")
							.param("state", "NOT_ASSESSED"))
					.andExpect(status().isOk())
					.andReturn().getResponse().getContentAsString();

			JsonNode contentWithout = objectMapper.readTree(responseWithout).get("content");
			assertThat(contentWithout == null || contentWithout.size() == 0).isTrue();

			// With previous param, the rejected application should still be included
			String responseWith = mockMvc.perform(MockMvcRequestBuilders.get("/v2/applications")
							.header("Authorization", createRandomAdminAuthentication())
							.param("fetchAll", "true")
							.param("state", "NOT_ASSESSED")
							.param("previous", applicationId.toString()))
					.andExpect(status().isOk())
					.andReturn().getResponse().getContentAsString();

			JsonNode json = objectMapper.readTree(responseWith);
			assertThat(json.get("content").size()).isEqualTo(1);
			assertThat(json.get("content").get(0).get("applicationId").asString()).isEqualTo(applicationId.toString());
		}

		@Test
		void getApplications_AsStudent_ReturnsOwnOnly() throws Exception {
			String studentAuth = createRandomAuthentication("student");
			createTestApplication(studentAuth, "Student Application");

			String otherStudentAuth = createRandomAuthentication("student");
			createTestApplication(otherStudentAuth, "Other Application");

			String response = mockMvc.perform(MockMvcRequestBuilders.get("/v2/applications")
							.header("Authorization", studentAuth))
					.andExpect(status().isOk())
					.andReturn().getResponse().getContentAsString();

			JsonNode json = objectMapper.readTree(response);
			assertThat(json.get("content").size()).isEqualTo(1);
			assertThat(json.get("content").get(0).get("thesisTitle").asString()).isEqualTo("Student Application");
		}

		@Test
		void getApplications_Pagination() throws Exception {
			// Use different users since a user can only have one pending application with topicId=null
			for (int i = 0; i < 3; i++) {
				String userAuth = createRandomAuthentication("student");
				createTestApplication(userAuth, "Application " + i);
			}

			String response = mockMvc.perform(MockMvcRequestBuilders.get("/v2/applications")
							.header("Authorization", createRandomAdminAuthentication())
							.param("fetchAll", "true")
							.param("page", "0")
							.param("limit", "2"))
					.andExpect(status().isOk())
					.andReturn().getResponse().getContentAsString();

			JsonNode json = objectMapper.readTree(response);
			assertThat(json.get("content").size()).isEqualTo(2);
			assertThat(json.get("totalElements").asInt()).isEqualTo(3);
			assertThat(json.get("totalPages").asInt()).isEqualTo(2);
		}

		@Test
		void getApplication_Success() throws Exception {
			String adminAuth = createRandomAdminAuthentication();
			UUID applicationId = createTestApplication(adminAuth, "Test Application");

			String response = mockMvc.perform(MockMvcRequestBuilders.get("/v2/applications/{applicationId}", applicationId)
							.header("Authorization", createRandomAdminAuthentication()))
					.andExpect(status().isOk())
					.andReturn().getResponse().getContentAsString();

			JsonNode json = objectMapper.readTree(response);
			assertThat(json.get("applicationId").asString()).isEqualTo(applicationId.toString());
			assertThat(json.get("thesisTitle").asString()).isEqualTo("Test Application");
			assertThat(json.get("state").asString()).isEqualTo(ApplicationState.NOT_ASSESSED.getValue());
		}

		@Test
		void getApplication_NotFound() throws Exception {
			mockMvc.perform(MockMvcRequestBuilders.get("/v2/applications/{applicationId}", UUID.randomUUID())
							.header("Authorization", createRandomAdminAuthentication()))
					.andExpect(status().isNotFound());
		}

		@Test
		void getApplication_AccessDenied_AsDifferentStudent() throws Exception {
			String ownerAuth = createRandomAuthentication("student");
			UUID applicationId = createTestApplication(ownerAuth, "Private Application");

			String differentStudentAuth = createRandomAuthentication("student");

			mockMvc.perform(MockMvcRequestBuilders.get("/v2/applications/{applicationId}", applicationId)
							.header("Authorization", differentStudentAuth))
					.andExpect(status().isForbidden());
		}

		@Test
		void getPossibleInterviewApplications_Success() throws Exception {
			UUID topicId = createTestTopic("Interview Topic");
			createTestEmailTemplate("APPLICATION_CREATED_CHAIR");
			createTestEmailTemplate("APPLICATION_CREATED_STUDENT");

			CreateApplicationPayload payload = new CreateApplicationPayload(
					topicId, null, "MASTER", Instant.now(), "Interview motivation", null,
			true);

			mockMvc.perform(MockMvcRequestBuilders.post("/v2/applications")
							.header("Authorization", createRandomAdminAuthentication())
							.contentType(MediaType.APPLICATION_JSON)
							.content(objectMapper.writeValueAsString(payload)))
					.andExpect(status().isOk());

			String response = mockMvc.perform(MockMvcRequestBuilders.get("/v2/applications/interview-applications")
							.header("Authorization", createRandomAdminAuthentication())
							.param("topicId", topicId.toString()))
					.andExpect(status().isOk())
					.andReturn().getResponse().getContentAsString();

			JsonNode json = objectMapper.readTree(response);
			assertThat(json.get("content").isArray()).isTrue();
			assertThat(json.get("content").size()).isEqualTo(1);
		}

		@Test
		void getPossibleInterviewApplications_AsStudent_Forbidden() throws Exception {
			String studentAuth = createRandomAuthentication("student");

			mockMvc.perform(MockMvcRequestBuilders.get("/v2/applications/interview-applications")
							.header("Authorization", studentAuth)
							.param("topicId", UUID.randomUUID().toString()))
					.andExpect(status().isForbidden());
		}
	}

	@Nested
	class ApplicationUpdate {
		@Test
		void updateApplication_Success() throws Exception {
			String authorization = createRandomAdminAuthentication();
			UUID applicationId = createTestApplication(authorization, "Original Title");

			UUID newResearchGroupId = createDefaultResearchGroup();
			CreateApplicationPayload updatePayload = new CreateApplicationPayload(
					null, "Updated Thesis", "BACHELOR", Instant.now(), "Updated motivation", newResearchGroupId,
			true);

			String response = mockMvc.perform(MockMvcRequestBuilders.put("/v2/applications/{applicationId}", applicationId)
							.header("Authorization", authorization)
							.contentType(MediaType.APPLICATION_JSON)
							.content(objectMapper.writeValueAsString(updatePayload)))
					.andExpect(status().isOk())
					.andReturn().getResponse().getContentAsString();

			JsonNode json = objectMapper.readTree(response);
			assertThat(json.get("thesisTitle").asString()).isEqualTo("Updated Thesis");
			assertThat(json.get("thesisType").asString()).isEqualTo("BACHELOR");
			assertThat(json.get("motivation").asString()).isEqualTo("Updated motivation");
			assertThat(json.get("state").asString()).isEqualTo(ApplicationState.NOT_ASSESSED.getValue());

			var application = applicationRepository.findById(applicationId).orElseThrow();
			assertThat(application.getThesisTitle()).isEqualTo("Updated Thesis");
			assertThat(application.getThesisType()).isEqualTo("BACHELOR");
			assertThat(application.getMotivation()).isEqualTo("Updated motivation");
		}

		@Test
		void updateApplication_AccessDenied_AsDifferentStudent() throws Exception {
			String ownerAuth = createRandomAuthentication("student");
			UUID applicationId = createTestApplication(ownerAuth, "Owner Application");

			String differentStudentAuth = createRandomAuthentication("student");
			CreateApplicationPayload updatePayload = new CreateApplicationPayload(
					null, "Hacked Title", "MASTER", Instant.now(), "Hacked motivation",
					createDefaultResearchGroup(),
			true);

			mockMvc.perform(MockMvcRequestBuilders.put("/v2/applications/{applicationId}", applicationId)
							.header("Authorization", differentStudentAuth)
							.contentType(MediaType.APPLICATION_JSON)
							.content(objectMapper.writeValueAsString(updatePayload)))
					.andExpect(status().isForbidden());

			var application = applicationRepository.findById(applicationId).orElseThrow();
			assertThat(application.getThesisTitle()).isEqualTo("Owner Application");
		}

		@Test
		void updateApplication_AlreadyReviewed_ReturnsBadRequest() throws Exception {
			String adminAuth = createRandomAdminAuthentication();
			UUID applicationId = createTestApplication(adminAuth, "Reviewed Application");

			ReviewApplicationPayload reviewPayload = new ReviewApplicationPayload(ApplicationReviewReason.INTERESTED);

			mockMvc.perform(MockMvcRequestBuilders.put("/v2/applications/{applicationId}/review", applicationId)
							.header("Authorization", adminAuth)
							.contentType(MediaType.APPLICATION_JSON)
							.content(objectMapper.writeValueAsString(reviewPayload)))
					.andExpect(status().isOk());

			CreateApplicationPayload updatePayload = new CreateApplicationPayload(
					null, "Should Fail", "MASTER", Instant.now(), "Should Fail",
					createDefaultResearchGroup(),
			true);

			mockMvc.perform(MockMvcRequestBuilders.put("/v2/applications/{applicationId}", applicationId)
							.header("Authorization", adminAuth)
							.contentType(MediaType.APPLICATION_JSON)
							.content(objectMapper.writeValueAsString(updatePayload)))
					.andExpect(status().isBadRequest());
		}
	}

	@Nested
	class ApplicationComment {
		@Test
		void updateComment_Success() throws Exception {
			UUID applicationId = createTestApplication(createRandomAdminAuthentication(), "Application");

			UpdateApplicationCommentPayload payload = new UpdateApplicationCommentPayload("Management comment");

			String response = mockMvc.perform(MockMvcRequestBuilders.put("/v2/applications/{applicationId}/comment", applicationId)
							.header("Authorization", createRandomAdminAuthentication())
							.contentType(MediaType.APPLICATION_JSON)
							.content(objectMapper.writeValueAsString(payload)))
					.andExpect(status().isOk())
					.andReturn().getResponse().getContentAsString();

			JsonNode json = objectMapper.readTree(response);
			assertThat(json.get("comment").asString()).isEqualTo("Management comment");

			var application = applicationRepository.findById(applicationId).orElseThrow();
			assertThat(application.getComment()).isEqualTo("Management comment");
		}

		@Test
		void updateComment_AccessDenied_AsStudent() throws Exception {
			UUID applicationId = createTestApplication(createRandomAdminAuthentication(), "Application");
			String studentAuth = createRandomAuthentication("student");

			UpdateApplicationCommentPayload payload = new UpdateApplicationCommentPayload("Student comment");

			mockMvc.perform(MockMvcRequestBuilders.put("/v2/applications/{applicationId}/comment", applicationId)
							.header("Authorization", studentAuth)
							.contentType(MediaType.APPLICATION_JSON)
							.content(objectMapper.writeValueAsString(payload)))
					.andExpect(status().isForbidden());
		}

		@Test
		void updateComment_OverwriteExistingComment() throws Exception {
			UUID applicationId = createTestApplication(createRandomAdminAuthentication(), "Application");
			String adminAuth = createRandomAdminAuthentication();

			UpdateApplicationCommentPayload firstComment = new UpdateApplicationCommentPayload("First comment");
			mockMvc.perform(MockMvcRequestBuilders.put("/v2/applications/{applicationId}/comment", applicationId)
							.header("Authorization", adminAuth)
							.contentType(MediaType.APPLICATION_JSON)
							.content(objectMapper.writeValueAsString(firstComment)))
					.andExpect(status().isOk());

			UpdateApplicationCommentPayload secondComment = new UpdateApplicationCommentPayload("Updated comment");
			mockMvc.perform(MockMvcRequestBuilders.put("/v2/applications/{applicationId}/comment", applicationId)
							.header("Authorization", adminAuth)
							.contentType(MediaType.APPLICATION_JSON)
							.content(objectMapper.writeValueAsString(secondComment)))
					.andExpect(status().isOk());

			var application = applicationRepository.findById(applicationId).orElseThrow();
			assertThat(application.getComment()).isEqualTo("Updated comment");
		}
	}

	@Nested
	class ApplicationReview {
		@Test
		void reviewApplication_Success() throws Exception {
			String adminAuth = createRandomAdminAuthentication();
			UUID applicationId = createTestApplication(adminAuth, "Review Application");

			ReviewApplicationPayload payload = new ReviewApplicationPayload(ApplicationReviewReason.INTERESTED);

			String response = mockMvc.perform(MockMvcRequestBuilders.put("/v2/applications/{applicationId}/review", applicationId)
							.header("Authorization", adminAuth)
							.contentType(MediaType.APPLICATION_JSON)
							.content(objectMapper.writeValueAsString(payload)))
					.andExpect(status().isOk())
					.andReturn().getResponse().getContentAsString();

			JsonNode json = objectMapper.readTree(response);
			assertThat(json.get("applicationId").asString()).isEqualTo(applicationId.toString());

			assertThat(applicationReviewerRepository.count()).isEqualTo(1);
		}

		@Test
		void reviewApplication_NotInterested() throws Exception {
			String adminAuth = createRandomAdminAuthentication();
			UUID applicationId = createTestApplication(adminAuth, "Review Application");

			ReviewApplicationPayload payload = new ReviewApplicationPayload(ApplicationReviewReason.NOT_INTERESTED);

			mockMvc.perform(MockMvcRequestBuilders.put("/v2/applications/{applicationId}/review", applicationId)
							.header("Authorization", adminAuth)
							.contentType(MediaType.APPLICATION_JSON)
							.content(objectMapper.writeValueAsString(payload)))
					.andExpect(status().isOk());

			assertThat(applicationReviewerRepository.count()).isEqualTo(1);
		}

		@Test
		void reviewApplication_AccessDenied_AsStudent() throws Exception {
			UUID applicationId = createTestApplication(createRandomAdminAuthentication(), "Application");
			String studentAuth = createRandomAuthentication("student");

			ReviewApplicationPayload payload = new ReviewApplicationPayload(ApplicationReviewReason.INTERESTED);

			mockMvc.perform(MockMvcRequestBuilders.put("/v2/applications/{applicationId}/review", applicationId)
							.header("Authorization", studentAuth)
							.contentType(MediaType.APPLICATION_JSON)
							.content(objectMapper.writeValueAsString(payload)))
					.andExpect(status().isForbidden());
		}

		@Test
		void reviewApplication_NotReviewed_RemovesReview() throws Exception {
			String adminAuth = createRandomAdminAuthentication();
			UUID applicationId = createTestApplication(adminAuth, "Review Application");

			ReviewApplicationPayload reviewPayload = new ReviewApplicationPayload(ApplicationReviewReason.INTERESTED);
			mockMvc.perform(MockMvcRequestBuilders.put("/v2/applications/{applicationId}/review", applicationId)
							.header("Authorization", adminAuth)
							.contentType(MediaType.APPLICATION_JSON)
							.content(objectMapper.writeValueAsString(reviewPayload)))
					.andExpect(status().isOk());

			assertThat(applicationReviewerRepository.count()).isEqualTo(1);

			ReviewApplicationPayload removePayload = new ReviewApplicationPayload(ApplicationReviewReason.NOT_REVIEWED);
			mockMvc.perform(MockMvcRequestBuilders.put("/v2/applications/{applicationId}/review", applicationId)
							.header("Authorization", adminAuth)
							.contentType(MediaType.APPLICATION_JSON)
							.content(objectMapper.writeValueAsString(removePayload)))
					.andExpect(status().isOk());

			assertThat(applicationReviewerRepository.count()).isZero();
		}
	}

	@Nested
	class ApplicationAcceptance {
		@Test
		void acceptApplication_Success() throws Exception {
			UUID applicationId = createTestApplication(createRandomAdminAuthentication(), "Accept Application");
			TestUser supervisor = createTestUser("advisor-accept", List.of("advisor"));
			TestUser examiner = createTestUser("supervisor-accept", List.of("supervisor"));
			createTestEmailTemplate("APPLICATION_ACCEPTED");
			createTestEmailTemplate("THESIS_CREATED");

			AcceptApplicationPayload payload = new AcceptApplicationPayload(
					"Final Thesis Title", "MASTER", "ENGLISH",
					List.of(supervisor.userId()), List.of(examiner.userId()),
					true, true
			);

			String response = mockMvc.perform(MockMvcRequestBuilders.put("/v2/applications/{applicationId}/accept", applicationId)
							.header("Authorization", createRandomAdminAuthentication())
							.contentType(MediaType.APPLICATION_JSON)
							.content(objectMapper.writeValueAsString(payload)))
					.andExpect(status().isOk())
					.andReturn().getResponse().getContentAsString();

			JsonNode json = objectMapper.readTree(response);
			assertThat(json.isArray()).isTrue();
			assertThat(json.size()).isGreaterThanOrEqualTo(1);

			boolean hasAccepted = false;
			for (JsonNode app : json) {
				if (app.get("state").asString().equals(ApplicationState.ACCEPTED.getValue())) {
					hasAccepted = true;
				}
			}
			assertThat(hasAccepted).isTrue();

			assertThat(thesisRepository.count()).isEqualTo(1);
		}

		@Test
		void acceptApplication_AlreadyAccepted_ReturnsBadRequest() throws Exception {
			UUID applicationId = createTestApplication(createRandomAdminAuthentication(), "Accept Application");
			TestUser supervisor = createTestUser("advisor-accept2", List.of("advisor"));
			TestUser examiner = createTestUser("supervisor-accept2", List.of("supervisor"));
			createTestEmailTemplate("APPLICATION_ACCEPTED");

			AcceptApplicationPayload payload = new AcceptApplicationPayload(
					"Final Thesis", "MASTER", "ENGLISH",
					List.of(supervisor.userId()), List.of(examiner.userId()),
					false, false
			);

			mockMvc.perform(MockMvcRequestBuilders.put("/v2/applications/{applicationId}/accept", applicationId)
							.header("Authorization", createRandomAdminAuthentication())
							.contentType(MediaType.APPLICATION_JSON)
							.content(objectMapper.writeValueAsString(payload)))
					.andExpect(status().isOk());

			mockMvc.perform(MockMvcRequestBuilders.put("/v2/applications/{applicationId}/accept", applicationId)
							.header("Authorization", createRandomAdminAuthentication())
							.contentType(MediaType.APPLICATION_JSON)
							.content(objectMapper.writeValueAsString(payload)))
					.andExpect(status().isBadRequest());
		}

		@Test
		void acceptApplication_AccessDenied_AsStudent() throws Exception {
			UUID applicationId = createTestApplication(createRandomAdminAuthentication(), "Application");
			String studentAuth = createRandomAuthentication("student");

			AcceptApplicationPayload payload = new AcceptApplicationPayload(
					"Thesis", "MASTER", "ENGLISH",
					List.of(UUID.randomUUID()), List.of(UUID.randomUUID()),
					false, false
			);

			mockMvc.perform(MockMvcRequestBuilders.put("/v2/applications/{applicationId}/accept", applicationId)
							.header("Authorization", studentAuth)
							.contentType(MediaType.APPLICATION_JSON)
							.content(objectMapper.writeValueAsString(payload)))
					.andExpect(status().isForbidden());
		}

		@Test
		void acceptApplication_WithCloseTopic_RejectsOtherApplications() throws Exception {
			createTestEmailTemplate("APPLICATION_CREATED_CHAIR");
			createTestEmailTemplate("APPLICATION_CREATED_STUDENT");
			createTestEmailTemplate("APPLICATION_ACCEPTED");
			createTestEmailTemplate("THESIS_CREATED");
			createTestEmailTemplate("APPLICATION_REJECTED_TOPIC_FILLED");

			UUID topicId = createTestTopic("Close Topic Test");

			// Two different students apply for the same topic
			String student1Auth = createRandomAuthentication("student");
			CreateApplicationPayload payload1 = new CreateApplicationPayload(
					topicId, null, "MASTER", Instant.now(), "Motivation 1", null,
			true);
			String response1 = mockMvc.perform(MockMvcRequestBuilders.post("/v2/applications")
							.header("Authorization", student1Auth)
							.contentType(MediaType.APPLICATION_JSON)
							.content(objectMapper.writeValueAsString(payload1)))
					.andExpect(status().isOk())
					.andReturn().getResponse().getContentAsString();
			UUID appId1 = UUID.fromString(objectMapper.readTree(response1).get("applicationId").asString());

			String student2Auth = createRandomAuthentication("student");
			CreateApplicationPayload payload2 = new CreateApplicationPayload(
					topicId, null, "MASTER", Instant.now(), "Motivation 2", null,
			true);
			String response2 = mockMvc.perform(MockMvcRequestBuilders.post("/v2/applications")
							.header("Authorization", student2Auth)
							.contentType(MediaType.APPLICATION_JSON)
							.content(objectMapper.writeValueAsString(payload2)))
					.andExpect(status().isOk())
					.andReturn().getResponse().getContentAsString();
			UUID appId2 = UUID.fromString(objectMapper.readTree(response2).get("applicationId").asString());

			TestUser supervisor = createTestUser("advisor-close", List.of("advisor"));
			TestUser examiner = createTestUser("supervisor-close", List.of("supervisor"));

			AcceptApplicationPayload acceptPayload = new AcceptApplicationPayload(
					"Accepted Thesis", "MASTER", "ENGLISH",
					List.of(supervisor.userId()), List.of(examiner.userId()),
					true, true  // notifyUser=true, closeTopic=true
			);

			String response = mockMvc.perform(MockMvcRequestBuilders.put("/v2/applications/{applicationId}/accept", appId1)
							.header("Authorization", createRandomAdminAuthentication())
							.contentType(MediaType.APPLICATION_JSON)
							.content(objectMapper.writeValueAsString(acceptPayload)))
					.andExpect(status().isOk())
					.andReturn().getResponse().getContentAsString();

			JsonNode json = objectMapper.readTree(response);
			assertThat(json.isArray()).isTrue();
			// Should contain both the accepted and the rejected application
			assertThat(json.size()).isGreaterThanOrEqualTo(2);

			// Verify the second application was rejected
			var app2 = applicationRepository.findById(appId2).orElseThrow();
			assertThat(app2.getState()).isEqualTo(ApplicationState.REJECTED);
			assertThat(app2.getRejectReason()).isEqualTo(ApplicationRejectReason.TOPIC_FILLED);
		}

		@Test
		void acceptApplication_WithNotify_SameSupervisorExaminer_UsesNoSupervisorTemplate() throws Exception {
			createTestEmailTemplate("APPLICATION_CREATED_CHAIR");
			createTestEmailTemplate("APPLICATION_CREATED_STUDENT");
			createTestEmailTemplate("APPLICATION_ACCEPTED_NO_SUPERVISOR");
			createTestEmailTemplate("THESIS_CREATED");

			TestUser student = createRandomTestUser(List.of("student"));
			String studentAuth = generateTestAuthenticationHeader(student.universityId(), List.of("student"));

			TestUser supervisor = createRandomTestUser(List.of("supervisor", "advisor"));
			UUID researchGroupId = createTestResearchGroup("Accept No Supervisor", supervisor.universityId());

			CreateApplicationPayload appPayload = new CreateApplicationPayload(
					null, "No Supervisor Thesis", "MASTER", Instant.now(), "Motivation", researchGroupId,
			true);

			String appResponse = mockMvc.perform(MockMvcRequestBuilders.post("/v2/applications")
							.header("Authorization", studentAuth)
							.contentType(MediaType.APPLICATION_JSON)
							.content(objectMapper.writeValueAsString(appPayload)))
					.andExpect(status().isOk())
					.andReturn().getResponse().getContentAsString();

			UUID applicationId = UUID.fromString(objectMapper.readTree(appResponse).get("applicationId").asString());

			clearEmails();

			// Same user as both supervisor and examiner triggers APPLICATION_ACCEPTED_NO_SUPERVISOR template
			AcceptApplicationPayload acceptPayload = new AcceptApplicationPayload(
					"No Supervisor Thesis", "MASTER", "ENGLISH",
					List.of(supervisor.userId()),
					List.of(supervisor.userId()),
					true, false
			);

			mockMvc.perform(MockMvcRequestBuilders.put("/v2/applications/{applicationId}/accept", applicationId)
							.header("Authorization", createRandomAdminAuthentication())
							.contentType(MediaType.APPLICATION_JSON)
							.content(objectMapper.writeValueAsString(acceptPayload)))
					.andExpect(status().isOk());

			MimeMessage[] emails = getReceivedEmails();
			assertThat(emails.length).isGreaterThanOrEqualTo(1);
		}

		@Test
		void acceptApplication_VerifyThesisCreated() throws Exception {
			UUID applicationId = createTestApplication(createRandomAdminAuthentication(), "Thesis Source Application");
			TestUser supervisor = createTestUser("advisor-verify", List.of("advisor"));
			TestUser examiner = createTestUser("supervisor-verify", List.of("supervisor"));
			createTestEmailTemplate("APPLICATION_ACCEPTED");

			AcceptApplicationPayload payload = new AcceptApplicationPayload(
					"Created Thesis Title", "BACHELOR", "GERMAN",
					List.of(supervisor.userId()), List.of(examiner.userId()),
					false, false
			);

			mockMvc.perform(MockMvcRequestBuilders.put("/v2/applications/{applicationId}/accept", applicationId)
							.header("Authorization", createRandomAdminAuthentication())
							.contentType(MediaType.APPLICATION_JSON)
							.content(objectMapper.writeValueAsString(payload)))
					.andExpect(status().isOk());

			assertThat(thesisRepository.count()).isEqualTo(1);

			var thesis = thesisRepository.findAll().getFirst();
			assertThat(thesis.getTitle()).isEqualTo("Created Thesis Title");
			assertThat(thesis.getType()).isEqualTo("BACHELOR");
			assertThat(thesis.getLanguage()).isEqualTo("GERMAN");
			assertThat(thesis.getApplication()).isNotNull();
			assertThat(thesis.getApplication().getId()).isEqualTo(applicationId);
		}
	}

	@Nested
	class ApplicationRejection {
		@Test
		void rejectApplication_Success() throws Exception {
			UUID applicationId = createTestApplication(createRandomAdminAuthentication(), "Reject Application");

			RejectApplicationPayload payload = new RejectApplicationPayload(
					ApplicationRejectReason.GENERAL, false
			);

			String response = mockMvc.perform(MockMvcRequestBuilders.put("/v2/applications/{applicationId}/reject", applicationId)
							.header("Authorization", createRandomAdminAuthentication())
							.contentType(MediaType.APPLICATION_JSON)
							.content(objectMapper.writeValueAsString(payload)))
					.andExpect(status().isOk())
					.andReturn().getResponse().getContentAsString();

			JsonNode json = objectMapper.readTree(response);
			assertThat(json.isArray()).isTrue();

			boolean hasRejected = false;
			for (JsonNode app : json) {
				if (app.get("state").asString().equals(ApplicationState.REJECTED.getValue())) {
					hasRejected = true;
				}
			}
			assertThat(hasRejected).isTrue();

			var application = applicationRepository.findById(applicationId).orElseThrow();
			assertThat(application.getState()).isEqualTo(ApplicationState.REJECTED);
			assertThat(application.getRejectReason()).isEqualTo(ApplicationRejectReason.GENERAL);
			assertThat(application.getReviewedAt()).isNotNull();
		}

		@Test
		void rejectApplication_AccessDenied_AsStudent() throws Exception {
			UUID applicationId = createTestApplication(createRandomAdminAuthentication(), "Application");
			String studentAuth = createRandomAuthentication("student");

			RejectApplicationPayload payload = new RejectApplicationPayload(
					ApplicationRejectReason.GENERAL, false
			);

			mockMvc.perform(MockMvcRequestBuilders.put("/v2/applications/{applicationId}/reject", applicationId)
							.header("Authorization", studentAuth)
							.contentType(MediaType.APPLICATION_JSON)
							.content(objectMapper.writeValueAsString(payload)))
					.andExpect(status().isForbidden());
		}

		@Test
		void rejectApplication_WithNotification() throws Exception {
			UUID applicationId = createTestApplication(createRandomAdminAuthentication(), "Reject With Notify");
			createTestEmailTemplate("APPLICATION_REJECTED");

			RejectApplicationPayload payload = new RejectApplicationPayload(
					ApplicationRejectReason.GENERAL, true
			);

			mockMvc.perform(MockMvcRequestBuilders.put("/v2/applications/{applicationId}/reject", applicationId)
							.header("Authorization", createRandomAdminAuthentication())
							.contentType(MediaType.APPLICATION_JSON)
							.content(objectMapper.writeValueAsString(payload)))
					.andExpect(status().isOk());

			var application = applicationRepository.findById(applicationId).orElseThrow();
			assertThat(application.getState()).isEqualTo(ApplicationState.REJECTED);
		}

		@Test
		void rejectApplication_FailedStudentRequirements_RejectsAllPending() throws Exception {
			createTestEmailTemplate("APPLICATION_CREATED_CHAIR");
			createTestEmailTemplate("APPLICATION_CREATED_STUDENT");

			String studentAuth = createRandomAuthentication("student");
			// Use different topics so the same student can create multiple applications
			UUID topicId1 = createTestTopic("Topic for App 1");
			UUID topicId2 = createTestTopic("Topic for App 2");

			CreateApplicationPayload payload1 = new CreateApplicationPayload(
					topicId1, null, "MASTER", Instant.now(), "Motivation 1", null,
			true);
			String response1 = mockMvc.perform(MockMvcRequestBuilders.post("/v2/applications")
							.header("Authorization", studentAuth)
							.contentType(MediaType.APPLICATION_JSON)
							.content(objectMapper.writeValueAsString(payload1)))
					.andExpect(status().isOk())
					.andReturn().getResponse().getContentAsString();
			UUID appId1 = UUID.fromString(objectMapper.readTree(response1).get("applicationId").asString());

			CreateApplicationPayload payload2 = new CreateApplicationPayload(
					topicId2, null, "MASTER", Instant.now(), "Motivation 2", null,
			true);
			String response2 = mockMvc.perform(MockMvcRequestBuilders.post("/v2/applications")
							.header("Authorization", studentAuth)
							.contentType(MediaType.APPLICATION_JSON)
							.content(objectMapper.writeValueAsString(payload2)))
					.andExpect(status().isOk())
					.andReturn().getResponse().getContentAsString();
			UUID appId2 = UUID.fromString(objectMapper.readTree(response2).get("applicationId").asString());

			createTestEmailTemplate("APPLICATION_REJECTED_STUDENT_REQUIREMENTS");

			RejectApplicationPayload payload = new RejectApplicationPayload(
					ApplicationRejectReason.FAILED_STUDENT_REQUIREMENTS, false
			);

			mockMvc.perform(MockMvcRequestBuilders.put("/v2/applications/{applicationId}/reject", appId1)
							.header("Authorization", createRandomAdminAuthentication())
							.contentType(MediaType.APPLICATION_JSON)
							.content(objectMapper.writeValueAsString(payload)))
					.andExpect(status().isOk());

			var app1 = applicationRepository.findById(appId1).orElseThrow();
			var app2 = applicationRepository.findById(appId2).orElseThrow();
			assertThat(app1.getState()).isEqualTo(ApplicationState.REJECTED);
			assertThat(app1.getRejectReason()).isEqualTo(ApplicationRejectReason.FAILED_STUDENT_REQUIREMENTS);
			assertThat(app2.getState()).isEqualTo(ApplicationState.REJECTED);
			assertThat(app2.getRejectReason()).isEqualTo(ApplicationRejectReason.FAILED_STUDENT_REQUIREMENTS);
		}

		@Test
		void rejectApplication_DifferentReasons_VerifyDatabaseState() throws Exception {
			UUID applicationId = createTestApplication(createRandomAdminAuthentication(), "Reject Specific Reason");

			RejectApplicationPayload payload = new RejectApplicationPayload(
					ApplicationRejectReason.NO_CAPACITY, false
			);

			mockMvc.perform(MockMvcRequestBuilders.put("/v2/applications/{applicationId}/reject", applicationId)
							.header("Authorization", createRandomAdminAuthentication())
							.contentType(MediaType.APPLICATION_JSON)
							.content(objectMapper.writeValueAsString(payload)))
					.andExpect(status().isOk());

			var application = applicationRepository.findById(applicationId).orElseThrow();
			assertThat(application.getState()).isEqualTo(ApplicationState.REJECTED);
			assertThat(application.getRejectReason()).isEqualTo(ApplicationRejectReason.NO_CAPACITY);
		}
	}

	@Nested
	class ApplicationSorting {
		@Test
		void getApplications_SortByCreatedAtDesc_Success() throws Exception {
			String student1Auth = createRandomAuthentication("student");
			createTestApplication(student1Auth, "First Application");
			String student2Auth = createRandomAuthentication("student");
			createTestApplication(student2Auth, "Second Application");

			String response = mockMvc.perform(MockMvcRequestBuilders.get("/v2/applications")
							.header("Authorization", createRandomAdminAuthentication())
							.param("fetchAll", "true")
							.param("sortBy", "createdAt")
							.param("sortOrder", "desc"))
					.andExpect(status().isOk())
					.andReturn().getResponse().getContentAsString();

			JsonNode json = objectMapper.readTree(response);
			assertThat(json.get("content").size()).isEqualTo(2);
			// Last created should be first with desc order
			assertThat(json.get("content").get(0).get("thesisTitle").asString()).isEqualTo("Second Application");
		}

		@Test
		void getApplications_SortByCreatedAtAsc_Success() throws Exception {
			String student1Auth = createRandomAuthentication("student");
			createTestApplication(student1Auth, "First Application");
			String student2Auth = createRandomAuthentication("student");
			createTestApplication(student2Auth, "Second Application");

			String response = mockMvc.perform(MockMvcRequestBuilders.get("/v2/applications")
							.header("Authorization", createRandomAdminAuthentication())
							.param("fetchAll", "true")
							.param("sortBy", "createdAt")
							.param("sortOrder", "asc"))
					.andExpect(status().isOk())
					.andReturn().getResponse().getContentAsString();

			JsonNode json = objectMapper.readTree(response);
			assertThat(json.get("content").size()).isEqualTo(2);
			// First created should be first with asc order
			assertThat(json.get("content").get(0).get("thesisTitle").asString()).isEqualTo("First Application");
		}
	}

	@Nested
	class CloseTopicWithInterviewProcess {
		@Test
		void closeTopic_WithInterviewProcess_MarksProcessCompleted() throws Exception {
			createTestEmailTemplate("APPLICATION_CREATED_CHAIR");
			createTestEmailTemplate("APPLICATION_CREATED_STUDENT");
			createTestEmailTemplate("APPLICATION_REJECTED_TOPIC_FILLED");
			createTestEmailTemplate("INTERVIEW_INVITATION");
			createTestEmailTemplate("INTERVIEW_INVITATION_REMINDER");

			TestUser supervisor = createRandomTestUser(List.of("supervisor", "advisor"));
			UUID researchGroupId = createTestResearchGroup("Close IP Group", supervisor.universityId());

			ReplaceTopicPayload topicPayload = new ReplaceTopicPayload(
					"Close IP Topic", Set.of("MASTER"),
					"PS", "Req", "Goals", "Refs",
					List.of(supervisor.userId()), List.of(supervisor.userId()),
					researchGroupId, null, null, false
			);
			String topicResponse = mockMvc.perform(MockMvcRequestBuilders.post("/v2/topics")
							.header("Authorization", createRandomAdminAuthentication())
							.contentType(MediaType.APPLICATION_JSON)
							.content(objectMapper.writeValueAsString(topicPayload)))
					.andExpect(status().isOk())
					.andReturn().getResponse().getContentAsString();
			UUID topicId = UUID.fromString(objectMapper.readTree(topicResponse).get("topicId").asString());

			// Create application for the topic
			String studentAuth = createRandomAuthentication("student");
			CreateApplicationPayload appPayload = new CreateApplicationPayload(
					topicId, null, "MASTER", Instant.now(), "Interview motivation", null,
			true);
			String appResponse = mockMvc.perform(MockMvcRequestBuilders.post("/v2/applications")
							.header("Authorization", studentAuth)
							.contentType(MediaType.APPLICATION_JSON)
							.content(objectMapper.writeValueAsString(appPayload)))
					.andExpect(status().isOk())
					.andReturn().getResponse().getContentAsString();
			UUID applicationId = UUID.fromString(objectMapper.readTree(appResponse).get("applicationId").asString());

			// Create interview process for the topic
			String supervisorAuth = generateTestAuthenticationHeader(supervisor.universityId(), List.of("supervisor", "advisor"));
			CreateInterviewProcessPayload processPayload = new CreateInterviewProcessPayload(topicId, List.of(applicationId));
			String processResponse = mockMvc.perform(MockMvcRequestBuilders.post("/v2/interview-process")
							.header("Authorization", supervisorAuth)
							.contentType(MediaType.APPLICATION_JSON)
							.content(objectMapper.writeValueAsString(processPayload)))
					.andExpect(status().isOk())
					.andReturn().getResponse().getContentAsString();
			UUID processId = UUID.fromString(objectMapper.readTree(processResponse).get("interviewProcessId").asString());

			// Close the topic
			CloseTopicPayload closePayload = new CloseTopicPayload(
					ApplicationRejectReason.TOPIC_FILLED, true
			);
			mockMvc.perform(MockMvcRequestBuilders.delete("/v2/topics/{topicId}", topicId)
							.header("Authorization", createRandomAdminAuthentication())
							.contentType(MediaType.APPLICATION_JSON)
							.content(objectMapper.writeValueAsString(closePayload)))
					.andExpect(status().isOk());

			// Verify interview process is marked completed
			var process = interviewProcessRepository.findById(processId).orElseThrow();
			assertThat(process.isCompleted()).isTrue();

			// Verify application was rejected
			var app = applicationRepository.findById(applicationId).orElseThrow();
			assertThat(app.getState()).isEqualTo(ApplicationState.REJECTED);
		}
	}

	@Nested
	class ApplicationFilterCombinations {
		@Test
		void getApplications_FilterByType_Success() throws Exception {
			String studentAuth = createRandomAuthentication("student");
			createTestApplication(studentAuth, "Bachelor App");

			String response = mockMvc.perform(MockMvcRequestBuilders.get("/v2/applications")
							.header("Authorization", createRandomAdminAuthentication())
							.param("fetchAll", "true")
							.param("types", "BACHELOR"))
					.andExpect(status().isOk())
					.andReturn().getResponse().getContentAsString();

			JsonNode json = objectMapper.readTree(response);
			assertThat(json.get("content").size()).isGreaterThanOrEqualTo(1);
		}

		@Test
		void getApplications_WithSearch_FiltersResults() throws Exception {
			String student1Auth = createRandomAuthentication("student");
			createTestApplication(student1Auth, "Unique Search Term XYZ");
			String student2Auth = createRandomAuthentication("student");
			createTestApplication(student2Auth, "Other Application");

			// Search with a term that doesn't match any user name - should return fewer results
			String response = mockMvc.perform(MockMvcRequestBuilders.get("/v2/applications")
							.header("Authorization", createRandomAdminAuthentication())
							.param("fetchAll", "true")
							.param("search", "nonexistent-search-term-99999"))
					.andExpect(status().isOk())
					.andReturn().getResponse().getContentAsString();

			JsonNode json = objectMapper.readTree(response);
			assertThat(json.get("totalElements").asInt()).isEqualTo(0);
		}

		@Test
		void getApplications_WithTopicFilter_Success() throws Exception {
			createTestEmailTemplate("APPLICATION_CREATED_CHAIR");
			createTestEmailTemplate("APPLICATION_CREATED_STUDENT");

			UUID topicId = createTestTopic("Filter Topic");

			String studentAuth = createRandomAuthentication("student");
			CreateApplicationPayload payload = new CreateApplicationPayload(
					topicId, null, "MASTER", Instant.now(), "Topic filter test", null,
			true);
			mockMvc.perform(MockMvcRequestBuilders.post("/v2/applications")
							.header("Authorization", studentAuth)
							.contentType(MediaType.APPLICATION_JSON)
							.content(objectMapper.writeValueAsString(payload)))
					.andExpect(status().isOk());

			String response = mockMvc.perform(MockMvcRequestBuilders.get("/v2/applications")
							.header("Authorization", createRandomAdminAuthentication())
							.param("fetchAll", "true")
							.param("topic", topicId.toString()))
					.andExpect(status().isOk())
					.andReturn().getResponse().getContentAsString();

			JsonNode json = objectMapper.readTree(response);
			assertThat(json.get("content").size()).isEqualTo(1);
		}

		@Test
		void getApplications_MultipleStates_Success() throws Exception {
			String studentAuth = createRandomAuthentication("student");
			UUID applicationId = createTestApplication(studentAuth, "Multi State App");

			// Reject one application
			createTestEmailTemplate("APPLICATION_REJECTED");
			RejectApplicationPayload rejectPayload = new RejectApplicationPayload(
					ApplicationRejectReason.GENERAL, false
			);
			mockMvc.perform(MockMvcRequestBuilders.put("/v2/applications/{applicationId}/reject", applicationId)
							.header("Authorization", createRandomAdminAuthentication())
							.contentType(MediaType.APPLICATION_JSON)
							.content(objectMapper.writeValueAsString(rejectPayload)))
					.andExpect(status().isOk());

			// Create another application
			String student2Auth = createRandomAuthentication("student");
			createTestApplication(student2Auth, "Not Assessed App");

			// Filter by both states
			String response = mockMvc.perform(MockMvcRequestBuilders.get("/v2/applications")
							.header("Authorization", createRandomAdminAuthentication())
							.param("fetchAll", "true")
							.param("state", "NOT_ASSESSED", "REJECTED"))
					.andExpect(status().isOk())
					.andReturn().getResponse().getContentAsString();

			JsonNode json = objectMapper.readTree(response);
			assertThat(json.get("content").size()).isEqualTo(2);
		}
	}

	@Nested
	class StudentApplicationCounts {
		private TestUser staffA;
		private String staffAAuth;
		private UUID groupA;
		private TestUser staffB;
		private String staffBAuth;
		private UUID groupB;
		private TestUser student;
		private String studentAuth;

		private void setUpGroupsAndStudent() throws Exception {
			createTestEmailTemplate("APPLICATION_CREATED_CHAIR");
			createTestEmailTemplate("APPLICATION_CREATED_STUDENT");

			staffA = createRandomTestUser(List.of("supervisor", "advisor"));
			staffAAuth = generateTestAuthenticationHeader(staffA.universityId(), List.of("supervisor", "advisor"));
			groupA = createTestResearchGroup("Group A", staffA.universityId());

			staffB = createRandomTestUser(List.of("supervisor", "advisor"));
			staffBAuth = generateTestAuthenticationHeader(staffB.universityId(), List.of("supervisor", "advisor"));
			groupB = createTestResearchGroup("Group B", staffB.universityId());

			student = createRandomTestUser(List.of("student"));
			studentAuth = generateTestAuthenticationHeader(student.universityId(), List.of("student"));
		}

		private UUID createTopicInGroup(UUID researchGroupId, TestUser staffMember) throws Exception {
			ReplaceTopicPayload payload = new ReplaceTopicPayload(
					"Topic " + UUID.randomUUID(), Set.of("MASTER"), "Problem", "Requirements", "Goals", "References",
					List.of(staffMember.userId()), List.of(staffMember.userId()), researchGroupId, null, null, false
			);

			String response = mockMvc.perform(MockMvcRequestBuilders.post("/v2/topics")
							.header("Authorization", createRandomAdminAuthentication())
							.contentType(MediaType.APPLICATION_JSON)
							.content(objectMapper.writeValueAsString(payload)))
					.andExpect(status().isOk())
					.andReturn().getResponse().getContentAsString();

			return UUID.fromString(objectMapper.readTree(response).get("topicId").asString());
		}

		/**
		 * Submits an application (for a topic if topicId is set, otherwise with a suggested title) and moves it
		 * to the given state. Moving it out of NOT_ASSESSED lets the same student submit another suggested topic.
		 */
		private UUID createApplication(String authorization, UUID researchGroupId, UUID topicId,
				ApplicationState state) throws Exception {
			CreateApplicationPayload payload = new CreateApplicationPayload(
					topicId, topicId == null ? "Suggested " + UUID.randomUUID() : null, "MASTER", Instant.now(),
					"Motivation", topicId == null ? researchGroupId : null, true
			);

			String response = mockMvc.perform(MockMvcRequestBuilders.post("/v2/applications")
							.header("Authorization", authorization)
							.contentType(MediaType.APPLICATION_JSON)
							.content(objectMapper.writeValueAsString(payload)))
					.andExpect(status().isOk())
					.andReturn().getResponse().getContentAsString();
			UUID applicationId = UUID.fromString(objectMapper.readTree(response).get("applicationId").asString());

			jdbcTemplateUpdate("UPDATE applications SET state = ? WHERE application_id = ?::uuid",
					state.getValue(), applicationId.toString());

			return applicationId;
		}

		private JsonNode getApplication(UUID applicationId, String authorization) throws Exception {
			String response = mockMvc.perform(MockMvcRequestBuilders.get("/v2/applications/{applicationId}", applicationId)
							.header("Authorization", authorization))
					.andExpect(status().isOk())
					.andReturn().getResponse().getContentAsString();

			return objectMapper.readTree(response);
		}

		private void assertCounts(JsonNode application, long notAssessed, long interviewing, long accepted,
				long rejected) {
			JsonNode counts = application.get("studentApplicationCounts");
			assertThat(counts).isNotNull();
			assertThat(counts.get("NOT_ASSESSED").asLong()).isEqualTo(notAssessed);
			assertThat(counts.get("INTERVIEWING").asLong()).isEqualTo(interviewing);
			assertThat(counts.get("ACCEPTED").asLong()).isEqualTo(accepted);
			assertThat(counts.get("REJECTED").asLong()).isEqualTo(rejected);
		}

		private void assertNoCounts(JsonNode application) {
			JsonNode counts = application.path("studentApplicationCounts");
			assertThat(counts.isMissingNode() || counts.isNull()).isTrue();
		}

		@Test
		void getApplication_AsStaffOfGroup_CountsOnlyApplicationsOfStudentInSameGroup() throws Exception {
			setUpGroupsAndStudent();
			UUID topicA = createTopicInGroup(groupA, staffA);

			createApplication(studentAuth, groupA, null, ApplicationState.REJECTED);
			createApplication(studentAuth, groupA, null, ApplicationState.ACCEPTED);
			createApplication(studentAuth, groupA, topicA, ApplicationState.INTERVIEWING);
			UUID applicationInGroupB = createApplication(studentAuth, groupB, null, ApplicationState.REJECTED);
			UUID applicationInGroupA = createApplication(studentAuth, groupA, null, ApplicationState.NOT_ASSESSED);
			createApplication(createRandomAuthentication("student"), groupA, null, ApplicationState.NOT_ASSESSED);

			assertCounts(getApplication(applicationInGroupA, staffAAuth), 1, 1, 1, 1);
			assertCounts(getApplication(applicationInGroupA, createRandomAdminAuthentication()), 1, 1, 1, 1);
			assertCounts(getApplication(applicationInGroupB, staffBAuth), 0, 0, 0, 1);
		}

		@Test
		void getApplication_AsOwningStudent_OmitsCounts() throws Exception {
			setUpGroupsAndStudent();
			createApplication(studentAuth, groupA, null, ApplicationState.REJECTED);
			UUID applicationId = createApplication(studentAuth, groupA, null, ApplicationState.NOT_ASSESSED);

			assertNoCounts(getApplication(applicationId, studentAuth));
		}

		@Test
		void getApplication_AsStaffOfOtherGroup_ReturnsForbidden() throws Exception {
			setUpGroupsAndStudent();
			UUID applicationId = createApplication(studentAuth, groupA, null, ApplicationState.NOT_ASSESSED);

			mockMvc.perform(MockMvcRequestBuilders.get("/v2/applications/{applicationId}", applicationId)
							.header("Authorization", staffBAuth))
					.andExpect(status().isForbidden());
		}

		@Test
		void getApplications_List_OmitsCounts() throws Exception {
			setUpGroupsAndStudent();
			createApplication(studentAuth, groupA, null, ApplicationState.NOT_ASSESSED);

			String response = mockMvc.perform(MockMvcRequestBuilders.get("/v2/applications")
							.header("Authorization", staffAAuth)
							.param("fetchAll", "true"))
					.andExpect(status().isOk())
					.andReturn().getResponse().getContentAsString();

			JsonNode content = objectMapper.readTree(response).get("content");
			assertThat(content.size()).isEqualTo(1);
			assertNoCounts(content.get(0));
		}

		@Test
		void rejectApplication_ReturnsUpdatedCountsForRejectedApplication() throws Exception {
			setUpGroupsAndStudent();
			createTestEmailTemplate("APPLICATION_REJECTED");
			createApplication(studentAuth, groupA, null, ApplicationState.ACCEPTED);
			UUID applicationId = createApplication(studentAuth, groupA, null, ApplicationState.NOT_ASSESSED);

			String response = mockMvc.perform(MockMvcRequestBuilders.put("/v2/applications/{applicationId}/reject", applicationId)
							.header("Authorization", staffAAuth)
							.contentType(MediaType.APPLICATION_JSON)
							.content(objectMapper.writeValueAsString(
									new RejectApplicationPayload(ApplicationRejectReason.GENERAL, false))))
					.andExpect(status().isOk())
					.andReturn().getResponse().getContentAsString();

			JsonNode json = objectMapper.readTree(response);
			assertThat(json.size()).isEqualTo(1);
			assertCounts(json.get(0), 0, 0, 1, 1);
		}

		@Test
		void getApplications_FilterByStudent_ReturnsOnlyThatStudentsApplicationsInOwnGroup() throws Exception {
			setUpGroupsAndStudent();
			UUID first = createApplication(studentAuth, groupA, null, ApplicationState.REJECTED);
			createApplication(studentAuth, groupB, null, ApplicationState.REJECTED);
			UUID second = createApplication(studentAuth, groupA, null, ApplicationState.NOT_ASSESSED);
			createApplication(createRandomAuthentication("student"), groupA, null, ApplicationState.NOT_ASSESSED);

			String response = mockMvc.perform(MockMvcRequestBuilders.get("/v2/applications")
							.header("Authorization", staffAAuth)
							.param("fetchAll", "true")
							.param("student", student.userId().toString()))
					.andExpect(status().isOk())
					.andReturn().getResponse().getContentAsString();

			JsonNode content = objectMapper.readTree(response).get("content");
			assertThat(content.size()).isEqualTo(2);
			assertThat(List.of(content.get(0).get("applicationId").asString(), content.get(1).get("applicationId").asString()))
					.containsExactlyInAnyOrder(first.toString(), second.toString());
		}

		@Test
		void getApplications_FilterByStudent_AsStudent_ReturnsOnlyOwnApplications() throws Exception {
			setUpGroupsAndStudent();
			createApplication(studentAuth, groupA, null, ApplicationState.NOT_ASSESSED);
			TestUser otherStudent = createRandomTestUser(List.of("student"));
			String otherStudentAuth = generateTestAuthenticationHeader(otherStudent.universityId(), List.of("student"));
			UUID ownApplication = createApplication(otherStudentAuth, groupA, null, ApplicationState.NOT_ASSESSED);

			String response = mockMvc.perform(MockMvcRequestBuilders.get("/v2/applications")
							.header("Authorization", otherStudentAuth)
							.param("fetchAll", "true")
							.param("student", student.userId().toString()))
					.andExpect(status().isOk())
					.andReturn().getResponse().getContentAsString();

			JsonNode content = objectMapper.readTree(response).get("content");
			assertThat(content.size()).isEqualTo(1);
			assertThat(content.get(0).get("applicationId").asString()).isEqualTo(ownApplication.toString());
		}
	}

	@Nested
	class OpenApplicationLimit {
		private static final String LIMIT_REACHED_HINT =
				"You can apply again once one of your open applications in this research group has been accepted or rejected.";

		private TestUser staffMember;

		private UUID createGroup() throws Exception {
			staffMember = createRandomTestUser(List.of("supervisor", "advisor"));
			return createTestResearchGroup("Limit Group", staffMember.universityId());
		}

		private void setApplicationLimit(UUID groupId, boolean enabled, int maxOpenApplications) throws Exception {
			mockMvc.perform(MockMvcRequestBuilders.post("/v2/research-group-settings/{id}", groupId)
							.header("Authorization", createRandomAdminAuthentication())
							.contentType(MediaType.APPLICATION_JSON)
							.content(objectMapper.writeValueAsString(Map.of("applicationLimitSettings",
									Map.of("applicationLimitEnabled", enabled, "maxOpenApplications", maxOpenApplications)))))
					.andExpect(status().isOk());
		}

		private UUID createTopicInGroup(UUID groupId) throws Exception {
			ReplaceTopicPayload payload = new ReplaceTopicPayload(
					"Limit Topic " + UUID.randomUUID(), Set.of("MASTER"), "Problem", "Requirements", "Goals", "References",
					List.of(staffMember.userId()), List.of(staffMember.userId()), groupId, null, null, false);

			String response = mockMvc.perform(MockMvcRequestBuilders.post("/v2/topics")
							.header("Authorization", createRandomAdminAuthentication())
							.contentType(MediaType.APPLICATION_JSON)
							.content(objectMapper.writeValueAsString(payload)))
					.andExpect(status().isOk())
					.andReturn().getResponse().getContentAsString();

			return UUID.fromString(objectMapper.readTree(response).get("topicId").asString());
		}

		private String apply(String authorization, UUID topicId, UUID groupId, int expectedStatus) throws Exception {
			createTestEmailTemplate("APPLICATION_CREATED_CHAIR");
			createTestEmailTemplate("APPLICATION_CREATED_STUDENT");
			CreateApplicationPayload payload = new CreateApplicationPayload(
					topicId, topicId == null ? "Suggested Thesis" : null, "MASTER", Instant.now(), "Motivation", groupId, true);

			return mockMvc.perform(MockMvcRequestBuilders.post("/v2/applications")
							.header("Authorization", authorization)
							.contentType(MediaType.APPLICATION_JSON)
							.content(objectMapper.writeValueAsString(payload)))
					.andExpect(status().is(expectedStatus))
					.andReturn().getResponse().getContentAsString();
		}

		private UUID applyAndGetId(String authorization, UUID topicId, UUID groupId) throws Exception {
			String response = apply(authorization, topicId, groupId, 200);
			return UUID.fromString(objectMapper.readTree(response).get("applicationId").asString());
		}

		private String update(String authorization, UUID applicationId, UUID topicId, UUID groupId, int expectedStatus)
				throws Exception {
			CreateApplicationPayload payload = new CreateApplicationPayload(
					topicId, topicId == null ? "Suggested Thesis" : null, "MASTER", Instant.now(), "Updated motivation",
					groupId, null);

			return mockMvc.perform(MockMvcRequestBuilders.put("/v2/applications/{applicationId}", applicationId)
							.header("Authorization", authorization)
							.contentType(MediaType.APPLICATION_JSON)
							.content(objectMapper.writeValueAsString(payload)))
					.andExpect(status().is(expectedStatus))
					.andReturn().getResponse().getContentAsString();
		}

		@Test
		void createApplication_LimitReached_ReturnsBadRequest() throws Exception {
			UUID groupId = createGroup();
			UUID topic1 = createTopicInGroup(groupId);
			UUID topic2 = createTopicInGroup(groupId);
			UUID otherGroupId = createDefaultResearchGroup();
			setApplicationLimit(groupId, true, 2);
			String student = createRandomAuthentication("student");

			applyAndGetId(student, topic1, groupId);
			applyAndGetId(student, topic2, groupId);

			// Suggested topics count as well.
			String error = apply(student, null, groupId, 400);
			assertThat(objectMapper.readTree(error).get("message").asString())
					.contains("up to 2 open applications per student")
					.contains(LIMIT_REACHED_HINT);
			assertThat(applicationRepository.count()).isEqualTo(2);

			// Other research groups are not affected.
			applyAndGetId(student, null, otherGroupId);
			// Neither are other students.
			applyAndGetId(createRandomAuthentication("student"), topic1, groupId);
		}

		@Test
		void createApplication_LimitDisabled_AllowsMoreApplications() throws Exception {
			UUID groupId = createGroup();
			UUID topic1 = createTopicInGroup(groupId);
			UUID topic2 = createTopicInGroup(groupId);
			setApplicationLimit(groupId, false, 1);
			String student = createRandomAuthentication("student");

			applyAndGetId(student, topic1, groupId);
			applyAndGetId(student, topic2, groupId);
		}

		@Test
		void createApplication_AfterRejection_SlotIsFreed() throws Exception {
			UUID groupId = createGroup();
			UUID topic1 = createTopicInGroup(groupId);
			UUID topic2 = createTopicInGroup(groupId);
			setApplicationLimit(groupId, true, 1);
			String student = createRandomAuthentication("student");

			UUID applicationId = applyAndGetId(student, topic1, groupId);
			apply(student, topic2, groupId, 400);

			// Interviewing still counts as open.
			jdbcTemplateUpdate("UPDATE applications SET state = 'INTERVIEWING' WHERE application_id = ?::uuid",
					applicationId.toString());
			apply(student, topic2, groupId, 400);

			mockMvc.perform(MockMvcRequestBuilders.put("/v2/applications/{applicationId}/reject", applicationId)
							.header("Authorization", createRandomAdminAuthentication())
							.contentType(MediaType.APPLICATION_JSON)
							.content(objectMapper.writeValueAsString(
									new RejectApplicationPayload(ApplicationRejectReason.GENERAL, false))))
					.andExpect(status().isOk());

			applyAndGetId(student, topic2, groupId);
		}

		@Test
		void createApplication_LoweredLimit_KeepsExistingApplications() throws Exception {
			UUID groupId = createGroup();
			UUID topic1 = createTopicInGroup(groupId);
			UUID topic2 = createTopicInGroup(groupId);
			UUID topic3 = createTopicInGroup(groupId);
			setApplicationLimit(groupId, true, 3);
			String student = createRandomAuthentication("student");

			UUID application1 = applyAndGetId(student, topic1, groupId);
			UUID application2 = applyAndGetId(student, topic2, groupId);

			setApplicationLimit(groupId, true, 1);

			assertThat(applicationRepository.findById(application1).orElseThrow().getState()).isEqualTo(ApplicationState.NOT_ASSESSED);
			assertThat(applicationRepository.findById(application2).orElseThrow().getState()).isEqualTo(ApplicationState.NOT_ASSESSED);
			apply(student, topic3, groupId, 400);

			// Editing an existing application is still possible.
			update(student, application2, topic2, groupId, 200);
		}

		@Test
		void updateApplication_LimitReached_EditInSameGroupSucceeds() throws Exception {
			UUID groupId = createGroup();
			UUID topicId = createTopicInGroup(groupId);
			setApplicationLimit(groupId, true, 1);
			String student = createRandomAuthentication("student");

			UUID topicApplication = applyAndGetId(student, topicId, groupId);

			String response = update(student, topicApplication, topicId, groupId, 200);
			assertThat(objectMapper.readTree(response).get("motivation").asString()).isEqualTo("Updated motivation");
		}

		@Test
		void updateApplication_MoveToGroupWithLimitReached_ReturnsBadRequest() throws Exception {
			UUID limitedGroupId = createGroup();
			UUID limitedTopicId = createTopicInGroup(limitedGroupId);
			UUID otherTopicId = createTopicInGroup(limitedGroupId);
			setApplicationLimit(limitedGroupId, true, 1);
			UUID sourceGroupId = createDefaultResearchGroup();
			String student = createRandomAuthentication("student");

			applyAndGetId(student, limitedTopicId, limitedGroupId);
			UUID suggestedApplication = applyAndGetId(student, null, sourceGroupId);

			// Neither as a suggested topic nor with a topic of the limited group.
			update(student, suggestedApplication, null, limitedGroupId, 400);
			update(student, suggestedApplication, otherTopicId, null, 400);

			var application = applicationRepository.findById(suggestedApplication).orElseThrow();
			assertThat(application.getResearchGroup().getId()).isEqualTo(sourceGroupId);
			assertThat(application.getTopic()).isNull();
		}

		@Test
		void updateApplication_MoveToGroupBelowLimit_MovesApplication() throws Exception {
			UUID limitedGroupId = createGroup();
			setApplicationLimit(limitedGroupId, true, 1);
			UUID sourceGroupId = createDefaultResearchGroup();
			String student = createRandomAuthentication("student");

			UUID suggestedApplication = applyAndGetId(student, null, sourceGroupId);

			String response = update(student, suggestedApplication, null, limitedGroupId, 200);
			assertThat(objectMapper.readTree(response).get("researchGroup").get("id").asString())
					.isEqualTo(limitedGroupId.toString());
			assertThat(applicationRepository.findById(suggestedApplication).orElseThrow().getResearchGroup().getId())
					.isEqualTo(limitedGroupId);

			// Now the limit is reached in the new group.
			UUID topicId = createTopicInGroup(limitedGroupId);
			apply(student, topicId, limitedGroupId, 400);
		}
	}
}
