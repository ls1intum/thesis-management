package de.tum.cit.aet.thesis.presentation.controller;

import static org.assertj.core.api.Assertions.assertThat;
import static org.hamcrest.Matchers.*;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.content;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import de.tum.cit.aet.thesis.core.user.entity.User;
import de.tum.cit.aet.thesis.core.user.repository.UserRepository;
import de.tum.cit.aet.thesis.mock.BaseIntegrationTest;
import de.tum.cit.aet.thesis.presentation.constants.ThesisPresentationState;
import de.tum.cit.aet.thesis.presentation.constants.ThesisPresentationType;
import de.tum.cit.aet.thesis.presentation.constants.ThesisPresentationVisibility;
import de.tum.cit.aet.thesis.presentation.entity.ThesisPresentation;
import de.tum.cit.aet.thesis.presentation.repository.ThesisPresentationRepository;
import de.tum.cit.aet.thesis.thesis.entity.Thesis;
import de.tum.cit.aet.thesis.thesis.repository.ThesisRepository;
import org.junit.jupiter.api.Nested;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.http.MediaType;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.test.context.DynamicPropertyRegistry;
import org.springframework.test.context.DynamicPropertySource;
import org.springframework.test.web.servlet.request.MockMvcRequestBuilders;
import org.testcontainers.junit.jupiter.Testcontainers;
import tools.jackson.databind.JsonNode;

import java.time.Instant;
import java.time.LocalDate;
import java.time.ZoneId;
import java.time.temporal.ChronoUnit;
import java.util.List;
import java.util.UUID;

@Testcontainers
class PublishedPresentationControllerTest extends BaseIntegrationTest {

	@DynamicPropertySource
	static void configureDynamicProperties(DynamicPropertyRegistry registry) {
		configureProperties(registry);
	}

	@Autowired
	private ThesisRepository thesisRepository;

	@Autowired
	private ThesisPresentationRepository thesisPresentationRepository;

	@Autowired
	private UserRepository userRepository;

	@Autowired
	private JdbcTemplate testJdbcTemplate;

	private UUID createPublicScheduledPresentation() throws Exception {
		return createPublicScheduledPresentation(Instant.now().plus(7, ChronoUnit.DAYS));
	}

	private UUID createPublicScheduledPresentation(Instant scheduledAt) throws Exception {
		UUID thesisId = createTestThesis("Presentation Thesis");
		Thesis thesis = thesisRepository.findById(thesisId).orElseThrow();
		User creator = userRepository.findAll().getFirst();

		ThesisPresentation presentation = new ThesisPresentation();
		presentation.setThesis(thesis);
		presentation.setState(ThesisPresentationState.SCHEDULED);
		presentation.setType(ThesisPresentationType.FINAL);
		presentation.setVisibility(ThesisPresentationVisibility.PUBLIC);
		presentation.setLocation("Room 101");
		presentation.setLanguage("ENGLISH");
		presentation.setScheduledAt(scheduledAt);
		presentation.setCreatedAt(Instant.now());
		presentation.setCreatedBy(creator);

		presentation = thesisPresentationRepository.save(presentation);
		return presentation.getId();
	}

	@Nested
	class GetPublishedPresentations {
		@Test
		void getPresentations_EmptyList() throws Exception {
			String response = mockMvc.perform(MockMvcRequestBuilders.get("/v2/published-presentations")
							.header("Authorization", createRandomAdminAuthentication()))
					.andExpect(status().isOk())
					.andReturn().getResponse().getContentAsString();

			JsonNode json = objectMapper.readTree(response);
			assertThat(json.get("totalElements").asInt()).isZero();
		}

		@Test
		void getPresentations_WithPublicPresentation() throws Exception {
			createPublicScheduledPresentation();

			mockMvc.perform(MockMvcRequestBuilders.get("/v2/published-presentations")
							.header("Authorization", createRandomAdminAuthentication()))
					.andExpect(status().isOk())
					.andExpect(jsonPath("$.content", hasSize(1)));
		}

