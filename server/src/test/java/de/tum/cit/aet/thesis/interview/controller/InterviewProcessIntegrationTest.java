package de.tum.cit.aet.thesis.interview.controller;

import static org.assertj.core.api.Assertions.assertThat;
import static org.hamcrest.Matchers.*;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.content;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import de.tum.cit.aet.thesis.core.application.controller.payload.CreateApplicationPayload;
import de.tum.cit.aet.thesis.core.topic.controller.payload.ReplaceTopicPayload;
import de.tum.cit.aet.thesis.interview.controller.payload.AddIntervieweesPayload;
import de.tum.cit.aet.thesis.interview.controller.payload.BookInterviewSlotPayload;
import de.tum.cit.aet.thesis.interview.controller.payload.CreateInterviewProcessPayload;
import de.tum.cit.aet.thesis.interview.controller.payload.CreateInterviewSlotsPayload;
import de.tum.cit.aet.thesis.interview.controller.payload.InviteIntervieweesPayload;
import de.tum.cit.aet.thesis.interview.controller.payload.UpdateIntervieweeAssessmentPayload;
import de.tum.cit.aet.thesis.interview.dto.InterviewSlotDto;
import de.tum.cit.aet.thesis.interview.entity.Interviewee;
import de.tum.cit.aet.thesis.interview.repository.InterviewProcessRepository;
import de.tum.cit.aet.thesis.interview.repository.IntervieweeRepository;
import de.tum.cit.aet.thesis.mock.BaseIntegrationTest;
import org.junit.jupiter.api.Nested;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.http.MediaType;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.test.context.DynamicPropertyRegistry;
import org.springframework.test.context.DynamicPropertySource;
import org.springframework.test.web.servlet.ResultActions;
import org.springframework.test.web.servlet.request.MockMvcRequestBuilders;
import org.testcontainers.junit.jupiter.Testcontainers;
import tools.jackson.databind.JsonNode;

import java.time.Instant;
import java.time.temporal.ChronoUnit;
import java.util.ArrayList;
import java.util.List;
import java.util.Set;
import java.util.UUID;

@Testcontainers
class InterviewProcessIntegrationTest extends BaseIntegrationTest {
	@Autowired
	private InterviewProcessRepository interviewProcessRepository;

	@Autowired
	private IntervieweeRepository intervieweeRepository;

	@Autowired
	private JdbcTemplate testJdbcTemplate;


	@DynamicPropertySource
	static void configureDynamicProperties(DynamicPropertyRegistry registry) {
		configureProperties(registry);
	}

	private record InterviewSetup(UUID processId, UUID topicId, UUID intervieweeId, TestUser advisor, String advisorAuth, TestUser student) {}

	private InterviewSetup createInterviewProcess() throws Exception {
		createTestEmailTemplate("APPLICATION_CREATED_CHAIR");
		createTestEmailTemplate("APPLICATION_CREATED_STUDENT");
		createTestEmailTemplate("INTERVIEW_INVITATION");
		createTestEmailTemplate("INTERVIEW_INVITATION_REMINDER");
		createTestEmailTemplate("INTERVIEW_SLOT_BOOKED_CONFORMATION");
		createTestEmailTemplate("INTERVIEW_SLOT_BOOKED_CANCELLATION");

		TestUser advisor = createRandomTestUser(List.of("supervisor", "advisor"));
		UUID researchGroupId = createTestResearchGroup("Interview RG", advisor.universityId());

		UUID topicId = createTestTopicForGroup("Interview Topic", advisor, researchGroupId);

		// Create a student application for the topic
		TestUser student = createRandomTestUser(List.of("student"));
		String studentAuth = generateTestAuthenticationHeader(student.universityId(), List.of("student"));
		CreateApplicationPayload appPayload = new CreateApplicationPayload(
				topicId, null, "MASTER", Instant.now(), "Interview motivation", researchGroupId,
		true);
		String appResponse = mockMvc.perform(MockMvcRequestBuilders.post("/v2/applications")
						.header("Authorization", studentAuth)
						.contentType(MediaType.APPLICATION_JSON)
						.content(objectMapper.writeValueAsString(appPayload)))
				.andExpect(status().isOk())
				.andReturn().getResponse().getContentAsString();
		UUID applicationId = UUID.fromString(objectMapper.readTree(appResponse).get("applicationId").asString());

		// Create the interview process
		String advisorAuth = generateTestAuthenticationHeader(advisor.universityId(), List.of("supervisor", "advisor"));
		CreateInterviewProcessPayload processPayload = new CreateInterviewProcessPayload(
				topicId, List.of(applicationId)
		);
		String processResponse = mockMvc.perform(MockMvcRequestBuilders.post("/v2/interview-process")
						.header("Authorization", advisorAuth)
						.contentType(MediaType.APPLICATION_JSON)
						.content(objectMapper.writeValueAsString(processPayload)))
				.andExpect(status().isOk())
				.andReturn().getResponse().getContentAsString();

		JsonNode processJson = objectMapper.readTree(processResponse);
		UUID processId = UUID.fromString(processJson.get("interviewProcessId").asString());

		// Get interviewee ID from interviewees endpoint (InterviewProcessDto doesn't include interviewees list)
		String intervieweesResponse = mockMvc.perform(MockMvcRequestBuilders.get("/v2/interview-process/{id}/interviewees", processId)
						.header("Authorization", advisorAuth))
				.andExpect(status().isOk())
				.andReturn().getResponse().getContentAsString();
		UUID intervieweeId = UUID.fromString(objectMapper.readTree(intervieweesResponse)
				.get("content").get(0).get("intervieweeId").asString());

		return new InterviewSetup(processId, topicId, intervieweeId, advisor, advisorAuth, student);
	}

