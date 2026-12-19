package de.tum.cit.aet.thesis.core.admin.service;

import static org.assertj.core.api.Assertions.assertThat;

import de.tum.cit.aet.thesis.core.dto.TaskDto;
import de.tum.cit.aet.thesis.core.group.entity.ResearchGroup;
import de.tum.cit.aet.thesis.core.group.repository.ResearchGroupRepository;
import de.tum.cit.aet.thesis.core.user.entity.User;
import de.tum.cit.aet.thesis.core.user.repository.UserRepository;
import de.tum.cit.aet.thesis.core.utility.BackgroundSessionRunner;
import de.tum.cit.aet.thesis.mock.BaseIntegrationTest;
import de.tum.cit.aet.thesis.presentation.constants.ThesisPresentationState;
import de.tum.cit.aet.thesis.presentation.constants.ThesisPresentationType;
import de.tum.cit.aet.thesis.presentation.constants.ThesisPresentationVisibility;
import de.tum.cit.aet.thesis.presentation.entity.ThesisPresentation;
import de.tum.cit.aet.thesis.presentation.repository.ThesisPresentationRepository;
import de.tum.cit.aet.thesis.proposal.entity.ThesisProposal;
import de.tum.cit.aet.thesis.proposal.repository.ThesisProposalRepository;
import de.tum.cit.aet.thesis.thesis.constants.ThesisRoleName;
import de.tum.cit.aet.thesis.thesis.constants.ThesisState;
import de.tum.cit.aet.thesis.thesis.constants.ThesisVisibility;
import de.tum.cit.aet.thesis.thesis.dto.ThesisTaskRow;
import de.tum.cit.aet.thesis.thesis.entity.Thesis;
import de.tum.cit.aet.thesis.thesis.entity.ThesisRole;
import de.tum.cit.aet.thesis.thesis.entity.jsonb.ThesisMetadata;
import de.tum.cit.aet.thesis.thesis.entity.key.ThesisRoleId;
import de.tum.cit.aet.thesis.thesis.repository.ThesisRepository;
import de.tum.cit.aet.thesis.thesis.repository.ThesisRoleRepository;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.test.context.DynamicPropertyRegistry;
import org.springframework.test.context.DynamicPropertySource;
import org.testcontainers.junit.jupiter.Testcontainers;

import java.time.Instant;
import java.time.temporal.ChronoUnit;
import java.util.ArrayList;
import java.util.HashSet;
import java.util.List;

/** The tasks of a user are computed from one projection of their unfinished theses; these tests pin the rules. */
@Testcontainers
class DashboardServiceIntegrationTest extends BaseIntegrationTest {
	@DynamicPropertySource
	static void configureDynamicProperties(DynamicPropertyRegistry registry) {
		configureProperties(registry);
	}

	@Autowired private DashboardService dashboardService;
	@Autowired private ThesisRepository thesisRepository;
	@Autowired private ThesisRoleRepository thesisRoleRepository;
	@Autowired private ThesisProposalRepository thesisProposalRepository;
	@Autowired private ThesisPresentationRepository thesisPresentationRepository;
	@Autowired private UserRepository userRepository;
	@Autowired private ResearchGroupRepository researchGroupRepository;
	@Autowired private BackgroundSessionRunner sessionRunner;

	private ResearchGroup group;
	private User supervisor;
	private User student;

	@BeforeEach
	void createUsers() throws Exception {
		TestUser supervisorUser = createRandomTestUser(List.of("supervisor", "advisor"));
		group = researchGroupRepository.findById(createTestResearchGroup("Dashboard group", supervisorUser.universityId())).orElseThrow();
		supervisor = userRepository.findById(supervisorUser.userId()).orElseThrow();
		student = userRepository.findById(createRandomTestUser(List.of("student")).userId()).orElseThrow();
	}

	private Thesis thesis(String title, ThesisState state, ResearchGroup researchGroup) {
		Thesis thesis = new Thesis();
		thesis.setTitle(title);
		thesis.setType("MASTER");
		thesis.setLanguage("ENGLISH");
		thesis.setMetadata(ThesisMetadata.getEmptyMetadata());
		thesis.setVisibility(ThesisVisibility.INTERNAL);
		thesis.setKeywords(new HashSet<>());
		thesis.setState(state);
		thesis.setCreatedAt(Instant.now());
		thesis.setResearchGroup(researchGroup);
		thesis.setAbstractField("An abstract");
		thesis.setInfo("Some info");
		thesis.setStartDate(Instant.now().minus(100, ChronoUnit.DAYS));
		thesis.setEndDate(Instant.now().plus(100, ChronoUnit.DAYS));
		return thesis;
	}

