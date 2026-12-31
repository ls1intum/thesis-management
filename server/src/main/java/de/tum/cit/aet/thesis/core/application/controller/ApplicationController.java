package de.tum.cit.aet.thesis.core.application.controller;

import de.tum.cit.aet.thesis.core.application.constants.ApplicationState;
import de.tum.cit.aet.thesis.core.application.controller.payload.AcceptApplicationPayload;
import de.tum.cit.aet.thesis.core.application.controller.payload.CreateApplicationPayload;
import de.tum.cit.aet.thesis.core.application.controller.payload.RejectApplicationPayload;
import de.tum.cit.aet.thesis.core.application.controller.payload.ReviewApplicationPayload;
import de.tum.cit.aet.thesis.core.application.controller.payload.UpdateApplicationCommentPayload;
import de.tum.cit.aet.thesis.core.application.dto.ApplicationDto;
import de.tum.cit.aet.thesis.core.application.entity.Application;
import de.tum.cit.aet.thesis.core.application.service.ApplicationService;
import de.tum.cit.aet.thesis.core.constants.StringLimits;
import de.tum.cit.aet.thesis.core.dto.PaginationDto;
import de.tum.cit.aet.thesis.core.exception.request.ResourceAlreadyExistsException;
import de.tum.cit.aet.thesis.core.exception.request.ResourceInvalidParametersException;
import de.tum.cit.aet.thesis.core.security.CurrentUserProvider;
import de.tum.cit.aet.thesis.core.user.entity.User;
import de.tum.cit.aet.thesis.core.utility.RequestValidator;
import de.tum.cit.aet.thesis.interview.dto.ApplicationInterviewProcessDto;
import lombok.extern.slf4j.Slf4j;
import org.springframework.beans.factory.ObjectProvider;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.data.domain.Page;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.AccessDeniedException;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

import java.util.List;
import java.util.Map;
import java.util.UUID;

/**
 * REST controller for managing thesis applications, including creation, review, acceptance, and rejection.
 */
@Slf4j
@RestController
@RequestMapping("/v2/applications")
public class ApplicationController {
	private final ApplicationService applicationService;
	private final ObjectProvider<CurrentUserProvider> currentUserProviderProvider;

	/**
	 * Injects the application service and current user provider.
	 *
	 * @param applicationService the application service
	 * @param currentUserProviderProvider the current user provider
	 */
	@Autowired
	public ApplicationController(ApplicationService applicationService,
		ObjectProvider<CurrentUserProvider> currentUserProviderProvider) {
		this.applicationService = applicationService;
		this.currentUserProviderProvider = currentUserProviderProvider;
	}

	private CurrentUserProvider currentUserProvider() {
		return currentUserProviderProvider.getObject();
	}

	/**
	 * Converts a single application for the detail view. Staff who may manage the application also get the
	 * number of applications its student submitted to the same research group, per state. This costs one
	 * grouped count query, so it is used for single applications only and never for the paginated list.
	 *
	 * @param application the application to convert
	 * @param authenticatedUser the user who requested the application
	 * @return the application, with the student's application counts for staff
	 */
	private ApplicationDto toDetailDto(Application application, User authenticatedUser) {
		boolean managementAccess = application.hasManagementAccess(authenticatedUser);

		return ApplicationDto.fromApplicationEntity(
				application,
				managementAccess,
				managementAccess ? applicationService.countApplicationsOfStudentInResearchGroup(application) : null
		);
	}

	/**
	 * Converts the applications changed by an accept or reject request. Only the application the request
	 * was about gets the student's application counts, which the detail view shows.
	 *
	 * @param applications the changed applications
	 * @param applicationId the identifier of the application the request was about
	 * @param authenticatedUser the user who sent the request
	 * @return the converted applications
	 */
	private List<ApplicationDto> toDtosWithDetail(List<Application> applications, UUID applicationId,
			User authenticatedUser) {
		return applications.stream()
				.map(item -> item.getId().equals(applicationId)
						? toDetailDto(item, authenticatedUser)
						: ApplicationDto.fromApplicationEntity(item, item.hasManagementAccess(authenticatedUser)))
				.toList();
	}

