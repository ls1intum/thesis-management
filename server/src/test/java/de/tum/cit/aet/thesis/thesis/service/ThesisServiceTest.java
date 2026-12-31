package de.tum.cit.aet.thesis.thesis.service;

import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.doThrow;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

import de.tum.cit.aet.thesis.core.admin.service.MailingService;
import de.tum.cit.aet.thesis.core.exception.request.ResourceAlreadyExistsException;
import de.tum.cit.aet.thesis.core.exception.request.ResourceInvalidParametersException;
import de.tum.cit.aet.thesis.core.exception.request.ResourceNotFoundException;
import de.tum.cit.aet.thesis.core.group.entity.ResearchGroup;
import de.tum.cit.aet.thesis.core.group.repository.ResearchGroupRepository;
import de.tum.cit.aet.thesis.core.group.service.ResearchGroupSettingsService;
import de.tum.cit.aet.thesis.core.organization.entity.StudyProgram;
import de.tum.cit.aet.thesis.core.security.CurrentUserProvider;
import de.tum.cit.aet.thesis.core.upload.constants.UploadFileType;
import de.tum.cit.aet.thesis.core.upload.service.UploadService;
import de.tum.cit.aet.thesis.core.user.entity.User;
import de.tum.cit.aet.thesis.core.user.repository.UserRepository;
import de.tum.cit.aet.thesis.core.user.service.AccessManagementService;
import de.tum.cit.aet.thesis.core.user.service.UserService;
import de.tum.cit.aet.thesis.mock.EntityMockFactory;
import de.tum.cit.aet.thesis.proposal.entity.ThesisProposal;
import de.tum.cit.aet.thesis.proposal.repository.ThesisProposalRepository;
import de.tum.cit.aet.thesis.thesis.constants.ThesisFeedbackSource;
import de.tum.cit.aet.thesis.thesis.constants.ThesisFeedbackType;
import de.tum.cit.aet.thesis.thesis.constants.ThesisRoleName;
import de.tum.cit.aet.thesis.thesis.constants.ThesisState;
import de.tum.cit.aet.thesis.thesis.constants.ThesisVisibility;
import de.tum.cit.aet.thesis.thesis.controller.payload.RequestChangesPayload;
import de.tum.cit.aet.thesis.thesis.entity.Thesis;
import de.tum.cit.aet.thesis.thesis.entity.ThesisAssessment;
import de.tum.cit.aet.thesis.thesis.entity.ThesisFeedback;
import de.tum.cit.aet.thesis.thesis.entity.ThesisFile;
import de.tum.cit.aet.thesis.thesis.entity.ThesisRole;
import de.tum.cit.aet.thesis.thesis.entity.ThesisStateChange;
import de.tum.cit.aet.thesis.thesis.entity.key.ThesisStateChangeId;
import de.tum.cit.aet.thesis.thesis.repository.ThesisAssessmentRepository;
import de.tum.cit.aet.thesis.thesis.repository.ThesisFeedbackRepository;
import de.tum.cit.aet.thesis.thesis.repository.ThesisFileRepository;
import de.tum.cit.aet.thesis.thesis.repository.ThesisRepository;
import de.tum.cit.aet.thesis.thesis.repository.ThesisRoleRepository;
import de.tum.cit.aet.thesis.thesis.repository.ThesisStateChangeRepository;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.beans.factory.ObjectProvider;
import org.springframework.data.domain.PageImpl;
import org.springframework.mock.web.MockMultipartFile;
import org.springframework.web.multipart.MultipartFile;

import java.time.Instant;
import java.util.ArrayList;
import java.util.Collections;
import java.util.HashSet;
import java.util.List;
import java.util.Optional;
import java.util.Set;
import java.util.UUID;

@ExtendWith(MockitoExtension.class)
class ThesisServiceTest {
	@Mock private ThesisRoleRepository thesisRoleRepository;
	@Mock private ThesisRepository thesisRepository;
	@Mock private ThesisStateChangeRepository thesisStateChangeRepository;
	@Mock private UserRepository userRepository;
	@Mock private UploadService uploadService;
	@Mock private ThesisProposalRepository thesisProposalRepository;
	@Mock private ThesisAssessmentRepository thesisAssessmentRepository;
	@Mock private MailingService mailingService;
	@Mock private AccessManagementService accessManagementService;
	@Mock private ThesisFeedbackRepository thesisFeedbackRepository;
	@Mock private ThesisFileRepository thesisFileRepository;
	@Mock private ObjectProvider<CurrentUserProvider> currentUserProviderProvider;
	@Mock
	private ResearchGroupRepository researchGroupRepository;
	@Mock
	private CurrentUserProvider currentUserProvider;
	@Mock
	private ResearchGroupSettingsService researchGroupSettingsService;
	@Mock
	private UserService userService;
	@Mock
	private AbstractAutoFillService abstractAutoFillService;

	private ThesisService thesisService;
	private Thesis testThesis;
	private User testUser;
	private ResearchGroup testResearchGroup;

	@BeforeEach
	void setUp() {
		thesisService = new ThesisService(
				new ThesisRoleAssigner(thesisRoleRepository, userRepository, currentUserProviderProvider),
				thesisRepository, thesisStateChangeRepository,
				thesisProposalRepository, thesisAssessmentRepository,
				uploadService, mailingService, accessManagementService,
				thesisFeedbackRepository, thesisFileRepository,
				currentUserProviderProvider, researchGroupRepository, researchGroupSettingsService,
				userService, abstractAutoFillService
		);
		org.mockito.Mockito.lenient().when(currentUserProviderProvider.getObject()).thenReturn(currentUserProvider);
		// Repositories hand back what they saved, which the service continues with.
		org.mockito.Mockito.lenient().when(thesisRoleRepository.save(any(ThesisRole.class)))
				.thenAnswer(invocation -> invocation.getArgument(0));
		org.mockito.Mockito.lenient().when(thesisAssessmentRepository.save(any(ThesisAssessment.class)))
				.thenAnswer(invocation -> invocation.getArgument(0));

		testUser = EntityMockFactory.createUser("Test");
		testResearchGroup = EntityMockFactory.createResearchGroup("Test Research Group");
		testUser.setResearchGroup(testResearchGroup);
		testThesis = EntityMockFactory.createThesis("Test Thesis", testResearchGroup);
		EntityMockFactory.setupThesisRole(testThesis, testUser, ThesisRoleName.EXAMINER);
	}