	private Thesis save(Thesis thesis, User user, ThesisRoleName... roles) {
		Thesis saved = thesisRepository.save(thesis);
		int position = 0;
		for (ThesisRoleName name : roles) {
			ThesisRoleId id = new ThesisRoleId();
			id.setThesisId(saved.getId());
			id.setUserId(user.getId());
			id.setRole(name);
			ThesisRole role = new ThesisRole();
			role.setId(id);
			role.setThesis(saved);
			role.setUser(user);
			role.setPosition(position++);
			role.setAssignedBy(supervisor);
			role.setAssignedAt(Instant.now());
			thesisRoleRepository.save(role);
		}
		return saved;
	}

	private void presentation(Thesis thesis, ThesisPresentationState state) {
		ThesisPresentation presentation = new ThesisPresentation();
		presentation.setThesis(thesis);
		presentation.setState(state);
		presentation.setType(ThesisPresentationType.FINAL);
		presentation.setVisibility(ThesisPresentationVisibility.PUBLIC);
		presentation.setLocation("Room");
		presentation.setStreamUrl("http://stream");
		presentation.setLanguage("English");
		presentation.setScheduledAt(Instant.now().plus(5, ChronoUnit.DAYS));
		presentation.setCreatedAt(Instant.now());
		presentation.setCreatedBy(supervisor);
		thesisPresentationRepository.save(presentation);
	}

	private void proposal(Thesis thesis) {
		ThesisProposal proposal = new ThesisProposal();
		proposal.setThesis(thesis);
		proposal.setProposalFilename("proposal.pdf");
		proposal.setCreatedAt(Instant.now());
		proposal.setCreatedBy(student);
		thesisProposalRepository.save(proposal);
	}

	private List<TaskDto> tasksOf(User user) {
		List<TaskDto> tasks = new ArrayList<>();
		sessionRunner.run(() -> tasks.addAll(dashboardService.getTasks(userRepository.findById(user.getId()).orElseThrow())));
		return tasks;
	}

	private static List<String> messages(List<TaskDto> tasks) {
		return tasks.stream().map(TaskDto::message).toList();
	}

	@Test
	void aSupervisorGetsOneTaskForEveryDraftedPresentation() {
		Thesis thesis = save(thesis("Drafts", ThesisState.WRITING, group), supervisor, ThesisRoleName.SUPERVISOR);
		presentation(thesis, ThesisPresentationState.DRAFTED);
		presentation(thesis, ThesisPresentationState.DRAFTED);
		presentation(thesis, ThesisPresentationState.SCHEDULED);

		List<TaskDto> drafts = tasksOf(supervisor).stream()
				.filter(task -> task.message().contains("presentation draft")).toList();

		assertThat(drafts).hasSize(2);
		assertThat(drafts).allMatch(task -> task.priority().intValue() == 80 && task.link().equals("/theses/" + thesis.getId()));
	}

	@Test
	void aUserWithSeveralRolesOnOneThesisGetsEachTaskOnce() {
		Thesis thesis = thesis("Both roles", ThesisState.WRITING, group);
		thesis.setEndDate(Instant.now().plus(10, ChronoUnit.DAYS));
		save(thesis, student, ThesisRoleName.STUDENT, ThesisRoleName.SUPERVISOR);

		List<String> messages = messages(tasksOf(student));

		// The presentation task is asked of both roles, and the thesis is still only listed once.
		assertThat(messages).filteredOn(message -> message.startsWith("Schedule a presentation date")).hasSize(1);
		assertThat(messages).filteredOn(message -> message.startsWith("Submit your final thesis")).hasSize(1);
	}

	@Test
	void aWhitespaceOnlyAbstractCountsAsBlank() {
		Thesis thesis = thesis("Blank abstract", ThesisState.WRITING, group);
		thesis.setAbstractField("  \n\t ");
		save(thesis, student, ThesisRoleName.STUDENT);

		assertThat(messages(tasksOf(student))).anyMatch(message -> message.startsWith("Add the abstract and additional information"));
	}

	@Test
	void aThesisWithAbstractAndInfoNeedsNoTextTask() {
		save(thesis("Complete", ThesisState.WRITING, group), student, ThesisRoleName.STUDENT);

		assertThat(messages(tasksOf(student))).noneMatch(message -> message.startsWith("Add the abstract and additional information"));
	}

	@Test
	void aLongBlankPrefixIsStillJudgedByItsFirstCharacters() {
		Thesis thesis = thesis("Real abstract after spaces", ThesisState.WRITING, group);
		thesis.setAbstractField("   Starts with spaces but has a text");
		save(thesis, student, ThesisRoleName.STUDENT);

		assertThat(messages(tasksOf(student))).noneMatch(message -> message.startsWith("Add the abstract and additional information"));
	}

