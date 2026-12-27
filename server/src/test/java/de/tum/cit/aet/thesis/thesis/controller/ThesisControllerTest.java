package de.tum.cit.aet.thesis.thesis.controller;

import static org.assertj.core.api.Assertions.assertThat;
import static org.hamcrest.Matchers.hasSize;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.header;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import de.tum.cit.aet.thesis.feedback.entity.AIReviewSummary;
import de.tum.cit.aet.thesis.feedback.model.ReviewType;
import de.tum.cit.aet.thesis.feedback.repository.AIReviewSummaryRepository;
import de.tum.cit.aet.thesis.feedback.service.IterationComparison;
import de.tum.cit.aet.thesis.mock.BaseIntegrationTest;
import de.tum.cit.aet.thesis.presentation.constants.ThesisPresentationType;
import de.tum.cit.aet.thesis.presentation.constants.ThesisPresentationVisibility;
import de.tum.cit.aet.thesis.presentation.controller.payload.ReplacePresentationPayload;
import de.tum.cit.aet.thesis.presentation.repository.ThesisPresentationRepository;
import de.tum.cit.aet.thesis.proposal.repository.ThesisProposalRepository;
import de.tum.cit.aet.thesis.thesis.constants.ThesisAbstractSource;
import de.tum.cit.aet.thesis.thesis.constants.ThesisCommentType;
import de.tum.cit.aet.thesis.thesis.constants.ThesisFeedbackSource;
import de.tum.cit.aet.thesis.thesis.constants.ThesisFeedbackType;
import de.tum.cit.aet.thesis.thesis.constants.ThesisState;
import de.tum.cit.aet.thesis.thesis.constants.ThesisVisibility;
import de.tum.cit.aet.thesis.thesis.controller.payload.AddThesisGradePayload;
import de.tum.cit.aet.thesis.thesis.controller.payload.CreateAssessmentPayload;
import de.tum.cit.aet.thesis.thesis.controller.payload.CreateThesisPayload;
import de.tum.cit.aet.thesis.thesis.controller.payload.PostThesisCommentPayload;
import de.tum.cit.aet.thesis.thesis.controller.payload.RequestChangesPayload;
import de.tum.cit.aet.thesis.thesis.controller.payload.UpdateThesisCreditsPayload;
import de.tum.cit.aet.thesis.thesis.controller.payload.UpdateThesisInfoPayload;
import de.tum.cit.aet.thesis.thesis.controller.payload.UpdateThesisPayload;
import de.tum.cit.aet.thesis.thesis.entity.Thesis;
import de.tum.cit.aet.thesis.thesis.repository.ThesisAssessmentRepository;
import de.tum.cit.aet.thesis.thesis.repository.ThesisCommentRepository;
import de.tum.cit.aet.thesis.thesis.repository.ThesisFeedbackRepository;
import de.tum.cit.aet.thesis.thesis.repository.ThesisFileRepository;
import de.tum.cit.aet.thesis.thesis.repository.ThesisRepository;
import org.junit.jupiter.api.Nested;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.http.MediaType;
import org.springframework.mock.web.MockMultipartFile;
import org.springframework.test.context.DynamicPropertyRegistry;
import org.springframework.test.context.DynamicPropertySource;
import org.springframework.test.web.servlet.request.MockMvcRequestBuilders;
import org.testcontainers.junit.jupiter.Testcontainers;
import tools.jackson.databind.JsonNode;

import java.time.Instant;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.UUID;

@Testcontainers
class ThesisControllerTest extends BaseIntegrationTest {

	@DynamicPropertySource
	static void configureDynamicProperties(DynamicPropertyRegistry registry) {
		configureProperties(registry);
	}

	@Autowired
	private ThesisRepository thesisRepository;

	@Autowired
	private AIReviewSummaryRepository aiReviewSummaryRepository;

	@Autowired
	private org.springframework.transaction.PlatformTransactionManager transactionManager;

	@Autowired
	private ThesisFeedbackRepository thesisFeedbackRepository;

	@Autowired
	private ThesisProposalRepository thesisProposalRepository;

	@Autowired
	private ThesisFileRepository thesisFileRepository;

	@Autowired
	private ThesisCommentRepository thesisCommentRepository;

	@Autowired
	private ThesisPresentationRepository thesisPresentationRepository;

	@Autowired
	private ThesisAssessmentRepository thesisAssessmentRepository;

	@Nested
	class ThesisBasicOperations {
		@Test
		void getTheses_Success() throws Exception {
			createTestThesis("Test Thesis");

			String response = mockMvc.perform(MockMvcRequestBuilders.get("/v2/theses")
							.header("Authorization", createRandomAdminAuthentication())
							.param("fetchAll", "true"))
					.andExpect(status().isOk())
					.andReturn().getResponse().getContentAsString();

			JsonNode json = objectMapper.readTree(response);
			assertThat(json.get("content").isArray()).isTrue();
			assertThat(json.get("content").size()).isEqualTo(1);
			assertThat(json.get("totalElements").isNumber()).isTrue();
		}

		@Test
		void getThesis_Success() throws Exception {
			UUID thesisId = createTestThesis("Test Thesis");

			String response = mockMvc.perform(MockMvcRequestBuilders.get("/v2/theses/{thesisId}", thesisId)
							.header("Authorization", createRandomAdminAuthentication()))
					.andExpect(status().isOk())
					.andReturn().getResponse().getContentAsString();

			JsonNode json = objectMapper.readTree(response);
			assertThat(json.get("thesisId").asString()).isEqualTo(thesisId.toString());
			assertThat(json.get("title").asString()).isEqualTo("Test Thesis");
			assertThat(json.get("type").asString()).isEqualTo("MASTER");
			assertThat(json.get("language").asString()).isEqualTo("ENGLISH");
			assertThat(json.get("state").asString()).isEqualTo("PROPOSAL");
			assertThat(json.get("visibility").asString()).isEqualTo("INTERNAL");
		}

		@Test
		void getThesis_returnsTheEntriesTheLatestAiReviewFoundResolved() throws Exception {
			UUID thesisId = createTestThesis("Resolved entries thesis");
			UUID resolvedId = UUID.randomUUID();
			AIReviewSummary summary = new AIReviewSummary();
			summary.setThesis(thesisRepository.findById(thesisId).orElseThrow());
			summary.setType(ReviewType.THESIS);
			summary.setSummary("Well done.");
			summary.setResolvedFeedbackIds(List.of(resolvedId));
			aiReviewSummaryRepository.save(summary);

			// Round-trips through the jsonb column and back out of the thesis DTO.
			assertThat(aiReviewSummaryRepository.findByThesisIdAndType(thesisId, ReviewType.THESIS).orElseThrow()
					.getResolvedFeedbackIds()).containsExactly(resolvedId);
			String response = mockMvc.perform(MockMvcRequestBuilders.get("/v2/theses/{thesisId}", thesisId)
							.header("Authorization", createRandomAdminAuthentication()))
					.andExpect(status().isOk())
					.andReturn().getResponse().getContentAsString();
			JsonNode summaries = objectMapper.readTree(response).get("aiReviewSummaries");
			assertThat(summaries.get(0).get("resolvedFeedbackIds").get(0).asString()).isEqualTo(resolvedId.toString());
		}

		@Test
		void getThesis_NotFound() throws Exception {
			mockMvc.perform(MockMvcRequestBuilders.get("/v2/theses/{thesisId}", UUID.randomUUID())
							.header("Authorization", createRandomAdminAuthentication()))
					.andExpect(status().isNotFound());
		}

		@Test
		void getThesis_AccessDenied_AsNonMemberStudent() throws Exception {
			UUID thesisId = createTestThesis("Test Thesis");
			String studentAuth = createRandomAuthentication("student");

			mockMvc.perform(MockMvcRequestBuilders.get("/v2/theses/{thesisId}", thesisId)
							.header("Authorization", studentAuth))
					.andExpect(status().isForbidden());
		}

		@Test
		void getTheses_FilterByState() throws Exception {
			createTestThesis("Test Thesis");

			String response = mockMvc.perform(MockMvcRequestBuilders.get("/v2/theses")
							.header("Authorization", createRandomAdminAuthentication())
							.param("fetchAll", "true")
							.param("state", "PROPOSAL"))
					.andExpect(status().isOk())
					.andReturn().getResponse().getContentAsString();

			JsonNode json = objectMapper.readTree(response);
			assertThat(json.get("content").size()).isEqualTo(1);

			String responseEmpty = mockMvc.perform(MockMvcRequestBuilders.get("/v2/theses")
							.header("Authorization", createRandomAdminAuthentication())
							.param("fetchAll", "true")
							.param("state", "WRITING"))
					.andExpect(status().isOk())
					.andReturn().getResponse().getContentAsString();

			JsonNode jsonEmpty = objectMapper.readTree(responseEmpty);
			assertThat(jsonEmpty.path("content").size()).isEqualTo(0);
		}

