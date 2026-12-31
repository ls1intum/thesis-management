package de.tum.cit.aet.thesis.thesis.service;

import de.tum.cit.aet.thesis.core.admin.service.MailingService;
import de.tum.cit.aet.thesis.core.application.entity.Application;
import de.tum.cit.aet.thesis.core.constants.StringLimits;
import de.tum.cit.aet.thesis.core.exception.request.ResourceAlreadyExistsException;
import de.tum.cit.aet.thesis.core.exception.request.ResourceInvalidParametersException;
import de.tum.cit.aet.thesis.core.exception.request.ResourceNotFoundException;
import de.tum.cit.aet.thesis.core.group.entity.ResearchGroup;
import de.tum.cit.aet.thesis.core.group.entity.ResearchGroupSettings;
import de.tum.cit.aet.thesis.core.group.repository.ResearchGroupRepository;
import de.tum.cit.aet.thesis.core.group.service.ResearchGroupSettingsService;
import de.tum.cit.aet.thesis.core.organization.entity.StudyProgram;
import de.tum.cit.aet.thesis.core.security.CurrentUserProvider;
import de.tum.cit.aet.thesis.core.upload.constants.UploadFileType;
import de.tum.cit.aet.thesis.core.upload.service.UploadService;
import de.tum.cit.aet.thesis.core.user.entity.User;
import de.tum.cit.aet.thesis.core.user.service.AccessManagementService;
import de.tum.cit.aet.thesis.core.user.service.UserService;
import de.tum.cit.aet.thesis.core.utility.DataFormatter;
import de.tum.cit.aet.thesis.core.utility.HibernateHelper;
import de.tum.cit.aet.thesis.core.utility.PDFBuilder;
import de.tum.cit.aet.thesis.core.utility.RequestValidator;
import de.tum.cit.aet.thesis.presentation.entity.ThesisPresentation;
import de.tum.cit.aet.thesis.proposal.entity.ThesisProposal;
import de.tum.cit.aet.thesis.proposal.repository.ThesisProposalRepository;
import de.tum.cit.aet.thesis.thesis.constants.ThesisAbstractSource;
import de.tum.cit.aet.thesis.thesis.constants.ThesisFeedbackType;
import de.tum.cit.aet.thesis.thesis.constants.ThesisState;
import de.tum.cit.aet.thesis.thesis.constants.ThesisVisibility;
import de.tum.cit.aet.thesis.thesis.controller.payload.GradeComponentPayload;
import de.tum.cit.aet.thesis.thesis.controller.payload.RequestChangesPayload;
import de.tum.cit.aet.thesis.thesis.controller.payload.ThesisStatePayload;
import de.tum.cit.aet.thesis.thesis.entity.Thesis;
import de.tum.cit.aet.thesis.thesis.entity.ThesisAssessment;
import de.tum.cit.aet.thesis.thesis.entity.ThesisFeedback;
import de.tum.cit.aet.thesis.thesis.entity.ThesisFile;
import de.tum.cit.aet.thesis.thesis.entity.ThesisGradeComponent;
import de.tum.cit.aet.thesis.thesis.entity.ThesisStateChange;
import de.tum.cit.aet.thesis.thesis.entity.jsonb.ThesisMetadata;
import de.tum.cit.aet.thesis.thesis.entity.key.ThesisStateChangeId;
import de.tum.cit.aet.thesis.thesis.repository.ThesisAssessmentRepository;
import de.tum.cit.aet.thesis.thesis.repository.ThesisFeedbackRepository;
import de.tum.cit.aet.thesis.thesis.repository.ThesisFileRepository;
import de.tum.cit.aet.thesis.thesis.repository.ThesisRepository;
import de.tum.cit.aet.thesis.thesis.repository.ThesisStateChangeRepository;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.ObjectProvider;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.core.io.Resource;
import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.PageRequest;
import org.springframework.data.domain.Sort;
import org.springframework.stereotype.Service;
import org.springframework.web.multipart.MultipartFile;

import java.math.BigDecimal;
import java.time.Instant;
import java.util.ArrayList;
import java.util.Arrays;
import java.util.Comparator;
import java.util.HashSet;
import java.util.LinkedHashSet;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.Objects;
import java.util.Optional;
import java.util.Set;
import java.util.UUID;
import java.util.stream.Collectors;

/** Manages the full thesis lifecycle, including creation, state transitions, proposals, assessments, and grading. */
@Service
public class ThesisService {
	private static final Logger log = LoggerFactory.getLogger(ThesisService.class);

	/** The index that allows each feedback entry at most one follow-up. */
	private static final String FOLLOW_UP_UNIQUE_INDEX = "uq_thesis_feedback_follows_up_id";

	private final ThesisRoleAssigner thesisRoleAssigner;
	private final ThesisRepository thesisRepository;
	private final ThesisStateChangeRepository thesisStateChangeRepository;
	private final UploadService uploadService;
	private final ThesisProposalRepository thesisProposalRepository;
	private final ThesisAssessmentRepository thesisAssessmentRepository;
	private final MailingService mailingService;
	private final AccessManagementService accessManagementService;
	private final ThesisFeedbackRepository thesisFeedbackRepository;
	private final ThesisFileRepository thesisFileRepository;
	private final ObjectProvider<CurrentUserProvider> currentUserProviderProvider;
	private final ResearchGroupRepository researchGroupRepository;
	private final ResearchGroupSettingsService researchGroupSettingsService;
	private final UserService userService;
	private final AbstractAutoFillService abstractAutoFillService;

	@Value("${thesis-management.client.host}")
	private String clientHost;

	/**
	 * Injects all required repositories, services, and providers.
	 *
	 * @param thesisRoleAssigner the assigner of the roles of a thesis
	 * @param thesisRepository the thesis repository
	 * @param thesisStateChangeRepository the thesis state change repository
	 * @param thesisProposalRepository the thesis proposal repository
	 * @param thesisAssessmentRepository the thesis assessment repository
	 * @param uploadService the upload service
	 * @param mailingService the mailing service
	 * @param accessManagementService the access management service
	 * @param thesisFeedbackRepository the thesis feedback repository
	 * @param thesisFileRepository the thesis file repository
	 * @param currentUserProviderProvider the current user provider
	 * @param researchGroupRepository the research group repository
	 * @param researchGroupSettingsService the research group settings service
	 * @param userService the user service
	 * @param abstractAutoFillService the abstract auto-fill service
	 */
	@Autowired
	public ThesisService(
			ThesisRoleAssigner thesisRoleAssigner,
			ThesisRepository thesisRepository,
			ThesisStateChangeRepository thesisStateChangeRepository,
			ThesisProposalRepository thesisProposalRepository,
			ThesisAssessmentRepository thesisAssessmentRepository,
			UploadService uploadService,
			MailingService mailingService,
			AccessManagementService accessManagementService,
			ThesisFeedbackRepository thesisFeedbackRepository, ThesisFileRepository thesisFileRepository,
			ObjectProvider<CurrentUserProvider> currentUserProviderProvider, ResearchGroupRepository researchGroupRepository, ResearchGroupSettingsService researchGroupSettingsService,
			UserService userService,
			AbstractAutoFillService abstractAutoFillService
	) {
		this.thesisRoleAssigner = thesisRoleAssigner;
		this.thesisRepository = thesisRepository;
		this.thesisStateChangeRepository = thesisStateChangeRepository;
		this.uploadService = uploadService;
		this.thesisProposalRepository = thesisProposalRepository;
		this.thesisAssessmentRepository = thesisAssessmentRepository;
		this.mailingService = mailingService;
		this.accessManagementService = accessManagementService;
		this.thesisFeedbackRepository = thesisFeedbackRepository;
		this.thesisFileRepository = thesisFileRepository;
		this.currentUserProviderProvider = currentUserProviderProvider;
		this.researchGroupRepository = researchGroupRepository;
		this.researchGroupSettingsService = researchGroupSettingsService;
		this.userService = userService;
		this.abstractAutoFillService = abstractAutoFillService;
	}

