package de.tum.cit.aet.thesis.core.application.cron;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.doAnswer;
import static org.mockito.Mockito.doCallRealMethod;
import static org.mockito.Mockito.doThrow;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import de.tum.cit.aet.thesis.core.application.constants.ApplicationState;
import de.tum.cit.aet.thesis.core.application.controller.payload.CreateApplicationPayload;
import de.tum.cit.aet.thesis.core.application.entity.Application;
import de.tum.cit.aet.thesis.core.application.repository.ApplicationRepository;
import de.tum.cit.aet.thesis.core.group.repository.EmailTemplateRepository;
import de.tum.cit.aet.thesis.core.topic.controller.payload.ReplaceTopicPayload;
import de.tum.cit.aet.thesis.core.utility.MailDeliveryService;
import de.tum.cit.aet.thesis.mock.BaseIntegrationTest;
import de.tum.cit.aet.thesis.mock.MutableClock;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Nested;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.TestConfiguration;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Import;
import org.springframework.context.annotation.Primary;
import org.springframework.http.MediaType;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.mail.MailSendException;
import org.springframework.test.context.DynamicPropertyRegistry;
import org.springframework.test.context.DynamicPropertySource;
import org.springframework.test.context.bean.override.mockito.MockitoSpyBean;
import org.springframework.test.web.servlet.request.MockMvcRequestBuilders;
import org.testcontainers.junit.jupiter.Testcontainers;

import jakarta.mail.Address;
import jakarta.mail.BodyPart;
import jakarta.mail.Multipart;
import jakarta.mail.internet.MimeMessage;

import java.sql.Timestamp;
import java.time.Instant;
import java.time.LocalDateTime;
import java.time.ZoneId;
import java.util.Arrays;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.UUID;
import java.util.stream.Stream;

/**
 * The application digest replaces the emails to staff members about each new application with one email per day or
 * week. No application may be missing from a digest or be in two digests, also after a missed run or when the
 * digest is switched on or off.
 */
@Testcontainers
@Import(ApplicationDigestIntegrationTest.MutableClockTestConfig.class)
class ApplicationDigestIntegrationTest extends BaseIntegrationTest {

	private static final ZoneId BERLIN = ZoneId.of("Europe/Berlin");

	/** Iterates over the applications like the seeded default template; personal details must not be available. */
	private static final String DIGEST_BODY = "<p>Dear [[${recipient.firstName}]], [[${applicationCount}]] new:</p>"
			+ "<ul><li th:each=\"app : ${applications}\">[[${app.studentName}]] | [[${app.thesisTitle}]] | "
			+ "<a th:href=\"${app.applicationUrl}\">[[${app.applicationUrl}]]</a></li></ul>"
			+ "<p>[[${applicationsUrl}]]</p><p>[(${emailSignature})]</p>";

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
	private ApplicationDigest applicationDigest;

	@Autowired
	private EmailTemplateRepository emailTemplateRepository;

	@Autowired
	private ApplicationRepository applicationRepository;

	@Autowired
	private JdbcTemplate jdbcTemplate;

	@MockitoSpyBean
	private MailDeliveryService mailDeliveryService;

	private TestUser head;
	private UUID researchGroupId;

	@BeforeEach
	void setUpResearchGroup() throws Exception {
		createTestEmailTemplate("APPLICATION_CREATED_CHAIR");
		createTestEmailTemplate("APPLICATION_CREATED_STUDENT");
		createDigestTemplate();

		head = createRandomTestUser(List.of("supervisor", "advisor"));
		researchGroupId = createTestResearchGroup("Digest Group", head.universityId());
	}

	@AfterEach
	void unfreezeClock() {
		clock.unfreeze();
	}

	/** 2027-01-04 is a Monday; January is CET, so 8:00 in Berlin is 07:00 UTC. */
	private static Instant berlin(String localDateTime) {
		return LocalDateTime.parse(localDateTime).atZone(BERLIN).toInstant();
	}

