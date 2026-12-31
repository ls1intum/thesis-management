package de.tum.cit.aet.thesis.core.admin.service;

import static org.assertj.core.api.Assertions.assertThat;

import de.tum.cit.aet.thesis.core.dto.TaskDto;
import de.tum.cit.aet.thesis.core.group.entity.ResearchGroup;
import de.tum.cit.aet.thesis.core.group.entity.ResearchGroupSettings;
import de.tum.cit.aet.thesis.core.group.repository.ResearchGroupRepository;
import de.tum.cit.aet.thesis.core.group.repository.ResearchGroupSettingsRepository;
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
	@Autowired private ResearchGroupSettingsRepository researchGroupSettingsRepository;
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
			addRole(saved, user, name, position++);
		}
		return saved;
	}

	private void addRole(Thesis thesis, User user, ThesisRoleName name, int position) {
		ThesisRoleId id = new ThesisRoleId();
		id.setThesisId(thesis.getId());
		id.setUserId(user.getId());
		id.setRole(name);
		ThesisRole role = new ThesisRole();
		role.setId(id);
		role.setThesis(thesis);
		role.setUser(user);
		role.setPosition(position);
		role.setAssignedBy(supervisor);
		role.setAssignedAt(Instant.now());
		thesisRoleRepository.save(role);
	}

	/** Adds students in the given order. */
	private void addStudents(Thesis thesis, String... names) throws Exception {
		for (int i = 0; i < names.length; i++) {
			User user = userRepository.findById(createRandomTestUser(List.of("student")).userId()).orElseThrow();
			user.setFirstName(names[i].split(" ")[0]);
			user.setLastName(names[i].split(" ")[1]);
			addRole(thesis, userRepository.save(user), ThesisRoleName.STUDENT, i);
		}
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

	private static List<String> titles(List<TaskDto> tasks) {
		return tasks.stream().map(TaskDto::title).toList();
	}

	private static TaskDto withLabel(List<TaskDto> tasks, String actionLabel) {
		return tasks.stream().filter(task -> task.actionLabel().equals(actionLabel)).findFirst().orElseThrow();
	}

	private static void assertTask(TaskDto task, String title, String subtitle) {
		assertThat(task.title()).isEqualTo(title);
		assertThat(task.subtitle()).isEqualTo(subtitle);
	}

	@Test
	void supervisorTasksNameTheStudentTheThesisAndTheAction() throws Exception {
		Thesis noDates = thesis("No dates", ThesisState.WRITING, group);
		noDates.setEndDate(null);
		addStudents(save(noDates, supervisor, ThesisRoleName.SUPERVISOR), "Ada Lovelace");
		Thesis proposal = save(thesis("New proposal", ThesisState.PROPOSAL, group), supervisor, ThesisRoleName.SUPERVISOR);
		addStudents(proposal, "Grace Hopper");
		proposal(proposal);
		Thesis draft = save(thesis("New date", ThesisState.ASSESSED, group), supervisor, ThesisRoleName.SUPERVISOR);
		addStudents(draft, "Alan Turing");
		presentation(draft, ThesisPresentationState.DRAFTED);
		addStudents(save(thesis("Handed in", ThesisState.SUBMITTED, group), supervisor, ThesisRoleName.SUPERVISOR), "Edsger Dijkstra");

		List<TaskDto> tasks = tasksOf(supervisor);

		assertTask(withLabel(tasks, "Set dates"), "Set the start and end date for Ada Lovelace", "No dates");
		assertTask(withLabel(tasks, "Review proposal"), "Review the proposal of Grace Hopper", "New proposal");
		assertTask(withLabel(tasks, "Review presentation"), "Confirm the presentation of Alan Turing", "New date");
		assertTask(withLabel(tasks, "Assess thesis"), "Assess the thesis of Edsger Dijkstra", "Handed in");
	}

	@Test
	void examinerTasksNameTheStudentTheThesisAndTheAction() throws Exception {
		addStudents(save(thesis("To grade", ThesisState.ASSESSED, group), supervisor, ThesisRoleName.EXAMINER), "Ada Lovelace");
		addStudents(save(thesis("To complete", ThesisState.GRADED, group), supervisor, ThesisRoleName.EXAMINER), "Grace Hopper");

		List<TaskDto> tasks = tasksOf(supervisor);

		assertTask(withLabel(tasks, "Add grade"), "Grade the thesis of Ada Lovelace", "To grade");
		assertTask(withLabel(tasks, "Complete thesis"), "Complete the thesis of Grace Hopper", "To complete");
	}

	@Test
	void aTaskNamesAllStudentsInTheirOrder() throws Exception {
		addStudents(save(thesis("Pair", ThesisState.SUBMITTED, group), supervisor, ThesisRoleName.SUPERVISOR),
				"Grace Hopper", "Ada Lovelace");
		addStudents(save(thesis("Team", ThesisState.SUBMITTED, group), supervisor, ThesisRoleName.SUPERVISOR),
				"Grace Hopper", "Ada Lovelace", "Alan Turing");
		save(thesis("Nobody", ThesisState.SUBMITTED, group), supervisor, ThesisRoleName.SUPERVISOR);

		assertThat(titles(tasksOf(supervisor))).contains(
				"Assess the thesis of Grace Hopper and Ada Lovelace",
				"Assess the thesis of Grace Hopper, Ada Lovelace and Alan Turing",
				"Assess the thesis of the student"
		);
	}

	@Test
	void studentTasksSayWhatToDoForWhichThesis() {
		Thesis proposal = thesis("Early thesis", ThesisState.PROPOSAL, group);
		proposal.setInfo("");
		save(proposal, student, ThesisRoleName.STUDENT);
		Thesis writing = thesis("Late thesis", ThesisState.WRITING, group);
		writing.setEndDate(Instant.parse("2020-05-31T12:00:00Z"));
		save(writing, student, ThesisRoleName.STUDENT);

		List<TaskDto> tasks = tasksOf(student);

		assertTask(withLabel(tasks, "Add abstract"), "Add the abstract and additional information", "Early thesis");
		assertTask(withLabel(tasks, "Upload proposal"), "Upload your proposal", "Early thesis");
		assertTask(withLabel(tasks, "Open thesis"), "Submit your thesis and presentation", "Late thesis, due 2020-05-31");
		assertTask(withLabel(tasks, "Schedule presentation"), "Schedule the presentation", "Late thesis");
		assertThat(withLabel(tasks, "Schedule presentation").link())
				.isEqualTo("/theses/" + writing.getId() + "?phase=presentation");
	}

	@Test
	void theSubmissionTaskOnlyNamesADeadlineThatIsSet() {
		Thesis thesis = thesis("Open end", ThesisState.WRITING, group);
		thesis.setEndDate(null);
		save(thesis, student, ThesisRoleName.STUDENT);

		assertTask(withLabel(tasksOf(student), "Open thesis"), "Submit your thesis and presentation", "Open end");
	}

	@Test
	void aGroupWithoutPresentationsHasNoTasksForThem() {
		ResearchGroupSettings settings = new ResearchGroupSettings();
		settings.setResearchGroupId(group.getId());
		settings.setPresentationsEnabled(false);
		researchGroupSettingsRepository.save(settings);
		Thesis thesis = thesis("No talk", ThesisState.WRITING, group);
		thesis.setEndDate(null);
		save(thesis, student, ThesisRoleName.STUDENT);
		addRole(thesis, supervisor, ThesisRoleName.SUPERVISOR, 1);
		presentation(thesis, ThesisPresentationState.DRAFTED);

		assertTask(withLabel(tasksOf(student), "Open thesis"), "Submit your thesis", "No talk");
		assertThat(tasksOf(student)).noneMatch(task -> task.actionLabel().contains("presentation"));
		assertThat(tasksOf(supervisor)).noneMatch(task -> task.actionLabel().contains("presentation"));
	}

	@Test
	void aGroupWithoutAnOpenTopicIsAskedToCreateOne() {
		assertTask(withLabel(tasksOf(supervisor), "Create topic"), "Create a topic", "Your research group has no open topic");
	}

	@Test
	void aSupervisorGetsOneTaskForEveryDraftedPresentation() {
		Thesis thesis = save(thesis("Drafts", ThesisState.WRITING, group), supervisor, ThesisRoleName.SUPERVISOR);
		presentation(thesis, ThesisPresentationState.DRAFTED);
		presentation(thesis, ThesisPresentationState.DRAFTED);
		presentation(thesis, ThesisPresentationState.SCHEDULED);

		List<TaskDto> drafts = tasksOf(supervisor).stream()
				.filter(task -> task.actionLabel().equals("Review presentation")).toList();

		assertThat(drafts).hasSize(2);
		assertThat(drafts).allMatch(task -> task.priority().intValue() == 80 && task.link().equals("/theses/" + thesis.getId() + "?phase=presentation"));
	}

	@Test
	void aUserWithSeveralRolesOnOneThesisGetsEachTaskOnce() {
		Thesis thesis = thesis("Both roles", ThesisState.WRITING, group);
		thesis.setEndDate(Instant.now().plus(10, ChronoUnit.DAYS));
		save(thesis, student, ThesisRoleName.STUDENT, ThesisRoleName.SUPERVISOR);

		// The presentation task is asked of both roles, and the thesis is still only listed once.
		assertThat(titles(tasksOf(student)))
				.containsOnlyOnce("Schedule the presentation")
				.containsOnlyOnce("Submit your thesis and presentation");
	}

	@Test
	void aWhitespaceOnlyAbstractCountsAsBlank() {
		Thesis thesis = thesis("Blank abstract", ThesisState.WRITING, group);
		thesis.setAbstractField("  \n\t ");
		save(thesis, student, ThesisRoleName.STUDENT);

		assertThat(titles(tasksOf(student))).contains("Add the abstract and additional information");
	}

	@Test
	void aThesisWithAbstractAndInfoNeedsNoTextTask() {
		save(thesis("Complete", ThesisState.WRITING, group), student, ThesisRoleName.STUDENT);

		assertThat(titles(tasksOf(student))).doesNotContain("Add the abstract and additional information");
	}

	@Test
	void aLongBlankPrefixIsStillJudgedByItsFirstCharacters() {
		Thesis thesis = thesis("Real abstract after spaces", ThesisState.WRITING, group);
		thesis.setAbstractField("   Starts with spaces but has a text");
		save(thesis, student, ThesisRoleName.STUDENT);

		assertThat(titles(tasksOf(student))).doesNotContain("Add the abstract and additional information");
	}

	@Test
	void aTextThatStartsWithLongBlankRunButHasContentCountsAsPresent() {
		// The query only reads the first characters; a blank start must not decide on its own.
		Thesis thesis = thesis("Long blank start", ThesisState.WRITING, group);
		thesis.setAbstractField(" ".repeat(ThesisTaskRow.PREFIX_LENGTH) + "Actual abstract");
		thesis.setInfo("\n".repeat(ThesisTaskRow.PREFIX_LENGTH + 10) + "Actual info");
		save(thesis, student, ThesisRoleName.STUDENT);

		assertThat(titles(tasksOf(student))).doesNotContain("Add the abstract and additional information");
	}

	@Test
	void aTextThatIsBlankBeyondTheReadCharactersCountsAsMissing() {
		Thesis thesis = thesis("Long blank text", ThesisState.WRITING, group);
		thesis.setAbstractField(" \t\n".repeat(ThesisTaskRow.PREFIX_LENGTH));
		save(thesis, student, ThesisRoleName.STUDENT);

		assertThat(titles(tasksOf(student))).contains("Add the abstract and additional information");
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

		assertThat(tasksOf(supervisor)).extracting(TaskDto::subtitle)
				.contains("Own group thesis")
				.doesNotContain("Other group thesis");
	}

	@Test
	void proposalTasksDependOnWhetherAProposalWasUploaded() {
		save(thesis("No proposal", ThesisState.PROPOSAL, group), student, ThesisRoleName.STUDENT);
		proposal(save(thesis("With proposal", ThesisState.PROPOSAL, group), student, ThesisRoleName.STUDENT));

		assertThat(tasksOf(student)).filteredOn(task -> task.actionLabel().equals("Upload proposal"))
				.extracting(TaskDto::subtitle).containsExactly("No proposal");
	}

	@Test
	void aSupervisorIsAskedToReviewASubmittedProposal() {
		Thesis withProposal = save(thesis("Proposal sent", ThesisState.PROPOSAL, group), supervisor, ThesisRoleName.SUPERVISOR);
		proposal(withProposal);
		save(thesis("Proposal missing", ThesisState.PROPOSAL, group), supervisor, ThesisRoleName.SUPERVISOR);

		assertThat(tasksOf(supervisor)).filteredOn(task -> task.actionLabel().equals("Review proposal"))
				.extracting(TaskDto::subtitle).containsExactly("Proposal sent");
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