	private CurrentUserProvider currentUserProvider() {
		return currentUserProviderProvider.getObject();
	}

	private void requireNotAnonymized(Thesis thesis) {
		if (thesis.isAnonymized()) {
			throw new ResourceInvalidParametersException("This thesis has been anonymized and cannot be modified.");
		}
	}

	/**
	 * Returns a paginated and filtered list of theses based on user role, visibility, and search criteria.
	 *
	 * @param userId the ID of the user requesting the list, or null for public access
	 * @param fetchAll whether to fetch all accessible theses beyond the user's own
	 * @param searchQuery the search query to filter theses
	 * @param states the thesis states to filter by
	 * @param types the thesis types to filter by
	 * @param page the page number for pagination
	 * @param limit the number of results per page
	 * @param sortBy the field to sort by
	 * @param sortOrder the sort direction, "asc" or "desc"
	 * @param researchGroupIds the research group IDs to filter by
	 * @param supervisorName the full name ("first last") of a supervisor to filter by, case-insensitive
	 * @return the paginated list of theses
	 */
	public Page<Thesis> getAll(
		UUID userId,
		boolean fetchAll,
		String searchQuery,
		ThesisState[] states,
		String[] types,
		int page,
		int limit,
		String sortBy,
		String sortOrder,
		UUID[] researchGroupIds,
		String supervisorName
	) {
		Sort.Order order = new Sort.Order(sortOrder.equals("asc") ? Sort.Direction.ASC : Sort.Direction.DESC,
				HibernateHelper.validateSortField(Thesis.class, sortBy));
		String searchQueryFilter = searchQuery == null || searchQuery.isEmpty() ? null : searchQuery.toLowerCase();
		Set<ThesisState> statesFilter = states == null || states.length == 0 ? null : new HashSet<>(Arrays.asList(states));
		Set<String> typesFilter = types == null || types.length == 0 ? null : new HashSet<>(Arrays.asList(types));
		String supervisorNameFilter = (supervisorName == null || supervisorName.isBlank())
				? null : supervisorName.trim().toLowerCase();

		Set<UUID> researchGroupIdsFilter = researchGroupIds == null || researchGroupIds.length == 0
				? null : new HashSet<>(Arrays.asList(researchGroupIds));
		Set<ThesisVisibility> visibilitySet = Set.of();

		if (userId == null) {
			visibilitySet = Set.of(ThesisVisibility.PUBLIC);
		} else if (currentUserProvider().isAdmin()) {
			userId = null; // Admins can see all theses
			visibilitySet = null;
		} else if ((currentUserProvider().isSupervisor() || currentUserProvider().isExaminer()) && fetchAll) {
			researchGroupIdsFilter = new HashSet<>(Arrays.asList(currentUserProvider().getResearchGroupOrThrow().getId()));
			visibilitySet = Set.of(ThesisVisibility.PUBLIC, ThesisVisibility.STUDENT, ThesisVisibility.INTERNAL);
		} else if (currentUserProvider().isStudent() && fetchAll) {
			visibilitySet = Set.of(ThesisVisibility.PUBLIC, ThesisVisibility.STUDENT);
		} else if (currentUserProvider().isAnonymous() && fetchAll) {
			visibilitySet = Set.of(ThesisVisibility.PUBLIC);
		}

		return thesisRepository.searchTheses(
				researchGroupIdsFilter,
				userId,
				userId != null && fetchAll ? currentUserProvider().getAdministeredResearchGroupId() : null,
				visibilitySet,
				searchQueryFilter,
				statesFilter,
				typesFilter,
				supervisorNameFilter,
				PageRequest.of(page, limit, Sort.by(order))
		);
	}

	/**
	 * Creates a new thesis within the given research group and notifies the
	 * involved users when requested.
	 *
	 * @param thesisTitle the title of the thesis
	 * @param thesisType the type of the thesis
	 * @param language the language of the thesis
	 * @param examinerIds the IDs of the examiners
	 * @param supervisorIds the IDs of the supervisors
	 * @param studentIds the IDs of the students
	 * @param additionalStudentUsernames the usernames of additional students
	 * @param application the application the thesis originates from, may be {@code null}
	 * @param notifyUser whether to notify the involved users
	 * @param researchGroupId the ID of the research group the thesis belongs to
	 * @return the created thesis, or the existing thesis of the application
	 */
	public Thesis createThesis(
			String thesisTitle,
			String thesisType,
			String language,
			List<UUID> examinerIds,
			List<UUID> supervisorIds,
			List<UUID> studentIds,
			List<String> additionalStudentUsernames,
			Application application,
			boolean notifyUser,
			UUID researchGroupId
	) {
		return createThesis(thesisTitle, thesisType, language, examinerIds, supervisorIds, studentIds,
				additionalStudentUsernames, application, notifyUser, researchGroupId, null);
	}

	/**
	 * Creates a new thesis like {@link #createThesis(String, String, String, List, List, List, List, Application, boolean, UUID)}
	 * and assigns it to a study program. Without an explicit study program the thesis takes the one of its first
	 * student that has one.
	 *
	 * @param thesisTitle the title of the thesis
	 * @param thesisType the type of the thesis
	 * @param language the language of the thesis
	 * @param examinerIds the IDs of the examiners
	 * @param supervisorIds the IDs of the supervisors
	 * @param studentIds the IDs of the students
	 * @param additionalStudentUsernames the usernames of additional students
	 * @param application the application the thesis originates from, may be {@code null}
	 * @param notifyUser whether to notify the involved users
	 * @param researchGroupId the ID of the research group the thesis belongs to
	 * @param studyProgram the study program of the thesis, may be {@code null} to derive it from the students
	 * @return the created thesis, or the thesis of the application when an earlier attempt created it, completed
	 */
	public Thesis createThesis(
			String thesisTitle,
			String thesisType,
			String language,
			List<UUID> examinerIds,
			List<UUID> supervisorIds,
			List<UUID> studentIds,
			List<String> additionalStudentUsernames,
			Application application,
			boolean notifyUser,
			UUID researchGroupId,
			StudyProgram studyProgram
	) {
		ResearchGroup researchGroup = researchGroupRepository.findById(researchGroupId)
				.orElseThrow(() -> new ResourceNotFoundException("Research group not found"));
		// Checked before anything is written: without a transaction nothing would undo a thesis saved for a foreign group.
		currentUserProvider().assertCanAccessResearchGroup(researchGroup);

		// Resolved before anything is written, so an invalid role assignment does not leave a thesis without roles.
		List<UUID> effectiveStudentIds = mergeAdditionalStudents(studentIds, additionalStudentUsernames);
		List<ThesisRoleAssigner.RoleAssignment> roleAssignments = thesisRoleAssigner.resolve(examinerIds, supervisorIds, effectiveStudentIds);

		// An earlier attempt may have created the thesis and failed afterwards: it is completed instead of creating a
		// second one. Every step below is safe to repeat.
		Optional<Thesis> existing = application != null && application.getId() != null
				? thesisRepository.findFirstByApplicationId(application.getId()) : Optional.empty();
		if (existing.isPresent()) {
			Thesis thesis = existing.get();
			thesisRoleAssigner.replace(thesis, roleAssignments);
			if (thesis.getStates().isEmpty()) {
				saveStateChange(thesis, thesis.getState());
			}
			return finishCreation(thesis, studyProgram, notifyUser);
		}

		ResearchGroupSettings researchGroupSettings = researchGroupSettingsService.getByResearchGroupId(researchGroupId).orElseGet(ResearchGroupSettings::new);
		Thesis thesis = new Thesis();

		ThesisState nextState = researchGroupSettings.isProposalPhaseActive() ? ThesisState.PROPOSAL : ThesisState.WRITING;

		thesis.setTitle(thesisTitle);
		thesis.setType(thesisType);
		thesis.setLanguage(language);
		thesis.setMetadata(ThesisMetadata.getEmptyMetadata());
		thesis.setVisibility(ThesisVisibility.INTERNAL);
		thesis.setKeywords(new HashSet<>());
		thesis.setInfo("");
		thesis.setAbstractField("");
		thesis.setState(nextState);
		thesis.setApplication(application);
		thesis.setCreatedAt(Instant.now());
		thesis.setResearchGroup(researchGroup);

		thesis = thesisRepository.save(thesis);

		thesisRoleAssigner.replace(thesis, roleAssignments);
		saveStateChange(thesis, nextState);

		return finishCreation(thesis, studyProgram, notifyUser);
	}