		@Test
		void presentationsOfAGroupThatTurnedThemOff_AreHiddenAndCannotBeCreatedOrChanged() throws Exception {
			UUID presentationId = createPublicScheduledPresentation();
			UUID thesisId = testJdbcTemplate.queryForObject(
					"SELECT thesis_id FROM thesis_presentations WHERE presentation_id = ?", UUID.class, presentationId);
			UUID groupId = testJdbcTemplate.queryForObject(
					"SELECT research_group_id FROM theses WHERE thesis_id = ?", UUID.class, thesisId);
			mockMvc.perform(MockMvcRequestBuilders.post("/v2/research-group-settings/{id}", groupId)
							.header("Authorization", createRandomAdminAuthentication())
							.contentType(MediaType.APPLICATION_JSON)
							.content("{\"featureSettings\": {\"presentationsEnabled\": false}}"))
					.andExpect(status().isOk());

			mockMvc.perform(MockMvcRequestBuilders.get("/v2/published-presentations")
							.header("Authorization", createRandomAdminAuthentication()))
					.andExpect(status().isOk())
					.andExpect(jsonPath("$.totalElements").value(0));
			mockMvc.perform(MockMvcRequestBuilders.get("/v2/theses/{id}", thesisId)
							.header("Authorization", createRandomAdminAuthentication()))
					.andExpect(status().isOk())
					.andExpect(jsonPath("$.presentations").doesNotExist());
			String payload = """
					{"type": "FINAL", "visibility": "PUBLIC", "location": "Room 101",
					"streamUrl": "", "language": "ENGLISH", "date": "%s"}
					""".formatted(Instant.now().plus(7, ChronoUnit.DAYS));
			// A page that was opened before must not send invitations either
			for (var request : List.of(
					MockMvcRequestBuilders.post("/v2/theses/{id}/presentations", thesisId).content(payload),
					MockMvcRequestBuilders.put("/v2/theses/{id}/presentations/{presentationId}", thesisId, presentationId).content(payload),
					MockMvcRequestBuilders.post("/v2/theses/{id}/presentations/{presentationId}/schedule", thesisId, presentationId)
							.content("{\"inviteChairMembers\": true, \"inviteThesisStudents\": true, \"optionalAttendees\": []}"))) {
				mockMvc.perform(request
								.header("Authorization", createRandomAdminAuthentication())
								.contentType(MediaType.APPLICATION_JSON))
						.andExpect(status().isBadRequest())
						.andExpect(content().string(containsString("does not use presentations")));
			}
			// The link in the invitations that were already sent keeps working
			mockMvc.perform(MockMvcRequestBuilders.get("/v2/published-presentations/{id}", presentationId))
					.andExpect(status().isOk());
		}

		@Test
		void getPresentations_FromTodayOnAndBeforeToday() throws Exception {
			Instant startOfToday = LocalDate.now().atStartOfDay(ZoneId.systemDefault()).toInstant();
			String older = createPublicScheduledPresentation(startOfToday.minus(400, ChronoUnit.DAYS)).toString();
			String yesterday = createPublicScheduledPresentation(startOfToday.minusSeconds(1)).toString();
			String today = createPublicScheduledPresentation(startOfToday).toString();
			String next = createPublicScheduledPresentation(startOfToday.plus(400, ChronoUnit.DAYS)).toString();

			mockMvc.perform(MockMvcRequestBuilders.get("/v2/published-presentations")
							.header("Authorization", createRandomAdminAuthentication()))
					.andExpect(status().isOk())
					.andExpect(jsonPath("$.content[*].presentationId", contains(today, next)));

			mockMvc.perform(MockMvcRequestBuilders.get("/v2/published-presentations")
							.header("Authorization", createRandomAdminAuthentication())
							.param("past", "true")
							.param("sortOrder", "desc"))
					.andExpect(status().isOk())
					.andExpect(jsonPath("$.content[*].presentationId", contains(yesterday, older)));
		}

