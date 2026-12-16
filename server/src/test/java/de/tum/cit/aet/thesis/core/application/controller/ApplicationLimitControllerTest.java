package de.tum.cit.aet.thesis.core.application.controller;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import de.tum.cit.aet.thesis.core.application.constants.ApplicationRejectReason;
import de.tum.cit.aet.thesis.core.application.constants.ApplicationState;
import de.tum.cit.aet.thesis.core.application.controller.payload.CreateApplicationPayload;
import de.tum.cit.aet.thesis.core.application.controller.payload.RejectApplicationPayload;
import de.tum.cit.aet.thesis.core.application.repository.ApplicationRepository;
import de.tum.cit.aet.thesis.core.topic.controller.payload.ReplaceTopicPayload;
import de.tum.cit.aet.thesis.mock.BaseIntegrationTest;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.http.MediaType;
import org.springframework.test.context.DynamicPropertyRegistry;
import org.springframework.test.context.DynamicPropertySource;
import org.springframework.test.web.servlet.request.MockMvcRequestBuilders;
import org.testcontainers.junit.jupiter.Testcontainers;

import java.time.Instant;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.UUID;

@Testcontainers
class ApplicationLimitControllerTest extends BaseIntegrationTest {

	private static final String LIMIT_REACHED_HINT =
			"You can apply again once one of your open applications in this research group has been accepted or rejected.";

	@DynamicPropertySource
	static void configureDynamicProperties(DynamicPropertyRegistry registry) {
		configureProperties(registry);
	}

	@Autowired
	private ApplicationRepository applicationRepository;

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
	void updateApplication_MoveToOtherGroup_ReturnsBadRequestAndKeepsApplication() throws Exception {
		UUID otherGroupId = createGroup();
		UUID otherTopicId = createTopicInGroup(otherGroupId);
		UUID sourceGroupId = createDefaultResearchGroup();
		String student = createRandomAuthentication("student");

		UUID suggestedApplication = applyAndGetId(student, null, sourceGroupId);

		// Neither as a suggested topic of the other group nor with a topic of the other group.
		update(student, suggestedApplication, null, otherGroupId, 400);
		update(student, suggestedApplication, otherTopicId, null, 400);

		var application = applicationRepository.findById(suggestedApplication).orElseThrow();
		assertThat(application.getResearchGroup().getId()).isEqualTo(sourceGroupId);
		assertThat(application.getTopic()).isNull();
		assertThat(application.getMotivation()).isNotEqualTo("Updated motivation");
	}
}
