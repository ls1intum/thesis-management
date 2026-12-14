package de.tum.cit.aet.thesis.core.application.cron;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import de.tum.cit.aet.thesis.core.admin.service.MailingService;
import de.tum.cit.aet.thesis.core.application.constants.ApplicationState;
import de.tum.cit.aet.thesis.core.application.controller.payload.CreateApplicationPayload;
import de.tum.cit.aet.thesis.core.application.entity.Application;
import de.tum.cit.aet.thesis.core.application.repository.ApplicationRepository;
import de.tum.cit.aet.thesis.core.group.entity.ResearchGroupSettings;
import de.tum.cit.aet.thesis.core.group.repository.ResearchGroupSettingsRepository;
import de.tum.cit.aet.thesis.core.topic.controller.payload.ReplaceTopicPayload;
import de.tum.cit.aet.thesis.mock.BaseIntegrationTest;
import org.junit.jupiter.api.Nested;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.http.MediaType;
import org.springframework.test.context.DynamicPropertyRegistry;
import org.springframework.test.context.DynamicPropertySource;
import org.springframework.test.web.servlet.request.MockMvcRequestBuilders;
import org.springframework.transaction.support.TransactionTemplate;
import org.testcontainers.junit.jupiter.Testcontainers;

import jakarta.mail.Address;
import jakarta.mail.internet.MimeMessage;
import jakarta.persistence.EntityManager;

import java.time.Instant;
import java.time.temporal.ChronoUnit;
import java.util.Arrays;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.UUID;
import java.util.stream.Stream;

@Testcontainers
class CronJobIntegrationTest extends BaseIntegrationTest {

	@DynamicPropertySource
	static void configureDynamicProperties(DynamicPropertyRegistry registry) {
		configureProperties(registry);
	}

	@Autowired
	private AutomaticRejects automaticRejects;

	@Autowired
	private ApplicationRepository applicationRepository;

	@Autowired
	private ResearchGroupSettingsRepository researchGroupSettingsRepository;

	@Autowired
	private EntityManager entityManager;

	@Autowired
	private TransactionTemplate transactionTemplate;

	private record CronSetup(UUID topicId, UUID applicationId, UUID researchGroupId, TestUser advisor) {}

	private CronSetup createTopicWithOldApplicationAndAutoReject() throws Exception {
		createTestEmailTemplate("APPLICATION_CREATED_CHAIR");
		createTestEmailTemplate("APPLICATION_CREATED_STUDENT");
		createTestEmailTemplate("APPLICATION_REJECTED");
		createTestEmailTemplate("APPLICATION_AUTOMATIC_REJECT_REMINDER");

		TestUser advisor = createRandomTestUser(List.of("supervisor", "advisor"));
		UUID researchGroupId = createTestResearchGroup("Cron RG", advisor.universityId());

		// Enable automatic reject for this research group
		ResearchGroupSettings settings = new ResearchGroupSettings();
		settings.setResearchGroupId(researchGroupId);
		settings.setAutomaticRejectEnabled(true);
		settings.setRejectDuration(2); // 2 weeks
		researchGroupSettingsRepository.save(settings);

		// Create topic
		ReplaceTopicPayload topicPayload = new ReplaceTopicPayload(
				"Cron Topic", Set.of("MASTER"),
				"PS", "Req", "Goals", "Refs",
				List.of(advisor.userId()), List.of(advisor.userId()),
				researchGroupId, null, null, false
		);
		String topicResponse = mockMvc.perform(MockMvcRequestBuilders.post("/v2/topics")
						.header("Authorization", createRandomAdminAuthentication())
						.contentType(MediaType.APPLICATION_JSON)
						.content(objectMapper.writeValueAsString(topicPayload)))
				.andExpect(status().isOk())
				.andReturn().getResponse().getContentAsString();
		UUID topicId = UUID.fromString(objectMapper.readTree(topicResponse).get("topicId").asString());

		// Create application
		String studentAuth = createRandomAuthentication("student");
		CreateApplicationPayload appPayload = new CreateApplicationPayload(
				topicId, null, "MASTER", Instant.now(), "Cron test", null,
		true);
		String appResponse = mockMvc.perform(MockMvcRequestBuilders.post("/v2/applications")
						.header("Authorization", studentAuth)
						.contentType(MediaType.APPLICATION_JSON)
						.content(objectMapper.writeValueAsString(appPayload)))
				.andExpect(status().isOk())
				.andReturn().getResponse().getContentAsString();
		UUID applicationId = UUID.fromString(objectMapper.readTree(appResponse).get("applicationId").asString());

		// Backdate application to 30 days ago
		transactionTemplate.executeWithoutResult(status -> {
			entityManager.createNativeQuery("UPDATE applications SET created_at = :date WHERE application_id = :id")
					.setParameter("date", Instant.now().minus(30, ChronoUnit.DAYS))
					.setParameter("id", applicationId)
					.executeUpdate();
			entityManager.clear();
		});

		return new CronSetup(topicId, applicationId, researchGroupId, advisor);
	}