		@Test
		void getPresentations_IncludeDrafts() throws Exception {
			UUID thesisId = createTestThesis("Draft Thesis");
			Thesis thesis = thesisRepository.findById(thesisId).orElseThrow();
			User creator = userRepository.findAll().getFirst();

			ThesisPresentation draft = new ThesisPresentation();
			draft.setThesis(thesis);
			draft.setState(ThesisPresentationState.DRAFTED);
			draft.setType(ThesisPresentationType.FINAL);
			draft.setVisibility(ThesisPresentationVisibility.PUBLIC);
			draft.setLocation("Room 202");
			draft.setLanguage("ENGLISH");
			draft.setScheduledAt(Instant.now().plus(14, ChronoUnit.DAYS));
			draft.setCreatedAt(Instant.now());
			draft.setCreatedBy(creator);
			thesisPresentationRepository.save(draft);

			String responseNoDrafts = mockMvc.perform(MockMvcRequestBuilders.get("/v2/published-presentations")
							.header("Authorization", createRandomAdminAuthentication())
							.param("includeDrafts", "false"))
					.andExpect(status().isOk())
					.andReturn().getResponse().getContentAsString();

			JsonNode noDraftsJson = objectMapper.readTree(responseNoDrafts);
			assertThat(noDraftsJson.get("totalElements").asInt()).isZero();

			mockMvc.perform(MockMvcRequestBuilders.get("/v2/published-presentations")
							.header("Authorization", createRandomAdminAuthentication())
							.param("includeDrafts", "true"))
					.andExpect(status().isOk())
					.andExpect(jsonPath("$.content", hasSize(1)));
		}
	}

	@Nested
	class GetSinglePresentation {
		@Test
		void getPresentation_Success() throws Exception {
			UUID presentationId = createPublicScheduledPresentation();

			mockMvc.perform(MockMvcRequestBuilders.get("/v2/published-presentations/{id}", presentationId)
							.header("Authorization", createRandomAdminAuthentication()))
					.andExpect(status().isOk())
					.andExpect(jsonPath("$.presentationId").value(presentationId.toString()));
		}

		@Test
		void getPresentation_NotFound() throws Exception {
			mockMvc.perform(MockMvcRequestBuilders.get("/v2/published-presentations/{id}", UUID.randomUUID())
							.header("Authorization", createRandomAdminAuthentication()))
					.andExpect(status().isNotFound());
		}

		@Test
		void getPresentation_PrivatePresentation_ReturnsForbidden() throws Exception {
			UUID thesisId = createTestThesis("Private Presentation Thesis");
			Thesis thesis = thesisRepository.findById(thesisId).orElseThrow();
			User creator = userRepository.findAll().getFirst();

			ThesisPresentation privatePresentation = new ThesisPresentation();
			privatePresentation.setThesis(thesis);
			privatePresentation.setState(ThesisPresentationState.SCHEDULED);
			privatePresentation.setType(ThesisPresentationType.FINAL);
			privatePresentation.setVisibility(ThesisPresentationVisibility.PRIVATE);
			privatePresentation.setLocation("Room 303");
			privatePresentation.setLanguage("ENGLISH");
			privatePresentation.setScheduledAt(Instant.now().plus(7, ChronoUnit.DAYS));
			privatePresentation.setCreatedAt(Instant.now());
			privatePresentation.setCreatedBy(creator);
			privatePresentation = thesisPresentationRepository.save(privatePresentation);

			mockMvc.perform(MockMvcRequestBuilders.get("/v2/published-presentations/{id}", privatePresentation.getId())
							.header("Authorization", createRandomAdminAuthentication()))
					.andExpect(status().isForbidden());
		}
	}
}
