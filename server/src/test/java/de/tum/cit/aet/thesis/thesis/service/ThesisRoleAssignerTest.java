package de.tum.cit.aet.thesis.thesis.service;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertSame;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.junit.jupiter.api.Assertions.assertTrue;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.inOrder;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.times;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

import de.tum.cit.aet.thesis.core.exception.request.ResourceInvalidParametersException;
import de.tum.cit.aet.thesis.core.group.entity.ResearchGroup;
import de.tum.cit.aet.thesis.core.security.CurrentUserProvider;
import de.tum.cit.aet.thesis.core.user.entity.User;
import de.tum.cit.aet.thesis.core.user.repository.UserRepository;
import de.tum.cit.aet.thesis.mock.EntityMockFactory;
import de.tum.cit.aet.thesis.thesis.constants.ThesisRoleName;
import de.tum.cit.aet.thesis.thesis.entity.Thesis;
import de.tum.cit.aet.thesis.thesis.entity.ThesisRole;
import de.tum.cit.aet.thesis.thesis.entity.key.ThesisRoleId;
import de.tum.cit.aet.thesis.thesis.repository.ThesisRoleRepository;
import de.tum.cit.aet.thesis.thesis.service.ThesisRoleAssigner.RoleAssignment;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Nested;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.beans.factory.ObjectProvider;

import java.time.Instant;
import java.time.temporal.ChronoUnit;
import java.util.ArrayList;
import java.util.List;
import java.util.Set;
import java.util.UUID;

@ExtendWith(MockitoExtension.class)
class ThesisRoleAssignerTest {
	@Mock private ThesisRoleRepository thesisRoleRepository;
	@Mock private UserRepository userRepository;
	@Mock private ObjectProvider<CurrentUserProvider> currentUserProviderProvider;
	@Mock private CurrentUserProvider currentUserProvider;

	private ThesisRoleAssigner assigner;
	private Thesis thesis;
	private User currentUser;
	private User examiner;
	private User supervisor;
	private User student;

	@BeforeEach
	void setUp() {
		assigner = new ThesisRoleAssigner(thesisRoleRepository, userRepository, currentUserProviderProvider);

		ResearchGroup researchGroup = EntityMockFactory.createResearchGroup("Group");
		thesis = EntityMockFactory.createThesis("Thesis", researchGroup);
		thesis.setRoles(new ArrayList<>());
		currentUser = EntityMockFactory.createUser("Current user");
		examiner = EntityMockFactory.createUserWithGroup("Examiner", "supervisor");
		supervisor = EntityMockFactory.createUserWithGroup("Supervisor", "advisor");
		student = EntityMockFactory.createUserWithGroup("Student", "student");
	}

	private void stubUsers(List<User> examiners, List<User> supervisors, List<User> students) {
		when(userRepository.findAllById(ids(examiners))).thenReturn(new ArrayList<>(examiners));
		when(userRepository.findAllById(ids(supervisors))).thenReturn(new ArrayList<>(supervisors));
		when(userRepository.findAllById(ids(students))).thenReturn(new ArrayList<>(students));
	}

	private static List<UUID> ids(List<User> users) {
		return users.stream().map(User::getId).toList();
	}

	private ThesisRole role(User user, ThesisRoleName name, int position, User assignedBy, Instant assignedAt) {
		ThesisRoleId id = new ThesisRoleId();
		id.setThesisId(thesis.getId());
		id.setUserId(user.getId());
		id.setRole(name);

		ThesisRole role = new ThesisRole();
		role.setId(id);
		role.setThesis(thesis);
		role.setUser(user);
		role.setPosition(position);
		role.setAssignedBy(assignedBy);
		role.setAssignedAt(assignedAt);
		return role;
	}

	@Nested
	class Resolve {
		@Test
		void resolvesEveryRoleWithItsPositionInTheRequestedOrder() {
			User secondStudent = EntityMockFactory.createUserWithGroup("Second student", "student");
			List<User> students = List.of(student, secondStudent);
			stubUsers(List.of(examiner), List.of(supervisor), students);
			// The database returns the users in an arbitrary order; the requested order decides the positions.
			when(userRepository.findAllById(ids(students))).thenReturn(new ArrayList<>(List.of(secondStudent, student)));

			List<RoleAssignment> assignments = assigner.resolve(
					List.of(examiner.getId()), List.of(supervisor.getId()), ids(students));

			assertEquals(List.of(
					new RoleAssignment(examiner, ThesisRoleName.EXAMINER, 0),
					new RoleAssignment(supervisor, ThesisRoleName.SUPERVISOR, 0),
					new RoleAssignment(student, ThesisRoleName.STUDENT, 0),
					new RoleAssignment(secondStudent, ThesisRoleName.STUDENT, 1)
			), assignments);
		}

		@Test
		void aSupervisorGroupMemberMayBeBothExaminerAndSupervisor() {
			User professor = EntityMockFactory.createUserWithGroup("Professor", "supervisor");
			stubUsers(List.of(professor), List.of(professor), List.of(student));

			List<RoleAssignment> assignments = assigner.resolve(
					List.of(professor.getId()), List.of(professor.getId()), List.of(student.getId()));

			assertEquals(3, assignments.size());
		}