		@Test
		void createThesis_Success() throws Exception {
			TestUser advisor = createTestUser("supervisor", List.of("supervisor", "advisor"));
			UUID researchGroupId = createTestResearchGroup("Test Research Group", advisor.universityId());
			createTestEmailTemplate("THESIS_CREATED");

			CreateThesisPayload payload = new CreateThesisPayload(
					"Test Thesis",
					"MASTER",
					"ENGLISH",
					List.of(advisor.userId()),
					List.of(advisor.userId()),
					List.of(advisor.userId()),
					researchGroupId
			);

			String response = mockMvc.perform(MockMvcRequestBuilders.post("/v2/theses")
							.header("Authorization", createRandomAdminAuthentication())
							.contentType(MediaType.APPLICATION_JSON)
							.content(objectMapper.writeValueAsString(payload)))
					.andExpect(status().isOk())
					.andReturn().getResponse().getContentAsString();

			JsonNode json = objectMapper.readTree(response);
			assertThat(json.get("title").asString()).isEqualTo("Test Thesis");
			assertThat(json.get("type").asString()).isEqualTo("MASTER");
		}

		@Test
		void createThesis_AsStudent_Forbidden() throws Exception {
			String studentAuth = createRandomAuthentication("student");

			CreateThesisPayload payload = new CreateThesisPayload(
					"Test Thesis", "MASTER", "ENGLISH",
					List.of(UUID.randomUUID()), List.of(UUID.randomUUID()),
					List.of(UUID.randomUUID()), UUID.randomUUID()
			);

			mockMvc.perform(MockMvcRequestBuilders.post("/v2/theses")
							.header("Authorization", studentAuth)
							.contentType(MediaType.APPLICATION_JSON)
							.content(objectMapper.writeValueAsString(payload)))
					.andExpect(status().isForbidden());
		}

		@Test
		void updateThesis_Success() throws Exception {
			TestUser advisor = createRandomTestUser(List.of("supervisor", "advisor"));
			UUID researchGroupId = createTestResearchGroup("Test Research Group", advisor.universityId());
			UUID thesisId = createTestThesis("Test Thesis");

			UpdateThesisPayload payload = new UpdateThesisPayload(
					"Updated Thesis",
					"MASTER",
					"ENGLISH",
					ThesisVisibility.PUBLIC,
					Set.of("keyword1", "keyword2"),
					Instant.now(),
					Instant.now().plusSeconds(86400),
					List.of(advisor.userId()),
					List.of(advisor.userId()),
					List.of(advisor.userId()),
					List.of(),
					researchGroupId
			);

			String response = mockMvc.perform(MockMvcRequestBuilders.put("/v2/theses/{thesisId}", thesisId)
							.header("Authorization", createRandomAdminAuthentication())
							.contentType(MediaType.APPLICATION_JSON)
							.content(objectMapper.writeValueAsString(payload)))
					.andExpect(status().isOk())
					.andReturn().getResponse().getContentAsString();

			JsonNode json = objectMapper.readTree(response);
			assertThat(json.get("title").asString()).isEqualTo("Updated Thesis");
			assertThat(json.get("visibility").asString()).isEqualTo("PUBLIC");
		}

		@Test
		void updateThesis_AccessDenied_AsStudent() throws Exception {
			UUID thesisId = createTestThesis("Test Thesis");
			String studentAuth = createRandomAuthentication("student");

			UpdateThesisPayload payload = new UpdateThesisPayload(
					"Updated", "MASTER", "ENGLISH", ThesisVisibility.PUBLIC,
					Set.of(), Instant.now(), Instant.now().plusSeconds(86400),
					List.of(), List.of(), List.of(), List.of(), UUID.randomUUID()
			);

			mockMvc.perform(MockMvcRequestBuilders.put("/v2/theses/{thesisId}", thesisId)
							.header("Authorization", studentAuth)
							.contentType(MediaType.APPLICATION_JSON)
							.content(objectMapper.writeValueAsString(payload)))
					.andExpect(status().isForbidden());

			Thesis thesis = thesisRepository.findById(thesisId).orElseThrow();
			assertThat(thesis.getTitle()).isEqualTo("Test Thesis");
		}

		@Test
		void closeThesis_Success() throws Exception {
			UUID thesisId = createTestThesis("Test Thesis");
			createTestEmailTemplate("THESIS_CLOSED");

			mockMvc.perform(MockMvcRequestBuilders.delete("/v2/theses/{thesisId}", thesisId)
							.header("Authorization", createRandomAdminAuthentication()))
					.andExpect(status().isOk());

			Thesis thesis = thesisRepository.findById(thesisId).orElseThrow();
			assertThat(thesis.getState()).isEqualTo(ThesisState.DROPPED_OUT);
		}

		@Test
		void closeThesis_AccessDenied_AsStudent() throws Exception {
			UUID thesisId = createTestThesis("Test Thesis");
			String studentAuth = createRandomAuthentication("student");

			mockMvc.perform(MockMvcRequestBuilders.delete("/v2/theses/{thesisId}", thesisId)
							.header("Authorization", studentAuth))
					.andExpect(status().isForbidden());

			Thesis thesis = thesisRepository.findById(thesisId).orElseThrow();
			assertThat(thesis.getState()).isEqualTo(ThesisState.PROPOSAL);
		}
	}

	@Nested
	class ThesisInfoAndCredits {
		@Test
		void updateThesisInfo_Success() throws Exception {
			UUID thesisId = createTestThesis("Test Thesis");

			UpdateThesisInfoPayload payload = new UpdateThesisInfoPayload(
					"Test abstract text",
					"Test info text",
					"Updated Primary Title",
					Map.of("de", "German Title")
			);

			String response = mockMvc.perform(MockMvcRequestBuilders.put("/v2/theses/{thesisId}/info", thesisId)
							.header("Authorization", createRandomAdminAuthentication())
							.contentType(MediaType.APPLICATION_JSON)
							.content(objectMapper.writeValueAsString(payload)))
					.andExpect(status().isOk())
					.andReturn().getResponse().getContentAsString();

			JsonNode json = objectMapper.readTree(response);
			assertThat(json.get("abstractText").asString()).isEqualTo("Test abstract text");
			assertThat(json.get("infoText").asString()).isEqualTo("Test info text");
			assertThat(json.get("title").asString()).isEqualTo("Updated Primary Title");

			Thesis thesis = thesisRepository.findById(thesisId).orElseThrow();
			assertThat(thesis.getAbstractField()).isEqualTo("Test abstract text");
			assertThat(thesis.getInfo()).isEqualTo("Test info text");
			assertThat(thesis.getTitle()).isEqualTo("Updated Primary Title");
		}

		@Test
		void updateThesisInfo_AccessDenied_AsStudent() throws Exception {
			UUID thesisId = createTestThesis("Test Thesis");
			String studentAuth = createRandomAuthentication("student");

			UpdateThesisInfoPayload payload = new UpdateThesisInfoPayload(
					"abstract", "info", "title", Map.of()
			);

			mockMvc.perform(MockMvcRequestBuilders.put("/v2/theses/{thesisId}/info", thesisId)
							.header("Authorization", studentAuth)
							.contentType(MediaType.APPLICATION_JSON)
							.content(objectMapper.writeValueAsString(payload)))
					.andExpect(status().isForbidden());

			Thesis thesis = thesisRepository.findById(thesisId).orElseThrow();
			assertThat(thesis.getTitle()).isEqualTo("Test Thesis");
		}

		@Test
		void acceptAbstractSuggestion_Success() throws Exception {
			UUID thesisId = createTestThesis("Test Thesis");
			Thesis thesis = thesisRepository.findById(thesisId).orElseThrow();
			thesis.setAbstractSuggestion("<p>Suggested abstract from the PDF.</p>");
			thesisRepository.save(thesis);

			String response = mockMvc.perform(MockMvcRequestBuilders
							.post("/v2/theses/{thesisId}/abstract-suggestion/accept", thesisId)
							.header("Authorization", createRandomAdminAuthentication()))
					.andExpect(status().isOk())
					.andReturn().getResponse().getContentAsString();

			JsonNode json = objectMapper.readTree(response);
			assertThat(json.get("abstractText").asString()).isEqualTo("<p>Suggested abstract from the PDF.</p>");

			Thesis updated = thesisRepository.findById(thesisId).orElseThrow();
			assertThat(updated.getAbstractField()).isEqualTo("<p>Suggested abstract from the PDF.</p>");
			assertThat(updated.getAbstractSuggestion()).isNull();
			assertThat(updated.getAbstractSource()).isEqualTo(ThesisAbstractSource.EXTRACTED);
		}