	@Test
	void createThesis_WithValidData_CreatesThesis() {
		User examiner = EntityMockFactory.createUserWithGroup("Examiner", "supervisor");
		User supervisor = EntityMockFactory.createUserWithGroup("Supervisor", "advisor");
		User student = EntityMockFactory.createUserWithGroup("Student", "student");

		List<UUID> examinerIds = new ArrayList<>(List.of(examiner.getId()));
		List<UUID> supervisorIds = new ArrayList<>(List.of(supervisor.getId()));
		List<UUID> studentIds = new ArrayList<>(List.of(student.getId()));
		UUID researchGroupId = testResearchGroup.getId();

		when(userRepository.findAllById(examinerIds)).thenReturn(new ArrayList<>(List.of(examiner)));
		when(userRepository.findAllById(supervisorIds)).thenReturn(new ArrayList<>(List.of(supervisor)));
		when(userRepository.findAllById(studentIds)).thenReturn(new ArrayList<>(List.of(student)));
		when(thesisRepository.save(any(Thesis.class))).thenAnswer(invocation -> invocation.getArgument(0));
		when(currentUserProvider.getUser()).thenReturn(testUser);
		when(researchGroupRepository.findById(researchGroupId)).thenReturn(Optional.ofNullable(testResearchGroup));

		Thesis result = thesisService.createThesis(
				"Test Thesis",
				"Bachelor",
				"ENGLISH",
				examinerIds,
				supervisorIds,
				studentIds,
				List.of(),
				null,
				true,
				researchGroupId
		);

		assertNotNull(result);
		assertEquals("Test Thesis", result.getTitle());
		assertEquals("Bachelor", result.getType());
		verify(thesisRepository).save(any(Thesis.class));
		verify(mailingService).sendThesisCreatedEmail(any(), eq(result));
		verify(accessManagementService).addStudentGroup(eq(student));
	}

	private StudyProgram studyProgram(String name) {
		StudyProgram program = new StudyProgram();
		program.setId(UUID.randomUUID());
		program.setKey(name.toUpperCase());
		program.setName(name);
		return program;
	}

	private Thesis createThesisFor(User student, StudyProgram explicitStudyProgram) {
		User examiner = EntityMockFactory.createUserWithGroup("Examiner", "supervisor");
		User supervisor = EntityMockFactory.createUserWithGroup("Supervisor", "advisor");

		List<UUID> examinerIds = new ArrayList<>(List.of(examiner.getId()));
		List<UUID> supervisorIds = new ArrayList<>(List.of(supervisor.getId()));
		List<UUID> studentIds = new ArrayList<>(List.of(student.getId()));
		UUID researchGroupId = testResearchGroup.getId();

		when(userRepository.findAllById(examinerIds)).thenReturn(new ArrayList<>(List.of(examiner)));
		when(userRepository.findAllById(supervisorIds)).thenReturn(new ArrayList<>(List.of(supervisor)));
		when(userRepository.findAllById(studentIds)).thenReturn(new ArrayList<>(List.of(student)));
		when(thesisRepository.save(any(Thesis.class))).thenAnswer(invocation -> invocation.getArgument(0));
		when(currentUserProvider.getUser()).thenReturn(testUser);
		when(researchGroupRepository.findById(researchGroupId)).thenReturn(Optional.ofNullable(testResearchGroup));

		return thesisService.createThesis(
				"Test Thesis", "Bachelor", "ENGLISH", examinerIds, supervisorIds, studentIds, List.of(), null, false,
				researchGroupId, explicitStudyProgram);
	}

	@Test
	void createThesis_WithoutExplicitStudyProgram_TakesTheOneOfTheStudent() {
		User student = EntityMockFactory.createUserWithGroup("Student", "student");
		StudyProgram studentProgram = studyProgram("Informatics");
		student.setStudyProgram(studentProgram);

		Thesis result = createThesisFor(student, null);

		assertEquals(studentProgram, result.getStudyProgram());
	}

	@Test
	void createThesis_WithExplicitStudyProgram_PrefersItOverTheOneOfTheStudent() {
		User student = EntityMockFactory.createUserWithGroup("Student", "student");
		student.setStudyProgram(studyProgram("Informatics"));
		StudyProgram explicit = studyProgram("Management");

		Thesis result = createThesisFor(student, explicit);

		assertEquals(explicit, result.getStudyProgram());
	}

	@Test
	void createThesis_StudentWithoutStudyProgram_LeavesTheThesisWithoutOne() {
		User student = EntityMockFactory.createUserWithGroup("Student", "student");

		Thesis result = createThesisFor(student, null);

		assertNull(result.getStudyProgram());
	}

	@Test
	void createThesis_WithAdditionalStudentUsernames_MaterialisesAndAssignsStudentGroup() {
		User examiner = EntityMockFactory.createUserWithGroup("Examiner", "supervisor");
		User supervisor = EntityMockFactory.createUserWithGroup("Supervisor", "advisor");
		User keycloakStudent = EntityMockFactory.createUserWithGroup("Keycloak", "student");

		List<UUID> examinerIds = new ArrayList<>(List.of(examiner.getId()));
		List<UUID> supervisorIds = new ArrayList<>(List.of(supervisor.getId()));
		List<UUID> studentIds = new ArrayList<>();
		List<String> additionalUsernames = List.of("ab12cde");
		UUID researchGroupId = testResearchGroup.getId();

		when(userService.findOrCreateByUniversityId("ab12cde")).thenReturn(keycloakStudent);
		when(userRepository.findAllById(examinerIds)).thenReturn(new ArrayList<>(List.of(examiner)));
		when(userRepository.findAllById(supervisorIds)).thenReturn(new ArrayList<>(List.of(supervisor)));
		when(userRepository.findAllById(List.of(keycloakStudent.getId())))
				.thenReturn(new ArrayList<>(List.of(keycloakStudent)));
		when(thesisRepository.save(any(Thesis.class))).thenAnswer(invocation -> invocation.getArgument(0));
		when(currentUserProvider.getUser()).thenReturn(testUser);
		when(researchGroupRepository.findById(researchGroupId)).thenReturn(Optional.ofNullable(testResearchGroup));

		Thesis result = thesisService.createThesis(
				"Test Thesis",
				"Bachelor",
				"ENGLISH",
				examinerIds,
				supervisorIds,
				studentIds,
				additionalUsernames,
				null,
				true,
				researchGroupId
		);

		assertNotNull(result);
		verify(userService).findOrCreateByUniversityId("ab12cde");
		verify(accessManagementService).addStudentGroup(eq(keycloakStudent));
	}

