package de.tum.cit.aet.thesis.core.topic.controller;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.doAnswer;
import static org.mockito.Mockito.reset;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import de.tum.cit.aet.thesis.core.admin.service.MailingService;
import de.tum.cit.aet.thesis.core.application.constants.ApplicationRejectReason;
import de.tum.cit.aet.thesis.core.application.constants.ApplicationState;
import de.tum.cit.aet.thesis.core.application.controller.payload.CreateApplicationPayload;
import de.tum.cit.aet.thesis.core.application.repository.ApplicationRepository;
import de.tum.cit.aet.thesis.core.topic.controller.payload.CloseTopicPayload;
import de.tum.cit.aet.thesis.core.topic.repository.TopicRepository;
import de.tum.cit.aet.thesis.mock.BaseIntegrationTest;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.http.MediaType;
import org.springframework.test.context.DynamicPropertyRegistry;
import org.springframework.test.context.DynamicPropertySource;
import org.springframework.test.context.bean.override.mockito.MockitoSpyBean;
import org.springframework.test.web.servlet.request.MockMvcRequestBuilders;
import org.testcontainers.junit.jupiter.Testcontainers;

import java.time.Instant;
import java.util.UUID;
import java.util.concurrent.atomic.AtomicInteger;

/**
 * Closing a topic rejects its open applications one by one without a surrounding transaction. A topic that is already
 * closed is no longer processed by the automatic rejection and cannot be closed again from the user interface, so a
 * failure part-way must leave the topic open.
 */
@Testcontainers
class CloseTopicFailureTest extends BaseIntegrationTest {
	@DynamicPropertySource
	static void configureDynamicProperties(DynamicPropertyRegistry registry) {
		configureProperties(registry);
	}

	@MockitoSpyBean
	private MailingService mailingService;

	@Autowired
	private ApplicationRepository applicationRepository;

	@Autowired
	private TopicRepository topicRepository;

	private void applyTo(UUID topicId) throws Exception {
		CreateApplicationPayload payload = new CreateApplicationPayload(
				topicId, null, "MASTER", Instant.now(), "Motivation", null, true);
		mockMvc.perform(MockMvcRequestBuilders.post("/v2/applications")
						.header("Authorization", createRandomAuthentication("student"))
						.contentType(MediaType.APPLICATION_JSON)
						.content(objectMapper.writeValueAsString(payload)))
				.andExpect(status().isOk());
	}

	/** Returns the status of the response; an exception that no handler maps is a 500 in a real deployment. */
	private int closeTopic(UUID topicId) throws Exception {
		try {
			return mockMvc.perform(MockMvcRequestBuilders.delete("/v2/topics/{topicId}", topicId)
							.header("Authorization", createRandomAdminAuthentication())
							.contentType(MediaType.APPLICATION_JSON)
							.content(objectMapper.writeValueAsString(new CloseTopicPayload(ApplicationRejectReason.TOPIC_FILLED, true))))
					.andReturn().getResponse().getStatus();
		} catch (jakarta.servlet.ServletException failure) {
			return 500;
		}
	}

	@Test
	void aFailureWhileRejectingLeavesTheTopicOpenAndClosingAgainFinishesTheJob() throws Exception {
		createTestEmailTemplate("APPLICATION_CREATED_CHAIR");
		createTestEmailTemplate("APPLICATION_CREATED_STUDENT");
		createTestEmailTemplate("APPLICATION_REJECTED_TOPIC_FILLED");
		UUID topicId = createTestTopic("Close failure topic");
		applyTo(topicId);
		applyTo(topicId);
		applyTo(topicId);

		// The first rejection goes through, the notification of the second one fails after its application was saved.
		AtomicInteger calls = new AtomicInteger();
		doAnswer(invocation -> {
			if (calls.incrementAndGet() == 2) {
				throw new DataIntegrityViolationException("simulated failure");
			}
			return invocation.callRealMethod();
		}).when(mailingService).sendApplicationRejectionEmail(any(), any(), any(), any());

		assertThat(closeTopic(topicId)).isNotEqualTo(200);

		assertThat(topicRepository.findById(topicId).orElseThrow().getClosedAt()).isNull();
		assertThat(applicationRepository.findAllByTopic(topicRepository.findById(topicId).orElseThrow()))
				.extracting(application -> application.getState())
				.contains(ApplicationState.REJECTED, ApplicationState.NOT_ASSESSED);

		reset(mailingService);

		assertThat(closeTopic(topicId)).isEqualTo(200);
		assertThat(topicRepository.findById(topicId).orElseThrow().getClosedAt()).isNotNull();
		assertThat(applicationRepository.findAllByTopic(topicRepository.findById(topicId).orElseThrow()))
				.extracting(application -> application.getState())
				.containsOnly(ApplicationState.REJECTED);
	}
}