	private UUID createTestTopicForGroup(String title, TestUser advisor, UUID researchGroupId) throws Exception {
		ReplaceTopicPayload payload = new ReplaceTopicPayload(
				title,
				Set.of("MASTER", "BACHELOR"),
				"Problem Statement", "Requirements", "Goals", "References",
				List.of(advisor.userId()), List.of(advisor.userId()),
				researchGroupId, null, null, false
		);

		String response = mockMvc.perform(MockMvcRequestBuilders.post("/v2/topics")
						.header("Authorization", createRandomAdminAuthentication())
						.contentType(MediaType.APPLICATION_JSON)
						.content(objectMapper.writeValueAsString(payload)))
				.andExpect(status().isOk())
				.andReturn().getResponse().getContentAsString();

		return UUID.fromString(objectMapper.readTree(response).get("topicId").asString());
	}

	@Nested
	class ProcessCreation {
		@Test
		void createInterviewProcess_Success() throws Exception {
			InterviewSetup setup = createInterviewProcess();
			assertThat(setup.processId).isNotNull();
			assertThat(setup.intervieweeId).isNotNull();
		}

		@Test
		void aGroupThatTurnedInterviewsOff_KeepsRunningOnesButStartsNoNewOnes() throws Exception {
			InterviewSetup setup = createInterviewProcess();
			UUID groupId = testJdbcTemplate.queryForObject(
					"SELECT research_group_id FROM topics WHERE topic_id = ?", UUID.class, setup.topicId);
			mockMvc.perform(MockMvcRequestBuilders.post("/v2/research-group-settings/{id}", groupId)
							.header("Authorization", createRandomAdminAuthentication())
							.contentType(MediaType.APPLICATION_JSON)
							.content("{\"featureSettings\": {\"interviewsEnabled\": false}}"))
					.andExpect(status().isOk());

			UUID otherTopicId = createTestTopicForGroup("Another topic", setup.advisor, groupId);
			mockMvc.perform(MockMvcRequestBuilders.post("/v2/interview-process")
							.header("Authorization", setup.advisorAuth)
							.contentType(MediaType.APPLICATION_JSON)
							.content(objectMapper.writeValueAsString(new CreateInterviewProcessPayload(otherTopicId, List.of()))))
					.andExpect(status().isBadRequest())
					.andExpect(content().string(containsString("does not use interviews")));
			mockMvc.perform(MockMvcRequestBuilders.get("/v2/topics/interview-topics")
							.header("Authorization", setup.advisorAuth))
					.andExpect(status().isOk())
					.andExpect(content().string(not(containsString("Another topic"))));
			// Running interviews can still get further interviewees
			mockMvc.perform(MockMvcRequestBuilders.post("/v2/interview-process")
							.header("Authorization", setup.advisorAuth)
							.contentType(MediaType.APPLICATION_JSON)
							.content(objectMapper.writeValueAsString(new CreateInterviewProcessPayload(setup.topicId, List.of()))))
					.andExpect(status().isOk());
			mockMvc.perform(MockMvcRequestBuilders.get("/v2/interview-process/{id}", setup.processId)
							.header("Authorization", setup.advisorAuth))
					.andExpect(status().isOk());
		}