	@Test
	void createThesis_WithUsernameDuplicatingExistingStudentId_DeduplicatesAndAssignsOnce() {
		User examiner = EntityMockFactory.createUserWithGroup("Examiner", "supervisor");
		User supervisor = EntityMockFactory.createUserWithGroup("Supervisor", "advisor");
		User student = EntityMockFactory.createUserWithGroup("Student", "student");

		List<UUID> examinerIds = new ArrayList<>(List.of(examiner.getId()));
		List<UUID> supervisorIds = new ArrayList<>(List.of(supervisor.getId()));
		List<UUID> studentIds = new ArrayList<>(List.of(student.getId()));
		List<String> additionalUsernames = List.of("dup1");
		UUID researchGroupId = testResearchGroup.getId();

		when(userService.findOrCreateByUniversityId("dup1")).thenReturn(student);
		when(userRepository.findAllById(examinerIds)).thenReturn(new ArrayList<>(List.of(examiner)));
		when(userRepository.findAllById(supervisorIds)).thenReturn(new ArrayList<>(List.of(supervisor)));
		when(userRepository.findAllById(studentIds)).thenReturn(new ArrayList<>(List.of(student)));
		when(thesisRepository.save(any(Thesis.class))).thenAnswer(invocation -> invocation.getArgument(0));
		when(currentUserProvider.getUser()).thenReturn(testUser);
		when(researchGroupRepository.findById(researchGroupId)).thenReturn(Optional.ofNullable(testResearchGroup));

		thesisService.createThesis(
				"Test Thesis",
				"Bachelor",
				"ENGLISH",
				examinerIds,
				supervisorIds,
				studentIds,
				additionalUsernames,
				null,
				true,
				researchGroupId
		);

		verify(userRepository).findAllById(studentIds);
		verify(accessManagementService, org.mockito.Mockito.times(1)).addStudentGroup(eq(student));
	}

	@Test
	void submitThesis_WithoutFile_ThrowsException() {
		testThesis.setFiles(new ArrayList<>());

		assertThrows(ResourceInvalidParametersException.class, () ->
				thesisService.submitThesis(testThesis)
		);
	}

	@Test
	void submitThesis_WithValidFile_SubmitsThesis() {
		ThesisFile file = new ThesisFile();
		file.setType("THESIS");
		testThesis.setFiles(List.of(file));
		when(thesisRepository.save(any(Thesis.class))).thenAnswer(invocation -> invocation.getArgument(0));

		Thesis result = thesisService.submitThesis(testThesis);

		assertEquals(ThesisState.SUBMITTED, result.getState());
		verify(thesisRepository).save(testThesis);
		verify(mailingService).sendFinalSubmissionEmail(testThesis);
	}

	@Test
	void uploadProposal_WithValidFile_UploadsProposal() {
		MultipartFile file = new MockMultipartFile(
				"proposal",
				"proposal.pdf",
				"application/pdf",
				"test content".getBytes()
		);
		when(uploadService.store(any(), any(), any())).thenReturn("stored-file");
		when(thesisRepository.save(any(Thesis.class))).thenAnswer(invocation -> invocation.getArgument(0));

		Thesis result = thesisService.uploadProposal(testThesis, file);

		assertNotNull(result);
		verify(uploadService).store(eq(file), any(), eq(UploadFileType.PDF));
		verify(thesisProposalRepository).save(any(ThesisProposal.class));
		verify(mailingService).sendProposalUploadedEmail(any(ThesisProposal.class));
	}

	@Test
	void acceptProposal_WithNoProposal_ThrowsException() {
		testThesis.setProposals(new ArrayList<>());

		assertThrows(ResourceNotFoundException.class, () ->
				thesisService.acceptProposal(testThesis)
		);
	}

	@Test
	void acceptProposal_WithValidProposal_AcceptsProposal() {
		ThesisProposal proposal = new ThesisProposal();
		testThesis.setProposals(List.of(proposal));
		when(thesisRepository.save(any(Thesis.class))).thenAnswer(invocation -> invocation.getArgument(0));

		Thesis result = thesisService.acceptProposal(testThesis);

		assertEquals(ThesisState.WRITING, result.getState());
		verify(thesisProposalRepository).save(any(ThesisProposal.class));
		verify(mailingService).sendProposalAcceptedEmail(any(ThesisProposal.class));
	}

	@Test
	void submitAssessment_WithValidData_CreatesAssessment() {
		when(thesisRepository.save(any(Thesis.class))).thenAnswer(invocation -> invocation.getArgument(0));

		Thesis result = thesisService.submitAssessment(
				testThesis,
				"Summary",
				"Positives",
				"Negatives",
				"A",
				null
		);

		assertEquals(ThesisState.ASSESSED, result.getState());
		verify(thesisAssessmentRepository).save(any(ThesisAssessment.class));
		verify(mailingService).sendAssessmentAddedEmail(any(ThesisAssessment.class));
	}

	@Test
	void gradeThesis_WithValidData_GradesThesis() {
		when(thesisRepository.save(any(Thesis.class))).thenAnswer(invocation -> invocation.getArgument(0));

		Thesis result = thesisService.gradeThesis(
				testThesis,
				"A",
				"Great work",
				ThesisVisibility.INTERNAL
		);

		assertEquals(ThesisState.GRADED, result.getState());
		assertEquals("A", result.getFinalGrade());
		assertEquals("Great work", result.getFinalFeedback());
		assertEquals(ThesisVisibility.INTERNAL, result.getVisibility());
		verify(thesisRepository).save(testThesis);
		verify(mailingService).sendFinalGradeEmail(testThesis);
	}

	@Test
	void revertToPreviousState_WithSingleState_ThrowsException() {
		testThesis.setStates(new HashSet<>(Set.of(
				stateChange(testThesis.getId(), ThesisState.PROPOSAL, Instant.parse("2026-01-01T10:00:00Z"))
		)));

		assertThrows(ResourceInvalidParametersException.class, () ->
				thesisService.revertToPreviousState(testThesis)
		);
	}

