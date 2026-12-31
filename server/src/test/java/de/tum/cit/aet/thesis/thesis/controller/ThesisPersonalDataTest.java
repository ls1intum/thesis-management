package de.tum.cit.aet.thesis.thesis.controller;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import de.tum.cit.aet.thesis.mock.BaseIntegrationTest;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.test.context.DynamicPropertyRegistry;
import org.springframework.test.context.DynamicPropertySource;
import org.springframework.test.web.servlet.request.MockMvcRequestBuilders;
import org.testcontainers.junit.jupiter.Testcontainers;
import tools.jackson.databind.JsonNode;

import java.util.List;
import java.util.UUID;

@Testcontainers
class ThesisPersonalDataTest extends BaseIntegrationTest {

	@DynamicPropertySource
	static void configureDynamicProperties(DynamicPropertyRegistry registry) {
		configureProperties(registry);
	}

	@Autowired
	private JdbcTemplate testJdbcTemplate;

	@Test
	void getThesis_ContactAndStudyDataOnlyForSupervisors() throws Exception {
		UUID thesisId = createTestThesis("Public Thesis");
		testJdbcTemplate.update("UPDATE theses SET visibility = 'PUBLIC', state = 'FINISHED' WHERE thesis_id = ?", thesisId);
		testJdbcTemplate.update("UPDATE users SET matriculation_number = '01234567', study_degree = 'MASTER' WHERE user_id IN "
				+ "(SELECT user_id FROM thesis_roles WHERE thesis_id = ? AND role = 'STUDENT')", thesisId);
		String[] personalData = {"universityId", "matriculationNumber", "email", "studyDegree", "joinedAt", "groups"};

		JsonNode forViewer = getThesisAs(thesisId, createRandomAuthentication("student"));
		for (String people : List.of("students", "supervisors", "examiners")) {
			JsonNode person = forViewer.get(people).get(0);
			assertThat(person.get("firstName").asString()).isNotEmpty();
			for (String field : personalData) {
				assertThat(person.has(field)).as("%s of %s", field, people).isFalse();
			}
		}

		JsonNode forAdmin = getThesisAs(thesisId, createRandomAdminAuthentication()).get("students").get(0);
		for (String field : personalData) {
			assertThat(forAdmin.has(field)).as(field).isTrue();
		}
	}

	private JsonNode getThesisAs(UUID thesisId, String authorization) throws Exception {
		return objectMapper.readTree(mockMvc.perform(MockMvcRequestBuilders.get("/v2/theses/{thesisId}", thesisId)
						.header("Authorization", authorization))
				.andExpect(status().isOk())
				.andReturn().getResponse().getContentAsString());
	}
}