		@Test
		void dismissAbstractSuggestion_Success() throws Exception {
			UUID thesisId = createTestThesis("Test Thesis");
			Thesis thesis = thesisRepository.findById(thesisId).orElseThrow();
			thesis.setAbstractField("<p>Existing abstract.</p>");
			thesis.setAbstractSuggestion("<p>Suggested abstract from the PDF.</p>");
			thesisRepository.save(thesis);

			mockMvc.perform(MockMvcRequestBuilders
							.post("/v2/theses/{thesisId}/abstract-suggestion/dismiss", thesisId)
							.header("Authorization", createRandomAdminAuthentication()))
					.andExpect(status().isOk());

			Thesis updated = thesisRepository.findById(thesisId).orElseThrow();
			assertThat(updated.getAbstractSuggestion()).isNull();
			assertThat(updated.getAbstractField()).isEqualTo("<p>Existing abstract.</p>");
			assertThat(updated.getAbstractSource()).isEqualTo(ThesisAbstractSource.MANUAL);
		}

		@Test
		void acceptAbstractSuggestion_AccessDenied_AsUnrelatedStudent() throws Exception {
			UUID thesisId = createTestThesis("Test Thesis");
			Thesis thesis = thesisRepository.findById(thesisId).orElseThrow();
			thesis.setAbstractSuggestion("<p>Suggested abstract from the PDF.</p>");
			thesisRepository.save(thesis);

			mockMvc.perform(MockMvcRequestBuilders
							.post("/v2/theses/{thesisId}/abstract-suggestion/accept", thesisId)
							.header("Authorization", createRandomAuthentication("student")))
					.andExpect(status().isForbidden());

			Thesis updated = thesisRepository.findById(thesisId).orElseThrow();
			assertThat(updated.getAbstractSuggestion()).isEqualTo("<p>Suggested abstract from the PDF.</p>");
		}

		@Test
		void updateThesisCredits_Success() throws Exception {
			UUID thesisId = createTestThesis("Test Thesis");

			Thesis thesisBefore = thesisRepository.findById(thesisId).orElseThrow();
			UUID studentId = thesisBefore.getRoles().getFirst().getUser().getId();

			UpdateThesisCreditsPayload payload = new UpdateThesisCreditsPayload(
					Map.of(studentId, 30)
			);

			mockMvc.perform(MockMvcRequestBuilders.put("/v2/theses/{thesisId}/credits", thesisId)
							.header("Authorization", createRandomAdminAuthentication())
							.contentType(MediaType.APPLICATION_JSON)
							.content(objectMapper.writeValueAsString(payload)))
					.andExpect(status().isOk());

			Thesis thesis = thesisRepository.findById(thesisId).orElseThrow();
			assertThat(thesis.getMetadata().credits()).containsEntry(studentId, 30);
		}

		@Test
		void updateThesisCredits_AccessDenied_AsStudent() throws Exception {
			UUID thesisId = createTestThesis("Test Thesis");
			String studentAuth = createRandomAuthentication("student");

			UpdateThesisCreditsPayload payload = new UpdateThesisCreditsPayload(Map.of());

			mockMvc.perform(MockMvcRequestBuilders.put("/v2/theses/{thesisId}/credits", thesisId)
							.header("Authorization", studentAuth)
							.contentType(MediaType.APPLICATION_JSON)
							.content(objectMapper.writeValueAsString(payload)))
					.andExpect(status().isForbidden());

			Thesis thesis = thesisRepository.findById(thesisId).orElseThrow();
			assertThat(thesis.getMetadata().credits()).isEmpty();
		}
	}

	@Nested
	class ThesisFeedbackOperations {
		@Test
		void requestChanges_Success() throws Exception {
			UUID thesisId = createTestThesis("Test Thesis");

			RequestChangesPayload payload = new RequestChangesPayload(
					ThesisFeedbackType.THESIS,
					List.of(
							new RequestChangesPayload.RequestedChange("Please fix section 1", false, null, null, null),
							new RequestChangesPayload.RequestedChange("Update references", false, null, null, null)
					)
			);

			String response = mockMvc.perform(MockMvcRequestBuilders.post("/v2/theses/{thesisId}/feedback", thesisId)
							.header("Authorization", createRandomAdminAuthentication())
							.contentType(MediaType.APPLICATION_JSON)
							.content(objectMapper.writeValueAsString(payload)))
					.andExpect(status().isOk())
					.andReturn().getResponse().getContentAsString();

			JsonNode json = objectMapper.readTree(response);
			assertThat(json.get("feedback").size()).isEqualTo(2);

			assertThat(thesisFeedbackRepository.count()).isEqualTo(2);
		}

		@Test
		void requestChanges_persistsPerEntrySource() throws Exception {
			UUID thesisId = createTestThesis("Mixed feedback thesis");

			// A single batch mixing a manually typed row (no source -> HUMAN) with an AI draft the
			// instructor reviewed (AI_REVIEWED_BY_HUMAN). Each row must keep its own provenance.
			RequestChangesPayload payload = new RequestChangesPayload(
					ThesisFeedbackType.THESIS,
					List.of(
							new RequestChangesPayload.RequestedChange(
									"Manually typed feedback", false, null, null, null),
							new RequestChangesPayload.RequestedChange(
									"AI-drafted feedback", false, null, null,
									ThesisFeedbackSource.AI_REVIEWED_BY_HUMAN)
					)
			);

			mockMvc.perform(MockMvcRequestBuilders.post("/v2/theses/{thesisId}/feedback", thesisId)
							.header("Authorization", createRandomAdminAuthentication())
							.contentType(MediaType.APPLICATION_JSON)
							.content(objectMapper.writeValueAsString(payload)))
					.andExpect(status().isOk());

			assertThat(thesisFeedbackRepository.findAll())
					.extracting(f -> f.getFeedback(), f -> f.getGenerationSource())
					.containsExactlyInAnyOrder(
							org.assertj.core.groups.Tuple.tuple(
									"Manually typed feedback", ThesisFeedbackSource.HUMAN),
							org.assertj.core.groups.Tuple.tuple(
									"AI-drafted feedback", ThesisFeedbackSource.AI_REVIEWED_BY_HUMAN));
		}

		@Test
		void requestChanges_persistsAFollowUpLinkedToAnEarlierEntryOfTheSameThesis() throws Exception {
			UUID thesisId = createTestThesis("Follow-up thesis");
			String adminAuth = createRandomAdminAuthentication();
			mockMvc.perform(MockMvcRequestBuilders.post("/v2/theses/{thesisId}/feedback", thesisId)
							.header("Authorization", adminAuth)
							.contentType(MediaType.APPLICATION_JSON)
							.content(objectMapper.writeValueAsString(new RequestChangesPayload(ThesisFeedbackType.THESIS,
									List.of(new RequestChangesPayload.RequestedChange("Original", true, null, null, null))))))
					.andExpect(status().isOk());
			UUID originalId = thesisFeedbackRepository.findAll().getFirst().getId();

			String response = mockMvc.perform(MockMvcRequestBuilders.post("/v2/theses/{thesisId}/feedback", thesisId)
							.header("Authorization", adminAuth)
							.contentType(MediaType.APPLICATION_JSON)
							.content(objectMapper.writeValueAsString(new RequestChangesPayload(ThesisFeedbackType.THESIS,
									List.of(new RequestChangesPayload.RequestedChange("Follow-up", false, null, null,
											ThesisFeedbackSource.AI_REVIEWED_BY_HUMAN, originalId, true))))))
					.andExpect(status().isOk())
					.andReturn().getResponse().getContentAsString();

			JsonNode followUp = null;
			for (JsonNode entry : objectMapper.readTree(response).get("feedback")) {
				if ("Follow-up".equals(entry.get("feedback").asString())) {
					followUp = entry;
				}
			}
			assertThat(followUp).isNotNull();
			assertThat(followUp.get("followsUpId").asString()).isEqualTo(originalId.toString());
			assertThat(followUp.get("deferredToSupervisor").asBoolean()).isTrue();
		}