	@Test
	void revertToPreviousState_WithMultipleStates_RevertsAndDeletesLatest() {
		ThesisStateChange proposal = stateChange(testThesis.getId(), ThesisState.PROPOSAL, Instant.parse("2026-01-01T10:00:00Z"));
		ThesisStateChange writing = stateChange(testThesis.getId(), ThesisState.WRITING, Instant.parse("2026-02-01T10:00:00Z"));
		testThesis.setState(ThesisState.WRITING);
		testThesis.setStates(new HashSet<>(Set.of(proposal, writing)));
		when(thesisRepository.save(any(Thesis.class))).thenAnswer(invocation -> invocation.getArgument(0));

		Thesis result = thesisService.revertToPreviousState(testThesis);

		assertEquals(ThesisState.PROPOSAL, result.getState());
		verify(thesisStateChangeRepository).deleteById(writing.getId());
		verify(thesisRepository).save(testThesis);
	}

	@Test
	void revertToPreviousState_FromFinished_RestoresStudentGroup() {
		User student = EntityMockFactory.createUserWithGroup("Student", "student");
		EntityMockFactory.setupThesisRole(testThesis, student, ThesisRoleName.STUDENT);
		ThesisStateChange graded = stateChange(testThesis.getId(), ThesisState.GRADED, Instant.parse("2026-03-01T10:00:00Z"));
		ThesisStateChange finished = stateChange(testThesis.getId(), ThesisState.FINISHED, Instant.parse("2026-04-01T10:00:00Z"));
		testThesis.setState(ThesisState.FINISHED);
		testThesis.setStates(new HashSet<>(Set.of(graded, finished)));
		when(thesisRepository.save(any(Thesis.class))).thenAnswer(invocation -> invocation.getArgument(0));

		Thesis result = thesisService.revertToPreviousState(testThesis);

		assertEquals(ThesisState.GRADED, result.getState());
		verify(accessManagementService).addStudentGroup(student);
	}

	@Test
	void revertToPreviousState_FromDroppedOut_RestoresStudentGroup() {
		User student = EntityMockFactory.createUserWithGroup("Student", "student");
		EntityMockFactory.setupThesisRole(testThesis, student, ThesisRoleName.STUDENT);
		ThesisStateChange writing = stateChange(testThesis.getId(), ThesisState.WRITING, Instant.parse("2026-02-01T10:00:00Z"));
		ThesisStateChange dropped = stateChange(testThesis.getId(), ThesisState.DROPPED_OUT, Instant.parse("2026-03-01T10:00:00Z"));
		testThesis.setState(ThesisState.DROPPED_OUT);
		testThesis.setStates(new HashSet<>(Set.of(writing, dropped)));
		when(thesisRepository.save(any(Thesis.class))).thenAnswer(invocation -> invocation.getArgument(0));

		Thesis result = thesisService.revertToPreviousState(testThesis);

		assertEquals(ThesisState.WRITING, result.getState());
		verify(accessManagementService).addStudentGroup(student);
	}

	private ThesisStateChange stateChange(UUID thesisId, ThesisState state, Instant changedAt) {
		ThesisStateChangeId id = new ThesisStateChangeId();
		id.setThesisId(thesisId);
		id.setState(state);
		ThesisStateChange change = new ThesisStateChange();
		change.setId(id);
		change.setThesis(testThesis);
		change.setChangedAt(changedAt);
		return change;
	}

	@Test
	void completeThesis_RemovesStudentGroupIfNoOtherTheses() {
		User student = EntityMockFactory.createUserWithGroup("Student", "student");
		EntityMockFactory.setupThesisRole(testThesis, student, ThesisRoleName.STUDENT);

		when(thesisRepository.save(any(Thesis.class))).thenAnswer(invocation -> invocation.getArgument(0));
		when(thesisRepository.searchTheses(
				any(), any(), any(), any(), any(), any(), any(), any(), any()
		)).thenReturn(new PageImpl<>(Collections.emptyList()));

		Thesis result = thesisService.completeThesis(testThesis);

		assertEquals(ThesisState.FINISHED, result.getState());
		verify(thesisRepository).save(testThesis);
		verify(accessManagementService).removeStudentGroup(student);
	}

	@Test
	void requestChanges_anAutomaticReviewSkipsAFollowUpWhoseEntryAlreadyHasOne() {
		ThesisFeedback original = new ThesisFeedback();
		original.setId(UUID.randomUUID());
		original.setType(ThesisFeedbackType.THESIS);
		original.setFeedback("Original");
		original.setCompletedAt(java.time.Instant.now());
		testThesis.setFeedback(new ArrayList<>(List.of(original)));
		when(currentUserProvider.getUser()).thenReturn(testUser);
		when(thesisFeedbackRepository.findFollowedUpIds(any())).thenReturn(List.of(original.getId()));
		when(thesisFeedbackRepository.findCompletedIds(any())).thenReturn(List.of(original.getId()));
		when(thesisFeedbackRepository.saveAllAndFlush(any())).thenAnswer(invocation -> invocation.getArgument(0));

		// Another review linked the entry first. Failing here would throw away this review's other
		// findings, and saving the duplicate unlinked would start a second chain for the same defect.
		thesisService.requestChanges(testThesis, ThesisFeedbackType.THESIS, List.of(
				new RequestChangesPayload.RequestedChange("New finding", false, null, null, null),
				new RequestChangesPayload.RequestedChange("Duplicate follow-up", false, null, null, null,
						original.getId(), false)),
				ThesisFeedbackSource.AI, null);

		@SuppressWarnings("unchecked")
		org.mockito.ArgumentCaptor<List<ThesisFeedback>> saved = org.mockito.ArgumentCaptor.forClass(List.class);
		verify(thesisFeedbackRepository).saveAllAndFlush(saved.capture());
		assertEquals(1, saved.getValue().size());
		assertEquals("New finding", saved.getValue().getFirst().getFeedback());
	}