		@Test
		void rejectsAnUnknownExaminer() {
			UUID unknown = UUID.randomUUID();
			when(userRepository.findAllById(List.of(unknown))).thenReturn(new ArrayList<>());
			when(userRepository.findAllById(ids(List.of(supervisor)))).thenReturn(new ArrayList<>(List.of(supervisor)));
			when(userRepository.findAllById(ids(List.of(student)))).thenReturn(new ArrayList<>(List.of(student)));

			assertThrows(ResourceInvalidParametersException.class, () -> assigner.resolve(
					List.of(unknown), List.of(supervisor.getId()), List.of(student.getId())));
		}

		@Test
		void rejectsAnExaminerWithoutTheSupervisorGroup() {
			User advisor = EntityMockFactory.createUserWithGroup("Advisor", "advisor");
			stubUsers(List.of(advisor), List.of(supervisor), List.of(student));

			ResourceInvalidParametersException error = assertThrows(ResourceInvalidParametersException.class,
					() -> assigner.resolve(List.of(advisor.getId()), List.of(supervisor.getId()), List.of(student.getId())));
			assertEquals("User is not an examiner", error.getMessage());
		}

		@Test
		void rejectsASupervisorWithoutTheAdvisorOrSupervisorGroup() {
			User notStaff = EntityMockFactory.createUserWithGroup("Not staff", "student");
			stubUsers(List.of(examiner), List.of(notStaff), List.of(student));

			ResourceInvalidParametersException error = assertThrows(ResourceInvalidParametersException.class,
					() -> assigner.resolve(List.of(examiner.getId()), List.of(notStaff.getId()), List.of(student.getId())));
			assertEquals("User is not a supervisor", error.getMessage());
		}

		@Test
		void rejectsAnUnknownSupervisor() {
			UUID unknown = UUID.randomUUID();
			when(userRepository.findAllById(ids(List.of(examiner)))).thenReturn(new ArrayList<>(List.of(examiner)));
			when(userRepository.findAllById(List.of(unknown))).thenReturn(new ArrayList<>());
			when(userRepository.findAllById(ids(List.of(student)))).thenReturn(new ArrayList<>(List.of(student)));

			ResourceInvalidParametersException error = assertThrows(ResourceInvalidParametersException.class, () -> assigner.resolve(
					List.of(examiner.getId()), List.of(unknown), List.of(student.getId())));
			assertEquals("No supervisors selected or supervisors not found", error.getMessage());
		}

		@Test
		void rejectsMissingStudents() {
			UUID unknown = UUID.randomUUID();
			when(userRepository.findAllById(ids(List.of(examiner)))).thenReturn(new ArrayList<>(List.of(examiner)));
			when(userRepository.findAllById(ids(List.of(supervisor)))).thenReturn(new ArrayList<>(List.of(supervisor)));
			when(userRepository.findAllById(List.of(unknown))).thenReturn(new ArrayList<>());

			assertThrows(ResourceInvalidParametersException.class, () -> assigner.resolve(
					List.of(examiner.getId()), List.of(supervisor.getId()), List.of(unknown)));
		}

		@Test
		void writesNothing() {
			User notStaff = EntityMockFactory.createUserWithGroup("Not staff", "student");
			stubUsers(List.of(examiner), List.of(notStaff), List.of(student));

			assertThrows(ResourceInvalidParametersException.class,
					() -> assigner.resolve(List.of(examiner.getId()), List.of(notStaff.getId()), List.of(student.getId())));

			verify(thesisRoleRepository, never()).save(any());
			verify(thesisRoleRepository, never()).deleteAllById(any());
		}
	}

	@Nested
	class Replace {
		@BeforeEach
		void setUpCurrentUser() {
			when(currentUserProviderProvider.getObject()).thenReturn(currentUserProvider);
			when(currentUserProvider.getUser()).thenReturn(currentUser);
		}

		@Test
		void writesNewRolesAndSetsThemSortedByPosition() {
			when(thesisRoleRepository.save(any(ThesisRole.class))).thenAnswer(invocation -> invocation.getArgument(0));

			assigner.replace(thesis, List.of(
					new RoleAssignment(student, ThesisRoleName.STUDENT, 1),
					new RoleAssignment(examiner, ThesisRoleName.EXAMINER, 0)
			));

			assertEquals(List.of(0, 1), thesis.getRoles().stream().map(ThesisRole::getPosition).toList());
			assertTrue(thesis.getRoles().stream().allMatch(role -> role.getAssignedBy() == currentUser));
			assertTrue(thesis.getRoles().stream().allMatch(role -> role.getThesis() == thesis));
			verify(thesisRoleRepository, never()).deleteAllById(any());
		}