	/** The steps after saving a new thesis: its study program and the student role, then the notification. */
	private Thesis finishCreation(Thesis thesis, StudyProgram studyProgram, boolean notifyUser) {
		StudyProgram thesisStudyProgram = studyProgram != null ? studyProgram : firstStudyProgramOfStudents(thesis);
		if (thesis.getStudyProgram() == null && thesisStudyProgram != null) {
			thesis.setStudyProgram(thesisStudyProgram);
			thesis = thesisRepository.save(thesis);
		}

		for (User student : thesis.getStudents()) {
			accessManagementService.addStudentGroup(student);
		}

		if (notifyUser) {
			mailingService.sendThesisCreatedEmail(currentUserProvider().getUser(), thesis);
		}

		return thesis;
	}

	private static StudyProgram firstStudyProgramOfStudents(Thesis thesis) {
		return thesis.getStudents().stream()
				.map(User::getStudyProgram)
				.filter(Objects::nonNull)
				.findFirst()
				.orElse(null);
	}

	/**
	 * Changes the study program a thesis is assigned to. The portal link on the thesis page follows the
	 * school of the study program.
	 *
	 * @param thesis the thesis to update
	 * @param studyProgram the new study program, may be {@code null}
	 * @return the updated thesis
	 */
	public Thesis updateStudyProgram(Thesis thesis, StudyProgram studyProgram) {
		requireNotAnonymized(thesis);
		currentUserProvider().assertCanAccessResearchGroup(thesis.getResearchGroup());

		thesis.setStudyProgram(studyProgram);

		return thesisRepository.save(thesis);
	}

	/**
	 * Materialises Keycloak-only students into local user rows and merges them into the existing
	 * student-ID list, preserving order and removing duplicates. Returns a new list; the inputs are
	 * not modified.
	 */
	private List<UUID> mergeAdditionalStudents(List<UUID> studentIds, List<String> additionalStudentUsernames) {
		if (additionalStudentUsernames == null || additionalStudentUsernames.isEmpty()) {
			return studentIds;
		}

		LinkedHashSet<UUID> merged = new LinkedHashSet<>(studentIds);
		for (String username : additionalStudentUsernames) {
			if (username == null || username.isBlank()) {
				continue;
			}
			User student = userService.findOrCreateByUniversityId(username.trim());
			merged.add(student.getId());
		}
		return new ArrayList<>(merged);
	}

	/**
	 * Closes a thesis that is not completed yet. The thesis is marked as dropped out, students without another
	 * pending thesis lose the student role, and the participants are notified. The thesis is saved before the
	 * roles change, because the pending-thesis check must no longer count this thesis.
	 *
	 * @param thesis the thesis to close
	 * @return the closed thesis
	 * @throws ResourceInvalidParametersException if the thesis is already completed
	 */
	public Thesis closeThesis(Thesis thesis) {
		requireNotAnonymized(thesis);
		currentUserProvider().assertCanAccessResearchGroup(thesis.getResearchGroup());
		if (thesis.getState() == ThesisState.DROPPED_OUT || thesis.getState() == ThesisState.FINISHED) {
			throw new ResourceInvalidParametersException("Thesis is already completed");
		}

		thesis.setState(ThesisState.DROPPED_OUT);
		saveStateChange(thesis, ThesisState.DROPPED_OUT);

		thesis = thesisRepository.save(thesis);

		for (User student : thesis.getStudents()) {
			if (!existsPendingThesis(student)) {
				accessManagementService.removeStudentGroup(student);
			}
		}

		mailingService.sendThesisClosedEmail(currentUserProvider().getUser(), thesis);

		return thesis;
	}

	/**
	 * Updates the master data, the roles and the state history of a thesis. Everything is validated before the first
	 * write, so an invalid request leaves the thesis unchanged. The thesis is saved first and the roles are replaced
	 * afterwards (new roles are written before obsolete ones are removed), so the thesis never has no roles at all and
	 * submitting the same update again completes it after a partial failure.
	 *
	 * @param thesis the thesis to update
	 * @param thesisTitle the new title
	 * @param thesisType the new type
	 * @param language the new language
	 * @param visibility the new visibility
	 * @param keywords the new keywords
	 * @param startDate the start date, must be given together with the end date
	 * @param endDate the end date, must be given together with the start date
	 * @param studentIds the IDs of the students
	 * @param supervisorIds the IDs of the supervisors
	 * @param examinerIds the IDs of the examiners
	 * @param states the state changes to record
	 * @param researchGroupId the ID of the research group the thesis belongs to
	 * @return the updated thesis
	 * @throws ResourceInvalidParametersException if the dates or the role assignment are invalid
	 */
	public Thesis updateThesis(
			Thesis thesis,
			String thesisTitle,
			String thesisType,
			String language,
			ThesisVisibility visibility,
			Set<String> keywords,
			Instant startDate,
			Instant endDate,
			List<UUID> studentIds,
			List<UUID> supervisorIds,
			List<UUID> examinerIds,
			List<ThesisStatePayload> states,
			UUID researchGroupId
	) {
		requireNotAnonymized(thesis);
		ResearchGroup researchGroup = researchGroupRepository.findById(researchGroupId)
				.orElseThrow(() -> new ResourceNotFoundException("Research group not found"));
		currentUserProvider().assertCanAccessResearchGroup(researchGroup);

		if ((startDate == null && endDate != null) || (startDate != null && endDate == null)) {
			throw new ResourceInvalidParametersException("Both start and end date must be provided.");
		}

		// Checked before the first write, as the database would only reject an entry after the roles were saved.
		if (states.stream().anyMatch(state -> state == null || state.state() == null || state.changedAt() == null)) {
			throw new ResourceInvalidParametersException("Every state change needs a state and a time.");
		}

		List<ThesisRoleAssigner.RoleAssignment> roleAssignments = thesisRoleAssigner.resolve(examinerIds, supervisorIds, studentIds);

		thesis.setTitle(thesisTitle);
		thesis.setType(thesisType);
		thesis.setLanguage(language);
		thesis.setVisibility(visibility);
		thesis.setKeywords(keywords);
		thesis.setResearchGroup(researchGroup);
		thesis.setStartDate(startDate);
		thesis.setEndDate(endDate);

		thesis = thesisRepository.save(thesis);

		thesisRoleAssigner.replace(thesis, roleAssignments);

		for (ThesisStatePayload state : states) {
			saveStateChange(thesis, state.state(), state.changedAt());
		}

		return thesis;
	}

	/**
	 * Saves the abstract and the info text written by a person. The abstract is marked as manual, so a later upload
	 * never overwrites it, and a pending extraction suggestion is cleared.
	 *
	 * @param thesis the thesis to update
	 * @param abstractText the abstract, {@code null} is stored as an empty text
	 * @param infoText the info text, {@code null} is stored as an empty text
	 * @return the updated thesis
	 */
	public Thesis updateThesisInfo(
			Thesis thesis,
			String abstractText,
			String infoText
	) {
		requireNotAnonymized(thesis);
		currentUserProvider().assertCanAccessResearchGroup(thesis.getResearchGroup());
		thesis.setAbstractField(abstractText != null ? abstractText : "");
		thesis.setInfo(infoText != null ? infoText : "");
		// A human saved the abstract: mark it manual so later uploads never overwrite it,
		// and clear any pending extraction suggestion.
		thesis.setAbstractSource(ThesisAbstractSource.MANUAL);
		thesis.setAbstractSuggestion(null);

		thesis = thesisRepository.save(thesis);

		return thesis;
	}