		@Test
		void getInterviewProcess_Success() throws Exception {
			InterviewSetup setup = createInterviewProcess();

			mockMvc.perform(MockMvcRequestBuilders.get("/v2/interview-process/{id}", setup.processId)
							.header("Authorization", setup.advisorAuth))
					.andExpect(status().isOk())
					.andExpect(jsonPath("$.interviewProcessId").value(setup.processId.toString()));
		}

		@Test
		void getMyInterviewProcesses_Success() throws Exception {
			InterviewSetup setup = createInterviewProcess();

			mockMvc.perform(MockMvcRequestBuilders.get("/v2/interview-process")
							.header("Authorization", setup.advisorAuth))
					.andExpect(status().isOk())
					.andExpect(jsonPath("$.content", hasSize(greaterThanOrEqualTo(1))));
		}

		@Test
		void getInterviewProcessTopic_Success() throws Exception {
			InterviewSetup setup = createInterviewProcess();

			mockMvc.perform(MockMvcRequestBuilders.get("/v2/interview-process/{id}/topic", setup.processId)
							.header("Authorization", setup.advisorAuth))
					.andExpect(status().isOk())
					.andExpect(jsonPath("$.topicId").value(setup.topicId.toString()));
		}

		@Test
		void isInterviewProcessCompleted_ReturnsFalse() throws Exception {
			InterviewSetup setup = createInterviewProcess();

			mockMvc.perform(MockMvcRequestBuilders.get("/v2/interview-process/{id}/completed", setup.processId)
							.header("Authorization", setup.advisorAuth))
					.andExpect(status().isOk())
					.andExpect(jsonPath("$").value(false));
		}

		@Test
		void getInterviewApplications_Success() throws Exception {
			InterviewSetup setup = createInterviewProcess();

			// All applications moved to INTERVIEWING, so no NOT_ASSESSED applications available
			mockMvc.perform(MockMvcRequestBuilders.get("/v2/interview-process/{id}/interview-applications", setup.processId)
							.header("Authorization", setup.advisorAuth))
					.andExpect(status().isOk())
					.andExpect(jsonPath("$.totalElements").value(0));
		}
	}

	@Nested
	class SlotManagement {
		@Test
		void addSlots_Success() throws Exception {
			InterviewSetup setup = createInterviewProcess();

			Instant now = Instant.now();
			InterviewSlotDto slot1 = new InterviewSlotDto(
					null, now.plus(1, ChronoUnit.DAYS), now.plus(1, ChronoUnit.DAYS).plus(30, ChronoUnit.MINUTES),
					null, "Room 101", "https://meet.example.com"
			);
			InterviewSlotDto slot2 = new InterviewSlotDto(
					null, now.plus(2, ChronoUnit.DAYS), now.plus(2, ChronoUnit.DAYS).plus(30, ChronoUnit.MINUTES),
					null, "Room 102", null
			);

			CreateInterviewSlotsPayload slotsPayload = new CreateInterviewSlotsPayload(
					setup.processId, List.of(slot1, slot2)
			);

			mockMvc.perform(MockMvcRequestBuilders.post("/v2/interview-process/interview-slots")
							.header("Authorization", setup.advisorAuth)
							.contentType(MediaType.APPLICATION_JSON)
							.content(objectMapper.writeValueAsString(slotsPayload)))
					.andExpect(status().isOk())
					.andExpect(jsonPath("$", hasSize(2)));
		}

		@Test
		void getSlots_Success() throws Exception {
			InterviewSetup setup = createInterviewProcess();
			addSlotsToProcess(setup);

			mockMvc.perform(MockMvcRequestBuilders.get("/v2/interview-process/{id}/interview-slots", setup.processId)
							.header("Authorization", setup.advisorAuth))
					.andExpect(status().isOk())
					.andExpect(jsonPath("$", hasSize(greaterThanOrEqualTo(1))));
		}