	/**
	 * Creates a new thesis application for the authenticated user.
	 *
	 * <p>The payload must include {@code consentToPrivacyPolicy = true} to confirm that the
	 * applicant has read and accepted the privacy statement. This is validated server-side to
	 * prevent bypassing the consent requirement via direct REST calls. The server records
	 * {@link java.time.Instant#now()} as the consent timestamp on the application entity,
	 * providing demonstrable proof of consent per GDPR Art. 7(1).</p>
	 *
	 * @param payload the payload containing the application details and privacy consent flag
	 * @return the created application
	 */
	@PostMapping
	public ResponseEntity<ApplicationDto> createApplication(@RequestBody CreateApplicationPayload payload) {
		User authenticatedUser = currentUserProvider().getUser();

		// GDPR Art. 7(1): Validate that the applicant has explicitly accepted the privacy statement.
		// This server-side check prevents bypassing the consent checkbox via direct API calls.
		if (!Boolean.TRUE.equals(payload.consentToPrivacyPolicy())) {
			throw new ResourceInvalidParametersException("You must accept the privacy statement before submitting an application.");
		}

		if (payload.topicId() == null && payload.thesisTitle() == null) {
			throw new ResourceInvalidParametersException("Either topic id or a thesis title must be provided");
		}

		if (applicationService.applicationExists(authenticatedUser, payload.topicId())) {
			throw new ResourceAlreadyExistsException("There is already a pending application for this topic. Please edit your application in the dashboard.");
		}

		Application application = applicationService.createApplication(authenticatedUser,
				payload.researchGroupId(),
				payload.topicId(),
				RequestValidator.validateStringMaxLengthAllowNull(payload.thesisTitle(),
						StringLimits.THESIS_TITLE.getLimit()),
				RequestValidator.validateStringMaxLength(payload.thesisType(),
						StringLimits.THESIS_TITLE.getLimit()),
				RequestValidator.validateNotNull(payload.desiredStartDate()),
				RequestValidator.validateStringMaxLength(payload.motivation(),
						StringLimits.LONGTEXT.getLimit())
		);

		return ResponseEntity.ok(ApplicationDto.fromApplicationEntity(application, application.hasManagementAccess(authenticatedUser)));
	}

	/**
	 * Retrieves all applications with optional filtering by state, topic, type, and pagination support.
	 *
	 * @param search the search term to filter applications
	 * @param student the user ID of the student whose applications to return; applies only to staff with fetchAll
	 * @param state the application states to filter by
	 * @param topic the topic identifiers to filter by
	 * @param types the thesis types to filter by
	 * @param previous the previous application states to filter by
	 * @param includeSuggestedTopics whether to include suggested topics
	 * @param fetchAll whether to fetch all applications regardless of ownership
	 * @param page the page number for pagination
	 * @param limit the number of items per page
	 * @param sortBy the field to sort by
	 * @param sortOrder the sort direction (asc or desc)
	 * @return the paginated list of applications
	 */
	@GetMapping
	public ResponseEntity<PaginationDto<ApplicationDto>> getApplications(
			@RequestParam(required = false) String search,
			@RequestParam(required = false) UUID student,
			@RequestParam(required = false) ApplicationState[] state,
			@RequestParam(required = false) String[] topic,
			@RequestParam(required = false) String[] types,
			@RequestParam(required = false) String[] previous,
			@RequestParam(required = false, defaultValue = "true") boolean includeSuggestedTopics,
			@RequestParam(required = false, defaultValue = "false") boolean fetchAll,
			@RequestParam(required = false, defaultValue = "0") Integer page,
			@RequestParam(required = false, defaultValue = "50") Integer limit,
			@RequestParam(required = false, defaultValue = "createdAt") String sortBy,
			@RequestParam(required = false, defaultValue = "desc") String sortOrder
	) {
		limit = RequestValidator.clampPageSize(limit);
		User authenticatedUser = currentUserProvider().getUser();
		boolean fetchAllApplications = fetchAll && authenticatedUser.hasAnyGroup("admin", "supervisor", "advisor");

		// Staff see the applications of their research group, optionally only those of one student;
		// everyone else only sees their own applications.
		Page<Application> applications = applicationService.getAll(
				fetchAllApplications ? student : authenticatedUser.getId(),
				fetchAllApplications ? authenticatedUser.getId() : null,
				search,
				state,
				previous,
				topic,
				types,
				includeSuggestedTopics,
				page,
				limit,
				sortBy,
				sortOrder
		);

		return ResponseEntity.ok(PaginationDto.fromSpringPage(
				applications.map(application -> ApplicationDto.fromApplicationEntity(application, application.hasManagementAccess(authenticatedUser)))
		));
	}

