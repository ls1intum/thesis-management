package de.tum.cit.aet.thesis.presentation.cron;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.doAnswer;
import static org.mockito.Mockito.doCallRealMethod;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import de.tum.cit.aet.thesis.core.utility.MailDeliveryService;
import de.tum.cit.aet.thesis.mock.BaseIntegrationTest;
import de.tum.cit.aet.thesis.mock.MutableClock;
import de.tum.cit.aet.thesis.presentation.constants.ThesisPresentationType;
import de.tum.cit.aet.thesis.presentation.constants.ThesisPresentationVisibility;
import de.tum.cit.aet.thesis.presentation.controller.payload.ReplacePresentationPayload;
import de.tum.cit.aet.thesis.presentation.entity.ThesisPresentation;
import de.tum.cit.aet.thesis.presentation.repository.ThesisPresentationRepository;
import de.tum.cit.aet.thesis.thesis.controller.payload.CreateThesisPayload;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.ValueSource;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.TestConfiguration;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Import;
import org.springframework.context.annotation.Primary;
import org.springframework.http.MediaType;
import org.springframework.mail.MailSendException;
import org.springframework.test.context.DynamicPropertyRegistry;
import org.springframework.test.context.DynamicPropertySource;
import org.springframework.test.context.bean.override.mockito.MockitoSpyBean;
import org.springframework.test.web.servlet.request.MockMvcRequestBuilders;
import org.testcontainers.junit.jupiter.Testcontainers;

import jakarta.mail.Multipart;
import jakarta.mail.internet.MimeMessage;

import java.sql.Timestamp;
import java.time.Duration;
import java.time.Instant;
import java.time.LocalDate;
import java.time.LocalTime;
import java.time.ZoneId;
import java.util.Arrays;
import java.util.List;
import java.util.Map;
import java.util.UUID;

/** Supervisors are reminded exactly once per date of a presentation that is still a draft a week before it. */
@Testcontainers
@Import(PresentationDraftReminderIntegrationTest.MutableClockTestConfig.class)
class PresentationDraftReminderIntegrationTest extends BaseIntegrationTest {

	private static final ZoneId BERLIN = ZoneId.of("Europe/Berlin");
	private static final String REMINDER_BODY = "<p>[[${thesis.students}]] | [[${thesis.title}]] | "
			+ "[[${presentation.scheduledAt}]] | [[${presentation.location}]] | [[${schedulePresentationUrl}]]</p>";

	@DynamicPropertySource
	static void configureDynamicProperties(DynamicPropertyRegistry registry) {
		configureProperties(registry);
	}

	@TestConfiguration
	static class MutableClockTestConfig {
		@Bean
		@Primary
		MutableClock testClock() {
			return new MutableClock();
		}
	}

	@Autowired
	private MutableClock clock;

	@Autowired
	private PresentationDraftReminder reminder;

	@Autowired
	private ThesisPresentationRepository presentationRepository;

	@MockitoSpyBean
	private MailDeliveryService mailDeliveryService;

	/** Presentations are created now, so the job runs two days later unless a test is about new ones. */
	private LocalDate runDay;
	private String adminAuth;
	private TestUser examiner;
	private TestUser supervisor;
	private UUID researchGroupId;
	private UUID thesisId;

	@BeforeEach
	void setUpThesis() throws Exception {
		runDay = LocalDate.now(BERLIN).plusDays(2);
		adminAuth = createRandomAdminAuthentication();
		examiner = createRandomTestUser(List.of("supervisor"));
		supervisor = createRandomTestUser(List.of("advisor"));
		researchGroupId = createTestResearchGroup("Reminder Group", examiner.universityId());
		jdbcTemplateUpdate("UPDATE users SET research_group_id = ? WHERE user_id = ?", researchGroupId, supervisor.userId());
		createTestEmailTemplate("THESIS_CREATED");
		createReminderTemplate();
		thesisId = createThesis("Reminder Thesis", List.of(supervisor.userId()));
		clearEmails();
	}

	@AfterEach
	void unfreezeClock() {
		clock.unfreeze();
	}