		@Test
		void getSlots_ExcludeBooked() throws Exception {
			InterviewSetup setup = createInterviewProcess();
			addSlotsToProcess(setup);

			mockMvc.perform(MockMvcRequestBuilders.get("/v2/interview-process/{id}/interview-slots", setup.processId)
							.header("Authorization", setup.advisorAuth)
							.param("excludeBooked", "true"))
					.andExpect(status().isOk())
					.andExpect(jsonPath("$", hasSize(greaterThanOrEqualTo(1))));
		}
	}

	@Nested
	class IntervieweeManagement {
		@Test
		void getInterviewees_Success() throws Exception {
			InterviewSetup setup = createInterviewProcess();

			mockMvc.perform(MockMvcRequestBuilders.get("/v2/interview-process/{id}/interviewees", setup.processId)
							.header("Authorization", setup.advisorAuth))
					.andExpect(status().isOk())
					.andExpect(jsonPath("$.content", hasSize(1)));
		}

		@Test
		void getInterviewee_Success() throws Exception {
			InterviewSetup setup = createInterviewProcess();

			mockMvc.perform(MockMvcRequestBuilders.get("/v2/interview-process/{id}/interviewee/{iId}",
							setup.processId, setup.intervieweeId)
							.header("Authorization", setup.advisorAuth))
					.andExpect(status().isOk());
		}

		@Test
		void updateIntervieweeAssessment_Success() throws Exception {
			InterviewSetup setup = createInterviewProcess();

			UpdateIntervieweeAssessmentPayload payload = new UpdateIntervieweeAssessmentPayload(
					"Good technical skills", 8
			);

			mockMvc.perform(MockMvcRequestBuilders.post("/v2/interview-process/{id}/interviewee/{iId}",
							setup.processId, setup.intervieweeId)
							.header("Authorization", setup.advisorAuth)
							.contentType(MediaType.APPLICATION_JSON)
							.content(objectMapper.writeValueAsString(payload)))
					.andExpect(status().isOk());
		}

		@Test
		void updateIntervieweeAssessment_NegativeScore_ClearsScore() throws Exception {
			InterviewSetup setup = createInterviewProcess();

			UpdateIntervieweeAssessmentPayload payload = new UpdateIntervieweeAssessmentPayload(
					"Reset score", -1
			);

			mockMvc.perform(MockMvcRequestBuilders.post("/v2/interview-process/{id}/interviewee/{iId}",
							setup.processId, setup.intervieweeId)
							.header("Authorization", setup.advisorAuth)
							.contentType(MediaType.APPLICATION_JSON)
							.content(objectMapper.writeValueAsString(payload)))
					.andExpect(status().isOk());
		}

		@Test
		void inviteInterviewees_Success() throws Exception {
			InterviewSetup setup = createInterviewProcess();
			addSlotsToProcess(setup);

			InviteIntervieweesPayload payload = new InviteIntervieweesPayload(
					List.of(setup.intervieweeId)
			);

			mockMvc.perform(MockMvcRequestBuilders.post("/v2/interview-process/{id}/invite", setup.processId)
							.header("Authorization", setup.advisorAuth)
							.contentType(MediaType.APPLICATION_JSON)
							.content(objectMapper.writeValueAsString(payload)))
					.andExpect(status().isOk())
					.andExpect(jsonPath("$", hasSize(1)));
		}

		@Test
		void addMoreInterviewees_Success() throws Exception {
			createTestEmailTemplate("APPLICATION_CREATED_CHAIR");
			createTestEmailTemplate("APPLICATION_CREATED_STUDENT");

			InterviewSetup setup = createInterviewProcess();

			// Create another student and application
			TestUser student2 = createRandomTestUser(List.of("student"));
			String student2Auth = generateTestAuthenticationHeader(student2.universityId(), List.of("student"));
			CreateApplicationPayload appPayload = new CreateApplicationPayload(
					setup.topicId, null, "BACHELOR", Instant.now(), "Another motivation", null,
			true);
			String appResponse = mockMvc.perform(MockMvcRequestBuilders.post("/v2/applications")
							.header("Authorization", student2Auth)
							.contentType(MediaType.APPLICATION_JSON)
							.content(objectMapper.writeValueAsString(appPayload)))
					.andExpect(status().isOk())
					.andReturn().getResponse().getContentAsString();
			UUID app2Id = UUID.fromString(objectMapper.readTree(appResponse).get("applicationId").asString());

			// Add the new interviewee to the existing process
			AddIntervieweesPayload addPayload = new AddIntervieweesPayload(List.of(app2Id));

			mockMvc.perform(MockMvcRequestBuilders.post("/v2/interview-process/{id}/interviewees", setup.processId)
							.header("Authorization", setup.advisorAuth)
							.contentType(MediaType.APPLICATION_JSON)
							.content(objectMapper.writeValueAsString(addPayload)))
					.andExpect(status().isOk())
					.andExpect(jsonPath("$.totalInterviewees").value(2));
		}
	}