	@Test
	void requestChanges_aPersonSavingADuplicateFollowUpIsToldWhyBeforeAnythingIsWritten() {
		ThesisFeedback original = new ThesisFeedback();
		original.setId(UUID.randomUUID());
		original.setType(ThesisFeedbackType.THESIS);
		original.setFeedback("Original");
		original.setCompletedAt(java.time.Instant.now());
		testThesis.setFeedback(new ArrayList<>(List.of(original)));
		when(thesisFeedbackRepository.findFollowedUpIds(any())).thenReturn(List.of());
		when(thesisFeedbackRepository.findCompletedIds(any())).thenReturn(List.of(original.getId()));

		// Two follow-ups to the same entry in one batch: the second would be a second root.
		ResourceAlreadyExistsException error = assertThrows(ResourceAlreadyExistsException.class,
				() -> thesisService.requestChanges(testThesis, ThesisFeedbackType.THESIS, List.of(
						new RequestChangesPayload.RequestedChange("First", false, null, null, null, original.getId(), false),
						new RequestChangesPayload.RequestedChange("Second", false, null, null, null, original.getId(), false)),
						ThesisFeedbackSource.HUMAN, null));

		assertTrue(error.getMessage().contains("already has a follow-up"));
		org.mockito.Mockito.verify(thesisFeedbackRepository, org.mockito.Mockito.never()).save(any());
		org.mockito.Mockito.verify(thesisFeedbackRepository, org.mockito.Mockito.never()).saveAndFlush(any());
	}

	@Test
	void requestChanges_onlyTheOneSuccessorIndexIsReportedAsAConcurrentFollowUp() {
		ThesisFeedback original = new ThesisFeedback();
		original.setId(UUID.randomUUID());
		original.setType(ThesisFeedbackType.THESIS);
		original.setFeedback("Original");
		original.setCompletedAt(java.time.Instant.now());
		testThesis.setFeedback(new ArrayList<>(List.of(original)));
		when(thesisFeedbackRepository.findFollowedUpIds(any())).thenReturn(List.of());
		when(thesisFeedbackRepository.findCompletedIds(any())).thenReturn(List.of(original.getId()));
		List<RequestChangesPayload.RequestedChange> followUp = List.of(
				new RequestChangesPayload.RequestedChange("Follow-up", false, null, null, null, original.getId(), false));

		when(thesisFeedbackRepository.saveAllAndFlush(any())).thenThrow(new org.springframework.dao.DataIntegrityViolationException(
				"insert failed", new RuntimeException("duplicate key value violates unique constraint \"uq_thesis_feedback_follows_up_id\"")));
		assertThrows(ResourceAlreadyExistsException.class, () -> thesisService.requestChanges(testThesis,
				ThesisFeedbackType.THESIS, followUp, ThesisFeedbackSource.HUMAN, null));

		// The parent was deleted meanwhile: a different failure, not "another follow-up was saved".
		org.springframework.dao.DataIntegrityViolationException foreignKey = new org.springframework.dao.DataIntegrityViolationException(
				"insert failed", new RuntimeException("violates foreign key constraint \"fk_thesis_feedback_follows_up\""));
		org.mockito.Mockito.reset(thesisFeedbackRepository);
		when(thesisFeedbackRepository.findFollowedUpIds(any())).thenReturn(List.of());
		when(thesisFeedbackRepository.findCompletedIds(any())).thenReturn(List.of(original.getId()));
		when(thesisFeedbackRepository.saveAllAndFlush(any())).thenThrow(foreignKey);
		org.springframework.dao.DataIntegrityViolationException thrown = assertThrows(
				org.springframework.dao.DataIntegrityViolationException.class, () -> thesisService.requestChanges(testThesis,
						ThesisFeedbackType.THESIS, followUp, ThesisFeedbackSource.HUMAN, null));
		assertEquals(foreignKey, thrown);
	}

	// The service does not run in a transaction, so validation comes before the first write and
	// every notification follows the write it reports.

	private List<UUID> idsOf(User... users) {
		return java.util.Arrays.stream(users).map(User::getId).collect(java.util.stream.Collectors.toCollection(ArrayList::new));
	}

	private void stubRoleLookup(User examiner, User supervisor, User student) {
		when(userRepository.findAllById(idsOf(examiner))).thenReturn(new ArrayList<>(List.of(examiner)));
		when(userRepository.findAllById(idsOf(supervisor))).thenReturn(new ArrayList<>(List.of(supervisor)));
		when(userRepository.findAllById(idsOf(student))).thenReturn(new ArrayList<>(List.of(student)));
	}

	@Test
	void createThesis_WithInvalidRoles_WritesNothing() {
		User notAnExaminer = EntityMockFactory.createUserWithGroup("Advisor", "advisor");
		User supervisor = EntityMockFactory.createUserWithGroup("Supervisor", "advisor");
		User student = EntityMockFactory.createUserWithGroup("Student", "student");
		stubRoleLookup(notAnExaminer, supervisor, student);
		when(researchGroupRepository.findById(testResearchGroup.getId())).thenReturn(Optional.of(testResearchGroup));

		assertThrows(ResourceInvalidParametersException.class, () -> thesisService.createThesis(
				"Title", "Bachelor", "ENGLISH", idsOf(notAnExaminer), idsOf(supervisor), idsOf(student),
				List.of(), null, true, testResearchGroup.getId()));

		// No thesis without roles is left behind and nobody is notified.
		verify(thesisRepository, org.mockito.Mockito.never()).save(any(Thesis.class));
		verify(thesisRoleRepository, org.mockito.Mockito.never()).save(any(ThesisRole.class));
		verify(mailingService, org.mockito.Mockito.never()).sendThesisCreatedEmail(any(), any());
		verify(accessManagementService, org.mockito.Mockito.never()).addStudentGroup(any());
	}

	@Test
	void createThesis_ForAForeignResearchGroup_IsRefusedBeforeAnythingIsWritten() {
		User examiner = EntityMockFactory.createUserWithGroup("Examiner", "supervisor");
		User supervisor = EntityMockFactory.createUserWithGroup("Supervisor", "advisor");
		User student = EntityMockFactory.createUserWithGroup("Student", "student");
		when(researchGroupRepository.findById(testResearchGroup.getId())).thenReturn(Optional.of(testResearchGroup));
		doThrow(new org.springframework.security.access.AccessDeniedException("No access"))
				.when(currentUserProvider).assertCanAccessResearchGroup(testResearchGroup);

		// The check comes first: the roles are not even looked up, and nothing is saved.
		assertThrows(org.springframework.security.access.AccessDeniedException.class, () -> thesisService.createThesis(
				"Title", "Bachelor", "ENGLISH", idsOf(examiner), idsOf(supervisor), idsOf(student),
				List.of(), null, true, testResearchGroup.getId()));

		verify(thesisRepository, org.mockito.Mockito.never()).save(any(Thesis.class));
		verify(thesisRoleRepository, org.mockito.Mockito.never()).save(any(ThesisRole.class));
		verify(mailingService, org.mockito.Mockito.never()).sendThesisCreatedEmail(any(), any());
		verify(accessManagementService, org.mockito.Mockito.never()).addStudentGroup(any());
	}