	/**
	 * Retrieves applications eligible for interview scheduling for a given topic.
	 *
	 * @param topicId the identifier of the topic to get interview applications for
	 * @param page the page number for pagination
	 * @param limit the number of items per page
	 * @return the paginated list of interview-eligible applications
	 */
	@GetMapping("/interview-applications")
	@PreAuthorize("hasAnyRole('admin', 'advisor', 'supervisor')")
	public ResponseEntity<PaginationDto<ApplicationInterviewProcessDto>> getPossibleInterviewApplicationsForTopic(
			@RequestParam(required = true) String topicId,
			@RequestParam(required = false, defaultValue = "0") Integer page,
			@RequestParam(required = false, defaultValue = "50") Integer limit
	) {
		limit = RequestValidator.clampPageSize(limit);
		Page<Application> applications = applicationService.getAll(
				null,
				null,
				null,
				new ApplicationState[]{ApplicationState.NOT_ASSESSED, ApplicationState.INTERVIEWING},
				null,
				new String[]{topicId},
				null,
				false,
				page,
				limit,
				"createdAt",
				"desc"
		);

		return ResponseEntity.ok(PaginationDto.fromSpringPage(
				applications.map(ApplicationInterviewProcessDto::from)
		));
	}

	/**
	 * Retrieves a single application by its ID.
	 *
	 * @param applicationId the unique identifier of the application
	 * @return the application details
	 */
	@GetMapping("/{applicationId}")
	public ResponseEntity<ApplicationDto> getApplication(@PathVariable UUID applicationId) {
		User authenticatedUser = currentUserProvider().getUser();
		Application application = applicationService.findById(applicationId);

		if (!application.hasReadAccess(authenticatedUser)) {
			throw new AccessDeniedException("You do not have access to this application");
		}

		return ResponseEntity.ok(toDetailDto(application, authenticatedUser));
	}

	/**
	 * Updates an existing application that has not yet been assessed or reviewed.
	 *
	 * @param applicationId the unique identifier of the application to update
	 * @param payload the payload containing the updated application details
	 * @return the updated application
	 */
	@PutMapping("/{applicationId}")
	public ResponseEntity<ApplicationDto> updateApplication(
			@PathVariable UUID applicationId,
			@RequestBody CreateApplicationPayload payload
	) {
		User authenticatedUser = currentUserProvider().getUser();
		Application application = applicationService.findById(applicationId);

		if (!application.hasEditAccess(authenticatedUser)) {
			throw new AccessDeniedException("You do not have edit access to this application");
		}

		if (!application.getState().equals(ApplicationState.NOT_ASSESSED)) {
			throw new ResourceInvalidParametersException("Only applications that are not assessed can be edited");
		}

		if (!application.getReviewers().isEmpty()) {
			throw new ResourceInvalidParametersException("The review of this application has already started. You cannot edit it anymore.");
		}

		application = applicationService.updateApplication(
				application,
				payload.researchGroupId(),
				payload.topicId(),
				RequestValidator.validateStringMaxLengthAllowNull(payload.thesisTitle(), StringLimits.THESIS_TITLE.getLimit()),
				RequestValidator.validateStringMaxLength(payload.thesisType(), StringLimits.THESIS_TITLE.getLimit()),
				RequestValidator.validateNotNull(payload.desiredStartDate()),
				RequestValidator.validateStringMaxLength(payload.motivation(), StringLimits.LONGTEXT.getLimit())
		);

		return ResponseEntity.ok(ApplicationDto.fromApplicationEntity(application, application.hasManagementAccess(authenticatedUser)));
	}

	/**
	 * Updates the management comment on an application.
	 *
	 * @param applicationId the unique identifier of the application
	 * @param payload the payload containing the comment to update
	 * @return the updated application
	 */
	@PutMapping("/{applicationId}/comment")
	public ResponseEntity<ApplicationDto> updateComment(
			@PathVariable UUID applicationId,
			@RequestBody UpdateApplicationCommentPayload payload
	) {
		User authenticatedUser = currentUserProvider().getUser();
		Application application = applicationService.findById(applicationId);

		if (!application.hasManagementAccess(authenticatedUser)) {
			throw new AccessDeniedException("You do not have access to comment this application");
		}

		application = applicationService.updateComment(
				application,
				RequestValidator.validateStringMaxLength(payload.comment(), StringLimits.LONGTEXT.getLimit())
		);

		return ResponseEntity.ok(toDetailDto(application, authenticatedUser));
	}

