package de.tum.cit.aet.thesis.core.topic;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.doCallRealMethod;
import static org.mockito.Mockito.doThrow;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import de.tum.cit.aet.thesis.core.group.controller.payload.CreateEmailTemplatePayload;
import de.tum.cit.aet.thesis.core.group.entity.EmailTemplate;
import de.tum.cit.aet.thesis.core.group.repository.EmailTemplateRepository;
import de.tum.cit.aet.thesis.core.topic.controller.payload.UpdateTopicSubscriptionsPayload;
import de.tum.cit.aet.thesis.core.topic.cron.TopicDigest;
import de.tum.cit.aet.thesis.core.topic.repository.TopicSubscriptionRepository;
import de.tum.cit.aet.thesis.core.utility.MailDeliveryService;
import de.tum.cit.aet.thesis.mock.BaseIntegrationTest;
import de.tum.cit.aet.thesis.mock.MutableClock;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.TestConfiguration;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Import;
import org.springframework.context.annotation.Primary;
import org.springframework.core.io.ClassPathResource;
import org.springframework.http.MediaType;
import org.springframework.mail.MailSendException;
import org.springframework.test.context.DynamicPropertyRegistry;
import org.springframework.test.context.DynamicPropertySource;
import org.springframework.test.context.bean.override.mockito.MockitoSpyBean;
import org.springframework.test.web.servlet.ResultActions;
import org.springframework.test.web.servlet.request.MockHttpServletRequestBuilder;
import org.springframework.test.web.servlet.request.MockMvcRequestBuilders;
import org.testcontainers.junit.jupiter.Testcontainers;
import tools.jackson.databind.JsonNode;

import jakarta.mail.Multipart;
import jakarta.mail.internet.MimeMessage;

import java.nio.charset.StandardCharsets;
import java.time.Duration;
import java.time.Instant;
import java.util.List;
import java.util.Set;
import java.util.UUID;

/** Users choose research groups and get their new topics in at most one email per day. */
@Testcontainers
@Import(TopicSubscriptionIntegrationTest.MutableClockTestConfig.class)
class TopicSubscriptionIntegrationTest extends BaseIntegrationTest {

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
	private TopicDigest topicDigest;

	@Autowired
	private EmailTemplateRepository templateRepository;

	@Autowired
	private TopicSubscriptionRepository subscriptionRepository;

	@MockitoSpyBean
	private MailDeliveryService mailDeliveryService;

	private TestUser student;
	private String studentAuth;
	private UUID groupId;
	private UUID otherGroupId;

	@BeforeEach
	void setUp() throws Exception {
		student = createRandomTestUser(List.of("student"));
		studentAuth = generateTestAuthenticationHeader(student.universityId(), List.of("student"));
		groupId = createTestResearchGroup("Compilers", createRandomTestUser(List.of("supervisor")).universityId());
		otherGroupId = createTestResearchGroup("Robotics", createRandomTestUser(List.of("supervisor")).universityId());
		insertDefaultTemplate();
		clearEmails();
	}

	@AfterEach
	void unfreezeClock() {
		clock.unfreeze();
	}

	/** The text that is really used, taken from the migration. */
	private void insertDefaultTemplate() throws Exception {
		String migration = new ClassPathResource("db/changelog/changes/65_topic_subscriptions.sql")
				.getContentAsString(StandardCharsets.UTF_8);
		String body = migration.substring(migration.indexOf("'<p") + 1, migration.indexOf("</p>',") + 4).replace("''", "'");
		jdbcTemplateUpdate("DELETE FROM email_templates WHERE template_case = 'TOPIC_DIGEST'");
		jdbcTemplateUpdate("INSERT INTO email_templates (email_template_id, template_case, subject, body_html, language) "
				+ "VALUES (?, 'TOPIC_DIGEST', 'New Thesis Topics', ?, 'en')", UUID.randomUUID(), body);
	}

	private UUID publish(String title, UUID researchGroupId, String... thesisTypes) throws Exception {
		UUID topicId = createTestTopic(title);
		jdbcTemplateUpdate("UPDATE topics SET research_group_id = ?, thesis_types = ? WHERE topic_id = ?",
				researchGroupId, thesisTypes, topicId);
		return topicId;
	}