	@Test
	void updateThesis_WithInvalidRoles_LeavesTheThesisUnchanged() {
		User notAnExaminer = EntityMockFactory.createUserWithGroup("Advisor", "advisor");
		User supervisor = EntityMockFactory.createUserWithGroup("Supervisor", "advisor");
		User student = EntityMockFactory.createUserWithGroup("Student", "student");
		stubRoleLookup(notAnExaminer, supervisor, student);
		when(researchGroupRepository.findById(testResearchGroup.getId())).thenReturn(Optional.of(testResearchGroup));
		String titleBefore = testThesis.getTitle();

		assertThrows(ResourceInvalidParametersException.class, () -> thesisService.updateThesis(
				testThesis, "New title", "Master", "GERMAN", ThesisVisibility.PUBLIC, Set.of("k"), null, null,
				idsOf(student), idsOf(supervisor), idsOf(notAnExaminer), List.of(), testResearchGroup.getId()));

		assertEquals(titleBefore, testThesis.getTitle());
		verify(thesisRepository, org.mockito.Mockito.never()).save(any(Thesis.class));
		verify(thesisRoleRepository, org.mockito.Mockito.never()).save(any(ThesisRole.class));
		verify(thesisRoleRepository, org.mockito.Mockito.never()).deleteAllById(any());
	}

	@Test
	void updateThesis_WithAnIncompleteStateChange_FailsBeforeAnyWrite() {
		when(researchGroupRepository.findById(testResearchGroup.getId())).thenReturn(Optional.of(testResearchGroup));
		String titleBefore = testThesis.getTitle();

		for (var state : List.of(
				new de.tum.cit.aet.thesis.thesis.controller.payload.ThesisStatePayload(ThesisState.WRITING, null),
				new de.tum.cit.aet.thesis.thesis.controller.payload.ThesisStatePayload(null, Instant.now()))) {
			assertThrows(ResourceInvalidParametersException.class, () -> thesisService.updateThesis(
					testThesis, "New title", "Master", "GERMAN", ThesisVisibility.PUBLIC, Set.of("k"), null, null,
					List.of(), List.of(), List.of(), List.of(state), testResearchGroup.getId()));
		}

		assertEquals(titleBefore, testThesis.getTitle());
		verify(thesisRepository, org.mockito.Mockito.never()).save(any(Thesis.class));
		verify(thesisRoleRepository, org.mockito.Mockito.never()).save(any(ThesisRole.class));
		verify(thesisStateChangeRepository, org.mockito.Mockito.never()).save(any());
	}

	@Test
	void createThesis_ForAnApplicationWithAThesis_CompletesItInsteadOfCreatingAnother() {
		// What an interrupted first attempt can leave: a thesis without roles, state history and study program.
		var application = new de.tum.cit.aet.thesis.core.application.entity.Application();
		application.setId(UUID.randomUUID());
		User examiner = EntityMockFactory.createUserWithGroup("Examiner", "supervisor");
		User supervisor = EntityMockFactory.createUserWithGroup("Supervisor", "advisor");
		User student = EntityMockFactory.createUserWithGroup("Student", "student");
		StudyProgram program = new StudyProgram();
		student.setStudyProgram(program);
		testThesis.setRoles(new ArrayList<>());
		testThesis.setStates(new java.util.HashSet<>());
		testThesis.setState(ThesisState.WRITING);
		stubRoleLookup(examiner, supervisor, student);
		when(researchGroupRepository.findById(testResearchGroup.getId())).thenReturn(Optional.of(testResearchGroup));
		when(thesisRepository.findFirstByApplicationId(application.getId())).thenReturn(Optional.of(testThesis));
		when(thesisRepository.save(any(Thesis.class))).thenAnswer(invocation -> invocation.getArgument(0));
		when(currentUserProvider.getUser()).thenReturn(testUser);

		Thesis result = thesisService.createThesis("Title", "Bachelor", "ENGLISH", idsOf(examiner), idsOf(supervisor),
				idsOf(student), List.of(), application, true, testResearchGroup.getId());

		assertEquals(testThesis, result);
		// No second thesis; the missing parts are written and the follow-up steps repeated, notification last.
		verify(thesisRepository, org.mockito.Mockito.times(1)).save(testThesis);
		assertEquals(3, testThesis.getRoles().size());
		assertEquals(1, testThesis.getStates().size());
		assertEquals(ThesisState.WRITING, testThesis.getStates().iterator().next().getId().getState());
		assertEquals(program, testThesis.getStudyProgram());
		var order = org.mockito.Mockito.inOrder(accessManagementService, mailingService);
		order.verify(accessManagementService).addStudentGroup(student);
		order.verify(mailingService).sendThesisCreatedEmail(testUser, testThesis);
	}

	@Test
	void createThesis_ForAnApplicationWithAThesis_KeepsItsStateHistoryAndStudyProgram() {
		var application = new de.tum.cit.aet.thesis.core.application.entity.Application();
		application.setId(UUID.randomUUID());
		User examiner = EntityMockFactory.createUserWithGroup("Examiner", "supervisor");
		User supervisor = EntityMockFactory.createUserWithGroup("Supervisor", "advisor");
		User student = EntityMockFactory.createUserWithGroup("Student", "student");
		StudyProgram existingProgram = new StudyProgram();
		testThesis.setStudyProgram(existingProgram);
		var existingChange = new de.tum.cit.aet.thesis.thesis.entity.ThesisStateChange();
		testThesis.setStates(new java.util.HashSet<>(Set.of(existingChange)));
		stubRoleLookup(examiner, supervisor, student);
		when(researchGroupRepository.findById(testResearchGroup.getId())).thenReturn(Optional.of(testResearchGroup));
		when(thesisRepository.findFirstByApplicationId(application.getId())).thenReturn(Optional.of(testThesis));
		when(currentUserProvider.getUser()).thenReturn(testUser);

		thesisService.createThesis("Title", "Bachelor", "ENGLISH", idsOf(examiner), idsOf(supervisor),
				idsOf(student), List.of(), application, false, testResearchGroup.getId());

		assertEquals(Set.of(existingChange), testThesis.getStates());
		assertEquals(existingProgram, testThesis.getStudyProgram());
		verify(thesisStateChangeRepository, org.mockito.Mockito.never()).save(any());
		verify(thesisRepository, org.mockito.Mockito.never()).save(any(Thesis.class));
		verify(mailingService, org.mockito.Mockito.never()).sendThesisCreatedEmail(any(), any());
	}