	/**
	 * Accepts a pending abstract suggestion, promoting it to the thesis abstract.
	 *
	 * <p>The suggestion becomes the abstract, the source is marked {@code EXTRACTED}, and the
	 * pending suggestion is cleared.
	 *
	 * @param thesis the thesis whose suggestion is accepted
	 * @return the updated thesis
	 * @throws ResourceNotFoundException if there is no pending suggestion to accept
	 */
	public Thesis acceptAbstractSuggestion(Thesis thesis) {
		requireNotAnonymized(thesis);
		currentUserProvider().assertCanAccessResearchGroup(thesis.getResearchGroup());
		if (thesis.getAbstractSuggestion() == null) {
			throw new ResourceNotFoundException("No abstract suggestion to accept");
		}

		thesis.setAbstractField(thesis.getAbstractSuggestion());
		thesis.setAbstractSource(ThesisAbstractSource.EXTRACTED);
		thesis.setAbstractSuggestion(null);

		return thesisRepository.save(thesis);
	}

	/**
	 * Dismisses a pending abstract suggestion, keeping the current abstract unchanged.
	 *
	 * <p>Dismissing marks the abstract source {@code MANUAL} so a later confident upload only
	 * suggests again rather than silently overwriting the kept abstract.
	 *
	 * @param thesis the thesis whose suggestion is dismissed
	 * @return the updated thesis
	 */
	public Thesis dismissAbstractSuggestion(Thesis thesis) {
		requireNotAnonymized(thesis);
		currentUserProvider().assertCanAccessResearchGroup(thesis.getResearchGroup());
		// Dismissing is an explicit human decision to keep the current abstract, so mark it
		// MANUAL — a later confident upload must not silently overwrite it.
		thesis.setAbstractSource(ThesisAbstractSource.MANUAL);
		thesis.setAbstractSuggestion(null);

		return thesisRepository.save(thesis);
	}

	/**
	 * Updates the title and the translated titles of a thesis.
	 *
	 * @param thesis the thesis to update
	 * @param primaryTitle the new title, {@code null} keeps the current one
	 * @param titles the translated titles by language, {@code null} keeps the current ones
	 * @return the updated thesis
	 */
	public Thesis updateThesisTitles(
			Thesis thesis,
			String primaryTitle,
			Map<String, String> titles
	) {
		requireNotAnonymized(thesis);
		currentUserProvider().assertCanAccessResearchGroup(thesis.getResearchGroup());
		if (titles != null) {
			thesis.setMetadata(new ThesisMetadata(
					titles,
					thesis.getMetadata().credits()
			));
		}
		if (primaryTitle != null) {
			thesis.setTitle(primaryTitle);
		}

		thesis = thesisRepository.save(thesis);

		return thesis;
	}

	/**
	 * Updates the credits of a thesis.
	 *
	 * @param thesis the thesis to update
	 * @param credits the credits by study program ID
	 * @return the updated thesis
	 */
	public Thesis updateThesisCredits(
			Thesis thesis,
			Map<UUID, Number> credits
	) {
		requireNotAnonymized(thesis);
		currentUserProvider().assertCanAccessResearchGroup(thesis.getResearchGroup());
		thesis.setMetadata(new ThesisMetadata(
				thesis.getMetadata().titles(),
				credits
		));

		return thesisRepository.save(thesis);
	}

	/* FEEDBACK */
	/**
	 * Marks a feedback item as completed or not completed.
	 *
	 * @param thesis the thesis containing the feedback
	 * @param feedbackId the ID of the feedback item
	 * @param completed whether the feedback is completed
	 * @return the updated thesis
	 */
	public Thesis completeFeedback(Thesis thesis, UUID feedbackId, boolean completed) {
		requireNotAnonymized(thesis);
		currentUserProvider().assertCanAccessResearchGroup(thesis.getResearchGroup());
		ThesisFeedback feedback = thesis.getFeedbackItem(feedbackId)
				.orElseThrow(() -> new ResourceNotFoundException("Feedback id not found"));

		feedback.setCompletedAt(completed ? Instant.now() : null);

		thesisFeedbackRepository.save(feedback);

		return thesis;
	}

	/**
	 * Deletes a feedback item of a thesis. Follow-ups of the deleted item are unlinked by the database; the loaded
	 * entities are updated to match.
	 *
	 * @param thesis the thesis containing the feedback
	 * @param feedbackId the ID of the feedback item to delete
	 * @return the updated thesis
	 * @throws ResourceNotFoundException if the thesis has no such feedback item
	 */
	public Thesis deleteFeedback(Thesis thesis, UUID feedbackId) {
		requireNotAnonymized(thesis);
		currentUserProvider().assertCanAccessResearchGroup(thesis.getResearchGroup());
		thesis.getFeedbackItem(feedbackId)
				.orElseThrow(() -> new ResourceNotFoundException("Feedback id not found"));

		thesisFeedbackRepository.deleteById(feedbackId);

		// The database unlinked any follow-up to the deleted entry (ON DELETE SET NULL); mirror that in
		// the loaded entities so the response does not point at an entry that no longer exists.
		thesis.getFeedback().stream()
				.filter(feedback -> feedbackId.equals(feedback.getFollowsUpId()))
				.forEach(feedback -> feedback.setFollowsUpId(null));

		thesis.setFeedback(new ArrayList<>(
				thesis.getFeedback().stream().filter(feedback -> !feedback.getId().equals(feedbackId)).toList()
		));

		return thesis;
	}

	/**
	 * Persists a batch of manually written feedback items.
	 *
	 * @param thesis the thesis the feedback belongs to
	 * @param type the feedback type (proposal, thesis, or presentation)
	 * @param requestedChanges the feedback rows to persist
	 * @return the thesis with the new feedback rows attached
	 */
	public Thesis requestChanges(Thesis thesis, ThesisFeedbackType type, List<RequestChangesPayload.RequestedChange> requestedChanges) {
		return requestChanges(thesis, type, requestedChanges, de.tum.cit.aet.thesis.thesis.constants.ThesisFeedbackSource.HUMAN);
	}

	/**
	 * Persists a batch of feedback items with an explicit source marker. Used by the AI-auto
	 * endpoint (which writes items with {@code source == AI}) and by the manual endpoint (which
	 * defaults to {@code HUMAN}). A per-item source, when present, wins over the batch source so a
	 * single batch can mix manual and AI-reviewed rows.
	 *
	 * @param thesis the thesis the feedback belongs to
	 * @param type the feedback type (proposal, thesis, or presentation)
	 * @param requestedChanges the feedback rows to persist
	 * @param source the batch-level source applied when a row does not specify its own
	 * @return the thesis with the new feedback rows attached
	 */
	public Thesis requestChanges(
			Thesis thesis,
			ThesisFeedbackType type,
			List<RequestChangesPayload.RequestedChange> requestedChanges,
			de.tum.cit.aet.thesis.thesis.constants.ThesisFeedbackSource source) {
		return requestChanges(thesis, type, requestedChanges, source, null);
	}