	/** Through the template API, which accepts only known template cases and validated content. */
	private void createDigestTemplate() throws Exception {
		createDigestTemplate(null, DIGEST_BODY);
	}

	private void createDigestTemplate(UUID templateResearchGroupId, String bodyHtml) throws Exception {
		Map<String, Object> payload = new HashMap<>();
		payload.put("researchGroupId", templateResearchGroupId);
		payload.put("templateCase", "APPLICATION_DIGEST");
		payload.put("description", "Test description");
		payload.put("subject", "Digest Subject");
		payload.put("bodyHtml", bodyHtml);
		payload.put("language", "en");

		mockMvc.perform(MockMvcRequestBuilders.post("/v2/email-templates")
						.header("Authorization", createRandomAdminAuthentication())
						.contentType(MediaType.APPLICATION_JSON)
						.content(objectMapper.writeValueAsString(payload)))
				.andExpect(status().isOk());
	}

	private void updateSettings(Map<String, Object> settings) throws Exception {
		mockMvc.perform(MockMvcRequestBuilders.post("/v2/research-group-settings/{id}", researchGroupId)
						.header("Authorization", createRandomAdminAuthentication())
						.contentType(MediaType.APPLICATION_JSON)
						.content(objectMapper.writeValueAsString(settings)))
				.andExpect(status().isOk());
	}

	private void setDigest(boolean enabled, String interval) throws Exception {
		updateSettings(Map.of("applicationDigestSettings",
				Map.of("applicationDigestEnabled", enabled, "applicationDigestInterval", interval)));
	}

	private TestUser createMember() throws Exception {
		TestUser member = createRandomTestUser(List.of("supervisor", "advisor"));
		jdbcTemplate.update("UPDATE users SET research_group_id = ?::uuid WHERE user_id = ?::uuid",
				researchGroupId.toString(), member.userId().toString());
		return member;
	}

	private void setNotification(TestUser user, String name, String value) throws Exception {
		mockMvc.perform(MockMvcRequestBuilders.put("/v2/user-info/notifications")
						.header("Authorization", generateTestAuthenticationHeader(user.universityId(), List.of("supervisor")))
						.contentType(MediaType.APPLICATION_JSON)
						.content(objectMapper.writeValueAsString(Map.of("name", name, "email", value))))
				.andExpect(status().isOk());
	}

	private UUID createTopic(String title, TestUser owner) throws Exception {
		ReplaceTopicPayload payload = new ReplaceTopicPayload(
				title, Set.of("MASTER"), "PS", "Req", "Goals", "Refs",
				List.of(owner.userId()), List.of(owner.userId()), researchGroupId, null, null, false);
		String response = mockMvc.perform(MockMvcRequestBuilders.post("/v2/topics")
						.header("Authorization", createRandomAdminAuthentication())
						.contentType(MediaType.APPLICATION_JSON)
						.content(objectMapper.writeValueAsString(payload)))
				.andExpect(status().isOk())
				.andReturn().getResponse().getContentAsString();
		return UUID.fromString(objectMapper.readTree(response).get("topicId").asString());
	}

	/** Applies for the topic, or with a suggested title when the topic is null, at the given time. */
	private UUID apply(TestUser student, UUID topicId, String suggestedTitle, Instant at) throws Exception {
		CreateApplicationPayload payload = new CreateApplicationPayload(
				topicId, suggestedTitle, "MASTER", at, "Secret motivation of " + student.universityId(),
				topicId == null ? researchGroupId : null, true);
		clock.setInstant(at);
		try {
			String response = mockMvc.perform(MockMvcRequestBuilders.post("/v2/applications")
							.header("Authorization", generateTestAuthenticationHeader(student.universityId(), List.of("student")))
							.contentType(MediaType.APPLICATION_JSON)
							.content(objectMapper.writeValueAsString(payload)))
					.andExpect(status().isOk())
					.andReturn().getResponse().getContentAsString();
			return UUID.fromString(objectMapper.readTree(response).get("applicationId").asString());
		} finally {
			clock.unfreeze();
		}
	}

	private TestUser createStudent() throws Exception {
		return createRandomTestUser(List.of("student"));
	}