		@Test
		void requestChanges_rejectsASecondFollowUpToTheSameEntry() throws Exception {
			UUID thesisId = createTestThesis("Single successor thesis");
			String adminAuth = createRandomAdminAuthentication();
			postFeedback(thesisId, adminAuth, new RequestChangesPayload.RequestedChange("Original", true, null, null, null))
					.andExpect(status().isOk());
			UUID originalId = thesisFeedbackRepository.findAll().getFirst().getId();
			postFeedback(thesisId, adminAuth, new RequestChangesPayload.RequestedChange("First follow-up", true, null, null,
					null, originalId, false)).andExpect(status().isOk());

			// A stale preview saved after another review already followed up the same entry.
			postFeedback(thesisId, adminAuth, new RequestChangesPayload.RequestedChange("Stale follow-up", false, null,
					null, null, originalId, false)).andExpect(status().isConflict());

			assertThat(thesisFeedbackRepository.findAll()).extracting(f -> f.getFeedback())
					.containsExactlyInAnyOrder("Original", "First follow-up");
			// The defect keeps a single comparison root, and its recurrence count survives.
			assertThat(IterationComparison.selectEntries(thesisFeedbackRepository.findAll())).singleElement()
					.satisfies(head -> {
						assertThat(head.text()).isEqualTo("First follow-up");
						assertThat(head.followUpDepth()).isEqualTo(1);
					});

			// A save racing past the application check is stopped by the database itself.
			postFeedback(thesisId, adminAuth, new RequestChangesPayload.RequestedChange("Unrelated", false, null, null, null))
					.andExpect(status().isOk());
			var unrelated = thesisFeedbackRepository.findAll().stream()
					.filter(f -> f.getFeedback().equals("Unrelated")).findFirst().orElseThrow();
			unrelated.setFollowsUpId(originalId);
			org.assertj.core.api.Assertions.assertThatThrownBy(() -> thesisFeedbackRepository.saveAndFlush(unrelated))
					.isInstanceOf(org.springframework.dao.DataIntegrityViolationException.class);
		}

		@Test
		void requestChanges_rejectsAFollowUpToAnOpenEntryBeforeWritingAnything() throws Exception {
			UUID thesisId = createTestThesis("Open parent thesis");
			String adminAuth = createRandomAdminAuthentication();
			postFeedback(thesisId, adminAuth, new RequestChangesPayload.RequestedChange("Still open", false, null, null, null))
					.andExpect(status().isOk());
			UUID openId = thesisFeedbackRepository.findAll().getFirst().getId();

			// The student re-opened the entry while the preview was open. Saved unlinked it would be a
			// second root for the defect, so the batch is refused as a whole.
			mockMvc.perform(MockMvcRequestBuilders.post("/v2/theses/{thesisId}/feedback", thesisId)
							.header("Authorization", adminAuth)
							.contentType(MediaType.APPLICATION_JSON)
							.content(objectMapper.writeValueAsString(new RequestChangesPayload(ThesisFeedbackType.THESIS,
									List.of(new RequestChangesPayload.RequestedChange("Manual note", false, null, null, null),
											new RequestChangesPayload.RequestedChange("Follow-up", false, null, null, null,
													openId, false))))))
					.andExpect(status().isConflict());

			assertThat(thesisFeedbackRepository.findAll()).extracting(f -> f.getFeedback()).containsExactly("Still open");
		}

		@Test
		void completedParentCheck_seesAReopeningCommittedElsewhereWhileTheEntityIsLoaded() throws Exception {
			UUID thesisId = createTestThesis("Reopened during review thesis");
			postFeedback(thesisId, createRandomAdminAuthentication(),
					new RequestChangesPayload.RequestedChange("Original", true, null, null, null))
					.andExpect(status().isOk());
			UUID parentId = thesisFeedbackRepository.findAll().getFirst().getId();

			new org.springframework.transaction.support.TransactionTemplate(transactionManager).executeWithoutResult(tx -> {
				// The review's persistence context: the entry is loaded, completed, before the model runs.
				var loaded = thesisFeedbackRepository.findById(parentId).orElseThrow();
				assertThat(loaded.getCompletedAt()).isNotNull();

				// Meanwhile the student re-opens it, committed from another persistence context.
				java.util.concurrent.CompletableFuture.runAsync(() -> {
					var reopened = thesisFeedbackRepository.findById(parentId).orElseThrow();
					reopened.setCompletedAt(null);
					thesisFeedbackRepository.save(reopened);
				}).join();

				// An entity lookup hands back the stale managed instance...
				assertThat(thesisFeedbackRepository.findAllById(List.of(parentId)).getFirst().getCompletedAt()).isNotNull();
				// ...while the predicate query the save path uses sees the re-opening.
				assertThat(thesisFeedbackRepository.findCompletedIds(List.of(parentId))).isEmpty();
			});
		}

		private org.springframework.test.web.servlet.ResultActions postFeedback(UUID thesisId, String auth,
				RequestChangesPayload.RequestedChange change) throws Exception {
			return mockMvc.perform(MockMvcRequestBuilders.post("/v2/theses/{thesisId}/feedback", thesisId)
					.header("Authorization", auth)
					.contentType(MediaType.APPLICATION_JSON)
					.content(objectMapper.writeValueAsString(new RequestChangesPayload(ThesisFeedbackType.THESIS,
							List.of(change)))));
		}

		@Test
		void requestChanges_rejectsAReviewedVersionOfAnotherThesis() throws Exception {
			UUID thesisId = createTestThesis("Version thesis");

			mockMvc.perform(MockMvcRequestBuilders.post("/v2/theses/{thesisId}/feedback", thesisId)
							.header("Authorization", createRandomAdminAuthentication())
							.contentType(MediaType.APPLICATION_JSON)
							.content(objectMapper.writeValueAsString(new RequestChangesPayload(ThesisFeedbackType.THESIS,
									List.of(new RequestChangesPayload.RequestedChange("AI draft", false, null, null,
											ThesisFeedbackSource.AI_REVIEWED_BY_HUMAN, null, null, UUID.randomUUID()))))))
					.andExpect(status().isBadRequest());

			assertThat(thesisFeedbackRepository.count()).isZero();
		}

		@Test
		void deleteFeedback_unlinksFollowUpsInTheResponse() throws Exception {
			UUID thesisId = createTestThesis("Delete parent thesis");
			String adminAuth = createRandomAdminAuthentication();
			mockMvc.perform(MockMvcRequestBuilders.post("/v2/theses/{thesisId}/feedback", thesisId)
							.header("Authorization", adminAuth)
							.contentType(MediaType.APPLICATION_JSON)
							.content(objectMapper.writeValueAsString(new RequestChangesPayload(ThesisFeedbackType.THESIS,
									List.of(new RequestChangesPayload.RequestedChange("Original", true, null, null, null))))))
					.andExpect(status().isOk());
			UUID originalId = thesisFeedbackRepository.findAll().getFirst().getId();
			mockMvc.perform(MockMvcRequestBuilders.post("/v2/theses/{thesisId}/feedback", thesisId)
							.header("Authorization", adminAuth)
							.contentType(MediaType.APPLICATION_JSON)
							.content(objectMapper.writeValueAsString(new RequestChangesPayload(ThesisFeedbackType.THESIS,
									List.of(new RequestChangesPayload.RequestedChange("Follow-up", false, null, null, null,
											originalId, false))))))
					.andExpect(status().isOk());

			String response = mockMvc.perform(MockMvcRequestBuilders
							.delete("/v2/theses/{thesisId}/feedback/{feedbackId}", thesisId, originalId)
							.header("Authorization", adminAuth))
					.andExpect(status().isOk())
					.andReturn().getResponse().getContentAsString();

			JsonNode remaining = objectMapper.readTree(response).get("feedback");
			assertThat(remaining.size()).isEqualTo(1);
			assertThat(remaining.get(0).has("followsUpId")).isFalse();
		}

		@Test
		void requestChanges_rejectsAFollowUpOfAnotherThesisOrType() throws Exception {
			UUID otherThesisId = createTestThesis("Other thesis");
			UUID thesisId = createTestThesis("Follow-up thesis");
			String adminAuth = createRandomAdminAuthentication();
			mockMvc.perform(MockMvcRequestBuilders.post("/v2/theses/{thesisId}/feedback", otherThesisId)
							.header("Authorization", adminAuth)
							.contentType(MediaType.APPLICATION_JSON)
							.content(objectMapper.writeValueAsString(new RequestChangesPayload(ThesisFeedbackType.THESIS,
									List.of(new RequestChangesPayload.RequestedChange("Foreign", false, null, null, null))))))
					.andExpect(status().isOk());
			UUID foreignId = thesisFeedbackRepository.findAll().getFirst().getId();

			mockMvc.perform(MockMvcRequestBuilders.post("/v2/theses/{thesisId}/feedback", thesisId)
							.header("Authorization", adminAuth)
							.contentType(MediaType.APPLICATION_JSON)
							.content(objectMapper.writeValueAsString(new RequestChangesPayload(ThesisFeedbackType.THESIS,
									List.of(new RequestChangesPayload.RequestedChange("Follow-up", false, null, null, null,
											foreignId, false))))))
					.andExpect(status().isBadRequest());

			assertThat(thesisFeedbackRepository.count()).isEqualTo(1);
		}