	/** Through the template API, which accepts only known template cases and validated content. */
	private void createReminderTemplate() throws Exception {
		Map<String, Object> payload = Map.of("templateCase", "THESIS_PRESENTATION_DRAFT_REMINDER",
				"description", "Test description", "subject", "Draft Reminder", "bodyHtml", REMINDER_BODY, "language", "en");
		mockMvc.perform(MockMvcRequestBuilders.post("/v2/email-templates")
						.header("Authorization", adminAuth)
						.contentType(MediaType.APPLICATION_JSON)
						.content(objectMapper.writeValueAsString(payload)))
				.andExpect(status().isOk());
	}

	private UUID createThesis(String title, List<UUID> supervisorIds) throws Exception {
		TestUser student = createRandomTestUser(List.of("student"));
		CreateThesisPayload payload = new CreateThesisPayload(title, "MASTER", "ENGLISH",
				List.of(student.userId()), supervisorIds, List.of(examiner.userId()), researchGroupId);
		String response = mockMvc.perform(MockMvcRequestBuilders.post("/v2/theses")
						.header("Authorization", adminAuth)
						.contentType(MediaType.APPLICATION_JSON)
						.content(objectMapper.writeValueAsString(payload)))
				.andExpect(status().isOk())
				.andReturn().getResponse().getContentAsString();
		return UUID.fromString(objectMapper.readTree(response).get("thesisId").asString());
	}

	private String presentationPayload(Instant date) {
		return objectMapper.writeValueAsString(new ReplacePresentationPayload(ThesisPresentationType.FINAL,
				ThesisPresentationVisibility.PUBLIC, "Room 101", "https://stream.example.org", "ENGLISH", date));
	}

	private UUID createDraft(UUID presentedThesisId, Instant date) throws Exception {
		String response = mockMvc.perform(MockMvcRequestBuilders.post("/v2/theses/{id}/presentations", presentedThesisId)
						.header("Authorization", adminAuth)
						.contentType(MediaType.APPLICATION_JSON)
						.content(presentationPayload(date)))
				.andExpect(status().isOk())
				.andReturn().getResponse().getContentAsString();
		return UUID.fromString(objectMapper.readTree(response).get("presentations").get(0).get("presentationId").asString());
	}

	private void moveTo(UUID presentationId, Instant date) throws Exception {
		mockMvc.perform(MockMvcRequestBuilders.put("/v2/theses/{id}/presentations/{presentationId}", thesisId, presentationId)
						.header("Authorization", adminAuth)
						.contentType(MediaType.APPLICATION_JSON)
						.content(presentationPayload(date)))
				.andExpect(status().isOk());
	}

	private void turnOff(String notification) throws Exception {
		mockMvc.perform(MockMvcRequestBuilders.put("/v2/user-info/notifications")
						.header("Authorization", generateTestAuthenticationHeader(supervisor.universityId(), List.of("advisor")))
						.contentType(MediaType.APPLICATION_JSON)
						.content(objectMapper.writeValueAsString(Map.of("name", notification, "email", "none"))))
				.andExpect(status().isOk());
	}

	/** The given time on the day that is this many days after the day of the first run. */
	private Instant at(int daysAfterRun, String time) {
		return runDay.plusDays(daysAfterRun).atTime(LocalTime.parse(time)).atZone(BERLIN).toInstant();
	}

	private void runAt(Instant time) {
		clock.setInstant(time);
		try {
			reminder.sendReminders();
		} finally {
			clock.unfreeze();
		}
	}

	private static boolean isSentTo(MimeMessage email, TestUser user) {
		try {
			return Arrays.stream(email.getAllRecipients()).anyMatch(address -> address.toString().contains(user.universityId() + "@"));
		} catch (Exception exception) {
			throw new IllegalStateException(exception);
		}
	}

	private static String body(MimeMessage email) throws Exception {
		return ((Multipart) email.getContent()).getBodyPart(0).getContent().toString();
	}