	private void runDigestAt(Instant at) {
		clock.setInstant(at);
		try {
			applicationDigest.sendDigests();
		} finally {
			clock.unfreeze();
		}
	}

	private Instant digestPendingSince(UUID applicationId) {
		Timestamp value = jdbcTemplate.queryForObject(
				"SELECT digest_pending_since FROM applications WHERE application_id = ?::uuid",
				Timestamp.class, applicationId.toString());
		return value == null ? null : value.toInstant();
	}

	private static List<String> recipients(MimeMessage email) {
		try {
			Address[] addresses = email.getAllRecipients();
			return addresses == null ? List.of() : Arrays.stream(addresses).map(Address::toString).toList();
		} catch (Exception exception) {
			throw new IllegalStateException(exception);
		}
	}

	private List<MimeMessage> emailsTo(String address) {
		return Stream.of(getReceivedEmails())
				.filter(email -> recipients(email).stream().anyMatch(recipient -> recipient.contains(address)))
				.toList();
	}

	private List<MimeMessage> emailsTo(TestUser user) {
		return emailsTo(user.universityId() + "@");
	}

	private List<MimeMessage> digestsTo(TestUser user) {
		return emailsTo(user).stream().filter(email -> subject(email).equals("Digest Subject")).toList();
	}

	private static String subject(MimeMessage email) {
		try {
			return email.getSubject();
		} catch (Exception exception) {
			throw new IllegalStateException(exception);
		}
	}

	private static String body(MimeMessage email) {
		try {
			StringBuilder builder = new StringBuilder();
			if (email.getContent() instanceof Multipart multipart) {
				for (int i = 0; i < multipart.getCount(); i++) {
					BodyPart part = multipart.getBodyPart(i);
					if (part.isMimeType("text/html")) {
						builder.append(part.getContent());
					}
				}
			}
			return builder.toString();
		} catch (Exception exception) {
			throw new IllegalStateException(exception);
		}
	}

	private static int attachments(MimeMessage email) {
		try {
			int count = 0;
			if (email.getContent() instanceof Multipart multipart) {
				for (int i = 0; i < multipart.getCount(); i++) {
					if ("attachment".equalsIgnoreCase(multipart.getBodyPart(i).getDisposition())) {
						count++;
					}
				}
			}
			return count;
		} catch (Exception exception) {
			throw new IllegalStateException(exception);
		}
	}

	@Nested
	class NewApplication {
		@Test
		void digestOn_SkipsTheMembersEmailButNotTheStudentsOrTheAdditionalAddress() throws Exception {
			setDigest(true, "DAILY");
			updateSettings(Map.of("emailSettings", Map.of("applicationNotificationEmail", "copy@example.com")));
			TestUser student = createStudent();
			clearEmails();

			UUID applicationId = apply(student, null, "Suggested Digest Thesis", berlin("2027-01-06T10:00"));

			assertThat(emailsTo(head)).as("members wait for the digest").isEmpty();
			assertThat(emailsTo(student)).as("the student's confirmation").hasSize(1);
			assertThat(emailsTo("copy@example.com")).as("the additional notification address").hasSize(1);
			assertThat(digestPendingSince(applicationId)).isEqualTo(berlin("2027-01-06T10:00"));
		}

		@Test
		void digestOff_EmailsTheMembersRightAway() throws Exception {
			setDigest(false, "DAILY");
			TestUser student = createStudent();
			clearEmails();

			UUID applicationId = apply(student, null, "Suggested Thesis", berlin("2027-01-06T10:00"));

			assertThat(emailsTo(head)).hasSize(1);
			assertThat(digestPendingSince(applicationId)).isNull();

			runDigestAt(berlin("2027-01-07T08:00"));
			assertThat(digestsTo(head)).as("nothing waits for a digest").isEmpty();
		}
	}