	@Test
	void updateThesis_WithOnlyOneDate_FailsBeforeAnyWrite() {
		when(researchGroupRepository.findById(testResearchGroup.getId())).thenReturn(Optional.of(testResearchGroup));

		assertThrows(ResourceInvalidParametersException.class, () -> thesisService.updateThesis(
				testThesis, "New title", "Master", "GERMAN", ThesisVisibility.PUBLIC, Set.of(), Instant.now(), null,
				List.of(), List.of(), List.of(), List.of(), testResearchGroup.getId()));

		verify(thesisRepository, org.mockito.Mockito.never()).save(any(Thesis.class));
		verify(userRepository, org.mockito.Mockito.never()).findAllById(any());
	}

	@Test
	void updateThesis_SavesTheThesisThenTheRolesThenTheStateChanges() {
		User newExaminer = EntityMockFactory.createUserWithGroup("Examiner", "supervisor");
		User supervisor = EntityMockFactory.createUserWithGroup("Supervisor", "advisor");
		User student = EntityMockFactory.createUserWithGroup("Student", "student");
		stubRoleLookup(newExaminer, supervisor, student);
		when(researchGroupRepository.findById(testResearchGroup.getId())).thenReturn(Optional.of(testResearchGroup));
		when(currentUserProvider.getUser()).thenReturn(testUser);
		when(thesisRepository.save(any(Thesis.class))).thenAnswer(invocation -> invocation.getArgument(0));
		testThesis.setRoles(new ArrayList<>());

		Thesis result = thesisService.updateThesis(
				testThesis, "New title", "Master", "GERMAN", ThesisVisibility.PUBLIC, Set.of("k"), null, null,
				idsOf(student), idsOf(supervisor), idsOf(newExaminer),
				List.of(new de.tum.cit.aet.thesis.thesis.controller.payload.ThesisStatePayload(ThesisState.WRITING, Instant.now())),
				testResearchGroup.getId());

		var order = org.mockito.Mockito.inOrder(thesisRepository, thesisRoleRepository, thesisStateChangeRepository);
		order.verify(thesisRepository).save(testThesis);
		order.verify(thesisRoleRepository, org.mockito.Mockito.times(3)).save(any(ThesisRole.class));
		assertEquals("New title", result.getTitle());
		assertEquals(3, result.getRoles().size());
	}

	@Test
	void closeThesis_SavesTheThesisBeforeItRemovesTheStudentRoleAndNotifies() {
		User student = EntityMockFactory.createUserWithGroup("Student", "student");
		EntityMockFactory.setupThesisRole(testThesis, student, ThesisRoleName.STUDENT);
		testThesis.setState(ThesisState.WRITING);
		when(currentUserProvider.getUser()).thenReturn(testUser);
		when(thesisRepository.save(any(Thesis.class))).thenAnswer(invocation -> invocation.getArgument(0));
		when(thesisRepository.searchTheses(any(), any(), any(), any(), any(), any(), any(), any(), any()))
				.thenReturn(new PageImpl<>(List.of()));

		Thesis result = thesisService.closeThesis(testThesis);

		assertEquals(ThesisState.DROPPED_OUT, result.getState());
		var order = org.mockito.Mockito.inOrder(thesisRepository, accessManagementService, mailingService);
		order.verify(thesisRepository).save(testThesis);
		order.verify(accessManagementService).removeStudentGroup(student);
		order.verify(mailingService).sendThesisClosedEmail(testUser, testThesis);
	}

	@Test
	void closeThesis_KeepsTheStudentRoleWhileAnotherThesisIsPending() {
		User student = EntityMockFactory.createUserWithGroup("Student", "student");
		EntityMockFactory.setupThesisRole(testThesis, student, ThesisRoleName.STUDENT);
		testThesis.setState(ThesisState.WRITING);
		when(currentUserProvider.getUser()).thenReturn(testUser);
		when(thesisRepository.save(any(Thesis.class))).thenAnswer(invocation -> invocation.getArgument(0));
		when(thesisRepository.searchTheses(any(), any(), any(), any(), any(), any(), any(), any(), any()))
				.thenReturn(new PageImpl<>(List.of(EntityMockFactory.createThesis("Other", testResearchGroup))));

		thesisService.closeThesis(testThesis);

		verify(accessManagementService, org.mockito.Mockito.never()).removeStudentGroup(any());
		verify(mailingService).sendThesisClosedEmail(testUser, testThesis);
	}

	@Test
	void closeThesis_OfACompletedThesis_ChangesNothing() {
		testThesis.setState(ThesisState.FINISHED);

		assertThrows(ResourceInvalidParametersException.class, () -> thesisService.closeThesis(testThesis));

		verify(thesisRepository, org.mockito.Mockito.never()).save(any(Thesis.class));
		verify(mailingService, org.mockito.Mockito.never()).sendThesisClosedEmail(any(), any());
	}

	@Test
	void submitThesis_NotifiesOnlyAfterTheThesisIsSaved() {
		ThesisFile file = new ThesisFile();
		file.setType("THESIS");
		testThesis.setFiles(List.of(file));
		when(thesisRepository.save(any(Thesis.class))).thenAnswer(invocation -> invocation.getArgument(0));

		thesisService.submitThesis(testThesis);

		var order = org.mockito.Mockito.inOrder(thesisRepository, mailingService);
		order.verify(thesisRepository).save(testThesis);
		order.verify(mailingService).sendFinalSubmissionEmail(testThesis);
	}