		@Test
		void completeFeedback_Success() throws Exception {
			UUID thesisId = createTestThesis("Test Thesis");
			String adminAuth = createRandomAdminAuthentication();

			RequestChangesPayload payload = new RequestChangesPayload(
					ThesisFeedbackType.THESIS,
					List.of(new RequestChangesPayload.RequestedChange("Fix this", false, null, null, null))
			);

			String feedbackResponse = mockMvc.perform(MockMvcRequestBuilders.post("/v2/theses/{thesisId}/feedback", thesisId)
							.header("Authorization", adminAuth)
							.contentType(MediaType.APPLICATION_JSON)
							.content(objectMapper.writeValueAsString(payload)))
					.andExpect(status().isOk())
					.andReturn().getResponse().getContentAsString();

			UUID feedbackId = UUID.fromString(objectMapper.readTree(feedbackResponse)
					.get("feedback").get(0).get("feedbackId").asString());

			mockMvc.perform(MockMvcRequestBuilders.put("/v2/theses/{thesisId}/feedback/{feedbackId}/complete", thesisId, feedbackId)
							.header("Authorization", adminAuth))
					.andExpect(status().isOk());

			var feedback = thesisFeedbackRepository.findById(feedbackId).orElseThrow();
			assertThat(feedback.getCompletedAt()).isNotNull();
		}

		@Test
		void incompleteFeedback_Success() throws Exception {
			UUID thesisId = createTestThesis("Test Thesis");
			String adminAuth = createRandomAdminAuthentication();

			RequestChangesPayload payload = new RequestChangesPayload(
					ThesisFeedbackType.THESIS,
					List.of(new RequestChangesPayload.RequestedChange("Fix this", true, null, null, null))
			);

			String feedbackResponse = mockMvc.perform(MockMvcRequestBuilders.post("/v2/theses/{thesisId}/feedback", thesisId)
							.header("Authorization", adminAuth)
							.contentType(MediaType.APPLICATION_JSON)
							.content(objectMapper.writeValueAsString(payload)))
					.andExpect(status().isOk())
					.andReturn().getResponse().getContentAsString();

			UUID feedbackId = UUID.fromString(objectMapper.readTree(feedbackResponse)
					.get("feedback").get(0).get("feedbackId").asString());

			mockMvc.perform(MockMvcRequestBuilders.put("/v2/theses/{thesisId}/feedback/{feedbackId}/incomplete", thesisId, feedbackId)
							.header("Authorization", adminAuth))
					.andExpect(status().isOk());

			var feedback = thesisFeedbackRepository.findById(feedbackId).orElseThrow();
			assertThat(feedback.getCompletedAt()).isNull();
		}

		@Test
		void deleteFeedback_Success() throws Exception {
			UUID thesisId = createTestThesis("Test Thesis");
			String adminAuth = createRandomAdminAuthentication();

			RequestChangesPayload payload = new RequestChangesPayload(
					ThesisFeedbackType.THESIS,
					List.of(new RequestChangesPayload.RequestedChange("Fix this", false, null, null, null))
			);

			String feedbackResponse = mockMvc.perform(MockMvcRequestBuilders.post("/v2/theses/{thesisId}/feedback", thesisId)
							.header("Authorization", adminAuth)
							.contentType(MediaType.APPLICATION_JSON)
							.content(objectMapper.writeValueAsString(payload)))
					.andExpect(status().isOk())
					.andReturn().getResponse().getContentAsString();

			UUID feedbackId = UUID.fromString(objectMapper.readTree(feedbackResponse)
					.get("feedback").get(0).get("feedbackId").asString());

			mockMvc.perform(MockMvcRequestBuilders.delete("/v2/theses/{thesisId}/feedback/{feedbackId}", thesisId, feedbackId)
							.header("Authorization", adminAuth))
					.andExpect(status().isOk());

			assertThat(thesisFeedbackRepository.findById(feedbackId)).isEmpty();
		}

		@Test
		void deleteFeedback_AccessDenied_AsStudent() throws Exception {
			UUID thesisId = createTestThesis("Test Thesis");

			RequestChangesPayload payload = new RequestChangesPayload(
					ThesisFeedbackType.THESIS,
					List.of(new RequestChangesPayload.RequestedChange("Fix this", false, null, null, null))
			);

			String feedbackResponse = mockMvc.perform(MockMvcRequestBuilders.post("/v2/theses/{thesisId}/feedback", thesisId)
							.header("Authorization", createRandomAdminAuthentication())
							.contentType(MediaType.APPLICATION_JSON)
							.content(objectMapper.writeValueAsString(payload)))
					.andExpect(status().isOk())
					.andReturn().getResponse().getContentAsString();

			UUID feedbackId = UUID.fromString(objectMapper.readTree(feedbackResponse)
					.get("feedback").get(0).get("feedbackId").asString());

			String studentAuth = createRandomAuthentication("student");
			mockMvc.perform(MockMvcRequestBuilders.delete("/v2/theses/{thesisId}/feedback/{feedbackId}", thesisId, feedbackId)
							.header("Authorization", studentAuth))
					.andExpect(status().isForbidden());

			assertThat(thesisFeedbackRepository.findById(feedbackId)).isPresent();
		}
	}

	@Nested
	class ThesisProposalOperations {
		@Test
		void uploadProposal_Success() throws Exception {
			UUID thesisId = createTestThesis("Test Thesis");
			MockMultipartFile proposalFile = new MockMultipartFile(
					"proposal", "test.pdf", MediaType.APPLICATION_PDF_VALUE, "test content".getBytes()
			);
			createTestEmailTemplate("THESIS_PROPOSAL_UPLOADED");

			mockMvc.perform(MockMvcRequestBuilders.multipart("/v2/theses/{thesisId}/proposal", thesisId)
							.file(proposalFile)
							.header("Authorization", createRandomAdminAuthentication()))
					.andExpect(status().isOk());

			assertThat(thesisProposalRepository.count()).isEqualTo(1);
		}

		@Test
		void acceptProposal_Success() throws Exception {
			String authorization = createRandomAdminAuthentication();
			UUID thesisId = createTestThesis("Test Thesis");
			createTestEmailTemplate("THESIS_PROPOSAL_UPLOADED");
			createTestEmailTemplate("THESIS_PROPOSAL_ACCEPTED");

			MockMultipartFile proposalFile = new MockMultipartFile(
					"proposal", "test.pdf", MediaType.APPLICATION_PDF_VALUE, "test content".getBytes()
			);

			mockMvc.perform(MockMvcRequestBuilders.multipart("/v2/theses/{thesisId}/proposal", thesisId)
							.file(proposalFile)
							.header("Authorization", authorization))
					.andExpect(status().isOk());

			mockMvc.perform(MockMvcRequestBuilders.put("/v2/theses/{thesisId}/proposal/accept", thesisId)
							.header("Authorization", authorization))
					.andExpect(status().isOk());

			Thesis thesis = thesisRepository.findById(thesisId).orElseThrow();
			assertThat(thesis.getState()).isEqualTo(ThesisState.WRITING);
		}

		@Test
		void revertThesisState_Success() throws Exception {
			String authorization = createRandomAdminAuthentication();
			UUID thesisId = createTestThesis("Test Thesis");
			createTestEmailTemplate("THESIS_PROPOSAL_UPLOADED");
			createTestEmailTemplate("THESIS_PROPOSAL_ACCEPTED");

			MockMultipartFile proposalFile = new MockMultipartFile(
					"proposal", "test.pdf", MediaType.APPLICATION_PDF_VALUE, "test content".getBytes()
			);

			mockMvc.perform(MockMvcRequestBuilders.multipart("/v2/theses/{thesisId}/proposal", thesisId)
							.file(proposalFile)
							.header("Authorization", authorization))
					.andExpect(status().isOk());

			mockMvc.perform(MockMvcRequestBuilders.put("/v2/theses/{thesisId}/proposal/accept", thesisId)
							.header("Authorization", authorization))
					.andExpect(status().isOk());

			assertThat(thesisRepository.findById(thesisId).orElseThrow().getState())
					.isEqualTo(ThesisState.WRITING);

			mockMvc.perform(MockMvcRequestBuilders.post("/v2/theses/{thesisId}/revert-state", thesisId)
							.header("Authorization", authorization))
					.andExpect(status().isOk());

			Thesis thesis = thesisRepository.findById(thesisId).orElseThrow();
			assertThat(thesis.getState()).isEqualTo(ThesisState.PROPOSAL);
			assertThat(thesis.getStates()).hasSize(1);
		}

		@Test
		void revertThesisState_OnlyInitialState_BadRequest() throws Exception {
			String authorization = createRandomAdminAuthentication();
			UUID thesisId = createTestThesis("Test Thesis");

			mockMvc.perform(MockMvcRequestBuilders.post("/v2/theses/{thesisId}/revert-state", thesisId)
							.header("Authorization", authorization))
					.andExpect(status().isBadRequest());
		}