	@Nested
	class Content {
		@Test
		void eachMemberGetsTheApplicationsTheirNotificationSettingsCover() throws Exception {
			// The digest never contains personal details or attachments, even when the emails per application do.
			updateSettings(Map.of("applicationEmailSettings", Map.of("includeApplicationDataInEmail", true)));
			setDigest(true, "DAILY");

			TestUser allTopics = createMember();
			setNotification(allTopics, "new-applications", "all");
			TestUser noApplications = createMember();
			setNotification(noApplications, "new-applications", "none");
			TestUser ownWithoutSuggested = createMember();
			setNotification(ownWithoutSuggested, "include-suggested-topics", "none");

			UUID topicId = createTopic("Digest Topic", head);
			TestUser firstStudent = createStudent();
			TestUser secondStudent = createStudent();
			UUID topicApplication = apply(firstStudent, topicId, null, berlin("2027-01-06T09:00"));
			UUID suggestedApplication = apply(secondStudent, null, "My Suggested Title", berlin("2027-01-06T11:00"));
			clearEmails();

			runDigestAt(berlin("2027-01-07T08:00"));

			// The head owns the topic and gets suggested topics by default ("own" + suggested).
			assertThat(digestsTo(head)).hasSize(1);
			String headDigest = body(digestsTo(head).getFirst());
			assertThat(headDigest)
					.contains("2 new:")
					.contains(firstStudent.universityId() + " " + firstStudent.universityId() + " | Digest Topic | ")
					.contains(secondStudent.universityId() + " " + secondStudent.universityId() + " | My Suggested Title | ")
					.contains("/applications/" + topicApplication)
					.contains("/applications/" + suggestedApplication)
					.doesNotContain("Secret motivation");
			assertThat(headDigest.indexOf(topicApplication.toString()))
					.as("oldest application first")
					.isLessThan(headDigest.indexOf(suggestedApplication.toString()));
			assertThat(attachments(digestsTo(head).getFirst())).isZero();

			assertThat(digestsTo(allTopics)).hasSize(1);
			assertThat(body(digestsTo(allTopics).getFirst())).contains("2 new:");

			assertThat(digestsTo(noApplications)).as("no empty digest").isEmpty();
			assertThat(digestsTo(ownWithoutSuggested)).as("no own topics, no suggested topics").isEmpty();

			assertThat(emailsTo(firstStudent)).as("students get no digest").isEmpty();
			assertThat(getReceivedEmails()).hasSize(2);
			assertThat(digestPendingSince(topicApplication)).isNull();
			assertThat(digestPendingSince(suggestedApplication)).isNull();
		}

		@Test
		void aMemberWhoOnlyFollowsOwnTopicsGetsOnlyThose() throws Exception {
			setDigest(true, "DAILY");
			TestUser member = createMember();
			setNotification(member, "include-suggested-topics", "none");
			UUID memberTopic = createTopic("Member Topic", member);
			UUID headTopic = createTopic("Head Topic", head);

			UUID memberApplication = apply(createStudent(), memberTopic, null, berlin("2027-01-06T09:00"));
			UUID headApplication = apply(createStudent(), headTopic, null, berlin("2027-01-06T10:00"));
			clearEmails();

			runDigestAt(berlin("2027-01-07T08:00"));

			assertThat(digestsTo(member)).hasSize(1);
			assertThat(body(digestsTo(member).getFirst()))
					.contains("1 new:", "Member Topic", memberApplication.toString())
					.doesNotContain("Head Topic", headApplication.toString());
			assertThat(body(digestsTo(head).getFirst())).contains("1 new:", "Head Topic").doesNotContain("Member Topic");
		}
	}