	@Nested
	class RejectOldApplications {
		@Test
		void rejectOldApplications_WithAutoRejectEnabled_RejectsOldApplications() throws Exception {
			CronSetup setup = createTopicWithOldApplicationAndAutoReject();

			automaticRejects.rejectOldApplications();

			Application app = applicationRepository.findById(setup.applicationId).orElseThrow();
			assertThat(app.getState()).isEqualTo(ApplicationState.REJECTED);
		}

		@Test
		void rejectOldApplications_WithRecentApplication_DoesNotReject() throws Exception {
			createTestEmailTemplate("APPLICATION_CREATED_CHAIR");
			createTestEmailTemplate("APPLICATION_CREATED_STUDENT");
			createTestEmailTemplate("APPLICATION_REJECTED");
			createTestEmailTemplate("APPLICATION_AUTOMATIC_REJECT_REMINDER");

			TestUser advisor = createRandomTestUser(List.of("supervisor", "advisor"));
			UUID researchGroupId = createTestResearchGroup("Recent Cron RG", advisor.universityId());

			ResearchGroupSettings settings = new ResearchGroupSettings();
			settings.setResearchGroupId(researchGroupId);
			settings.setAutomaticRejectEnabled(true);
			settings.setRejectDuration(2);
			researchGroupSettingsRepository.save(settings);

			ReplaceTopicPayload topicPayload = new ReplaceTopicPayload(
					"Recent Cron Topic", Set.of("MASTER"),
					"PS", "Req", "Goals", "Refs",
					List.of(advisor.userId()), List.of(advisor.userId()),
					researchGroupId, null, null, false
			);
			String topicResponse = mockMvc.perform(MockMvcRequestBuilders.post("/v2/topics")
							.header("Authorization", createRandomAdminAuthentication())
							.contentType(MediaType.APPLICATION_JSON)
							.content(objectMapper.writeValueAsString(topicPayload)))
					.andExpect(status().isOk())
					.andReturn().getResponse().getContentAsString();

			String studentAuth = createRandomAuthentication("student");
			CreateApplicationPayload appPayload = new CreateApplicationPayload(
					UUID.fromString(objectMapper.readTree(topicResponse).get("topicId").asString()),
					null, "MASTER", Instant.now(), "Recent cron test", null,
			true);
			String appResponse = mockMvc.perform(MockMvcRequestBuilders.post("/v2/applications")
							.header("Authorization", studentAuth)
							.contentType(MediaType.APPLICATION_JSON)
							.content(objectMapper.writeValueAsString(appPayload)))
					.andExpect(status().isOk())
					.andReturn().getResponse().getContentAsString();
			UUID applicationId = UUID.fromString(objectMapper.readTree(appResponse).get("applicationId").asString());

			automaticRejects.rejectOldApplications();

			Application app = applicationRepository.findById(applicationId).orElseThrow();
			assertThat(app.getState()).isEqualTo(ApplicationState.NOT_ASSESSED);
		}