	@Nested
	class SlotBookingAndCancellation {
		@Test
		void bookAndCancelSlot_FullFlow() throws Exception {
			InterviewSetup setup = createInterviewProcess();
			UUID slotId = addSlotsToProcess(setup);

			// Invite the interviewee first
			InviteIntervieweesPayload invitePayload = new InviteIntervieweesPayload(
					List.of(setup.intervieweeId)
			);
			mockMvc.perform(MockMvcRequestBuilders.post("/v2/interview-process/{id}/invite", setup.processId)
							.header("Authorization", setup.advisorAuth)
							.contentType(MediaType.APPLICATION_JSON)
							.content(objectMapper.writeValueAsString(invitePayload)))
					.andExpect(status().isOk());

			// Book the slot (as the student interviewee)
			String studentAuth = generateTestAuthenticationHeader(setup.student.universityId(), List.of("student"));
			BookInterviewSlotPayload bookPayload = new BookInterviewSlotPayload(setup.student.userId());

			mockMvc.perform(MockMvcRequestBuilders.put("/v2/interview-process/{id}/slot/{slotId}/book",
							setup.processId, slotId)
							.header("Authorization", studentAuth)
							.contentType(MediaType.APPLICATION_JSON)
							.content(objectMapper.writeValueAsString(bookPayload)))
					.andExpect(status().isOk())
					.andExpect(jsonPath("$.bookedBy").isNotEmpty());

			// Cancel the slot (as advisor)
			mockMvc.perform(MockMvcRequestBuilders.put("/v2/interview-process/{id}/slot/{slotId}/cancel",
							setup.processId, slotId)
							.header("Authorization", setup.advisorAuth))
					.andExpect(status().isOk())
					.andExpect(jsonPath("$.bookedBy").isEmpty());
		}
	}

	@Nested
	class BookingPermissions {
		private String authOf(TestUser user, String... groups) {
			return generateTestAuthenticationHeader(user.universityId(), List.of(groups));
		}

		private void invite(InterviewSetup setup) throws Exception {
			mockMvc.perform(MockMvcRequestBuilders.post("/v2/interview-process/{id}/invite", setup.processId)
							.header("Authorization", setup.advisorAuth)
							.contentType(MediaType.APPLICATION_JSON)
							.content(objectMapper.writeValueAsString(new InviteIntervieweesPayload(List.of(setup.intervieweeId)))))
					.andExpect(status().isOk());
		}

		private ResultActions book(InterviewSetup setup, UUID slotId, String auth) throws Exception {
			return mockMvc.perform(MockMvcRequestBuilders.put("/v2/interview-process/{id}/slot/{slotId}/book", setup.processId, slotId)
					.header("Authorization", auth)
					.contentType(MediaType.APPLICATION_JSON)
					.content(objectMapper.writeValueAsString(new BookInterviewSlotPayload(setup.student.userId()))));
		}

		private ResultActions cancel(InterviewSetup setup, UUID slotId, String auth) throws Exception {
			return mockMvc.perform(MockMvcRequestBuilders.put("/v2/interview-process/{id}/slot/{slotId}/cancel", setup.processId, slotId)
					.header("Authorization", auth));
		}

		private String staffOfAnotherGroup() throws Exception {
			TestUser other = createRandomTestUser(List.of("supervisor", "advisor"));
			createTestResearchGroup("Other RG", other.universityId());
			return authOf(other, "supervisor", "advisor");
		}