	@Nested
	class Schedule {
		@Test
		void daily_SendsEveryApplicationOnce() throws Exception {
			setDigest(true, "DAILY");
			UUID first = apply(createStudent(), null, "First", berlin("2027-01-06T10:00"));
			clearEmails();

			runDigestAt(berlin("2027-01-07T08:00"));
			assertThat(digestsTo(head)).hasSize(1);
			assertThat(body(digestsTo(head).getFirst())).contains("1 new:", first.toString());

			UUID second = apply(createStudent(), null, "Second", berlin("2027-01-07T12:00"));
			clearEmails();

			runDigestAt(berlin("2027-01-08T08:00"));
			assertThat(digestsTo(head)).hasSize(1);
			assertThat(body(digestsTo(head).getFirst())).contains("1 new:", second.toString())
					.doesNotContain(first.toString());
			clearEmails();

			// The same run again (e.g. triggered twice) and the next day's run find nothing left.
			runDigestAt(berlin("2027-01-08T08:00"));
			runDigestAt(berlin("2027-01-09T08:00"));
			assertThat(getReceivedEmails()).as("nothing is sent twice").isEmpty();
		}

		@Test
		void daily_ApplicationsReviewedBeforeTheRun_AreLeftOutAndNotSentLater() throws Exception {
			setDigest(true, "DAILY");
			UUID open = apply(createStudent(), null, "Still open", berlin("2027-01-06T10:00"));
			UUID rejected = apply(createStudent(), null, "Rejected before the digest", berlin("2027-01-06T11:00"));
			Application rejectedApplication = applicationRepository.findById(rejected).orElseThrow();
			rejectedApplication.setState(ApplicationState.REJECTED);
			applicationRepository.save(rejectedApplication);
			clearEmails();

			runDigestAt(berlin("2027-01-07T08:00"));

			assertThat(digestsTo(head)).hasSize(1);
			assertThat(body(digestsTo(head).getFirst())).contains("1 new:", open.toString())
					.doesNotContain(rejected.toString());
			assertThat(digestPendingSince(rejected)).isNull();
			clearEmails();

			runDigestAt(berlin("2027-01-08T08:00"));
			assertThat(getReceivedEmails()).isEmpty();
		}

		@Test
		void daily_MissedRun_SendsTheApplicationsAtTheNextRun() throws Exception {
			setDigest(true, "DAILY");
			UUID first = apply(createStudent(), null, "First", berlin("2027-01-06T10:00"));
			UUID second = apply(createStudent(), null, "Second", berlin("2027-01-07T10:00"));
			clearEmails();

			// The server was down at 8:00 on January 7.
			runDigestAt(berlin("2027-01-08T08:00"));

			assertThat(digestsTo(head)).hasSize(1);
			assertThat(body(digestsTo(head).getFirst())).contains("2 new:", first.toString(), second.toString());
		}

		@Test
		void weekly_WaitsForMonday() throws Exception {
			setDigest(true, "WEEKLY");
			UUID wednesday = apply(createStudent(), null, "Wednesday", berlin("2027-01-06T10:00"));
			UUID sunday = apply(createStudent(), null, "Sunday", berlin("2027-01-10T22:00"));
			clearEmails();

			for (String day : List.of("2027-01-07", "2027-01-08", "2027-01-09", "2027-01-10")) {
				runDigestAt(berlin(day + "T08:00"));
			}
			assertThat(getReceivedEmails()).isEmpty();

			runDigestAt(berlin("2027-01-11T08:00"));

			assertThat(digestsTo(head)).hasSize(1);
			assertThat(body(digestsTo(head).getFirst())).contains("2 new:", wednesday.toString(), sunday.toString());
			clearEmails();

			runDigestAt(berlin("2027-01-12T08:00"));
			runDigestAt(berlin("2027-01-18T08:00"));
			assertThat(getReceivedEmails()).as("nothing is sent twice").isEmpty();
		}

		@Test
		void weekly_MissedMondayRun_SendsTheApplicationsAtTheNextRun() throws Exception {
			setDigest(true, "WEEKLY");
			UUID beforeMonday = apply(createStudent(), null, "Before Monday", berlin("2027-01-06T10:00"));
			// Submitted on Monday after 8:00: belongs to the next week's digest, also when Monday's digest goes out late.
			UUID onMonday = apply(createStudent(), null, "On Monday", berlin("2027-01-11T09:00"));
			clearEmails();

			// The server was down at 8:00 on Monday, January 11.
			runDigestAt(berlin("2027-01-12T08:00"));

			assertThat(digestsTo(head)).hasSize(1);
			assertThat(body(digestsTo(head).getFirst())).contains(beforeMonday.toString()).doesNotContain(onMonday.toString());
			clearEmails();

			runDigestAt(berlin("2027-01-18T08:00"));
			assertThat(digestsTo(head)).hasSize(1);
			assertThat(body(digestsTo(head).getFirst())).contains(onMonday.toString()).doesNotContain(beforeMonday.toString());
		}