	private ResultActions perform(MockHttpServletRequestBuilder request) throws Exception {
		return mockMvc.perform(request.header("Authorization", studentAuth).contentType(MediaType.APPLICATION_JSON));
	}

	private JsonNode read(ResultActions result) throws Exception {
		return objectMapper.readTree(result.andExpect(status().isOk()).andReturn().getResponse().getContentAsString());
	}

	private ResultActions choose(String thesisType, UUID... groupIds) throws Exception {
		return perform(MockMvcRequestBuilders.put("/v2/topic-subscriptions")
				.content(objectMapper.writeValueAsString(new UpdateTopicSubscriptionsPayload(Set.of(groupIds), thesisType))));
	}

	/** The body of the only email, or null without one. */
	private String runAfter(Duration time) throws Exception {
		clearEmails();
		clock.setInstant(Instant.now().plus(time));
		topicDigest.sendDigests();
		MimeMessage[] emails = getReceivedEmails();
		assertThat(emails.length).isLessThanOrEqualTo(1);
		if (emails.length == 0) {
			return null;
		}
		assertThat(emails[0].getAllRecipients()).hasSize(1);
		assertThat(emails[0].getSubject()).isEqualTo("New Thesis Topics");
		return ((Multipart) emails[0].getContent()).getBodyPart(0).getContent().toString();
	}

	@Test
	void subscriptions_AreChangedTogetherOrOneByOne() throws Exception {
		assertThat(read(perform(MockMvcRequestBuilders.get("/v2/topic-subscriptions"))).isEmpty()).isTrue();

		JsonNode chosen = read(choose("MASTER", otherGroupId));
		assertThat(chosen.get("thesisType").asString()).isEqualTo("MASTER");
		assertThat(chosen.get("researchGroupIds").toString()).isEqualTo("[\"" + otherGroupId + "\"]");

		JsonNode added = read(perform(MockMvcRequestBuilders.put("/v2/topic-subscriptions/{id}", groupId)));
		assertThat(added.get("thesisType").asString()).isEqualTo("MASTER");
		assertThat(added.get("researchGroupIds").toString()).isEqualTo("[\"" + groupId + "\",\"" + otherGroupId + "\"]");

		JsonNode left = read(perform(MockMvcRequestBuilders.delete("/v2/topic-subscriptions/{id}", otherGroupId)));
		assertThat(left.get("researchGroupIds").toString()).isEqualTo("[\"" + groupId + "\"]");
		assertThat(read(choose(null)).isEmpty()).isTrue();
	}

	@Test
	void subscriptions_RefuseUnknownAndArchivedGroupsAndVisitors() throws Exception {
		read(choose(null, groupId));
		choose(null, otherGroupId, UUID.randomUUID()).andExpect(status().isNotFound());
		perform(MockMvcRequestBuilders.put("/v2/topic-subscriptions/{id}", UUID.randomUUID())).andExpect(status().isNotFound());
		jdbcTemplateUpdate("UPDATE research_groups SET archived = TRUE WHERE research_group_id = ?", otherGroupId);
		perform(MockMvcRequestBuilders.put("/v2/topic-subscriptions/{id}", otherGroupId)).andExpect(status().isBadRequest());
		assertThat(read(perform(MockMvcRequestBuilders.get("/v2/topic-subscriptions"))).get("researchGroupIds").toString())
				.isEqualTo("[\"" + groupId + "\"]");
		mockMvc.perform(MockMvcRequestBuilders.get("/v2/topic-subscriptions")).andExpect(status().isUnauthorized());
	}

