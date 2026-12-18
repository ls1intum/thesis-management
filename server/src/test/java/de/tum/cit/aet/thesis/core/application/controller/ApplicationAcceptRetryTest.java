package de.tum.cit.aet.thesis.core.application.controller;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import de.tum.cit.aet.thesis.core.application.constants.ApplicationState;
import de.tum.cit.aet.thesis.core.application.controller.payload.AcceptApplicationPayload;
import de.tum.cit.aet.thesis.core.application.repository.ApplicationRepository;
import de.tum.cit.aet.thesis.core.application.repository.ApplicationReviewerRepository;
import de.tum.cit.aet.thesis.mock.BaseIntegrationTest;
import de.tum.cit.aet.thesis.thesis.repository.ThesisRepository;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.http.MediaType;
import org.springframework.test.context.DynamicPropertyRegistry;
import org.springframework.test.context.DynamicPropertySource;
import org.springframework.test.web.servlet.request.MockMvcRequestBuilders;
import org.testcontainers.junit.jupiter.Testcontainers;

import java.util.List;
import java.util.UUID;

/**
 * Accepting an application creates a thesis and then marks the application accepted, without a surrounding
 * transaction. These tests cover what that means for requests that fail or are repeated.
 */
@Testcontainers
class ApplicationAcceptRetryTest extends BaseIntegrationTest {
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

	@Test
	void acceptApplication_WithInvalidExaminer_LeavesTheApplicationOpenAndCanBeRetried() throws Exception {
		UUID applicationId = createTestApplication(createRandomAdminAuthentication(), "Accept Application");
		TestUser supervisor = createTestUser("advisor-accept-invalid", List.of("advisor"));
		TestUser notAnExaminer = createTestUser("advisor-accept-invalid-2", List.of("advisor"));
		TestUser examiner = createTestUser("supervisor-accept-invalid", List.of("supervisor"));
		createTestEmailTemplate("APPLICATION_ACCEPTED");
		createTestEmailTemplate("THESIS_CREATED");
		long thesesBefore = thesisRepository.count();

		AcceptApplicationPayload invalid = new AcceptApplicationPayload(
				"Final Thesis Title", "MASTER", "ENGLISH",
				List.of(supervisor.userId()), List.of(notAnExaminer.userId()),
				true, false
		);
		mockMvc.perform(MockMvcRequestBuilders.put("/v2/applications/{applicationId}/accept", applicationId)
						.header("Authorization", createRandomAdminAuthentication())
						.contentType(MediaType.APPLICATION_JSON)
						.content(objectMapper.writeValueAsString(invalid)))
				.andExpect(status().isBadRequest());

		// There is no surrounding transaction to roll back: nothing may have been written.
		var untouched = applicationRepository.findById(applicationId).orElseThrow();
		assertThat(untouched.getState()).isEqualTo(ApplicationState.NOT_ASSESSED);
		assertThat(untouched.getReviewedAt()).isNull();
		assertThat(applicationReviewerRepository.count()).isZero();
		assertThat(thesisRepository.count()).isEqualTo(thesesBefore);

		AcceptApplicationPayload corrected = new AcceptApplicationPayload(
				"Final Thesis Title", "MASTER", "ENGLISH",
				List.of(supervisor.userId()), List.of(examiner.userId()),
				true, false
		);
		mockMvc.perform(MockMvcRequestBuilders.put("/v2/applications/{applicationId}/accept", applicationId)
						.header("Authorization", createRandomAdminAuthentication())
						.contentType(MediaType.APPLICATION_JSON)
						.content(objectMapper.writeValueAsString(corrected)))
				.andExpect(status().isOk());

		assertThat(applicationRepository.findById(applicationId).orElseThrow().getState())
				.isEqualTo(ApplicationState.ACCEPTED);
		assertThat(thesisRepository.count()).isEqualTo(thesesBefore + 1);
		assertThat(applicationReviewerRepository.count()).isEqualTo(1);
	}

	@Test
	void acceptApplication_AfterAnEarlierAttemptCreatedTheThesis_ReusesItInsteadOfCreatingAnother() throws Exception {
		UUID applicationId = createTestApplication(createRandomAdminAuthentication(), "Accept Application");
		TestUser supervisor = createTestUser("advisor-accept-reuse", List.of("advisor"));
		TestUser examiner = createTestUser("supervisor-accept-reuse", List.of("supervisor"));
		createTestEmailTemplate("APPLICATION_ACCEPTED");
		createTestEmailTemplate("THESIS_CREATED");
		AcceptApplicationPayload payload = new AcceptApplicationPayload(
				"Final Thesis Title", "MASTER", "ENGLISH",
				List.of(supervisor.userId()), List.of(examiner.userId()),
				true, false
		);
		mockMvc.perform(MockMvcRequestBuilders.put("/v2/applications/{applicationId}/accept", applicationId)
						.header("Authorization", createRandomAdminAuthentication())
						.contentType(MediaType.APPLICATION_JSON)
						.content(objectMapper.writeValueAsString(payload)))
				.andExpect(status().isOk());
		long thesesAfterFirstAttempt = thesisRepository.count();

		// What a failure after the thesis was created leaves behind: the thesis, and an application still open.
		var application = applicationRepository.findById(applicationId).orElseThrow();
		application.setState(ApplicationState.NOT_ASSESSED);
		application.setReviewedAt(null);
		applicationRepository.save(application);

		mockMvc.perform(MockMvcRequestBuilders.put("/v2/applications/{applicationId}/accept", applicationId)
						.header("Authorization", createRandomAdminAuthentication())
						.contentType(MediaType.APPLICATION_JSON)
						.content(objectMapper.writeValueAsString(payload)))
				.andExpect(status().isOk());

		assertThat(applicationRepository.findById(applicationId).orElseThrow().getState())
				.isEqualTo(ApplicationState.ACCEPTED);
		assertThat(thesisRepository.count()).isEqualTo(thesesAfterFirstAttempt);
	}
}