	/**
	 * Submits a review for an application by an authorized reviewer.
	 *
	 * @param applicationId the unique identifier of the application to review
	 * @param payload the payload containing the review details
	 * @return the reviewed application
	 */
	@PutMapping("/{applicationId}/review")
	public ResponseEntity<ApplicationDto> reviewApplication(
			@PathVariable UUID applicationId,
			@RequestBody ReviewApplicationPayload payload
	) {
		User authenticatedUser = currentUserProvider().getUser();
		Application application = applicationService.findById(applicationId);

		if (!application.hasManagementAccess(authenticatedUser)) {
			throw new AccessDeniedException("You do not have access to review this application");
		}

		application = applicationService.reviewApplication(
				application,
				authenticatedUser,
				RequestValidator.validateNotNull(payload.reason())
		);

		return ResponseEntity.ok(toDetailDto(application, authenticatedUser));
	}

	/**
	 * Accepts an application and creates the corresponding thesis.
	 *
	 * @param applicationId the unique identifier of the application to accept
	 * @param payload the payload containing the acceptance details
	 * @return the list of affected applications
	 */
	@PutMapping("/{applicationId}/accept")
	public ResponseEntity<List<ApplicationDto>> acceptApplication(
			@PathVariable UUID applicationId,
			@RequestBody AcceptApplicationPayload payload
	) {
		User authenticatedUser = currentUserProvider().getUser();
		Application application = applicationService.findById(applicationId);

		if (!application.hasManagementAccess(authenticatedUser)) {
			throw new AccessDeniedException("You do not have access to accept this application");
		}

		if (application.getState().equals(ApplicationState.ACCEPTED)) {
			throw new ResourceInvalidParametersException("This application has already been accepted");
		}

		List<Application> applications = applicationService.accept(
				authenticatedUser,
				application,
				RequestValidator.validateStringMaxLength(payload.thesisTitle(), StringLimits.THESIS_TITLE.getLimit()),
				RequestValidator.validateStringMaxLength(payload.thesisType(), StringLimits.SHORTTEXT.getLimit()),
				RequestValidator.validateStringMaxLength(payload.language(), StringLimits.SHORTTEXT.getLimit()),
				RequestValidator.validateNotNull(payload.supervisorIds()),
				RequestValidator.validateNotNull(payload.examinerIds()),
				RequestValidator.validateNotNull(payload.notifyUser()),
				RequestValidator.validateNotNull(payload.closeTopic())
		);

		return ResponseEntity.ok(toDtosWithDetail(applications, applicationId, authenticatedUser));
	}

	/**
	 * Rejects an application with a given reason and optionally notifies the applicant.
	 *
	 * @param applicationId the unique identifier of the application to reject
	 * @param payload the payload containing the rejection reason, notification preference and optional personal message
	 * @return the list of affected applications
	 */
	@PutMapping("/{applicationId}/reject")
	public ResponseEntity<List<ApplicationDto>> rejectApplication(
			@PathVariable UUID applicationId,
			@RequestBody RejectApplicationPayload payload
	) {
		User authenticatedUser = currentUserProvider().getUser();
		Application application = applicationService.findById(applicationId);

		if (!application.hasManagementAccess(authenticatedUser)) {
			throw new AccessDeniedException("You do not have access to reject this application");
		}

		boolean notifyUser = RequestValidator.validateNotNull(payload.notifyUser());
		// Without an email there is nothing the message could be added to
		String message = notifyUser
				? RequestValidator.validateStringMaxLengthAllowNull(payload.message(), StringLimits.LONGTEXT.getLimit())
				: null;

		List<Application> applications = applicationService.reject(
				authenticatedUser,
				application,
				RequestValidator.validateNotNull(payload.reason()),
				notifyUser,
				true,
				message
		);

		return ResponseEntity.ok(toDtosWithDetail(applications, applicationId, authenticatedUser));
	}

	/**
	 * Deletes an application by its identifier.
	 *
	 * @param applicationId the application identifier
	 * @return response confirming deletion
	 */
	@DeleteMapping("/{applicationId}")
	@PreAuthorize("hasRole('admin')")
	public ResponseEntity<Map<String, String>> deleteApplication(@PathVariable UUID applicationId) {
		applicationService.deleteApplication(applicationId);
		return ResponseEntity.ok(Map.of("status", "deleted"));
	}
}