	@Test
	void draft_RemindsOnlyTheSupervisorAndOnlyOnce() throws Exception {
		createDraft(thesisId, at(7, "10:00"));

		runAt(at(0, "08:00"));
		runAt(at(0, "08:05"));
		runAt(at(1, "08:00"));

		MimeMessage[] emails = getReceivedEmails();
		assertThat(emails).hasSize(1);
		assertThat(isSentTo(emails[0], supervisor)).isTrue();
		assertThat(emails[0].getAllRecipients()).hasSize(1);
		assertThat(emails[0].getSubject()).isEqualTo("Draft Reminder");
		assertThat(body(emails[0])).contains("Reminder Thesis", runDay.plusDays(7).toString(), "Room 101",
				"/theses/" + thesisId + "?phase=presentation");
	}

	@Test
	void draft_IsRemindedOfFromSevenDaysBeforeItsDay() throws Exception {
		createDraft(thesisId, at(8, "00:30"));

		runAt(at(0, "08:00"));
		assertThat(getReceivedEmails()).isEmpty();

		runAt(at(1, "08:00"));
		assertThat(getReceivedEmails()).hasSize(1);
	}

	@Test
	void missedRuns_AreMadeUpForUntilThePresentation() throws Exception {
		createDraft(thesisId, at(7, "10:00"));

		runAt(at(7, "08:00"));

		assertThat(getReceivedEmails()).hasSize(1);
	}

	@Test
	void pastDraft_IsNotRemindedOf() throws Exception {
		createDraft(thesisId, at(0, "07:59"));

		runAt(at(0, "08:00"));

		assertThat(getReceivedEmails()).isEmpty();
	}

	@Test
	void newDraft_IsRemindedOfOnceItIsADayOld() throws Exception {
		Instant created = Instant.now();
		createDraft(thesisId, created.plus(Duration.ofDays(3)));

		runAt(created.plus(Duration.ofHours(23)));
		assertThat(getReceivedEmails()).isEmpty();

		runAt(created.plus(Duration.ofHours(25)));
		assertThat(getReceivedEmails()).hasSize(1);
	}

	@Test
	void newDraft_IsRemindedOfAtOnceIfItTakesPlaceBeforeTheNextRun() throws Exception {
		createDraftAt(at(0, "07:30"), at(1, "07:59"));

		runAt(at(0, "08:00"));

		assertThat(getReceivedEmails()).hasSize(1);
	}

	@Test
	void newDraft_WaitsIfTheNextRunIsBeforeThePresentation() throws Exception {
		createDraftAt(at(0, "07:30"), at(1, "08:01"));

		runAt(at(0, "08:00"));
		assertThat(getReceivedEmails()).isEmpty();

		runAt(at(1, "08:00"));
		assertThat(getReceivedEmails()).hasSize(1);
	}

	@Test
	void newDraft_IsNotMissedWhenTheClocksGoBack() throws Exception {
		// The night to the last Sunday of October has 25 hours between two runs
		runDay = LocalDate.of(2027, 10, 30);
		createDraftAt(at(0, "07:30"), at(1, "07:30"));

		runAt(at(0, "08:00"));

		assertThat(getReceivedEmails()).hasSize(1);
	}

	private void createDraftAt(Instant created, Instant date) throws Exception {
		UUID presentationId = createDraft(thesisId, date);
		jdbcTemplateUpdate("UPDATE thesis_presentations SET created_at = ? WHERE presentation_id = ?",
				Timestamp.from(created), presentationId);
	}

	@Test
	void draftWithoutPlace_IsRemindedOf() throws Exception {
		UUID presentationId = createDraft(thesisId, at(3, "10:00"));
		jdbcTemplateUpdate("UPDATE thesis_presentations SET location = NULL, stream_url = NULL WHERE presentation_id = ?", presentationId);

		runAt(at(0, "08:00"));

		assertThat(getReceivedEmails()).hasSize(1);
		assertThat(body(getReceivedEmails()[0])).contains("Not available").doesNotContain("null");
	}

	@Test
	void onlyOneOfTwoServersMaySendTheReminder() throws Exception {
		UUID presentationId = createDraft(thesisId, at(3, "10:00"));

		assertThat(presentationRepository.claimDraftReminder(presentationId, at(3, "10:00"), at(0, "08:00"), at(8, "00:00"))).isEqualTo(1);
		assertThat(presentationRepository.claimDraftReminder(presentationId, at(3, "10:00"), at(0, "08:00"), at(8, "00:00"))).isZero();
	}