		@Test
		void revertThesisState_AccessDenied_AsStudent() throws Exception {
			UUID thesisId = createTestThesis("Test Thesis");

			mockMvc.perform(MockMvcRequestBuilders.post("/v2/theses/{thesisId}/revert-state", thesisId)
							.header("Authorization", createRandomAuthentication("student")))
					.andExpect(status().isForbidden());
		}

		@Test
		void getProposalFile_Success() throws Exception {
			UUID thesisId = createTestThesis("Test Thesis");
			createTestEmailTemplate("THESIS_PROPOSAL_UPLOADED");

			byte[] fileContent = "proposal pdf content".getBytes();
			MockMultipartFile proposalFile = new MockMultipartFile(
					"proposal", "test.pdf", MediaType.APPLICATION_PDF_VALUE, fileContent
			);

			String response = mockMvc.perform(MockMvcRequestBuilders.multipart("/v2/theses/{thesisId}/proposal", thesisId)
							.file(proposalFile)
							.header("Authorization", createRandomAdminAuthentication()))
					.andExpect(status().isOk())
					.andReturn().getResponse().getContentAsString();

			UUID proposalId = UUID.fromString(objectMapper.readTree(response)
					.get("proposals").get(0).get("proposalId").asString());

			mockMvc.perform(MockMvcRequestBuilders.get("/v2/theses/{thesisId}/proposal/{proposalId}", thesisId, proposalId)
							.header("Authorization", createRandomAdminAuthentication()))
					.andExpect(status().isOk());
		}

		@Test
		void deleteProposal_Success() throws Exception {
			UUID thesisId = createTestThesis("Test Thesis");
			createTestEmailTemplate("THESIS_PROPOSAL_UPLOADED");

			MockMultipartFile proposalFile = new MockMultipartFile(
					"proposal", "test.pdf", MediaType.APPLICATION_PDF_VALUE, "content".getBytes()
			);

			String response = mockMvc.perform(MockMvcRequestBuilders.multipart("/v2/theses/{thesisId}/proposal", thesisId)
							.file(proposalFile)
							.header("Authorization", createRandomAdminAuthentication()))
					.andExpect(status().isOk())
					.andReturn().getResponse().getContentAsString();

			UUID proposalId = UUID.fromString(objectMapper.readTree(response)
					.get("proposals").get(0).get("proposalId").asString());

			mockMvc.perform(MockMvcRequestBuilders.delete("/v2/theses/{thesisId}/proposal/{proposalId}", thesisId, proposalId)
							.header("Authorization", createRandomAdminAuthentication()))
					.andExpect(status().isOk());

			assertThat(thesisProposalRepository.findById(proposalId)).isEmpty();
		}

		@Test
		void deleteProposal_AccessDenied_AsStudent() throws Exception {
			UUID thesisId = createTestThesis("Test Thesis");
			createTestEmailTemplate("THESIS_PROPOSAL_UPLOADED");

			MockMultipartFile proposalFile = new MockMultipartFile(
					"proposal", "test.pdf", MediaType.APPLICATION_PDF_VALUE, "content".getBytes()
			);

			String response = mockMvc.perform(MockMvcRequestBuilders.multipart("/v2/theses/{thesisId}/proposal", thesisId)
							.file(proposalFile)
							.header("Authorization", createRandomAdminAuthentication()))
					.andExpect(status().isOk())
					.andReturn().getResponse().getContentAsString();

			UUID proposalId = UUID.fromString(objectMapper.readTree(response)
					.get("proposals").get(0).get("proposalId").asString());

			String studentAuth = createRandomAuthentication("student");
			mockMvc.perform(MockMvcRequestBuilders.delete("/v2/theses/{thesisId}/proposal/{proposalId}", thesisId, proposalId)
							.header("Authorization", studentAuth))
					.andExpect(status().isForbidden());

			assertThat(thesisProposalRepository.findById(proposalId)).isPresent();
		}
	}

	@Nested
	class ThesisFileOperations {
		@Test
		void uploadThesisFile_Success() throws Exception {
			UUID thesisId = createTestThesis("Test Thesis");

			MockMultipartFile file = new MockMultipartFile(
					"file", "thesis.pdf", MediaType.APPLICATION_PDF_VALUE, "thesis content".getBytes()
			);
			MockMultipartFile type = new MockMultipartFile(
					"type", "", MediaType.TEXT_PLAIN_VALUE, "THESIS".getBytes()
			);

			mockMvc.perform(MockMvcRequestBuilders.multipart("/v2/theses/{thesisId}/files", thesisId)
							.file(file)
							.file(type)
							.header("Authorization", createRandomAdminAuthentication()))
					.andExpect(status().isOk())
					// The page shows this list, so the new file must be in it once
					.andExpect(jsonPath("$.files", hasSize(1)));

			assertThat(thesisFileRepository.count()).isEqualTo(1);
		}

		@Test
		void uploadThesisFile_ZipPresentationSource_Success() throws Exception {
			UUID thesisId = createTestThesis("Test Thesis");

			MockMultipartFile file = new MockMultipartFile(
					"file", "slides.zip", "application/zip", "zip content".getBytes()
			);
			MockMultipartFile type = new MockMultipartFile(
					"type", "", MediaType.TEXT_PLAIN_VALUE, "PRESENTATION_SOURCE".getBytes()
			);

			mockMvc.perform(MockMvcRequestBuilders.multipart("/v2/theses/{thesisId}/files", thesisId)
							.file(file)
							.file(type)
							.header("Authorization", createRandomAdminAuthentication()))
					.andExpect(status().isOk());

			assertThat(thesisFileRepository.findAll())
					.singleElement()
					.satisfies(stored -> {
						assertThat(stored.getType()).isEqualTo("PRESENTATION_SOURCE");
						assertThat(stored.getUploadName()).isEqualTo("slides.zip");
						assertThat(stored.getFilename()).endsWith(".zip");
					});
		}

		@Test
		void getThesisFile_Success() throws Exception {
			UUID thesisId = createTestThesis("Test Thesis");

			MockMultipartFile file = new MockMultipartFile(
					"file", "thesis.pdf", MediaType.APPLICATION_PDF_VALUE, "thesis content".getBytes()
			);
			MockMultipartFile type = new MockMultipartFile(
					"type", "", MediaType.TEXT_PLAIN_VALUE, "THESIS".getBytes()
			);

			String response = mockMvc.perform(MockMvcRequestBuilders.multipart("/v2/theses/{thesisId}/files", thesisId)
							.file(file)
							.file(type)
							.header("Authorization", createRandomAdminAuthentication()))
					.andExpect(status().isOk())
					.andReturn().getResponse().getContentAsString();

			UUID fileId = UUID.fromString(objectMapper.readTree(response)
					.get("files").get(0).get("fileId").asString());

			mockMvc.perform(MockMvcRequestBuilders.get("/v2/theses/{thesisId}/files/{fileId}", thesisId, fileId)
							.header("Authorization", createRandomAdminAuthentication()))
					.andExpect(status().isOk())
					.andExpect(header().stringValues("Vary", org.hamcrest.Matchers.hasItem("Cookie")));
		}

		@Test
		void deleteThesisFile_Success() throws Exception {
			UUID thesisId = createTestThesis("Test Thesis");

			MockMultipartFile file = new MockMultipartFile(
					"file", "thesis.pdf", MediaType.APPLICATION_PDF_VALUE, "thesis content".getBytes()
			);
			MockMultipartFile type = new MockMultipartFile(
					"type", "", MediaType.TEXT_PLAIN_VALUE, "THESIS".getBytes()
			);

			String response = mockMvc.perform(MockMvcRequestBuilders.multipart("/v2/theses/{thesisId}/files", thesisId)
							.file(file)
							.file(type)
							.header("Authorization", createRandomAdminAuthentication()))
					.andExpect(status().isOk())
					.andReturn().getResponse().getContentAsString();

			UUID fileId = UUID.fromString(objectMapper.readTree(response)
					.get("files").get(0).get("fileId").asString());

			mockMvc.perform(MockMvcRequestBuilders.delete("/v2/theses/{thesisId}/files/{fileId}", thesisId, fileId)
							.header("Authorization", createRandomAdminAuthentication()))
					.andExpect(status().isOk());

			assertThat(thesisFileRepository.findById(fileId)).isEmpty();
		}