		@Test
		void writesTheNewRolesBeforeItRemovesTheObsoleteOnes() {
			User formerExaminer = EntityMockFactory.createUserWithGroup("Former examiner", "supervisor");
			ThesisRole obsolete = role(formerExaminer, ThesisRoleName.EXAMINER, 0, currentUser, Instant.now());
			thesis.setRoles(new ArrayList<>(List.of(obsolete)));
			when(thesisRoleRepository.save(any(ThesisRole.class))).thenAnswer(invocation -> invocation.getArgument(0));

			assigner.replace(thesis, List.of(new RoleAssignment(examiner, ThesisRoleName.EXAMINER, 0)));

			// A failure after the first write leaves the thesis with an examiner, not without one.
			var order = inOrder(thesisRoleRepository);
			order.verify(thesisRoleRepository).save(any(ThesisRole.class));
			order.verify(thesisRoleRepository).deleteAllById(Set.of(obsolete.getId()));
			assertEquals(List.of(examiner.getId()), thesis.getRoles().stream().map(r -> r.getUser().getId()).toList());
		}

		@Test
		void keepsAnUnchangedRoleWithoutWritingItAgain() {
			User firstAssigner = EntityMockFactory.createUser("First assigner");
			ThesisRole unchanged = role(examiner, ThesisRoleName.EXAMINER, 0, firstAssigner, Instant.now());
			thesis.setRoles(new ArrayList<>(List.of(unchanged)));

			assigner.replace(thesis, List.of(new RoleAssignment(examiner, ThesisRoleName.EXAMINER, 0)));

			verify(thesisRoleRepository, never()).save(any());
			verify(thesisRoleRepository, never()).deleteAllById(any());
			assertSame(unchanged, thesis.getRoles().getFirst());
		}

		@Test
		void aMovedRoleKeepsWhoAssignedItAndWhen() {
			User firstAssigner = EntityMockFactory.createUser("First assigner");
			Instant assignedAt = Instant.now().minus(3, ChronoUnit.DAYS);
			ThesisRole first = role(student, ThesisRoleName.STUDENT, 0, firstAssigner, assignedAt);
			thesis.setRoles(new ArrayList<>(List.of(first)));
			User newStudent = EntityMockFactory.createUserWithGroup("New student", "student");
			when(thesisRoleRepository.save(any(ThesisRole.class))).thenAnswer(invocation -> invocation.getArgument(0));

			// The existing student moves to the second position behind a new one.
			assigner.replace(thesis, List.of(
					new RoleAssignment(newStudent, ThesisRoleName.STUDENT, 0),
					new RoleAssignment(student, ThesisRoleName.STUDENT, 1)
			));

			ThesisRole moved = thesis.getRoles().stream()
					.filter(role -> role.getUser() == student).findFirst().orElseThrow();
			assertEquals(1, moved.getPosition());
			assertEquals(firstAssigner, moved.getAssignedBy());
			assertEquals(assignedAt, moved.getAssignedAt());
			ThesisRole added = thesis.getRoles().stream()
					.filter(role -> role.getUser() == newStudent).findFirst().orElseThrow();
			assertEquals(currentUser, added.getAssignedBy());
			verify(thesisRoleRepository, times(2)).save(any(ThesisRole.class));
			verify(thesisRoleRepository, never()).deleteAllById(any());
		}

		@Test
		void aRoleCanBeReplacedAgainAfterAFailureHalfWay() {
			ThesisRole obsolete = role(examiner, ThesisRoleName.EXAMINER, 0, currentUser, Instant.now());
			thesis.setRoles(new ArrayList<>(List.of(obsolete)));
			User newExaminer = EntityMockFactory.createUserWithGroup("New examiner", "supervisor");
			when(thesisRoleRepository.save(any(ThesisRole.class)))
					.thenAnswer(invocation -> invocation.getArgument(0));
			org.mockito.Mockito.doThrow(new IllegalStateException("database down"))
					.doNothing().when(thesisRoleRepository).deleteAllById(any());
			List<RoleAssignment> assignments = List.of(new RoleAssignment(newExaminer, ThesisRoleName.EXAMINER, 0));

			assertThrows(IllegalStateException.class, () -> assigner.replace(thesis, assignments));
			// The failed run saved the new examiner; the thesis in the database now holds both examiners. Running the
			// replacement again from that state removes the old one.
			thesis.setRoles(new ArrayList<>(List.of(obsolete,
					role(newExaminer, ThesisRoleName.EXAMINER, 0, currentUser, Instant.now()))));
			assigner.replace(thesis, assignments);

			assertEquals(List.of(newExaminer.getId()), thesis.getRoles().stream().map(r -> r.getUser().getId()).toList());
			verify(thesisRoleRepository, times(2)).deleteAllById(Set.of(obsolete.getId()));
		}

		@Test
		void requiresAnAuthenticatedAssigner() {
			when(currentUserProvider.getUser()).thenReturn(null);

			assertThrows(ResourceInvalidParametersException.class, () -> assigner.replace(thesis,
					List.of(new RoleAssignment(examiner, ThesisRoleName.EXAMINER, 0))));

			verify(thesisRoleRepository, never()).save(any());
		}
	}
}