		/** A supervisor whose group rejects automatically, with an application due in 7 days. */
		private TestUser prepareUpcomingRejection(String name) throws Exception {
			createTestEmailTemplate("APPLICATION_CREATED_CHAIR");
			createTestEmailTemplate("APPLICATION_CREATED_STUDENT");
			createTestEmailTemplate("APPLICATION_REJECTED");
			createTestEmailTemplate("APPLICATION_AUTOMATIC_REJECT_REMINDER");

			TestUser advisor = createRandomTestUser(List.of("supervisor", "advisor"));
			UUID researchGroupId = createTestResearchGroup(name + " RG", advisor.universityId());

			ResearchGroupSettings settings = new ResearchGroupSettings();
			settings.setResearchGroupId(researchGroupId);
			settings.setAutomaticRejectEnabled(true);
			settings.setRejectDuration(4); // 4 weeks - application created 8 days ago won't be rejected but will be in "upcoming" list
			researchGroupSettingsRepository.save(settings);

			ReplaceTopicPayload topicPayload = new ReplaceTopicPayload(
					name + " Topic", Set.of("MASTER"),
					"PS", "Req", "Goals", "Refs",
					List.of(advisor.userId()), List.of(advisor.userId()),
					researchGroupId, null, null, false
			);
			String topicResponse = mockMvc.perform(MockMvcRequestBuilders.post("/v2/topics")
							.header("Authorization", createRandomAdminAuthentication())
							.contentType(MediaType.APPLICATION_JSON)
							.content(objectMapper.writeValueAsString(topicPayload)))
					.andExpect(status().isOk())
					.andReturn().getResponse().getContentAsString();
			UUID topicId = UUID.fromString(objectMapper.readTree(topicResponse).get("topicId").asString());

			String studentAuth = createRandomAuthentication("student");
			CreateApplicationPayload appPayload = new CreateApplicationPayload(
					topicId, null, "MASTER", Instant.now(), "Reminder cron test", null,
			true);
			mockMvc.perform(MockMvcRequestBuilders.post("/v2/applications")
							.header("Authorization", studentAuth)
							.contentType(MediaType.APPLICATION_JSON)
							.content(objectMapper.writeValueAsString(appPayload)))
					.andExpect(status().isOk());

			// Backdate application to 21 days ago (will be rejected in 7 days with 4-week duration)
			transactionTemplate.executeWithoutResult(status -> {
				entityManager.createNativeQuery(
							"UPDATE applications SET created_at = :date WHERE application_id IN "
									+ "(SELECT application_id FROM applications WHERE topic_id = :topicId)")
						.setParameter("date", Instant.now().minus(21, ChronoUnit.DAYS))
						.setParameter("topicId", topicId)
						.executeUpdate();
				entityManager.clear();
			});

			return advisor;
		}

		@Test
		void rejectOldApplications_SendsReminderEmailForUpcomingRejects() throws Exception {
			TestUser advisor = prepareUpcomingRejection("Reminder Cron");

			clearEmails();

			automaticRejects.rejectOldApplications();

			// Reminder email should have been sent to the advisor
			MimeMessage[] emails = getReceivedEmails();
			assertThat(emails.length).as("At least one reminder email should be sent").isGreaterThanOrEqualTo(1);

			List<String> recipients = Stream.of(emails)
					.flatMap(email -> {
						try {
							return Arrays.stream(email.getAllRecipients());
						} catch (Exception e) {
							return Stream.empty();
						}
					})
					.map(Address::toString)
					.toList();
			assertThat(recipients).as("Supervisor should receive a reminder email")
					.anyMatch(addr -> addr.contains(advisor.universityId()));
		}