		/** Applies for the topic of the interview process and is invited to it too. */
		private String otherInvitedStudent(InterviewSetup setup) throws Exception {
			TestUser other = createRandomTestUser(List.of("student"));
			String auth = authOf(other, "student");
			String application = mockMvc.perform(MockMvcRequestBuilders.post("/v2/applications")
							.header("Authorization", auth)
							.contentType(MediaType.APPLICATION_JSON)
							.content(objectMapper.writeValueAsString(new CreateApplicationPayload(
									setup.topicId, null, "MASTER", Instant.now(), "Motivation", null, true))))
					.andExpect(status().isOk())
					.andReturn().getResponse().getContentAsString();
			UUID applicationId = UUID.fromString(objectMapper.readTree(application).get("applicationId").asString());
			mockMvc.perform(MockMvcRequestBuilders.post("/v2/interview-process/{id}/interviewees", setup.processId)
							.header("Authorization", setup.advisorAuth)
							.contentType(MediaType.APPLICATION_JSON)
							.content(objectMapper.writeValueAsString(new AddIntervieweesPayload(List.of(applicationId)))))
					.andExpect(status().isOk());
			String interviewees = mockMvc.perform(MockMvcRequestBuilders.get("/v2/interview-process/{id}/interviewees", setup.processId)
							.header("Authorization", setup.advisorAuth))
					.andExpect(status().isOk())
					.andReturn().getResponse().getContentAsString();
			List<UUID> ids = new ArrayList<>();
			objectMapper.readTree(interviewees).get("content")
					.forEach(interviewee -> ids.add(UUID.fromString(interviewee.get("intervieweeId").asString())));
			mockMvc.perform(MockMvcRequestBuilders.post("/v2/interview-process/{id}/invite", setup.processId)
							.header("Authorization", setup.advisorAuth)
							.contentType(MediaType.APPLICATION_JSON)
							.content(objectMapper.writeValueAsString(new InviteIntervieweesPayload(ids))))
					.andExpect(status().isOk());
			return auth;
		}

		private ResultActions getAllSlots(InterviewSetup setup, String auth) throws Exception {
			return mockMvc.perform(MockMvcRequestBuilders.get("/v2/interview-process/{id}/interview-slots", setup.processId)
					.header("Authorization", auth));
		}

		@Test
		void getSlots_OnlyStaffOfTheGroupAndTheStudentSeeWhoBooked() throws Exception {
			InterviewSetup setup = createInterviewProcess();
			UUID slotId = addSlotsToProcess(setup);
			String otherStudent = otherInvitedStudent(setup);
			String student = authOf(setup.student, "student");
			book(setup, slotId, student).andExpect(status().isOk());

			getAllSlots(setup, setup.advisorAuth).andExpect(status().isOk())
					.andExpect(jsonPath("$[?(@.slotId == '%s')].bookedBy".formatted(slotId)).isNotEmpty());
			getAllSlots(setup, student).andExpect(status().isOk())
					.andExpect(jsonPath("$[?(@.slotId == '%s')].bookedBy".formatted(slotId)).isNotEmpty());
			getAllSlots(setup, student).andExpect(jsonPath("$..score").isEmpty());
			getAllSlots(setup, staffOfAnotherGroup()).andExpect(status().isForbidden());
			getAllSlots(setup, otherStudent).andExpect(status().isOk())
					.andExpect(jsonPath("$[?(@.slotId == '%s')]".formatted(slotId)).isEmpty());
		}

		@Test
		void getSlots_StudentWhoIsNoInterviewee_IsForbidden() throws Exception {
			InterviewSetup setup = createInterviewProcess();
			addSlotsToProcess(setup);

			getAllSlots(setup, authOf(createRandomTestUser(List.of("student")), "student")).andExpect(status().isForbidden());
		}

		@Test
		void invite_IntervieweeOfAnotherProcess_IsRefused() throws Exception {
			InterviewSetup setup = createInterviewProcess();
			InterviewSetup other = createInterviewProcess();
			UUID otherSlotId = addSlotsToProcess(other);

			mockMvc.perform(MockMvcRequestBuilders.post("/v2/interview-process/{id}/invite", setup.processId)
							.header("Authorization", setup.advisorAuth)
							.contentType(MediaType.APPLICATION_JSON)
							.content(objectMapper.writeValueAsString(new InviteIntervieweesPayload(List.of(other.intervieweeId)))))
					.andExpect(status().isNotFound());

			book(other, otherSlotId, authOf(other.student, "student")).andExpect(status().isForbidden());
		}

		@Test
		void bookSlot_SecondSlotOrTakenSlot_IsRefusedByTheDatabase() throws Exception {
			InterviewSetup setup = createInterviewProcess();
			UUID slotId = addSlotsToProcess(setup);
			Interviewee interviewee = intervieweeRepository.findById(setup.intervieweeId).orElseThrow();

			assertThat(interviewProcessRepository.bookSlotIfFree(slotId, interviewee)).isEqualTo(1);
			assertThat(interviewProcessRepository.bookSlotIfFree(slotId, interviewee)).isZero();
		}