	@Test
	void deletedSupervisor_IsLeftOut() throws Exception {
		createDraft(thesisId, at(3, "10:00"));
		jdbcTemplateUpdate("UPDATE users SET email = NULL WHERE user_id = ?", supervisor.userId());

		runAt(at(0, "08:00"));

		assertThat(getReceivedEmails()).isEmpty();
	}

	@Test
	void groupWithoutPresentations_IsNotRemindedUntilItTurnsThemOnAgain() throws Exception {
		createDraft(thesisId, at(3, "10:00"));
		setPresentationsEnabled(false);

		runAt(at(0, "08:00"));
		assertThat(getReceivedEmails()).isEmpty();

		setPresentationsEnabled(true);
		runAt(at(1, "08:00"));
		assertThat(getReceivedEmails()).hasSize(1);
	}

	private void setPresentationsEnabled(boolean isEnabled) throws Exception {
		mockMvc.perform(MockMvcRequestBuilders.post("/v2/research-group-settings/{id}", researchGroupId)
						.header("Authorization", adminAuth)
						.contentType(MediaType.APPLICATION_JSON)
						.content(objectMapper.writeValueAsString(
								Map.of("featureSettings", Map.of("presentationsEnabled", isEnabled)))))
				.andExpect(status().isOk());
	}

	@Test
	void scheduledPresentation_IsNotRemindedOf() throws Exception {
		UUID presentationId = createDraft(thesisId, at(3, "10:00"));
		jdbcTemplateUpdate("UPDATE thesis_presentations SET state = 'SCHEDULED' WHERE presentation_id = ?", presentationId);

		runAt(at(0, "08:00"));

		assertThat(getReceivedEmails()).isEmpty();
	}

	@ParameterizedTest
	@ValueSource(strings = {"FINISHED", "DROPPED_OUT"})
	void closedThesis_IsNotRemindedOf(String state) throws Exception {
		createDraft(thesisId, at(3, "10:00"));
		jdbcTemplateUpdate("UPDATE theses SET state = ? WHERE thesis_id = ?", state, thesisId);

		runAt(at(0, "08:00"));

		assertThat(getReceivedEmails()).isEmpty();
	}

	@Test
	void archivedResearchGroup_IsNotRemindedOf() throws Exception {
		createDraft(thesisId, at(3, "10:00"));
		jdbcTemplateUpdate("UPDATE research_groups SET archived = TRUE WHERE research_group_id = ?", researchGroupId);

		runAt(at(0, "08:00"));

		assertThat(getReceivedEmails()).isEmpty();
	}

	@Test
	void movedDraft_IsRemindedOfAgainForItsNewDate() throws Exception {
		UUID presentationId = createDraft(thesisId, at(3, "10:00"));
		runAt(at(0, "08:00"));
		assertThat(getReceivedEmails()).hasSize(1);

		moveTo(presentationId, at(20, "10:00"));
		runAt(at(1, "08:00"));
		assertThat(getReceivedEmails()).hasSize(1);

		runAt(at(13, "08:00"));
		runAt(at(14, "08:00"));
		assertThat(getReceivedEmails()).hasSize(2);
	}

	@Test
	void draftMovedDuringTheRun_IsRemindedOfInTheWeekOfItsNewDate() throws Exception {
		TestUser otherSupervisor = createRandomTestUser(List.of("advisor"));
		UUID otherThesisId = createThesis("Other Thesis", List.of(otherSupervisor.userId()));
		clearEmails();
		createDraft(thesisId, at(3, "10:00"));
		UUID moved = createDraft(otherThesisId, at(4, "10:00"));
		// Both are selected; the second one is moved while the email about the first one is sent
		doAnswer(invocation -> {
			if (isSentTo(invocation.getArgument(0), supervisor)) {
				jdbcTemplateUpdate("UPDATE thesis_presentations SET scheduled_at = ? WHERE presentation_id = ?",
						Timestamp.from(at(20, "10:00")), moved);
			}
			return invocation.callRealMethod();
		}).when(mailDeliveryService).sendWithoutRetry(any(), any());

		runAt(at(0, "08:00"));
		assertThat(getReceivedEmails()).singleElement().matches(email -> isSentTo(email, supervisor));

		runAt(at(13, "08:00"));
		assertThat(getReceivedEmails()).hasSize(2).filteredOn(email -> isSentTo(email, otherSupervisor)).hasSize(1);
	}