		@Test
		void weekly_ApplicationsAfterMondaysRunWaitForTheNextMonday() throws Exception {
			setDigest(true, "WEEKLY");
			apply(createStudent(), null, "Monday afternoon", berlin("2027-01-11T14:00"));
			clearEmails();

			runDigestAt(berlin("2027-01-12T08:00"));
			runDigestAt(berlin("2027-01-17T08:00"));
			assertThat(getReceivedEmails()).isEmpty();

			runDigestAt(berlin("2027-01-18T08:00"));
			assertThat(digestsTo(head)).hasSize(1);
		}

		@Test
		void weekly_ApplicationMarkedAsMondaysRunStarts_WaitsForTheNextMondayAlsoWithOlderOnes() throws Exception {
			setDigest(true, "WEEKLY");
			UUID early = apply(createStudent(), null, "Before the run", berlin("2027-01-10T20:00"));
			// Marked a moment after 8:00, before the run read the waiting applications.
			UUID late = apply(createStudent(), null, "As the run starts", berlin("2027-01-11T08:00:00.001"));
			clearEmails();

			runDigestAt(berlin("2027-01-11T08:00:00.005"));

			assertThat(digestsTo(head)).hasSize(1);
			assertThat(body(digestsTo(head).getFirst())).contains("Before the run").doesNotContain("As the run starts");
			assertThat(digestPendingSince(early)).isNull();
			assertThat(digestPendingSince(late)).isNotNull();

			clearEmails();
			runDigestAt(berlin("2027-01-12T08:00"));
			assertThat(getReceivedEmails()).isEmpty();

			runDigestAt(berlin("2027-01-18T08:00"));
			assertThat(digestsTo(head)).hasSize(1);
			assertThat(body(digestsTo(head).getFirst())).contains("As the run starts");
			assertThat(digestPendingSince(late)).isNull();
		}

		@Test
		void weekly_FailedMondayDigest_ApplicationMarkedAsTheRunStartsIsSentTheNextMonday() throws Exception {
			setDigest(true, "WEEKLY");
			UUID early = apply(createStudent(), null, "Before the run", berlin("2027-01-10T20:00"));
			UUID late = apply(createStudent(), null, "As the run starts", berlin("2027-01-11T08:00:00.001"));
			clearEmails();
			doThrow(new MailSendException("Mail server connection failed"))
					.when(mailDeliveryService).sendWithoutRetry(any(), any());

			runDigestAt(berlin("2027-01-11T08:00:00.005"));

			assertThat(digestPendingSince(early)).isNotNull();
			assertThat(digestPendingSince(late)).isNotNull();

			// The older application is deleted before the next run; the later one was never part of Monday's digest.
			doCallRealMethod().when(mailDeliveryService).sendWithoutRetry(any(), any());
			jdbcTemplate.update("DELETE FROM applications WHERE application_id = ?::uuid", early.toString());
			runDigestAt(berlin("2027-01-12T08:00"));

			assertThat(getReceivedEmails()).isEmpty();
			assertThat(digestPendingSince(late)).isNotNull();

			runDigestAt(berlin("2027-01-18T08:00"));

			assertThat(digestsTo(head)).hasSize(1);
			assertThat(digestPendingSince(late)).isNull();
		}
	}

