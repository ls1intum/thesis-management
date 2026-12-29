package de.tum.cit.aet.thesis.core.admin.service;

import de.tum.cit.aet.thesis.core.application.repository.ApplicationRepository;
import de.tum.cit.aet.thesis.core.dto.TaskDto;
import de.tum.cit.aet.thesis.core.group.entity.ResearchGroup;
import de.tum.cit.aet.thesis.core.group.entity.ResearchGroupSettings;
import de.tum.cit.aet.thesis.core.security.CurrentUserProvider;
import de.tum.cit.aet.thesis.core.topic.entity.Topic;
import de.tum.cit.aet.thesis.core.topic.repository.TopicRepository;
import de.tum.cit.aet.thesis.core.user.entity.User;
import de.tum.cit.aet.thesis.core.utility.DataFormatter;
import de.tum.cit.aet.thesis.thesis.constants.ThesisRoleName;
import de.tum.cit.aet.thesis.thesis.constants.ThesisState;
import de.tum.cit.aet.thesis.thesis.dto.ThesisStudentRow;
import de.tum.cit.aet.thesis.thesis.dto.ThesisTaskRow;
import de.tum.cit.aet.thesis.thesis.dto.ThesisTexts;
import de.tum.cit.aet.thesis.thesis.repository.ThesisRepository;
import org.springframework.stereotype.Service;

import java.time.Instant;
import java.time.temporal.ChronoUnit;
import java.util.ArrayList;
import java.util.Comparator;
import java.util.EnumSet;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.UUID;
import java.util.stream.Collectors;

/** Generates prioritized task lists for the user dashboard based on thesis states and role assignments. */
@Service
public class DashboardService {
	private final ThesisRepository thesisRepository;
	private final ApplicationRepository applicationRepository;
	private final TopicRepository topicRepository;
	private final CurrentUserProvider currentUserProvider;

	/**
	 * Injects the thesis, application, and topic repositories.
	 *
	 * @param thesisRepository the thesis repository
	 * @param applicationRepository the application repository
	 * @param topicRepository the topic repository
	 * @param currentUserProvider the current user provider
	 */
	public DashboardService(
			ThesisRepository thesisRepository,
			ApplicationRepository applicationRepository,
			TopicRepository topicRepository,
			CurrentUserProvider currentUserProvider
	) {
		this.thesisRepository = thesisRepository;
		this.applicationRepository = applicationRepository;
		this.topicRepository = topicRepository;
		this.currentUserProvider = currentUserProvider;
	}