		@Test
		void rejectOldApplications_ReminderTurnedOff_SendsNoReminder() throws Exception {
			TestUser advisor = prepareUpcomingRejection("Reminder Opt Out");
			mockMvc.perform(MockMvcRequestBuilders.put("/v2/user-info/notifications")
							.header("Authorization", generateTestAuthenticationHeader(
									advisor.universityId(), List.of("supervisor", "advisor")))
							.contentType(MediaType.APPLICATION_JSON)
							.content(objectMapper.writeValueAsString(Map.of(
									"name", MailingService.NOTIFICATION_AUTOMATIC_REJECT_REMINDER, "email", "none"))))
					.andExpect(status().isOk());

			clearEmails();

			automaticRejects.rejectOldApplications();

			assertThat(Stream.of(getReceivedEmails())
					.flatMap(email -> {
						try {
							return Arrays.stream(email.getAllRecipients());
						} catch (Exception e) {
							return Stream.empty();
						}
					})
					.map(Address::toString))
					.as("The supervisor turned the automatic rejection reminder off")
					.noneMatch(addr -> addr.contains(advisor.universityId()));
		}

		@Test
		void rejectOldApplications_WithTopicDeadline_UsesDeadlineAsReference() throws Exception {
			createTestEmailTemplate("APPLICATION_CREATED_CHAIR");
			createTestEmailTemplate("APPLICATION_CREATED_STUDENT");
			createTestEmailTemplate("APPLICATION_REJECTED");
			createTestEmailTemplate("APPLICATION_AUTOMATIC_REJECT_REMINDER");

			TestUser advisor = createRandomTestUser(List.of("supervisor", "advisor"));
			UUID researchGroupId = createTestResearchGroup("Deadline Cron RG", advisor.universityId());

			ResearchGroupSettings settings = new ResearchGroupSettings();
			settings.setResearchGroupId(researchGroupId);
			settings.setAutomaticRejectEnabled(true);
			settings.setRejectDuration(2);
			researchGroupSettingsRepository.save(settings);

			// Create the topic with a future deadline so the student can apply via the API.
			// The deadline is then backdated to the past below to exercise the cron's
			// "use applicationDeadline as reference" branch — without this two-step setup,
			// the createApplication validation would reject the POST because the deadline
			// would already have passed.
			ReplaceTopicPayload topicPayload = new ReplaceTopicPayload(
					"Deadline Cron Topic", Set.of("MASTER"),
					"PS", "Req", "Goals", "Refs",
					List.of(advisor.userId()), List.of(advisor.userId()),
					researchGroupId, null, Instant.now().plus(30, ChronoUnit.DAYS), false
			);
			String topicResponse = mockMvc.perform(MockMvcRequestBuilders.post("/v2/topics")
							.header("Authorization", createRandomAdminAuthentication())
							.contentType(MediaType.APPLICATION_JSON)
							.content(objectMapper.writeValueAsString(topicPayload)))
					.andExpect(status().isOk())
					.andReturn().getResponse().getContentAsString();
			UUID topicId = UUID.fromString(objectMapper.readTree(topicResponse).get("topicId").asString());

			String studentAuth = createRandomAuthentication("student");
			CreateApplicationPayload appPayload = new CreateApplicationPayload(
					topicId, null, "MASTER", Instant.now(), "Deadline test", null,
			true);
			String appResponse = mockMvc.perform(MockMvcRequestBuilders.post("/v2/applications")
							.header("Authorization", studentAuth)
							.contentType(MediaType.APPLICATION_JSON)
							.content(objectMapper.writeValueAsString(appPayload)))
					.andExpect(status().isOk())
					.andReturn().getResponse().getContentAsString();
			UUID applicationId = UUID.fromString(objectMapper.readTree(appResponse).get("applicationId").asString());

			// Now backdate the topic's deadline and the application's createdAt directly in
			// the database to set up the cron scenario the test is actually exercising.
			transactionTemplate.executeWithoutResult(status -> {
				entityManager.createNativeQuery("UPDATE topics SET application_deadline = :deadline WHERE topic_id = :id")
						.setParameter("deadline", Instant.now().minus(20, ChronoUnit.DAYS))
						.setParameter("id", topicId)
						.executeUpdate();
				entityManager.createNativeQuery("UPDATE applications SET created_at = :date WHERE application_id = :id")
						.setParameter("date", Instant.now().minus(30, ChronoUnit.DAYS))
						.setParameter("id", applicationId)
						.executeUpdate();
				entityManager.clear();
			});

			automaticRejects.rejectOldApplications();

			// Application should be rejected because the topic deadline is 20 days in the past
			// and rejectDuration is 2 weeks (14 days), and application is older than 14 days
			Application app = applicationRepository.findById(applicationId).orElseThrow();
			assertThat(app.getState()).isEqualTo(ApplicationState.REJECTED);
		}