	@Nested
	class SettingChanges {
		@Test
		void turnedOff_WaitingApplicationsAreSentAtTheNextRunAndNewOnesRightAway() throws Exception {
			setDigest(true, "WEEKLY");
			UUID waiting = apply(createStudent(), null, "Waiting", berlin("2027-01-06T10:00"));

			setDigest(false, "WEEKLY");
			clearEmails();
			UUID afterwards = apply(createStudent(), null, "Afterwards", berlin("2027-01-07T10:00"));
			assertThat(emailsTo(head)).as("emailed right away").hasSize(1);
			clearEmails();

			runDigestAt(berlin("2027-01-08T08:00"));

			assertThat(digestsTo(head)).hasSize(1);
			assertThat(body(digestsTo(head).getFirst())).contains("1 new:", waiting.toString())
					.doesNotContain(afterwards.toString());
			clearEmails();

			runDigestAt(berlin("2027-01-11T08:00"));
			assertThat(getReceivedEmails()).isEmpty();
		}

		@Test
		void turnedOffAndOnAgainBeforeTheNextRun_SendsTheApplicationsOnce() throws Exception {
			setDigest(true, "DAILY");
			UUID waiting = apply(createStudent(), null, "Waiting", berlin("2027-01-06T10:00"));
			setDigest(false, "DAILY");
			setDigest(true, "DAILY");
			clearEmails();

			runDigestAt(berlin("2027-01-07T08:00"));
			runDigestAt(berlin("2027-01-08T08:00"));

			assertThat(digestsTo(head)).hasSize(1);
			assertThat(body(digestsTo(head).getFirst())).contains(waiting.toString());
		}

		@Test
		void changedFromWeeklyToDaily_SendsTheWaitingApplicationsAtTheNextRun() throws Exception {
			setDigest(true, "WEEKLY");
			UUID waiting = apply(createStudent(), null, "Waiting", berlin("2027-01-06T10:00"));
			setDigest(true, "DAILY");
			clearEmails();

			runDigestAt(berlin("2027-01-07T08:00"));

			assertThat(digestsTo(head)).hasSize(1);
			assertThat(body(digestsTo(head).getFirst())).contains(waiting.toString());
		}

		@Test
		void changedFromDailyToWeekly_KeepsTheWaitingApplicationsForMonday() throws Exception {
			setDigest(true, "DAILY");
			UUID waiting = apply(createStudent(), null, "Waiting", berlin("2027-01-06T10:00"));
			setDigest(true, "WEEKLY");
			clearEmails();

			runDigestAt(berlin("2027-01-07T08:00"));
			assertThat(getReceivedEmails()).isEmpty();

			runDigestAt(berlin("2027-01-11T08:00"));
			assertThat(digestsTo(head)).hasSize(1);
			assertThat(body(digestsTo(head).getFirst())).contains(waiting.toString());
		}
	}

	@Nested
	class Failures {
		@Test
		void missingTemplate_KeepsTheApplicationsForTheNextRun() throws Exception {
			setDigest(true, "DAILY");
			UUID waiting = apply(createStudent(), null, "Waiting", berlin("2027-01-06T10:00"));
			emailTemplateRepository.findByResearchGroupIdAndTemplateCaseAndLanguage(null, "APPLICATION_DIGEST", "en")
					.ifPresent(emailTemplateRepository::delete);
			clearEmails();

			runDigestAt(berlin("2027-01-07T08:00"));

			assertThat(getReceivedEmails()).isEmpty();
			assertThat(digestPendingSince(waiting)).isNotNull();

			createDigestTemplate();
			runDigestAt(berlin("2027-01-08T08:00"));

			assertThat(digestsTo(head)).hasSize(1);
			assertThat(digestPendingSince(waiting)).isNull();
		}

		@Test
		void mailServerUnavailable_KeepsTheApplicationsForTheNextRun() throws Exception {
			setDigest(true, "DAILY");
			UUID waiting = apply(createStudent(), null, "Waiting", berlin("2027-01-06T10:00"));
			clearEmails();
			doThrow(new MailSendException("Mail server connection failed"))
					.when(mailDeliveryService).sendWithoutRetry(any(), any());

			runDigestAt(berlin("2027-01-07T08:00"));

			assertThat(getReceivedEmails()).isEmpty();
			assertThat(digestPendingSince(waiting)).isNotNull();
			// Not handed to the in-memory retry either, which would send it a second time or lose it on a restart.
			assertThat(mailDeliveryService.pendingCount()).isZero();

			doCallRealMethod().when(mailDeliveryService).sendWithoutRetry(any(), any());
			runDigestAt(berlin("2027-01-08T08:00"));

			assertThat(digestsTo(head)).hasSize(1);
			assertThat(digestPendingSince(waiting)).isNull();
		}