	/**
	 * Persists a batch of feedback items pinned to an explicit document revision. The AI auto flow
	 * passes the revision it reviewed: a student can upload a newer document while the review runs,
	 * and pinning its findings to that newer upload would attribute them to a version they were never
	 * checked against.
	 *
	 * @param thesis the thesis the feedback belongs to
	 * @param type the feedback type (proposal, thesis, or presentation)
	 * @param requestedChanges the feedback rows to persist
	 * @param source the batch-level source applied when a row does not specify its own
	 * @param reviewedVersionId the revision the feedback refers to; {@code null} pins it to the
	 *                          currently-latest revision
	 * @return the thesis with the new feedback rows attached
	 */
	public Thesis requestChanges(
			Thesis thesis,
			ThesisFeedbackType type,
			List<RequestChangesPayload.RequestedChange> requestedChanges,
			de.tum.cit.aet.thesis.thesis.constants.ThesisFeedbackSource source,
			UUID reviewedVersionId) {
		requireNotAnonymized(thesis);
		currentUserProvider().assertCanAccessResearchGroup(thesis.getResearchGroup());

		// Pin every new feedback row to the currently-latest revision of the underlying document
		// so later uploads don't silently re-target old comments at v2/v3. Presentation feedback
		// is not versioned — its column stays null.
		UUID documentVersionId = reviewedVersionId != null
				? reviewedVersionId
				: resolveLatestDocumentVersionId(thesis, type);

		// Validated up front, before any row is written: a follow-up link is client input and must
		// not point at another thesis's feedback or at feedback on a different document type.
		Set<UUID> linkableIds = thesis.getFeedback().stream()
				.filter(existing -> existing.getType() == type)
				.map(ThesisFeedback::getId)
				.collect(Collectors.toSet());
		Set<UUID> versionIds = documentVersionIdsOf(thesis, type);
		for (var requestedChange : requestedChanges) {
			if (requestedChange.followsUpId() != null && !linkableIds.contains(requestedChange.followsUpId())) {
				throw new ResourceInvalidParametersException(
						"A follow-up must refer to an existing feedback entry of the same thesis and type.");
			}
			if (requestedChange.documentVersionId() != null && !versionIds.contains(requestedChange.documentVersionId())) {
				throw new ResourceInvalidParametersException(
						"The reviewed document version does not belong to this thesis and feedback type.");
			}
		}
		// A follow-up is only valid for a completed entry that has no follow-up yet. Anything else —
		// an entry that got a follow-up from another review while this batch was prepared, a second
		// follow-up to the same entry within this batch, or an entry the student re-opened — would,
		// once saved, be a second comparison root for the same defect and restart its recurrence
		// count. So it is not saved at all: an automatic review skips it (the defect is already on
		// the student's list), and a person saving drafts is told why, before anything is written.
		// A save racing this one past these checks is caught by the unique index below.
		Set<UUID> requestedParents = requestedChanges.stream()
				.map(RequestChangesPayload.RequestedChange::followsUpId)
				.filter(Objects::nonNull)
				.collect(Collectors.toSet());
		Set<UUID> takenParents = requestedParents.isEmpty()
				? new HashSet<>()
				: new HashSet<>(thesisFeedbackRepository.findFollowedUpIds(requestedParents));
		// Asked of the database as a predicate, not read off entities: the automatic flow loaded these
		// entries before a minute-long review started, and an entity lookup would return those same
		// managed instances with their old completion state even if the student re-opened one since.
		Set<UUID> completedParents = requestedParents.isEmpty()
				? Set.of()
				: new HashSet<>(thesisFeedbackRepository.findCompletedIds(requestedParents));
		List<RequestChangesPayload.RequestedChange> changesToSave = new ArrayList<>();
		for (var requestedChange : requestedChanges) {
			UUID parent = requestedChange.followsUpId();
			String conflict = parent == null ? null
					: !completedParents.contains(parent) ? "is open again"
					: !takenParents.add(parent) ? "already has a follow-up"
					: null;
			if (conflict == null) {
				changesToSave.add(requestedChange);
			} else if (source == de.tum.cit.aet.thesis.thesis.constants.ThesisFeedbackSource.AI) {
				log.info("Skipping an automatic follow-up: feedback {} {}", parent, conflict);
			} else {
				throw new ResourceAlreadyExistsException("The feedback entry \"" + abbreviate(requestedChange.feedback())
						+ "\" follows up an earlier entry that " + conflict
						+ ". Please remove that entry and save again.");
			}
		}
		// Built completely before anything is written, and written by a single repository call, which is one
		// database transaction: the batch is saved as a whole or not at all.
		List<ThesisFeedback> newFeedback = new ArrayList<>();
		for (var requestedChange : changesToSave) {
			ThesisFeedback feedback = new ThesisFeedback();

			feedback.setRequestedAt(Instant.now());
			feedback.setRequestedBy(currentUserProvider().getUser());
			feedback.setThesis(thesis);
			feedback.setType(type);
			feedback.setFeedback(RequestValidator.validateStringMaxLength(requestedChange.feedback(), StringLimits.LONGTEXT.getLimit()));
			feedback.setCompletedAt(requestedChange.completed() ? Instant.now() : null);
			feedback.setCategory(requestedChange.category());
			feedback.setSeverity(requestedChange.severity());
			// Per-item source wins so a mixed batch can carry both manual (HUMAN) and AI-reviewed
			// (AI_REVIEWED_BY_HUMAN) rows; fall back to the batch source when the item omits it.
			feedback.setGenerationSource(requestedChange.source() != null ? requestedChange.source() : source);
			// An AI draft carries the revision its review read; it keeps that one even when a newer
			// document was uploaded before the draft was saved. Everything else gets the batch's.
			feedback.setDocumentVersionId(requestedChange.documentVersionId() != null
					? requestedChange.documentVersionId()
					: documentVersionId);
			UUID followsUpId = requestedChange.followsUpId();
			feedback.setFollowsUpId(followsUpId);
			feedback.setDeferredToSupervisor(followsUpId != null
					&& Boolean.TRUE.equals(requestedChange.deferredToSupervisor()));

			newFeedback.add(feedback);
		}

		List<ThesisFeedback> savedFeedback;
		try {
			// Flushed so a concurrent save that linked the same parent first fails here, as a conflict,
			// rather than later with an opaque error.
			savedFeedback = thesisFeedbackRepository.saveAllAndFlush(newFeedback);
		} catch (DataIntegrityViolationException e) {
			// Only the one-successor index means a concurrent follow-up; any other violation,
			// such as the parent being deleted meanwhile, is a different failure.
			if (!violates(e, FOLLOW_UP_UNIQUE_INDEX)) {
				throw e;
			}
			throw new ResourceAlreadyExistsException(
					"Another follow-up to the same feedback entry was just saved. Please reload and try again.");
		}

		thesis.getFeedback().addAll(savedFeedback);
		thesis.setFeedback(thesis.getFeedback());

		if (type == ThesisFeedbackType.PROPOSAL && source != de.tum.cit.aet.thesis.thesis.constants.ThesisFeedbackSource.AI) {
			// Only notify supervisors by email for human-initiated change requests. Auto AI
			// runs happen on demand from the student and don't warrant an outgoing email.
			mailingService.sendProposalChangeRequestEmail(currentUserProvider().getUser(), thesis);
		}

		return thesis;
	}

	/**
	 * Resolves the id of the currently-latest revision of the document a feedback item refers to.
	 * PROPOSAL feedback points at {@code thesis_proposals}, THESIS feedback at {@code thesis_files},
	 * PRESENTATION feedback is not versioned and returns {@code null}. Returns {@code null} when
	 * the thesis has no matching document yet — callers save the row anyway; the field just stays
	 * unset until a document exists.
	 */
	/** The opening of a feedback text, for naming an entry in an error message. */
	/**
	 * Whether a failed write violated the named constraint. Reads Hibernate's constraint name where
	 * it has one, and otherwise the database's message, which names the constraint as well.
	 */
	private static boolean violates(DataIntegrityViolationException e, String constraint) {
		for (Throwable cause = e; cause != null; cause = cause.getCause()) {
			if (cause instanceof org.hibernate.exception.ConstraintViolationException violation
					&& violation.getConstraintName() != null) {
				return violation.getConstraintName().equalsIgnoreCase(constraint);
			}
		}
		String message = e.getMostSpecificCause().getMessage();
		return message != null && message.toLowerCase(Locale.ROOT).contains(constraint);
	}

	private static String abbreviate(String text) {
		String flat = text == null ? "" : text.strip().replaceAll("\\s+", " ");
		return flat.length() <= 60 ? flat : flat.substring(0, 60).strip() + "…";
	}