	/**
	 * Collects and returns all pending tasks for the given user, sorted by priority in descending order.
	 *
	 * @param user the user to collect tasks for
	 * @return the list of tasks sorted by priority
	 */
	public List<TaskDto> getTasks(User user) {
		List<TaskDto> tasks = new ArrayList<>();
		UUID researchGroupId = user.getResearchGroup() != null ? user.getResearchGroup().getId() : null;

		ResearchGroup researchGroup = user.getResearchGroup();
		if (user.hasAnyGroup("student") && researchGroup != null) {
			ResearchGroupSettings settings = researchGroup.getResearchGroupSettings();
			if (settings != null && settings.getScientificWritingGuideLink() != null && !settings.getScientificWritingGuideLink().isBlank()) {
				tasks.add(new TaskDto(
						"Get familiar with scientific writing",
						null,
						"Open guide",
						settings.getScientificWritingGuideLink(),
						50
				));
			}
		}

		// One statement reads everything the thesis tasks need; the categories below only filter its rows.
		Map<UUID, UserThesis> theses = loadActiveTheses(user.getId(), researchGroupId);
		Map<UUID, List<String>> studentNames = loadStudentNames(theses);

		// general student tasks
		for (ThesisTaskRow thesis : theses(theses, Set.of(ThesisRoleName.STUDENT), null)) {
			if (isAbstractOrInfoBlank(thesis)) {
				tasks.add(new TaskDto(
						"Add the abstract and additional information",
						thesis.title(),
						"Add abstract",
						getThesisLink(thesis),
						50
				));
			}
		}

		// general supervisor tasks
		for (ThesisTaskRow thesis : theses(theses, Set.of(ThesisRoleName.SUPERVISOR), null)) {
			if (thesis.state().equals(ThesisState.PROPOSAL)) {
				continue;
			}

			if (thesis.startDate() == null || thesis.endDate() == null) {
				tasks.add(new TaskDto(
						"Set the start and end date for " + students(thesis, studentNames),
						thesis.title(),
						"Set dates",
						getThesisLink(thesis),
						50
				));
			}

			for (long draft = 0; draft < thesis.draftedPresentationCount(); draft++) {
				tasks.add(new TaskDto(
						"Confirm the presentation of " + students(thesis, studentNames),
						thesis.title(),
						"Review presentation",
						getPresentationLink(thesis),
						80
				));
			}
		}

		// proposal task
		for (ThesisTaskRow thesis : theses(theses, Set.of(ThesisRoleName.STUDENT), Set.of(ThesisState.PROPOSAL))) {
			if (thesis.proposalCount() > 0) {
				continue;
			}

			tasks.add(new TaskDto(
					"Upload your proposal",
					thesis.title(),
					"Upload proposal",
					getThesisLink(thesis),
					100
			));
		}

		for (ThesisTaskRow thesis : theses(theses, Set.of(ThesisRoleName.SUPERVISOR), Set.of(ThesisState.PROPOSAL))) {
			if (thesis.proposalCount() == 0) {
				continue;
			}

			tasks.add(new TaskDto(
					"Review the proposal of " + students(thesis, studentNames),
					thesis.title(),
					"Review proposal",
					getThesisLink(thesis),
					100
			));
		}

		// thesis submission task
		for (ThesisTaskRow thesis : theses(theses, Set.of(ThesisRoleName.STUDENT), Set.of(ThesisState.WRITING))) {
			tasks.add(new TaskDto(
					"Submit your thesis and presentation",
					thesis.endDate() == null ? thesis.title() : thesis.title() + ", due " + DataFormatter.formatDate(thesis.endDate()),
					"Open thesis",
					getThesisLink(thesis),
					80
			));
		}

		// presentation tasks
		for (ThesisTaskRow thesis : theses(theses, Set.of(ThesisRoleName.STUDENT, ThesisRoleName.SUPERVISOR),
				Set.of(ThesisState.WRITING, ThesisState.SUBMITTED))) {
			if (thesis.presentationCount() > 0 || thesis.endDate() == null) {
				continue;
			}

			if (thesis.endDate().minus(30, ChronoUnit.DAYS).isAfter(Instant.now())) {
				continue;
			}

			tasks.add(new TaskDto(
					"Schedule the presentation",
					thesis.title(),
					"Schedule presentation",
					getPresentationLink(thesis),
					40
			));
		}

		// thesis assessment task
		for (ThesisTaskRow thesis : theses(theses, Set.of(ThesisRoleName.SUPERVISOR), Set.of(ThesisState.SUBMITTED))) {
			tasks.add(new TaskDto(
					"Assess the thesis of " + students(thesis, studentNames),
					thesis.title(),
					"Assess thesis",
					getThesisLink(thesis),
					100
			));
		}

		// grade thesis task
		for (ThesisTaskRow thesis : theses(theses, Set.of(ThesisRoleName.EXAMINER), Set.of(ThesisState.ASSESSED))) {
			tasks.add(new TaskDto(
					"Grade the thesis of " + students(thesis, studentNames),
					thesis.title(),
					"Add grade",
					getThesisLink(thesis),
					100
			));
		}

		// close thesis task
		for (ThesisTaskRow thesis : theses(theses, Set.of(ThesisRoleName.EXAMINER), Set.of(ThesisState.GRADED))) {
			tasks.add(new TaskDto(
					"Complete the thesis of " + students(thesis, studentNames),
					thesis.title(),
					"Complete thesis",
					getThesisLink(thesis),
					20
			));
		}

		if (user.hasAnyGroup("admin", "supervisor", "advisor")) {
			// review application task
			long unreviewedApplications =
				applicationRepository.countUnreviewedApplications(user.getId(), researchGroupId);

			if (unreviewedApplications > 0) {
				tasks.add(new TaskDto(
						unreviewedApplications == 1 ? "Review 1 application" : "Review " + unreviewedApplications + " applications",
						null,
						"Review applications",
						"/applications",
						10
				));
			}

			// no open topic task
			long openTopics = topicRepository.countOpenTopics(researchGroupId, Topic.earliestOpenDeadline(Instant.now()));

			if (openTopics == 0) {
				tasks.add(new TaskDto(
						"Create a topic",
						researchGroupId == null ? "There is no open topic" : "Your research group has no open topic",
						"Create topic",
						"/topics",
						10
				));
			}
		}

		tasks.sort(Comparator.comparingInt(a -> a.priority().intValue()));

		return tasks.reversed();
	}