	@Test
	void acceptProposal_SavesTheThesisBeforeItNotifies() {
		ThesisProposal proposal = new ThesisProposal();
		proposal.setId(UUID.randomUUID());
		testThesis.setProposals(new ArrayList<>(List.of(proposal)));
		when(currentUserProvider.getUser()).thenReturn(testUser);
		when(thesisRepository.save(any(Thesis.class))).thenAnswer(invocation -> invocation.getArgument(0));

		Thesis result = thesisService.acceptProposal(testThesis);

		assertEquals(ThesisState.WRITING, result.getState());
		var order = org.mockito.Mockito.inOrder(thesisProposalRepository, thesisRepository, mailingService);
		order.verify(thesisProposalRepository).save(proposal);
		order.verify(thesisRepository).save(testThesis);
		order.verify(mailingService).sendProposalAcceptedEmail(proposal);
	}

	@Test
	void uploadProposal_NotifiesOnlyAfterTheThesisIsSaved() {
		MultipartFile file = new MockMultipartFile("proposal", "proposal.pdf", "application/pdf", "x".getBytes());
		when(uploadService.store(any(), any(), any())).thenReturn("stored-file");
		when(thesisRepository.save(any(Thesis.class))).thenAnswer(invocation -> invocation.getArgument(0));

		thesisService.uploadProposal(testThesis, file);

		var order = org.mockito.Mockito.inOrder(thesisProposalRepository, abstractAutoFillService, thesisRepository, mailingService);
		order.verify(thesisProposalRepository).save(any(ThesisProposal.class));
		order.verify(abstractAutoFillService).process(eq(testThesis), eq(file));
		order.verify(thesisRepository).save(testThesis);
		order.verify(mailingService).sendProposalUploadedEmail(any(ThesisProposal.class));
	}

	@Test
	void submitAssessment_SavesTheComponentsWithTheAssessmentInOneCall() {
		when(thesisRepository.save(any(Thesis.class))).thenAnswer(invocation -> invocation.getArgument(0));
		when(currentUserProvider.getUser()).thenReturn(testUser);

		thesisService.submitAssessment(testThesis, "Summary", "Positives", "Negatives", "1.7", List.of(
				new de.tum.cit.aet.thesis.thesis.controller.payload.GradeComponentPayload(
						"Thesis", java.math.BigDecimal.valueOf(70), false, java.math.BigDecimal.valueOf(1.7)),
				new de.tum.cit.aet.thesis.thesis.controller.payload.GradeComponentPayload(
						"Presentation", java.math.BigDecimal.valueOf(30), false, java.math.BigDecimal.valueOf(2.0))));

		org.mockito.ArgumentCaptor<ThesisAssessment> saved = org.mockito.ArgumentCaptor.forClass(ThesisAssessment.class);
		// One call: the assessment and its components exist together or not at all.
		verify(thesisAssessmentRepository, org.mockito.Mockito.times(1)).save(saved.capture());
		assertEquals(List.of("Thesis", "Presentation"),
				saved.getValue().getGradeComponents().stream().map(component -> component.getName()).toList());
		assertEquals(List.of(0, 1),
				saved.getValue().getGradeComponents().stream().map(component -> component.getPosition()).toList());
		assertTrue(saved.getValue().getGradeComponents().stream().allMatch(component -> component.getAssessment() == saved.getValue()));
		var order = org.mockito.Mockito.inOrder(thesisAssessmentRepository, thesisRepository, mailingService);
		order.verify(thesisAssessmentRepository).save(any(ThesisAssessment.class));
		order.verify(thesisRepository).save(testThesis);
		order.verify(mailingService).sendAssessmentAddedEmail(any(ThesisAssessment.class));
	}

	@Test
	void submitAssessment_WithInvalidGradeComponents_WritesNothing() {
		assertThrows(ResourceInvalidParametersException.class, () -> thesisService.submitAssessment(
				testThesis, "Summary", "Positives", "Negatives", "1.7", List.of(
						new de.tum.cit.aet.thesis.thesis.controller.payload.GradeComponentPayload(
								"Thesis", java.math.BigDecimal.valueOf(70), false, java.math.BigDecimal.valueOf(9)))));

		verify(thesisAssessmentRepository, org.mockito.Mockito.never()).save(any(ThesisAssessment.class));
		verify(thesisRepository, org.mockito.Mockito.never()).save(any(Thesis.class));
		verify(mailingService, org.mockito.Mockito.never()).sendAssessmentAddedEmail(any());
	}

	@Test
	void requestChanges_SavesAllNewFeedbackInOneCall() {
		when(currentUserProvider.getUser()).thenReturn(testUser);
		when(thesisFeedbackRepository.saveAllAndFlush(any())).thenAnswer(invocation -> invocation.getArgument(0));
		testThesis.setFeedback(new ArrayList<>());

		Thesis result = thesisService.requestChanges(testThesis, ThesisFeedbackType.THESIS, List.of(
				new RequestChangesPayload.RequestedChange("First", false, null, null, null),
				new RequestChangesPayload.RequestedChange("Second", true, null, null, null)));

		@SuppressWarnings("unchecked")
		org.mockito.ArgumentCaptor<List<ThesisFeedback>> saved = org.mockito.ArgumentCaptor.forClass(List.class);
		// A single repository call is a single transaction: the batch is saved as a whole or not at all.
		verify(thesisFeedbackRepository, org.mockito.Mockito.times(1)).saveAllAndFlush(saved.capture());
		assertEquals(List.of("First", "Second"), saved.getValue().stream().map(ThesisFeedback::getFeedback).toList());
		assertEquals(2, result.getFeedback().size());
		assertNull(saved.getValue().get(0).getCompletedAt());
		assertNotNull(saved.getValue().get(1).getCompletedAt());
	}

	@Test
	void requestChanges_WithAFollowUpToAnUnknownEntry_WritesNothing() {
		testThesis.setFeedback(new ArrayList<>());

		assertThrows(ResourceInvalidParametersException.class, () -> thesisService.requestChanges(
				testThesis, ThesisFeedbackType.THESIS, List.of(
						new RequestChangesPayload.RequestedChange("Fine", false, null, null, null),
						new RequestChangesPayload.RequestedChange("Follow-up", false, null, null, null,
								UUID.randomUUID(), false))));

		verify(thesisFeedbackRepository, org.mockito.Mockito.never()).saveAllAndFlush(any());
		assertTrue(testThesis.getFeedback().isEmpty());
	}
}