	/** Every revision a feedback row of the given type may point at. */
	private static Set<UUID> documentVersionIdsOf(Thesis thesis, ThesisFeedbackType type) {
		return switch (type) {
			case PROPOSAL -> thesis.getProposals() == null ? Set.of() : thesis.getProposals().stream()
					.map(de.tum.cit.aet.thesis.proposal.entity.ThesisProposal::getId)
					.collect(Collectors.toSet());
			case THESIS -> thesis.getFiles() == null ? Set.of() : thesis.getFiles().stream()
					.filter(file -> "THESIS".equals(file.getType()))
					.map(ThesisFile::getId)
					.collect(Collectors.toSet());
			case PRESENTATION -> Set.of();
		};
	}

	private UUID resolveLatestDocumentVersionId(Thesis thesis, ThesisFeedbackType type) {
		return switch (type) {
			case PROPOSAL -> {
				List<de.tum.cit.aet.thesis.proposal.entity.ThesisProposal> proposals = thesis.getProposals();
				yield (proposals == null || proposals.isEmpty()) ? null : proposals.getFirst().getId();
			}
			case THESIS -> thesis.getLatestFile("THESIS").map(ThesisFile::getId).orElse(null);
			case PRESENTATION -> null;
		};
	}

	/* PROPOSAL */

	/**
	 * Loads and returns the file resource for the given thesis proposal.
	 *
	 * @param proposal the thesis proposal
	 * @return the proposal file resource
	 */
	public Resource getProposalFile(ThesisProposal proposal) {
		currentUserProvider().assertCanAccessResearchGroup(proposal.getResearchGroup());
		return uploadService.load(proposal.getProposalFilename());
	}

	/**
	 * Stores a new proposal document, tries to fill the abstract from it, and notifies the supervisors.
	 *
	 * @param thesis the thesis the proposal belongs to
	 * @param proposalFile the proposal PDF
	 * @return the updated thesis
	 */
	public Thesis uploadProposal(Thesis thesis, MultipartFile proposalFile) {
		requireNotAnonymized(thesis);
		currentUserProvider().assertCanAccessResearchGroup(thesis.getResearchGroup());
		ThesisProposal proposal = new ThesisProposal();

		proposal.setThesis(thesis);
		proposal.setProposalFilename(uploadService.store(proposalFile, 25 * 1024 * 1024, UploadFileType.PDF));
		proposal.setCreatedAt(Instant.now());
		proposal.setCreatedBy(currentUserProvider().getUser());

		List<ThesisProposal> proposals = thesis.getProposals() == null ? new ArrayList<>() : thesis.getProposals();
		proposals.addFirst(proposal);

		thesis.setProposals(proposals);

		thesisProposalRepository.save(proposal);

		// Auto-fill the abstract from the uploaded proposal PDF (best-effort; never fails the upload).
		abstractAutoFillService.process(thesis, proposalFile);

		thesis = thesisRepository.save(thesis);

		mailingService.sendProposalUploadedEmail(proposal);

		return thesis;
	}

	/**
	 * Deletes a proposal document of a thesis.
	 *
	 * @param thesis the thesis the proposal belongs to
	 * @param proposalId the ID of the proposal to delete
	 * @return the updated thesis
	 * @throws ResourceNotFoundException if the thesis has no such proposal
	 */
	public Thesis deleteProposal(Thesis thesis, UUID proposalId) {
		requireNotAnonymized(thesis);
		currentUserProvider().assertCanAccessResearchGroup(thesis.getResearchGroup());
		thesis.getProposalById(proposalId)
				.orElseThrow(() -> new ResourceNotFoundException("Proposal id not found"));

		thesisProposalRepository.deleteById(proposalId);

		thesis.setProposals(new ArrayList<>(
				thesis.getProposals().stream().filter(proposal -> !proposal.getId().equals(proposalId)).toList()
		));

		return thesis;
	}

	/**
	 * Approves the latest proposal, moves the thesis to the writing phase and notifies the student. Accepting again
	 * after a partial failure repeats the steps that did not complete.
	 *
	 * @param thesis the thesis whose proposal is accepted
	 * @return the updated thesis
	 * @throws ResourceNotFoundException if the thesis has no proposal yet
	 */
	public Thesis acceptProposal(Thesis thesis) {
		requireNotAnonymized(thesis);
		currentUserProvider().assertCanAccessResearchGroup(thesis.getResearchGroup());
		List<ThesisProposal> proposals = thesis.getProposals();

		if (proposals == null || proposals.isEmpty()) {
			throw new ResourceNotFoundException("No proposal added to thesis yet");
		}

		ThesisProposal proposal = proposals.getFirst();

		proposal.setApprovedAt(Instant.now());
		proposal.setApprovedBy(currentUserProvider().getUser());

		thesisProposalRepository.save(proposal);

		saveStateChange(thesis, ThesisState.WRITING);

		thesis.setState(ThesisState.WRITING);

		thesis = thesisRepository.save(thesis);

		mailingService.sendProposalAcceptedEmail(proposal);

		return thesis;
	}

	/* WRITING */

	/**
	 * Submits the thesis for assessment and notifies the supervisors.
	 *
	 * @param thesis the thesis to submit
	 * @return the submitted thesis
	 * @throws ResourceInvalidParametersException if no thesis file was uploaded yet
	 */
	public Thesis submitThesis(Thesis thesis) {
		requireNotAnonymized(thesis);
		currentUserProvider().assertCanAccessResearchGroup(thesis.getResearchGroup());
		if (thesis.getLatestFile("THESIS").isEmpty()) {
			throw new ResourceInvalidParametersException("Thesis file not uploaded yet");
		}

		thesis.setState(ThesisState.SUBMITTED);

		saveStateChange(thesis, ThesisState.SUBMITTED);

		thesis = thesisRepository.save(thesis);

		mailingService.sendFinalSubmissionEmail(thesis);

		return thesis;
	}

	/**
	 * Stores a document of a thesis. An uploaded thesis document is also used to fill the abstract, if possible.
	 *
	 * @param thesis the thesis the file belongs to
	 * @param type the document type, for example {@code THESIS}
	 * @param file the uploaded file
	 * @return the updated thesis
	 */
	public Thesis uploadThesisFile(Thesis thesis, String type, MultipartFile file) {
		requireNotAnonymized(thesis);
		currentUserProvider().assertCanAccessResearchGroup(thesis.getResearchGroup());
		ThesisFile thesisFile = new ThesisFile();
		thesisFile.setUploadName(file.getOriginalFilename());
		thesisFile.setFilename(uploadService.store(file, 25 * 1024 * 1024, UploadFileType.DOCUMENT));
		thesisFile.setUploadedBy(currentUserProvider().getUser());
		thesisFile.setUploadedAt(Instant.now());
		thesisFile.setThesis(thesis);
		thesisFile.setType(type);

		List<ThesisFile> files = thesis.getFiles();
		files.size(); // Loads the list: after saving, it would already contain the new file
		files.addFirst(thesisFileRepository.save(thesisFile));

		// Auto-fill the abstract from the uploaded thesis document (best-effort; never fails the upload).
		if ("THESIS".equals(type)) {
			abstractAutoFillService.process(thesis, file);
		}

		return thesisRepository.save(thesis);
	}

	/**
	 * Deletes a document of a thesis.
	 *
	 * @param thesis the thesis the file belongs to
	 * @param fileId the ID of the file to delete
	 * @return the updated thesis
	 * @throws ResourceNotFoundException if the thesis has no such file
	 */
	public Thesis deleteThesisFile(Thesis thesis, UUID fileId) {
		requireNotAnonymized(thesis);
		currentUserProvider().assertCanAccessResearchGroup(thesis.getResearchGroup());
		thesis.getFileById(fileId)
				.orElseThrow(() -> new ResourceNotFoundException("File id not found"));

		thesisFileRepository.deleteById(fileId);

		thesis.setFiles(new ArrayList<>(
				thesis.getFiles().stream().filter(file -> !file.getId().equals(fileId)).toList()
		));

		return thesis;
	}