		@Test
		void submitThesis_Success() throws Exception {
			UUID thesisId = createTestThesis("Test Thesis");
			createTestEmailTemplate("THESIS_FINAL_SUBMISSION");

			MockMultipartFile file = new MockMultipartFile(
					"file", "thesis.pdf", MediaType.APPLICATION_PDF_VALUE, "thesis content".getBytes()
			);
			MockMultipartFile type = new MockMultipartFile(
					"type", "", MediaType.TEXT_PLAIN_VALUE, "THESIS".getBytes()
			);

			mockMvc.perform(MockMvcRequestBuilders.multipart("/v2/theses/{thesisId}/files", thesisId)
							.file(file)
							.file(type)
							.header("Authorization", createRandomAdminAuthentication()))
					.andExpect(status().isOk());

			mockMvc.perform(MockMvcRequestBuilders.put("/v2/theses/{thesisId}/thesis/final-submission", thesisId)
							.header("Authorization", createRandomAdminAuthentication()))
					.andExpect(status().isOk());

			Thesis thesis = thesisRepository.findById(thesisId).orElseThrow();
			assertThat(thesis.getState()).isEqualTo(ThesisState.SUBMITTED);
		}

		@Test
		void submitThesis_NoFile_Fails() throws Exception {
			UUID thesisId = createTestThesis("Test Thesis");

			mockMvc.perform(MockMvcRequestBuilders.put("/v2/theses/{thesisId}/thesis/final-submission", thesisId)
							.header("Authorization", createRandomAdminAuthentication()))
					.andExpect(status().isBadRequest());
		}
	}

	@Nested
	class ThesisPresentationOperations {
		@Test
		void createPresentation_Success() throws Exception {
			UUID thesisId = createTestThesis("Test Thesis");

			ReplacePresentationPayload payload = new ReplacePresentationPayload(
					ThesisPresentationType.INTERMEDIATE,
					ThesisPresentationVisibility.PUBLIC,
					"Room 101",
					"http://stream.url",
					"English",
					Instant.now().plusSeconds(86400)
			);

			mockMvc.perform(MockMvcRequestBuilders.post("/v2/theses/{thesisId}/presentations", thesisId)
							.header("Authorization", createRandomAdminAuthentication())
							.contentType(MediaType.APPLICATION_JSON)
							.content(objectMapper.writeValueAsString(payload)))
					.andExpect(status().isOk());

			assertThat(thesisPresentationRepository.count()).isEqualTo(1);
		}

		@Test
		void updatePresentation_Success() throws Exception {
			UUID thesisId = createTestThesis("Test Thesis");
			String adminAuth = createRandomAdminAuthentication();

			ReplacePresentationPayload createPayload = new ReplacePresentationPayload(
					ThesisPresentationType.INTERMEDIATE,
					ThesisPresentationVisibility.PUBLIC,
					"Room 101", "http://stream.url", "English",
					Instant.now().plusSeconds(86400)
			);

			String response = mockMvc.perform(MockMvcRequestBuilders.post("/v2/theses/{thesisId}/presentations", thesisId)
							.header("Authorization", adminAuth)
							.contentType(MediaType.APPLICATION_JSON)
							.content(objectMapper.writeValueAsString(createPayload)))
					.andExpect(status().isOk())
					.andReturn().getResponse().getContentAsString();

			UUID presentationId = UUID.fromString(objectMapper.readTree(response)
					.get("presentations").get(0).get("presentationId").asString());

			ReplacePresentationPayload updatePayload = new ReplacePresentationPayload(
					ThesisPresentationType.FINAL,
					ThesisPresentationVisibility.PRIVATE,
					"Room 202", "http://new-stream.url", "German",
					Instant.now().plusSeconds(86400)
			);

			mockMvc.perform(MockMvcRequestBuilders.put("/v2/theses/{thesisId}/presentations/{presentationId}", thesisId, presentationId)
							.header("Authorization", adminAuth)
							.contentType(MediaType.APPLICATION_JSON)
							.content(objectMapper.writeValueAsString(updatePayload)))
					.andExpect(status().isOk());

			var presentation = thesisPresentationRepository.findById(presentationId).orElseThrow();
			assertThat(presentation.getLocation()).isEqualTo("Room 202");
			assertThat(presentation.getStreamUrl()).isEqualTo("http://new-stream.url");
		}

		@Test
		void deletePresentation_Success() throws Exception {
			UUID thesisId = createTestThesis("Test Thesis");
			String adminAuth = createRandomAdminAuthentication();

			ReplacePresentationPayload payload = new ReplacePresentationPayload(
					ThesisPresentationType.INTERMEDIATE,
					ThesisPresentationVisibility.PUBLIC,
					"Room 101", "http://stream.url", "English",
					Instant.now().plusSeconds(86400)
			);

			String response = mockMvc.perform(MockMvcRequestBuilders.post("/v2/theses/{thesisId}/presentations", thesisId)
							.header("Authorization", adminAuth)
							.contentType(MediaType.APPLICATION_JSON)
							.content(objectMapper.writeValueAsString(payload)))
					.andExpect(status().isOk())
					.andReturn().getResponse().getContentAsString();

			UUID presentationId = UUID.fromString(objectMapper.readTree(response)
					.get("presentations").get(0).get("presentationId").asString());

			mockMvc.perform(MockMvcRequestBuilders.delete("/v2/theses/{thesisId}/presentations/{presentationId}", thesisId, presentationId)
							.header("Authorization", adminAuth))
					.andExpect(status().isOk());

			assertThat(thesisPresentationRepository.findById(presentationId)).isEmpty();
		}

		@Test
		void deletePresentation_AccessDenied_AsStudent() throws Exception {
			UUID thesisId = createTestThesis("Test Thesis");

			ReplacePresentationPayload payload = new ReplacePresentationPayload(
					ThesisPresentationType.INTERMEDIATE,
					ThesisPresentationVisibility.PUBLIC,
					"Room 101", "http://stream.url", "English",
					Instant.now().plusSeconds(86400)
			);

			String response = mockMvc.perform(MockMvcRequestBuilders.post("/v2/theses/{thesisId}/presentations", thesisId)
							.header("Authorization", createRandomAdminAuthentication())
							.contentType(MediaType.APPLICATION_JSON)
							.content(objectMapper.writeValueAsString(payload)))
					.andExpect(status().isOk())
					.andReturn().getResponse().getContentAsString();

			UUID presentationId = UUID.fromString(objectMapper.readTree(response)
					.get("presentations").get(0).get("presentationId").asString());

			String studentAuth = createRandomAuthentication("student");
			mockMvc.perform(MockMvcRequestBuilders.delete("/v2/theses/{thesisId}/presentations/{presentationId}", thesisId, presentationId)
							.header("Authorization", studentAuth))
					.andExpect(status().isForbidden());

			assertThat(thesisPresentationRepository.findById(presentationId)).isPresent();
		}
	}

	@Nested
	class ThesisCommentOperations {
		@Test
		void getComments_Success() throws Exception {
			UUID thesisId = createTestThesis("Test Thesis");

			String response = mockMvc.perform(MockMvcRequestBuilders.get("/v2/theses/{thesisId}/comments", thesisId)
							.header("Authorization", createRandomAdminAuthentication())
							.param("commentType", ThesisCommentType.THESIS.name()))
					.andExpect(status().isOk())
					.andReturn().getResponse().getContentAsString();

			JsonNode json = objectMapper.readTree(response);
			assertThat(json.path("content").size()).isZero();
			assertThat(json.get("totalElements").asInt()).isZero();
		}

		@Test
		void createComment_WithFile_Success() throws Exception {
			UUID thesisId = createTestThesis("Test Thesis");
			createTestEmailTemplate("THESIS_COMMENT_POSTED");

			PostThesisCommentPayload payload = new PostThesisCommentPayload(
					"Test comment", ThesisCommentType.THESIS
			);

			MockMultipartFile file = new MockMultipartFile(
					"file", "test.pdf", MediaType.APPLICATION_PDF_VALUE, "test content".getBytes()
			);
			MockMultipartFile jsonFile = new MockMultipartFile(
					"data", "", MediaType.APPLICATION_JSON_VALUE,
					objectMapper.writeValueAsString(payload).getBytes()
			);

			mockMvc.perform(MockMvcRequestBuilders.multipart("/v2/theses/{thesisId}/comments", thesisId)
							.file(file)
							.file(jsonFile)
							.header("Authorization", createRandomAdminAuthentication()))
					.andExpect(status().isOk());

			assertThat(thesisCommentRepository.count()).isEqualTo(1);
		}