	@Test
	void aTextThatStartsWithLongBlankRunButHasContentCountsAsPresent() {
		// The query only reads the first characters; a blank start must not decide on its own.
		Thesis thesis = thesis("Long blank start", ThesisState.WRITING, group);
		thesis.setAbstractField(" ".repeat(ThesisTaskRow.PREFIX_LENGTH) + "Actual abstract");
		thesis.setInfo("\n".repeat(ThesisTaskRow.PREFIX_LENGTH + 10) + "Actual info");
		save(thesis, student, ThesisRoleName.STUDENT);

		assertThat(messages(tasksOf(student))).noneMatch(message -> message.startsWith("Add the abstract and additional information"));
	}

	@Test
	void aTextThatIsBlankBeyondTheReadCharactersCountsAsMissing() {
		Thesis thesis = thesis("Long blank text", ThesisState.WRITING, group);
		thesis.setAbstractField(" \t\n".repeat(ThesisTaskRow.PREFIX_LENGTH));
		save(thesis, student, ThesisRoleName.STUDENT);

		assertThat(messages(tasksOf(student))).anyMatch(message -> message.startsWith("Add the abstract and additional information"));
	}

	@Test
	void finishedAndDroppedThesesCreateNoTasks() {
		save(thesis("Finished", ThesisState.FINISHED, group), student, ThesisRoleName.STUDENT);
		save(thesis("Dropped", ThesisState.DROPPED_OUT, group), student, ThesisRoleName.STUDENT);

		assertThat(tasksOf(student)).isEmpty();
	}

	@Test
	void aSupervisorOnlySeesThesesOfTheirOwnResearchGroup() throws Exception {
		ResearchGroup otherGroup = researchGroupRepository.findById(createTestResearchGroup("Other group",
				createRandomTestUser(List.of("supervisor")).universityId())).orElseThrow();
		Thesis other = thesis("Other group thesis", ThesisState.SUBMITTED, otherGroup);
		other.setStartDate(null);
		save(other, supervisor, ThesisRoleName.SUPERVISOR);
		Thesis own = thesis("Own group thesis", ThesisState.SUBMITTED, group);
		save(own, supervisor, ThesisRoleName.SUPERVISOR);

		List<String> messages = messages(tasksOf(supervisor));

		assertThat(messages).anyMatch(message -> message.contains("Own group thesis"));
		assertThat(messages).noneMatch(message -> message.contains("Other group thesis"));
	}

	@Test
	void proposalTasksDependOnWhetherAProposalWasUploaded() {
		Thesis withoutProposal = save(thesis("No proposal", ThesisState.PROPOSAL, group), student, ThesisRoleName.STUDENT);
		Thesis withProposal = thesis("With proposal", ThesisState.PROPOSAL, group);
		withProposal = save(withProposal, student, ThesisRoleName.STUDENT);
		proposal(withProposal);

		List<String> studentMessages = messages(tasksOf(student));

		assertThat(studentMessages).anyMatch(message -> message.equals("Add a proposal to thesis \"No proposal\""));
		assertThat(studentMessages).noneMatch(message -> message.equals("Add a proposal to thesis \"With proposal\""));
		assertThat(withoutProposal.getId()).isNotEqualTo(withProposal.getId());
	}

	@Test
	void aSupervisorIsAskedToReviewASubmittedProposal() {
		Thesis withProposal = save(thesis("Proposal sent", ThesisState.PROPOSAL, group), supervisor, ThesisRoleName.SUPERVISOR);
		proposal(withProposal);
		save(thesis("Proposal missing", ThesisState.PROPOSAL, group), supervisor, ThesisRoleName.SUPERVISOR);

		List<String> messages = messages(tasksOf(supervisor));

		assertThat(messages).anyMatch(message -> message.startsWith("A proposal was submitted to thesis \"Proposal sent\""));
		assertThat(messages).noneMatch(message -> message.startsWith("A proposal was submitted to thesis \"Proposal missing\""));
	}

	@Test
	void tasksAreOrderedByPriorityHighestFirst() {
		save(thesis("Submitted", ThesisState.SUBMITTED, group), supervisor, ThesisRoleName.SUPERVISOR);
		Thesis noDates = thesis("No dates", ThesisState.WRITING, group);
		noDates.setStartDate(null);
		save(noDates, supervisor, ThesisRoleName.SUPERVISOR);
		save(thesis("Graded", ThesisState.GRADED, group), supervisor, ThesisRoleName.EXAMINER);

		List<Integer> priorities = tasksOf(supervisor).stream().map(task -> task.priority().intValue()).toList();

		assertThat(priorities).isNotEmpty().isSortedAccordingTo(java.util.Comparator.reverseOrder());
		assertThat(priorities).contains(100, 50, 20);
	}
}