		@Test
		void templateFailsToRender_KeepsTheApplicationsForTheNextRun() throws Exception {
			setDigest(true, "DAILY");
			UUID waiting = apply(createStudent(), null, "Waiting", berlin("2027-01-06T10:00"));
			// Stored directly, past the template validation, so that rendering fails for every member.
			jdbcTemplate.update("UPDATE email_templates SET body_html = ? WHERE template_case = 'APPLICATION_DIGEST'",
					"<p>[[${applications[5].studentName}]]</p>");
			clearEmails();

			runDigestAt(berlin("2027-01-07T08:00"));

			assertThat(getReceivedEmails()).isEmpty();
			assertThat(digestPendingSince(waiting)).isNotNull();
		}

		@Test
		void deliveryFailsForOneMemberOnly_TheOthersGetTheDigestAndNothingIsSentAgain() throws Exception {
			TestUser member = createMember();
			setDigest(true, "DAILY");
			UUID applicationId = apply(createStudent(), null, "Partly delivered", berlin("2027-01-06T10:00"));
			clearEmails();
			doAnswer(invocation -> {
				MimeMessage email = invocation.getArgument(0);
				if (recipients(email).stream().anyMatch(recipient -> recipient.contains(member.universityId() + "@"))) {
					throw new MailSendException("Recipient address rejected");
				}
				return invocation.callRealMethod();
			}).when(mailDeliveryService).sendWithoutRetry(any(), any());

			runDigestAt(berlin("2027-01-07T08:00"));

			assertThat(digestsTo(head)).hasSize(1);
			assertThat(digestsTo(member)).isEmpty();
			assertThat(digestPendingSince(applicationId)).isNull();

			// One undeliverable address must not make the others get the same applications every day.
			runDigestAt(berlin("2027-01-08T08:00"));

			assertThat(digestsTo(head)).hasSize(1);
		}

		@Test
		void listVariableOutsideTheList_RendersEmptyAndTheDigestIsSent() throws Exception {
			// The template editor inserts list variables at the cursor, and saving accepts them outside the loop.
			createDigestTemplate(researchGroupId, "<p>Outside: [[${app.studentName}]].</p>" + DIGEST_BODY);
			setDigest(true, "DAILY");
			TestUser student = createStudent();
			UUID applicationId = apply(student, null, "Misplaced", berlin("2027-01-06T10:00"));
			clearEmails();

			runDigestAt(berlin("2027-01-07T08:00"));

			assertThat(digestsTo(head)).hasSize(1);
			assertThat(body(digestsTo(head).getFirst()))
					.contains("Outside: .")
					.contains(student.universityId() + " " + student.universityId() + " | Misplaced | ");
			assertThat(digestPendingSince(applicationId)).isNull();
		}

		@Test
		void applicationSavedByARequestThatLoadedItBeforeTheRun_StaysSent() throws Exception {
			setDigest(true, "DAILY");
			UUID applicationId = apply(createStudent(), null, "Reviewed during the run", berlin("2027-01-06T10:00"));
			Application loadedBeforeTheRun = applicationRepository.findById(applicationId).orElseThrow();
			assertThat(loadedBeforeTheRun.getDigestPendingSince()).isNotNull();

			runDigestAt(berlin("2027-01-07T08:00"));
			loadedBeforeTheRun.setComment("Reviewed");
			applicationRepository.save(loadedBeforeTheRun);
			clearEmails();

			assertThat(digestPendingSince(applicationId)).isNull();
			runDigestAt(berlin("2027-01-08T08:00"));
			assertThat(getReceivedEmails()).isEmpty();
		}
	}
}