		@Test
		void bookSlot_InvitedStudentForSomebodyElse_IsForbidden() throws Exception {
			InterviewSetup setup = createInterviewProcess();
			UUID slotId = addSlotsToProcess(setup);

			book(setup, slotId, otherInvitedStudent(setup)).andExpect(status().isForbidden());
		}

		@Test
		void bookSlot_StudentWithoutInvitation_IsForbidden() throws Exception {
			InterviewSetup setup = createInterviewProcess();
			UUID slotId = addSlotsToProcess(setup);

			book(setup, slotId, authOf(setup.student, "student")).andExpect(status().isForbidden());
		}

		@Test
		void bookAndCancelSlot_StaffOfAnotherGroup_IsForbidden() throws Exception {
			InterviewSetup setup = createInterviewProcess();
			UUID slotId = addSlotsToProcess(setup);
			String otherStaff = staffOfAnotherGroup();

			book(setup, slotId, otherStaff).andExpect(status().isForbidden());

			invite(setup);
			book(setup, slotId, authOf(setup.student, "student")).andExpect(status().isOk());
			cancel(setup, slotId, otherStaff).andExpect(status().isForbidden());
		}

		@Test
		void cancelSlot_StudentForSomebodyElse_IsForbidden() throws Exception {
			InterviewSetup setup = createInterviewProcess();
			UUID slotId = addSlotsToProcess(setup);
			invite(setup);
			book(setup, slotId, authOf(setup.student, "student")).andExpect(status().isOk());

			String otherStudent = authOf(createRandomTestUser(List.of("student")), "student");
			cancel(setup, slotId, otherStudent).andExpect(status().isForbidden());
		}

		@Test
		void bookAndCancelSlot_StaffOfTheGroupAndAdmins_IsAllowed() throws Exception {
			InterviewSetup setup = createInterviewProcess();
			UUID slotId = addSlotsToProcess(setup);

			for (String auth : List.of(setup.advisorAuth, createRandomAdminAuthentication())) {
				book(setup, slotId, auth).andExpect(status().isOk());
				cancel(setup, slotId, auth).andExpect(status().isOk());
			}
		}

		@Test
		void cancelSlot_OwnBooking_IsAllowed() throws Exception {
			InterviewSetup setup = createInterviewProcess();
			UUID slotId = addSlotsToProcess(setup);
			invite(setup);
			String studentAuth = authOf(setup.student, "student");

			book(setup, slotId, studentAuth).andExpect(status().isOk());
			cancel(setup, slotId, studentAuth).andExpect(status().isOk());
		}
	}

	@Nested
	class UpcomingInterviews {
		@Test
		void getUpcomingInterviews_ReturnsEmpty() throws Exception {
			InterviewSetup setup = createInterviewProcess();

			mockMvc.perform(MockMvcRequestBuilders.get("/v2/interview-process/upcoming-interviews")
							.header("Authorization", setup.advisorAuth))
					.andExpect(status().isOk())
					.andExpect(jsonPath("$", hasSize(0)));
		}
	}

	private UUID addSlotsToProcess(InterviewSetup setup) throws Exception {
		Instant now = Instant.now();
		InterviewSlotDto slot = new InterviewSlotDto(
				null, now.plus(1, ChronoUnit.DAYS), now.plus(1, ChronoUnit.DAYS).plus(30, ChronoUnit.MINUTES),
				null, "Room 101", "https://meet.example.com"
		);

		CreateInterviewSlotsPayload slotsPayload = new CreateInterviewSlotsPayload(
				setup.processId, List.of(slot)
		);

		String response = mockMvc.perform(MockMvcRequestBuilders.post("/v2/interview-process/interview-slots")
						.header("Authorization", setup.advisorAuth)
						.contentType(MediaType.APPLICATION_JSON)
						.content(objectMapper.writeValueAsString(slotsPayload)))
				.andExpect(status().isOk())
				.andReturn().getResponse().getContentAsString();

		JsonNode slotsJson = objectMapper.readTree(response);
		return UUID.fromString(slotsJson.get(0).get("slotId").asString());
	}
}