		@Test
		void rejectOldApplications_WithNoAutoRejectEnabled_DoesNothing() throws Exception {
			createTestEmailTemplate("APPLICATION_CREATED_CHAIR");
			createTestEmailTemplate("APPLICATION_CREATED_STUDENT");

			TestUser advisor = createRandomTestUser(List.of("supervisor", "advisor"));
			UUID researchGroupId = createTestResearchGroup("No Auto RG", advisor.universityId());

			// Settings with auto-reject DISABLED
			ResearchGroupSettings settings = new ResearchGroupSettings();
			settings.setResearchGroupId(researchGroupId);
			settings.setAutomaticRejectEnabled(false);
			settings.setRejectDuration(2);
			researchGroupSettingsRepository.save(settings);

			ReplaceTopicPayload topicPayload = new ReplaceTopicPayload(
					"No Auto Topic", Set.of("MASTER"),
					"PS", "Req", "Goals", "Refs",
					List.of(advisor.userId()), List.of(advisor.userId()),
					researchGroupId, null, null, false
			);
			String topicResponse = mockMvc.perform(MockMvcRequestBuilders.post("/v2/topics")
							.header("Authorization", createRandomAdminAuthentication())
							.contentType(MediaType.APPLICATION_JSON)
							.content(objectMapper.writeValueAsString(topicPayload)))
					.andExpect(status().isOk())
					.andReturn().getResponse().getContentAsString();
			UUID topicId = UUID.fromString(objectMapper.readTree(topicResponse).get("topicId").asString());

			String studentAuth = createRandomAuthentication("student");
			CreateApplicationPayload appPayload = new CreateApplicationPayload(
					topicId, null, "MASTER", Instant.now(), "No auto test", null,
			true);
			String appResponse = mockMvc.perform(MockMvcRequestBuilders.post("/v2/applications")
							.header("Authorization", studentAuth)
							.contentType(MediaType.APPLICATION_JSON)
							.content(objectMapper.writeValueAsString(appPayload)))
					.andExpect(status().isOk())
					.andReturn().getResponse().getContentAsString();
			UUID applicationId = UUID.fromString(objectMapper.readTree(appResponse).get("applicationId").asString());

			// Backdate
			transactionTemplate.executeWithoutResult(status -> {
				entityManager.createNativeQuery("UPDATE applications SET created_at = :date WHERE application_id = :id")
						.setParameter("date", Instant.now().minus(30, ChronoUnit.DAYS))
						.setParameter("id", applicationId)
						.executeUpdate();
				entityManager.clear();
			});

			automaticRejects.rejectOldApplications();

			Application app = applicationRepository.findById(applicationId).orElseThrow();
			assertThat(app.getState()).isEqualTo(ApplicationState.NOT_ASSESSED);
		}
	}

	// Note: ApplicationReminder.emailReminder() cannot be tested directly because it calls
	// ResearchGroupService.getAll() which requires the request-scoped CurrentUserProvider bean.
	// Calling the cron method outside of a request context throws ScopeNotActiveException.
}