	@Test
	void digest_ListsNewTopicsOnceAndSortedByGroup() throws Exception {
		publish("Published before", groupId);
		read(choose(null, groupId, otherGroupId));
		UUID parser = publish("Fast <parsers>", groupId, "MASTER", "BACHELOR");
		publish("Walking robots", otherGroupId);
		publish("Topic of nobody", createTestResearchGroup("Third", createRandomTestUser(List.of("supervisor")).universityId()));

		String email = runAfter(Duration.ofDays(1));
		assertThat(email).contains("Compilers", "Robotics", "Fast &lt;parsers&gt;</a><span> (Bachelor, Master)</span>",
				"/topics/" + parser, "Walking robots</a></li>", "/settings/notifications")
				.doesNotContain("Published before", "Topic of nobody");
		assertThat(email.indexOf("Compilers")).isLessThan(email.indexOf("Robotics"));
		assertThat(runAfter(Duration.ofDays(2))).isNull();
	}

	@Test
	void digest_LeavesOutOtherTypesAndTopicsThatAreNotOpen() throws Exception {
		read(choose("MASTER", groupId));
		publish("Only bachelor", groupId, "BACHELOR");
		publish("For master", groupId, "MASTER");
		publish("For all", groupId);
		jdbcTemplateUpdate("UPDATE topics SET closed_at = NOW() WHERE topic_id = ?", publish("Closed", groupId));
		jdbcTemplateUpdate("UPDATE topics SET published_at = NULL WHERE topic_id = ?", publish("Draft", groupId));

		assertThat(runAfter(Duration.ofDays(1))).contains("For master", "For all").doesNotContain("Only bachelor", "Closed", "Draft");
	}

	@Test
	void digest_KeepsNewTopicsWhenTheSettingsChangeOrTheEmailFails() throws Exception {
		read(choose(null, groupId));
		publish("New topic", groupId);
		read(choose("MASTER", groupId, otherGroupId));

		doThrow(new MailSendException("Mail server is down")).when(mailDeliveryService).sendWithoutRetry(any(), any());
		assertThat(runAfter(Duration.ofDays(1))).isNull();
		doCallRealMethod().when(mailDeliveryService).sendWithoutRetry(any(), any());
		assertThat(runAfter(Duration.ofDays(2))).contains("New topic");
	}

	@Test
	void digest_StopsWithoutSubscriptionAndForDisabledAccounts() throws Exception {
		read(choose(null, groupId));
		publish("New topic", groupId);
		jdbcTemplateUpdate("UPDATE users SET disabled = TRUE WHERE user_id = ?", student.userId());
		assertThat(runAfter(Duration.ofDays(1))).isNull();
		jdbcTemplateUpdate("UPDATE users SET disabled = FALSE WHERE user_id = ?", student.userId());
		read(choose(null));
		assertThat(runAfter(Duration.ofDays(1))).isNull();
	}

	@Test
	void template_CanBeChangedByAdminsButNotReplacedByAGroup() throws Exception {
		EmailTemplate stored = templateRepository.findByResearchGroupAndTemplateCase(null, "TOPIC_DIGEST").orElseThrow();
		String admin = createRandomAdminAuthentication();
		String body = stored.getBodyHtml().replace("that you follow", "of your choice");

		mockMvc.perform(MockMvcRequestBuilders.put("/v2/email-templates/{id}", stored.getId())
				.header("Authorization", admin).contentType(MediaType.APPLICATION_JSON)
				.content(objectMapper.writeValueAsString(new CreateEmailTemplatePayload(
						null, "TOPIC_DIGEST", "description", "New Thesis Topics", body, "en")))).andExpect(status().isOk());
		mockMvc.perform(MockMvcRequestBuilders.post("/v2/email-templates")
				.header("Authorization", admin).contentType(MediaType.APPLICATION_JSON)
				.content(objectMapper.writeValueAsString(new CreateEmailTemplatePayload(
						groupId, "TOPIC_DIGEST", "description", "Subject", body, "en")))).andExpect(status().isBadRequest());

		read(choose(null, groupId));
		publish("New topic", groupId);
		assertThat(runAfter(Duration.ofDays(1))).contains("of your choice", "New topic");
	}

	@Test
	void deletedAccount_HasNoSubscriptions() throws Exception {
		read(choose(null, groupId));
		perform(MockMvcRequestBuilders.delete("/v2/user-deletion/me")).andExpect(status().isOk());
		assertThat(subscriptionRepository.count()).isZero();
	}
}