	/**
	 * The query only reads the first characters of both texts. Only when those are blank and more text follows are
	 * both texts read in full, in one statement, so a long run of spaces before the real text does not count as a
	 * missing text.
	 */
	private boolean isAbstractOrInfoBlank(ThesisTaskRow thesis) {
		ThesisTexts fullTexts = thesis.needsFullText() ? thesisRepository.findTextsById(thesis.thesisId()) : null;

		return thesis.hasBlankText(fullTexts);
	}

	/** Names the students of a thesis within a sentence, such as "Ada Lovelace and Grace Hopper". */
	private static String students(ThesisTaskRow thesis, Map<UUID, List<String>> studentNames) {
		List<String> names = studentNames.getOrDefault(thesis.thesisId(), List.of());

		return switch (names.size()) {
			case 0 -> "the student";
			case 1 -> names.getFirst();
			default -> String.join(", ", names.subList(0, names.size() - 1)) + " and " + names.getLast();
		};
	}

	private static String getThesisLink(ThesisTaskRow thesis) {
		return "/theses/" + thesis.thesisId();
	}

	/** Presentations take place while other phases are running, so the page of the thesis never starts with them. */
	private static String getPresentationLink(ThesisTaskRow thesis) {
		return getThesisLink(thesis) + "?phase=presentation";
	}

	/** An unfinished thesis of the user with all roles the user holds on it. */
	private record UserThesis(ThesisTaskRow thesis, Set<ThesisRoleName> roles) {
	}

	private Map<UUID, UserThesis> loadActiveTheses(UUID userId, UUID researchGroupId) {
		Map<UUID, UserThesis> theses = new LinkedHashMap<>();

		for (ThesisTaskRow row : thesisRepository.findActiveTaskRowsForUser(userId, researchGroupId)) {
			theses.computeIfAbsent(row.thesisId(), id -> new UserThesis(row, EnumSet.noneOf(ThesisRoleName.class)))
					.roles().add(row.role());
		}

		return theses;
	}

	/** Reads the names of the students of all theses the user supervises or examines in one statement. */
	private Map<UUID, List<String>> loadStudentNames(Map<UUID, UserThesis> theses) {
		List<UUID> thesisIds = theses(theses, Set.of(ThesisRoleName.SUPERVISOR, ThesisRoleName.EXAMINER), null).stream()
				.map(ThesisTaskRow::thesisId)
				.toList();

		if (thesisIds.isEmpty()) {
			return Map.of();
		}

		return thesisRepository.findStudentNames(thesisIds).stream().collect(Collectors.groupingBy(
				ThesisStudentRow::thesisId, Collectors.mapping(ThesisStudentRow::fullName, Collectors.toList())
		));
	}

	/**
	 * Selects the theses the user holds one of the given roles on, once each, optionally only those in one of the
	 * given states.
	 */
	private static List<ThesisTaskRow> theses(Map<UUID, UserThesis> theses, Set<ThesisRoleName> roles, Set<ThesisState> states) {
		return theses.values().stream()
				.filter(entry -> entry.roles().stream().anyMatch(roles::contains))
				.map(UserThesis::thesis)
				.filter(thesis -> states == null || states.contains(thesis.state()))
				.toList();
	}
}