		@Test
		void deleteComment_Success() throws Exception {
			UUID thesisId = createTestThesis("Test Thesis");
			createTestEmailTemplate("THESIS_COMMENT_POSTED");
			String adminAuth = createRandomAdminAuthentication();

			PostThesisCommentPayload payload = new PostThesisCommentPayload(
					"Test comment", ThesisCommentType.THESIS
			);
			MockMultipartFile jsonFile = new MockMultipartFile(
					"data", "", MediaType.APPLICATION_JSON_VALUE,
					objectMapper.writeValueAsString(payload).getBytes()
			);

			String response = mockMvc.perform(MockMvcRequestBuilders.multipart("/v2/theses/{thesisId}/comments", thesisId)
							.file(jsonFile)
							.header("Authorization", adminAuth))
					.andExpect(status().isOk())
					.andReturn().getResponse().getContentAsString();

			UUID commentId = UUID.fromString(objectMapper.readTree(response).get("commentId").asString());

			mockMvc.perform(MockMvcRequestBuilders.delete("/v2/theses/{thesisId}/comments/{commentId}", thesisId, commentId)
							.header("Authorization", adminAuth))
					.andExpect(status().isOk());

			assertThat(thesisCommentRepository.findById(commentId)).isEmpty();
		}

		@Test
		void deleteComment_AccessDenied_AsStudent() throws Exception {
			UUID thesisId = createTestThesis("Test Thesis");
			createTestEmailTemplate("THESIS_COMMENT_POSTED");

			PostThesisCommentPayload payload = new PostThesisCommentPayload(
					"Test comment", ThesisCommentType.THESIS
			);
			MockMultipartFile jsonFile = new MockMultipartFile(
					"data", "", MediaType.APPLICATION_JSON_VALUE,
					objectMapper.writeValueAsString(payload).getBytes()
			);

			String response = mockMvc.perform(MockMvcRequestBuilders.multipart("/v2/theses/{thesisId}/comments", thesisId)
							.file(jsonFile)
							.header("Authorization", createRandomAdminAuthentication()))
					.andExpect(status().isOk())
					.andReturn().getResponse().getContentAsString();

			UUID commentId = UUID.fromString(objectMapper.readTree(response).get("commentId").asString());

			String studentAuth = createRandomAuthentication("student");
			mockMvc.perform(MockMvcRequestBuilders.delete("/v2/theses/{thesisId}/comments/{commentId}", thesisId, commentId)
							.header("Authorization", studentAuth))
					.andExpect(status().isForbidden());

			assertThat(thesisCommentRepository.findById(commentId)).isPresent();
		}

		@Test
		void getCommentFile_Success() throws Exception {
			UUID thesisId = createTestThesis("Test Thesis");
			createTestEmailTemplate("THESIS_COMMENT_POSTED");

			PostThesisCommentPayload payload = new PostThesisCommentPayload(
					"Test comment with file", ThesisCommentType.THESIS
			);

			MockMultipartFile file = new MockMultipartFile(
					"file", "attachment.pdf", MediaType.APPLICATION_PDF_VALUE, "file content".getBytes()
			);
			MockMultipartFile jsonFile = new MockMultipartFile(
					"data", "", MediaType.APPLICATION_JSON_VALUE,
					objectMapper.writeValueAsString(payload).getBytes()
			);

			String response = mockMvc.perform(MockMvcRequestBuilders.multipart("/v2/theses/{thesisId}/comments", thesisId)
							.file(file)
							.file(jsonFile)
							.header("Authorization", createRandomAdminAuthentication()))
					.andExpect(status().isOk())
					.andReturn().getResponse().getContentAsString();

			UUID commentId = UUID.fromString(objectMapper.readTree(response).get("commentId").asString());

			mockMvc.perform(MockMvcRequestBuilders.get("/v2/theses/{thesisId}/comments/{commentId}/file", thesisId, commentId)
							.header("Authorization", createRandomAdminAuthentication()))
					.andExpect(status().isOk())
					.andExpect(header().stringValues("Vary", org.hamcrest.Matchers.hasItem("Cookie")));
		}
	}

	@Nested
	class ThesisLifecycle {
		@Test
		void fullThesisLifecycle() throws Exception {
			createTestEmailTemplate("THESIS_PROPOSAL_UPLOADED");
			createTestEmailTemplate("THESIS_PROPOSAL_ACCEPTED");
			createTestEmailTemplate("THESIS_FINAL_SUBMISSION");
			createTestEmailTemplate("THESIS_ASSESSMENT_ADDED");
			createTestEmailTemplate("THESIS_FINAL_GRADE");

			UUID thesisId = createTestThesis("Lifecycle Thesis");
			String adminAuth = createRandomAdminAuthentication();

			Thesis thesis = thesisRepository.findById(thesisId).orElseThrow();
			assertThat(thesis.getState()).isEqualTo(ThesisState.PROPOSAL);

			// Upload proposal
			MockMultipartFile proposalFile = new MockMultipartFile(
					"proposal", "proposal.pdf", MediaType.APPLICATION_PDF_VALUE, "proposal content".getBytes()
			);
			mockMvc.perform(MockMvcRequestBuilders.multipart("/v2/theses/{thesisId}/proposal", thesisId)
							.file(proposalFile)
							.header("Authorization", adminAuth))
					.andExpect(status().isOk());

			// Accept proposal → WRITING
			mockMvc.perform(MockMvcRequestBuilders.put("/v2/theses/{thesisId}/proposal/accept", thesisId)
							.header("Authorization", adminAuth))
					.andExpect(status().isOk());

			thesis = thesisRepository.findById(thesisId).orElseThrow();
			assertThat(thesis.getState()).isEqualTo(ThesisState.WRITING);

			// Upload thesis file
			MockMultipartFile thesisFile = new MockMultipartFile(
					"file", "thesis.pdf", MediaType.APPLICATION_PDF_VALUE, "thesis content".getBytes()
			);
			MockMultipartFile fileType = new MockMultipartFile(
					"type", "", MediaType.TEXT_PLAIN_VALUE, "THESIS".getBytes()
			);
			mockMvc.perform(MockMvcRequestBuilders.multipart("/v2/theses/{thesisId}/files", thesisId)
							.file(thesisFile)
							.file(fileType)
							.header("Authorization", adminAuth))
					.andExpect(status().isOk());

			// Submit thesis → SUBMITTED
			mockMvc.perform(MockMvcRequestBuilders.put("/v2/theses/{thesisId}/thesis/final-submission", thesisId)
							.header("Authorization", adminAuth))
					.andExpect(status().isOk());

			thesis = thesisRepository.findById(thesisId).orElseThrow();
			assertThat(thesis.getState()).isEqualTo(ThesisState.SUBMITTED);

			// Create presentation (needed for assessment PDF)
			ReplacePresentationPayload presentationPayload = new ReplacePresentationPayload(
					ThesisPresentationType.FINAL, ThesisPresentationVisibility.PUBLIC,
					"Room 101", "http://stream.url", "English", Instant.now().plusSeconds(86400)
			);
			mockMvc.perform(MockMvcRequestBuilders.post("/v2/theses/{thesisId}/presentations", thesisId)
							.header("Authorization", adminAuth)
							.contentType(MediaType.APPLICATION_JSON)
							.content(objectMapper.writeValueAsString(presentationPayload)))
					.andExpect(status().isOk());

			// Submit assessment → ASSESSED
			CreateAssessmentPayload assessmentPayload = new CreateAssessmentPayload(
					"Summary", "Positives", "Negatives", "1.3", null
			);
			mockMvc.perform(MockMvcRequestBuilders.post("/v2/theses/{thesisId}/assessment", thesisId)
							.header("Authorization", adminAuth)
							.contentType(MediaType.APPLICATION_JSON)
							.content(objectMapper.writeValueAsString(assessmentPayload)))
					.andExpect(status().isOk());

			thesis = thesisRepository.findById(thesisId).orElseThrow();
			assertThat(thesis.getState()).isEqualTo(ThesisState.ASSESSED);

			// Grade thesis → GRADED
			AddThesisGradePayload gradePayload = new AddThesisGradePayload(
					"1.3", "Excellent work", ThesisVisibility.PUBLIC
			);
			mockMvc.perform(MockMvcRequestBuilders.post("/v2/theses/{thesisId}/grade", thesisId)
							.header("Authorization", adminAuth)
							.contentType(MediaType.APPLICATION_JSON)
							.content(objectMapper.writeValueAsString(gradePayload)))
					.andExpect(status().isOk());

			thesis = thesisRepository.findById(thesisId).orElseThrow();
			assertThat(thesis.getState()).isEqualTo(ThesisState.GRADED);

			// Complete thesis → FINISHED
			mockMvc.perform(MockMvcRequestBuilders.post("/v2/theses/{thesisId}/complete", thesisId)
							.header("Authorization", adminAuth))
					.andExpect(status().isOk());

			thesis = thesisRepository.findById(thesisId).orElseThrow();
			assertThat(thesis.getState()).isEqualTo(ThesisState.FINISHED);
			assertThat(thesis.getFinalGrade()).isEqualTo("1.3");
			assertThat(thesis.getFinalFeedback()).isEqualTo("Excellent work");
		}
	}

}