	@Test
	void savingAnOlderStateOfTheDraft_DoesNotUndoTheReminder() throws Exception {
		UUID presentationId = createDraft(thesisId, at(3, "10:00"));
		ThesisPresentation loadedBefore = presentationRepository.findById(presentationId).orElseThrow();
		runAt(at(0, "08:00"));

		loadedBefore.setLocation("Room 202");
		presentationRepository.save(loadedBefore);
		runAt(at(1, "08:00"));

		assertThat(presentationRepository.findById(presentationId).orElseThrow().getLocation()).isEqualTo("Room 202");
		assertThat(getReceivedEmails()).hasSize(1);
	}

	@Test
	void takingBackAFailedReminder_KeepsTheOneForANewerDate() throws Exception {
		UUID presentationId = createDraft(thesisId, at(3, "10:00"));
		runAt(at(0, "08:00"));

		presentationRepository.releaseDraftReminder(presentationId, at(2, "10:00"));
		runAt(at(1, "08:00"));

		assertThat(getReceivedEmails()).hasSize(1);
	}

	@Test
	void turnedOffReminder_SendsNoEmail() throws Exception {
		createDraft(thesisId, at(3, "10:00"));
		turnOff("presentation-draft-reminder");

		runAt(at(0, "08:00"));

		assertThat(getReceivedEmails()).isEmpty();

		// Turned on again before the presentation
		jdbcTemplateUpdate("DELETE FROM notification_settings WHERE user_id = ?", supervisor.userId());
		runAt(at(1, "08:00"));

		assertThat(getReceivedEmails()).hasSize(1);
	}

	@Test
	void turnedOffThesis_SendsNoEmail() throws Exception {
		createDraft(thesisId, at(3, "10:00"));
		turnOff("thesis-" + thesisId);

		runAt(at(0, "08:00"));

		assertThat(getReceivedEmails()).isEmpty();
	}

	@Test
	void failedDelivery_IsTriedAgainAtTheNextRunAndDoesNotStopOthers() throws Exception {
		TestUser otherSupervisor = createRandomTestUser(List.of("advisor"));
		UUID otherThesisId = createThesis("Other Thesis", List.of(otherSupervisor.userId()));
		clearEmails();
		// The one that fails is first in order
		createDraft(thesisId, at(3, "10:00"));
		createDraft(otherThesisId, at(4, "10:00"));
		doAnswer(invocation -> {
			if (isSentTo(invocation.getArgument(0), supervisor)) {
				throw new MailSendException("Mail server connection failed");
			}
			return invocation.callRealMethod();
		}).when(mailDeliveryService).sendWithoutRetry(any(), any());

		runAt(at(0, "08:00"));

		assertThat(getReceivedEmails()).singleElement().matches(email -> isSentTo(email, otherSupervisor));

		doCallRealMethod().when(mailDeliveryService).sendWithoutRetry(any(), any());
		runAt(at(1, "08:00"));

		assertThat(getReceivedEmails()).hasSize(2).filteredOn(email -> isSentTo(email, supervisor)).hasSize(1);
	}

	@Test
	void partlyFailedDelivery_DoesNotRemindTheOthersTwice() throws Exception {
		TestUser secondSupervisor = createRandomTestUser(List.of("advisor"));
		UUID sharedThesisId = createThesis("Shared Thesis", List.of(supervisor.userId(), secondSupervisor.userId()));
		clearEmails();
		createDraft(sharedThesisId, at(3, "10:00"));
		doAnswer(invocation -> {
			if (isSentTo(invocation.getArgument(0), supervisor)) {
				throw new MailSendException("Recipient address rejected");
			}
			return invocation.callRealMethod();
		}).when(mailDeliveryService).sendWithoutRetry(any(), any());

		runAt(at(0, "08:00"));
		runAt(at(1, "08:00"));

		assertThat(getReceivedEmails()).singleElement().matches(email -> isSentTo(email, secondSupervisor));
	}
}