	/**
	 * Loads and returns the file resource for the given thesis file, checking read access.
	 *
	 * @param file the thesis file entity
	 * @return the file resource
	 */
	public Resource getThesisFile(ThesisFile file) {
		if (!file.getThesis().hasReadAccess(null)) {
			currentUserProvider().assertCanAccessResearchGroup(file.getResearchGroup());
		}
		return uploadService.load(file.getFilename());
	}

	/* ASSESSMENT */

	/**
	 * Adds an assessment to a thesis, moves the thesis to {@code ASSESSED} and notifies the examiner. The grade
	 * components are validated first; the assessment and its components are saved by one repository call, so they
	 * exist together or not at all.
	 *
	 * @param thesis the thesis to assess
	 * @param summary the summary of the assessment
	 * @param positives the positive aspects
	 * @param negatives the negative aspects
	 * @param gradeSuggestion the suggested grade
	 * @param gradeComponentPayloads the grade components, may be {@code null} or empty
	 * @return the assessed thesis
	 * @throws ResourceInvalidParametersException if a grade component is invalid
	 */
	public Thesis submitAssessment(
			Thesis thesis,
			String summary,
			String positives,
			String negatives,
			String gradeSuggestion,
			List<GradeComponentPayload> gradeComponentPayloads
	) {
		requireNotAnonymized(thesis);
		currentUserProvider().assertCanAccessResearchGroup(thesis.getResearchGroup());
		if (gradeComponentPayloads != null && !gradeComponentPayloads.isEmpty()) {
			validateGradeComponents(gradeComponentPayloads);
		}

		ThesisAssessment assessment = new ThesisAssessment();

		assessment.setThesis(thesis);
		assessment.setCreatedBy(currentUserProvider().getUser());
		assessment.setCreatedAt(Instant.now());
		assessment.setSummary(summary);
		assessment.setPositives(positives);
		assessment.setNegatives(negatives);
		assessment.setGradeSuggestion(gradeSuggestion);

		if (gradeComponentPayloads != null && !gradeComponentPayloads.isEmpty()) {
			List<ThesisGradeComponent> gradeComponents = new ArrayList<>();
			for (int i = 0; i < gradeComponentPayloads.size(); i++) {
				GradeComponentPayload payload = gradeComponentPayloads.get(i);
				ThesisGradeComponent component = new ThesisGradeComponent();
				component.setAssessment(assessment);
				component.setName(payload.name());
				component.setWeight(payload.isBonus() ? BigDecimal.ZERO : payload.weight());
				component.setIsBonus(payload.isBonus());
				component.setGrade(payload.grade());
				component.setPosition(i);
				gradeComponents.add(component);
			}
			assessment.setGradeComponents(gradeComponents);
		}

		// The components are saved with the assessment (cascade), in one transaction.
		assessment = thesisAssessmentRepository.save(assessment);

		List<ThesisAssessment> assessments = Objects.requireNonNullElse(thesis.getAssessments(), new ArrayList<>());
		assessments.addFirst(assessment);

		thesis.setAssessments(assessments);
		thesis.setState(ThesisState.ASSESSED);

		saveStateChange(thesis, ThesisState.ASSESSED);

		thesis = thesisRepository.save(thesis);

		mailingService.sendAssessmentAddedEmail(assessment);

		return thesis;
	}

	private void validateGradeComponents(List<GradeComponentPayload> components) {
		BigDecimal minGrade = BigDecimal.ONE;
		BigDecimal maxGrade = BigDecimal.valueOf(5);
		BigDecimal hundredPercent = BigDecimal.valueOf(100);
		BigDecimal minBonusGrade = BigDecimal.ZERO;

		if (components.size() > 50) {
			throw new ResourceInvalidParametersException("A maximum of 50 grade components is allowed.");
		}

		BigDecimal regularWeightSum = BigDecimal.ZERO;
		for (GradeComponentPayload component : components) {
			if (component == null) {
				throw new ResourceInvalidParametersException("Grade component must not be null.");
			}
			if (component.name() == null || component.name().isBlank()) {
				throw new ResourceInvalidParametersException("Grade component name must not be empty.");
			}
			if (component.name().length() > 255) {
				throw new ResourceInvalidParametersException("Grade component name must not exceed 255 characters.");
			}
			if (component.grade() == null) {
				throw new ResourceInvalidParametersException("Grade must not be null.");
			}
			if (component.grade().scale() > 1) {
				throw new ResourceInvalidParametersException("Grade must have at most 1 decimal place.");
			}
			if (component.isBonus()) {
				if (component.grade().compareTo(minBonusGrade) < 0 || component.grade().compareTo(maxGrade) > 0) {
					throw new ResourceInvalidParametersException("Bonus value must be between 0.0 and 5.0.");
				}
			} else {
				if (component.grade().compareTo(minGrade) < 0 || component.grade().compareTo(maxGrade) > 0) {
					throw new ResourceInvalidParametersException("Grade must be between 1.0 and 5.0.");
				}
				if (component.weight() == null) {
					throw new ResourceInvalidParametersException("Component weight must not be null.");
				}
				if (component.weight().scale() > 2) {
					throw new ResourceInvalidParametersException("Weight must have at most 2 decimal places.");
				}
				if (component.weight().compareTo(BigDecimal.ZERO) <= 0) {
					throw new ResourceInvalidParametersException("Component weight must be positive.");
				}
				regularWeightSum = regularWeightSum.add(component.weight());
			}
		}
		if (regularWeightSum.compareTo(hundredPercent) != 0) {
			throw new ResourceInvalidParametersException("Regular component weights must sum to 100%.");
		}
	}

	/**
	 * Generates and returns a PDF document containing the thesis assessment details.
	 *
	 * @param thesis the thesis to generate the assessment PDF for
	 * @param calculatedGrade an optional pre-calculated grade from gradeComponents
	 * @return the generated PDF file resource
	 */
	public Resource getAssessmentFile(Thesis thesis, String calculatedGrade) {
		currentUserProvider().assertCanAccessResearchGroup(thesis.getResearchGroup());
		User currentUser = currentUserProvider().getUser();
		String currentUserName = currentUser.getFirstName() + " " + currentUser.getLastName();
		if (thesis.getAssessments() == null || thesis.getAssessments().isEmpty()) {
			throw new ResourceNotFoundException("No assessment found for thesis");
		}
		ThesisAssessment assessment = thesis.getAssessments().getFirst();
		ThesisPresentation presentation = (thesis.getPresentations() != null && !thesis.getPresentations().isEmpty())
				? thesis.getPresentations().getFirst()
				: null;

		String students = String.join(", ", thesis.getStudents().stream()
				.map(student -> student.getFirstName() + " " + student.getLastName()).toList());
		String supervisors = String.join(", ", thesis.getSupervisors().stream()
				.map(supervisor -> supervisor.getFirstName() + " " + supervisor.getLastName()).toList());
		String examiners = String.join(", ", thesis.getExaminers().stream()
				.map(examiner -> examiner.getFirstName() + " " + examiner.getLastName()).toList());

		String assessmentTitle = "Assessment of \"" + thesis.getTitle() + "\"";

		PDFBuilder builder = new PDFBuilder(assessmentTitle, currentUserName, clientHost);

		builder.addHeaderItem(assessmentTitle + " for: " + students);
		builder.addHeaderItem("Thesis Type: " + DataFormatter.formatConstantName(thesis.getType()));

		builder.addOverviewItem("Thesis Type", DataFormatter.formatConstantName(thesis.getType()))
				.addOverviewItem("Student", students)
				.addOverviewItem("Supervisor", supervisors)
				.addOverviewItem("Examiner", examiners);
		for (var stateChange : thesis.getStates()) {
			if (stateChange.getId().getState() == ThesisState.ASSESSED) {
				builder.addOverviewItem("Assessment Date", DataFormatter.formatDate(stateChange.getChangedAt()));
			}

			if (stateChange.getId().getState() == ThesisState.SUBMITTED) {
				builder.addOverviewItem("Submission Date", DataFormatter.formatDate(stateChange.getChangedAt()));
			}
		}

		if (presentation != null && thesis.getResearchGroup().hasPresentations()) {
			builder.addOverviewItem("Presentation Date", DataFormatter.formatDateTimeWithoutZone(presentation.getScheduledAt()));
		}

		builder.addSection("Summary", assessment.getSummary())
				.addSection("Strengths", assessment.getPositives())
				.addSection("Weaknesses", assessment.getNegatives());

		if (assessment.getGradeComponents() != null && !assessment.getGradeComponents().isEmpty()) {
			List<List<PDFBuilder.TableCell>> rows = assessment.getGradeComponents().stream()
					.map(c -> {
						PDFBuilder.TableCell weightCell = c.getIsBonus()
								? new PDFBuilder.BadgeCell("BONUS")
								: new PDFBuilder.TextCell(c.getWeight().toBigInteger() + "%");
						return List.of(
								new PDFBuilder.TextCell(c.getName()),
								weightCell,
								new PDFBuilder.TextCell(c.getGrade().toString()));
					})
					.toList();

			// // The HTTP client appends a trailing '?' to the URL, which ends up in the
			// parameter value
			String cleanedGrade = calculatedGrade != null
					? calculatedGrade.replace("?", "").trim()
					: null;

			builder.addTable(
					"Grade Components",
					List.of("Name", "Weight", "Grade"),
					rows,
					cleanedGrade != null && !cleanedGrade.isBlank()
							? "Calculated Grade: " + cleanedGrade
							: null);
		}

		builder.addSection("Grade Suggestion", assessment.getGradeSuggestion());

		return builder.build();
	}

