package de.tum.cit.aet.thesis.core;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import de.tum.cit.aet.thesis.core.application.controller.payload.CreateApplicationPayload;
import de.tum.cit.aet.thesis.core.topic.controller.payload.ReplaceTopicPayload;
import de.tum.cit.aet.thesis.mock.BaseIntegrationTest;
import de.tum.cit.aet.thesis.thesis.controller.payload.CreateThesisPayload;
import org.hibernate.SessionFactory;
import org.hibernate.stat.Statistics;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.http.MediaType;
import org.springframework.test.context.DynamicPropertyRegistry;
import org.springframework.test.context.DynamicPropertySource;
import org.springframework.test.context.TestPropertySource;
import org.springframework.test.web.servlet.request.MockMvcRequestBuilders;
import org.testcontainers.junit.jupiter.Testcontainers;

import jakarta.persistence.EntityManagerFactory;

import java.time.Instant;
import java.util.ArrayList;
import java.util.List;
import java.util.Set;
import java.util.UUID;

/**
 * Guards against the N+1 problem: the number of database statements of a list endpoint must not grow with the number
 * of rows it returns. A list is loaded for a small and a larger number of rows, and both must take the same number of
 * statements.
 */
@Testcontainers
@TestPropertySource(properties = "spring.jpa.properties.hibernate.generate_statistics=true")
class QueryCountIntegrationTest extends BaseIntegrationTest {
	@DynamicPropertySource
	static void configureDynamicProperties(DynamicPropertyRegistry registry) {
		configureProperties(registry);
	}

	private static final int SMALL = 3;
	private static final int LARGE = 9;

	@Autowired
	private EntityManagerFactory entityManagerFactory;

	private TestUser staff;
	private UUID groupId;
	private String staffAuth;
	private final List<UUID> topicIds = new ArrayList<>();

	private long statementsOf(String url) throws Exception {
		Statistics statistics = entityManagerFactory.unwrap(SessionFactory.class).getStatistics();
		// The first call loads caches and classes; only the second is measured.
		mockMvc.perform(MockMvcRequestBuilders.get(url).header("Authorization", staffAuth)).andExpect(status().isOk());
		statistics.clear();
		mockMvc.perform(MockMvcRequestBuilders.get(url).header("Authorization", staffAuth)).andExpect(status().isOk());
		return statistics.getPrepareStatementCount();
	}

	private void addRows(int count) throws Exception {
		String admin = createRandomAdminAuthentication();
		for (int i = 0; i < count; i++) {
			TestUser student = createRandomTestUser(List.of("student"));
			mockMvc.perform(MockMvcRequestBuilders.post("/v2/theses").header("Authorization", admin)
							.contentType(MediaType.APPLICATION_JSON)
							.content(objectMapper.writeValueAsString(new CreateThesisPayload("Thesis " + UUID.randomUUID(), "MASTER", "ENGLISH",
									List.of(student.userId()), List.of(staff.userId()), List.of(staff.userId()), groupId))))
					.andExpect(status().isOk());
		}
		for (int i = 0; i < count; i++) {
			String body = mockMvc.perform(MockMvcRequestBuilders.post("/v2/topics").header("Authorization", admin)
							.contentType(MediaType.APPLICATION_JSON)
							.content(objectMapper.writeValueAsString(new ReplaceTopicPayload("Topic " + UUID.randomUUID(), Set.of("MASTER"),
									"P", "R", "G", "Ref", List.of(staff.userId()), List.of(staff.userId()), groupId, null, null, false))))
					.andExpect(status().isOk()).andReturn().getResponse().getContentAsString();
			topicIds.add(UUID.fromString(objectMapper.readTree(body).get("topicId").asString()));
		}
		for (int i = 0; i < count; i++) {
			UUID topic = topicIds.get(topicIds.size() - 1 - i);
			mockMvc.perform(MockMvcRequestBuilders.post("/v2/applications").header("Authorization", createRandomAuthentication("student"))
							.contentType(MediaType.APPLICATION_JSON)
							.content(objectMapper.writeValueAsString(new CreateApplicationPayload(topic, null, "MASTER", Instant.now(), "Motivation", null, true))))
					.andExpect(status().isOk());
		}
	}

	@Test
	void listEndpointsNeedTheSameNumberOfStatementsForFewAndForManyRows() throws Exception {
		staff = createRandomTestUser(List.of("supervisor", "advisor"));
		groupId = createTestResearchGroup("Query count group", staff.universityId());
		staffAuth = generateTestAuthenticationHeader(staff.universityId(), List.of("supervisor", "advisor"));
		createTestEmailTemplate("THESIS_CREATED");
		createTestEmailTemplate("APPLICATION_CREATED_CHAIR");
		createTestEmailTemplate("APPLICATION_CREATED_STUDENT");

		String[] urls = {
				"/v2/theses?fetchAll=true&limit=50",
				"/v2/applications?fetchAll=true&limit=50",
				"/v2/topics?limit=50&onlyOwnResearchGroup=true",
				"/v2/dashboard/tasks"
		};

		addRows(SMALL);
		long[] small = new long[urls.length];
		for (int i = 0; i < urls.length; i++) {
			small[i] = statementsOf(urls[i]);
		}

		addRows(LARGE - SMALL);
		for (int i = 0; i < urls.length; i++) {
			assertThat(statementsOf(urls[i]))
					.as("statements of %s with %d rows compared to %d rows", urls[i], LARGE, SMALL)
					.isEqualTo(small[i]);
		}
	}
}
