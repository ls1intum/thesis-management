package de.tum.cit.aet.thesis.thesis.service;

import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.eq;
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
				thesisRoleRepository, thesisRepository, thesisStateChangeRepository,
				userRepository, thesisProposalRepository, thesisAssessmentRepository,
				uploadService, mailingService, accessManagementService,
				thesisFeedbackRepository, thesisFileRepository,
				currentUserProviderProvider, researchGroupRepository, researchGroupSettingsService,
				userService, abstractAutoFillService
		);
		when(currentUserProviderProvider.getObject()).thenReturn(currentUserProvider);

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
		when(thesisRepository.saveAndFlush(any(Thesis.class))).thenAnswer(invocation -> invocation.getArgument(0));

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
		verify(thesisRepository).saveAndFlush(testThesis);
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
				any(), any(), any(), any(), any(), any(), any(), any()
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
		when(thesisFeedbackRepository.save(any(ThesisFeedback.class))).thenAnswer(invocation -> invocation.getArgument(0));

		// Another review linked the entry first. Failing here would throw away this review's other
		// findings, and saving the duplicate unlinked would start a second chain for the same defect.
		thesisService.requestChanges(testThesis, ThesisFeedbackType.THESIS, List.of(
				new RequestChangesPayload.RequestedChange("New finding", false, null, null, null),
				new RequestChangesPayload.RequestedChange("Duplicate follow-up", false, null, null, null,
						original.getId(), false)),
				ThesisFeedbackSource.AI, null);

		org.mockito.ArgumentCaptor<ThesisFeedback> saved = org.mockito.ArgumentCaptor.forClass(ThesisFeedback.class);
		verify(thesisFeedbackRepository).save(saved.capture());
		assertEquals("New finding", saved.getValue().getFeedback());
		org.mockito.Mockito.verify(thesisFeedbackRepository, org.mockito.Mockito.never()).saveAndFlush(any());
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

		when(thesisFeedbackRepository.saveAndFlush(any())).thenThrow(new org.springframework.dao.DataIntegrityViolationException(
				"insert failed", new RuntimeException("duplicate key value violates unique constraint \"uq_thesis_feedback_follows_up_id\"")));
		assertThrows(ResourceAlreadyExistsException.class, () -> thesisService.requestChanges(testThesis,
				ThesisFeedbackType.THESIS, followUp, ThesisFeedbackSource.HUMAN, null));

		// The parent was deleted meanwhile: a different failure, not "another follow-up was saved".
		org.springframework.dao.DataIntegrityViolationException foreignKey = new org.springframework.dao.DataIntegrityViolationException(
				"insert failed", new RuntimeException("violates foreign key constraint \"fk_thesis_feedback_follows_up\""));
		org.mockito.Mockito.reset(thesisFeedbackRepository);
		when(thesisFeedbackRepository.findFollowedUpIds(any())).thenReturn(List.of());
		when(thesisFeedbackRepository.findCompletedIds(any())).thenReturn(List.of(original.getId()));
		when(thesisFeedbackRepository.saveAndFlush(any())).thenThrow(foreignKey);
		org.springframework.dao.DataIntegrityViolationException thrown = assertThrows(
				org.springframework.dao.DataIntegrityViolationException.class, () -> thesisService.requestChanges(testThesis,
						ThesisFeedbackType.THESIS, followUp, ThesisFeedbackSource.HUMAN, null));
		assertEquals(foreignKey, thrown);
	}
}