	/* GRADING */

	/**
	 * Stores the final grade, moves the thesis to {@code GRADED} and emails the students. The state history and the
	 * thesis are saved by separate repository calls, both are upserts, so submitting the grade again after a partial
	 * failure completes it.
	 *
	 * @param thesis the thesis to grade
	 * @param finalGrade the final grade
	 * @param finalFeedback the feedback for the students
	 * @param visibility the visibility of the thesis after grading
	 * @return the graded thesis
	 */
	public Thesis gradeThesis(Thesis thesis, String finalGrade, String finalFeedback, ThesisVisibility visibility) {
		requireNotAnonymized(thesis);
		currentUserProvider().assertCanAccessResearchGroup(thesis.getResearchGroup());
		thesis.setState(ThesisState.GRADED);
		thesis.setVisibility(visibility);
		thesis.setFinalGrade(finalGrade);
		thesis.setFinalFeedback(finalFeedback);

		saveStateChange(thesis, ThesisState.GRADED);

		// Each repository call commits on its own, so the grade is stored before the students are emailed. Both
		// writes are upserts, so submitting again after a partial failure completes the grade.
		thesis = thesisRepository.save(thesis);

		mailingService.sendFinalGradeEmail(thesis);

		return thesis;
	}

	/**
	 * Marks a graded thesis as finished. Students without another pending thesis lose the student role.
	 *
	 * @param thesis the thesis to complete
	 * @return the finished thesis
	 */
	public Thesis completeThesis(Thesis thesis) {
		requireNotAnonymized(thesis);
		currentUserProvider().assertCanAccessResearchGroup(thesis.getResearchGroup());
		thesis.setState(ThesisState.FINISHED);

		saveStateChange(thesis, ThesisState.FINISHED);

		thesis = thesisRepository.save(thesis);

		for (User student : thesis.getStudents()) {
			if (!existsPendingThesis(student)) {
				accessManagementService.removeStudentGroup(student);
			}
		}

		return thesis;
	}

	/* REVERT */

	/**
	 * Reverts the thesis one state backwards by deleting the latest state change record and
	 * setting the thesis state to the previous one in the history.
	 *
	 * <p>Side data (proposal approval, assessment entities, final grade) is intentionally
	 * preserved so the supervisor can re-advance without re-entering it. If the thesis was
	 * in {@code FINISHED} or {@code DROPPED_OUT}, the student group is restored for each
	 * student, mirroring the inverse of {@link #completeThesis(Thesis)} / {@link #closeThesis(Thesis)}.
	 *
	 * <p>Operations are ordered so a partial failure leaves the system in a recoverable state:
	 * the thesis state row is updated first (user-visible), then the historical state change
	 * is removed, and finally the student group is restored. If the row deletion fails, a
	 * retry will re-derive the same {@code currentChange} and complete the cleanup idempotently.
	 *
	 * @param thesis the thesis to revert
	 * @return the updated thesis
	 * @throws ResourceInvalidParametersException if the thesis is anonymized or has no previous state
	 */
	public Thesis revertToPreviousState(Thesis thesis) {
		requireNotAnonymized(thesis);
		currentUserProvider().assertCanAccessResearchGroup(thesis.getResearchGroup());

		List<ThesisStateChange> orderedStates = thesis.getStates().stream()
				.sorted(Comparator.comparing(ThesisStateChange::getChangedAt).reversed())
				.toList();

		if (orderedStates.size() < 2) {
			throw new ResourceInvalidParametersException("Thesis has no previous state to revert to");
		}

		ThesisStateChange currentChange = orderedStates.get(0);
		ThesisStateChangeId currentChangeId = currentChange.getId();
		ThesisState previousState = orderedStates.get(1).getId().getState();
		ThesisState revertedFrom = currentChangeId.getState();

		thesis.setState(previousState);
		Thesis savedThesis = thesisRepository.save(thesis);

		thesisStateChangeRepository.deleteById(currentChangeId);
		Set<ThesisStateChange> remaining = new HashSet<>(savedThesis.getStates());
		remaining.removeIf(sc -> sc.getId().equals(currentChangeId));
		savedThesis.setStates(remaining);

		if (revertedFrom == ThesisState.FINISHED || revertedFrom == ThesisState.DROPPED_OUT) {
			for (User student : savedThesis.getStudents()) {
				accessManagementService.addStudentGroup(student);
			}
		}

		return savedThesis;
	}

	/* UTILITY */

	private boolean existsPendingThesis(User user) {
		Page<Thesis> theses = thesisRepository.searchTheses(
			null,
				user.getId(),
				null,
				null,
				null,
				Set.of(
						ThesisState.PROPOSAL,
						ThesisState.WRITING,
						ThesisState.SUBMITTED,
						ThesisState.ASSESSED,
						ThesisState.GRADED
				),
				null,
				null,
				PageRequest.ofSize(1)
		);

		return theses.getTotalElements() > 0;
	}

	/**
	 * Finds a thesis by its ID, verifying the current user has read access or belongs to the research group.
	 *
	 * @param thesisId the ID of the thesis to find
	 * @return the found thesis
	 */
	public Thesis findById(UUID thesisId) {
		Thesis thesis = thesisRepository.findById(thesisId)
				.orElseThrow(() -> new ResourceNotFoundException(String.format("Thesis with id %s not found.", thesisId)));

		if (!thesis.hasReadAccess(null)) {
			currentUserProvider().assertCanAccessResearchGroup(thesis.getResearchGroup());
		}

		return thesis;
	}

	private void saveStateChange(Thesis thesis, ThesisState state) {
		saveStateChange(thesis, state, Instant.now());
	}

	private void saveStateChange(Thesis thesis, ThesisState state, Instant changedAt) {
		currentUserProvider().assertCanAccessResearchGroup(thesis.getResearchGroup());
		ThesisStateChangeId stateChangeId = new ThesisStateChangeId();
		stateChangeId.setThesisId(thesis.getId());
		stateChangeId.setState(state);

		ThesisStateChange stateChange = new ThesisStateChange();
		stateChange.setId(stateChangeId);
		stateChange.setThesis(thesis);
		stateChange.setChangedAt(changedAt);

		thesisStateChangeRepository.save(stateChange);

		Set<ThesisStateChange> stateChanges = thesis.getStates();
		stateChanges.add(stateChange);
		thesis.setStates(stateChanges);
	}
}
