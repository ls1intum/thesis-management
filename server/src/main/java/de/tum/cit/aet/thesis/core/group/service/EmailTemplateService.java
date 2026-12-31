package de.tum.cit.aet.thesis.core.group.service;

import de.tum.cit.aet.thesis.core.dto.MailVariableDto;
import de.tum.cit.aet.thesis.core.exception.request.AccessDeniedException;
import de.tum.cit.aet.thesis.core.exception.request.ResourceInvalidParametersException;
import de.tum.cit.aet.thesis.core.exception.request.ResourceNotFoundException;
import de.tum.cit.aet.thesis.core.group.entity.EmailTemplate;
import de.tum.cit.aet.thesis.core.group.entity.ResearchGroup;
import de.tum.cit.aet.thesis.core.group.entity.ResearchGroupSettings;
import de.tum.cit.aet.thesis.core.group.repository.EmailTemplateRepository;
import de.tum.cit.aet.thesis.core.group.repository.ResearchGroupRepository;
import de.tum.cit.aet.thesis.core.group.repository.ResearchGroupSettingsRepository;
import de.tum.cit.aet.thesis.core.mailvariables.MailVariablesBuilder;
import de.tum.cit.aet.thesis.core.security.CurrentUserProvider;
import de.tum.cit.aet.thesis.core.utility.HibernateHelper;
import de.tum.cit.aet.thesis.core.utility.TemplateValidator;
import org.springframework.beans.factory.ObjectProvider;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.PageRequest;
import org.springframework.data.domain.Pageable;
import org.springframework.data.domain.Sort;
import org.springframework.stereotype.Service;

import java.time.Instant;
import java.util.List;
import java.util.Set;
import java.util.UUID;

/** Manages CRUD operations for email templates scoped to research groups. */
@Service
public class EmailTemplateService {

	private final EmailTemplateRepository emailTemplateRepository;
	private final ObjectProvider<CurrentUserProvider> currentUserProviderProvider;
	private final ResearchGroupRepository researchGroupRepository;
	private final ResearchGroupSettingsRepository researchGroupSettingsRepository;

	/**
	 * Injects the email template, research group and research group settings repositories and the current user provider.
	 *
	 * @param emailTemplateRepository the email template repository
	 * @param currentUserProviderProvider the current user provider
	 * @param researchGroupRepository the research group repository
	 * @param researchGroupSettingsRepository the research group settings repository
	 */
	@Autowired
	public EmailTemplateService(
			EmailTemplateRepository emailTemplateRepository,
			ObjectProvider<CurrentUserProvider> currentUserProviderProvider,
			ResearchGroupRepository researchGroupRepository,
			ResearchGroupSettingsRepository researchGroupSettingsRepository
	) {
		this.emailTemplateRepository = emailTemplateRepository;
		this.currentUserProviderProvider = currentUserProviderProvider;
		this.researchGroupRepository = researchGroupRepository;
		this.researchGroupSettingsRepository = researchGroupSettingsRepository;
	}

	private CurrentUserProvider currentUserProvider() {
		return currentUserProviderProvider.getObject();
	}

	private static final Set<String> VALID_TEMPLATE_CASES = Set.of(
			"APPLICATION_REJECTED_TOPIC_REQUIREMENTS",
			"THESIS_PRESENTATION_UPDATED",
			"THESIS_ASSESSMENT_ADDED",
			"THESIS_PRESENTATION_SCHEDULED",
			"THESIS_CREATED",
			"APPLICATION_REJECTED_TOPIC_OUTDATED",
			"THESIS_FINAL_SUBMISSION",
			"THESIS_PROPOSAL_REJECTED",
			"THESIS_COMMENT_POSTED",
			"THESIS_PRESENTATION_DELETED",
			"THESIS_PRESENTATION_DRAFT_REMINDER",
			"THESIS_PROPOSAL_ACCEPTED",
			"APPLICATION_REJECTED",
			"APPLICATION_REJECTED_TITLE_NOT_INTERESTING",
			"APPLICATION_ACCEPTED",
			"APPLICATION_CREATED_CHAIR",
			"APPLICATION_ACCEPTED_NO_SUPERVISOR",
			"APPLICATION_REJECTED_TOPIC_FILLED",
			"THESIS_CLOSED",
			"THESIS_PRESENTATION_INVITATION_UPDATED",
			"APPLICATION_CREATED_STUDENT",
			"THESIS_PRESENTATION_INVITATION_CANCELLED",
			"THESIS_PRESENTATION_INVITATION",
			"THESIS_PROPOSAL_UPLOADED",
			"APPLICATION_REMINDER",
			"THESIS_FINAL_GRADE",
			"APPLICATION_REJECTED_STUDENT_REQUIREMENTS",
			"APPLICATION_AUTOMATIC_REJECT_REMINDER",
			"APPLICATION_DIGEST",
			"INTERVIEW_INVITATION",
			"INTERVIEW_INVITATION_REMINDER",
			"INTERVIEW_SLOT_BOOKED_CONFORMATION",
			"INTERVIEW_SLOT_BOOKED_CANCELLATION",
			"THESIS_ANONYMIZATION_REMINDER",
			"DATA_EXPORT_READY",
			"TOPIC_DIGEST"
	);

	/** Emails that do not belong to a single research group, so a group's own template would never be used. */
	private static final Set<String> DEFAULT_ONLY_TEMPLATE_CASES = Set.of("DATA_EXPORT_READY", "TOPIC_DIGEST");

	/**
	 * Returns a paginated and filtered list of email templates for the current user's research group.
	 *
	 * @param templateCases the template cases to filter by
	 * @param languages the languages to filter by
	 * @param searchQuery the search query string
	 * @param page the page number
	 * @param limit the number of results per page
	 * @param sortBy the field to sort by
	 * @param sortOrder the sort direction (asc or desc)
	 * @param researchGroupId optional research group ID filter
	 * @return the paginated list of email templates
	 */
	public Page<EmailTemplate> getAll(
			String[] templateCases,
			String[] languages,
			String searchQuery,
			int page,
			int limit,
			String sortBy,
			String sortOrder,
			UUID researchGroupId
	) {
		if (!currentUserProvider().isAdmin() && researchGroupId != null && !currentUserProvider().getResearchGroupOrThrow().getId().equals(researchGroupId)) {
			throw new AccessDeniedException("You do not have access to this research group.");
		}

		UUID searchResearchGroupId = currentUserProvider().isAdmin() ? researchGroupId : currentUserProvider().getResearchGroupOrThrow().getId();

		String searchQueryFilter =
				searchQuery == null || searchQuery.isEmpty() ? null : searchQuery.toLowerCase();
		String[] templateCasesFilter = templateCases == null || templateCases.length == 0 ? null : templateCases;
		String[] languagesFilter = languages == null || languages.length == 0 ? null : languages;

		Sort.Order order = new Sort.Order(
				sortOrder.equals("asc") ? Sort.Direction.ASC : Sort.Direction.DESC,
				HibernateHelper.getColumnName(EmailTemplate.class, sortBy)
		);

		Pageable pageable = limit == -1
				? PageRequest.of(0, Integer.MAX_VALUE, Sort.by(order))
				: PageRequest.of(page, limit, Sort.by(order));

		return emailTemplateRepository.searchEmailTemplate(
				searchResearchGroupId,
				templateCasesFilter,
				languagesFilter,
				searchQueryFilter,
				pageable
		);
	}

	/**
	 * Finds an email template by its ID and verifies the current user has access to its research group.
	 *
	 * @param emailTemplateId the ID of the email template
	 * @return the found email template
	 */
	public EmailTemplate findById(UUID emailTemplateId) {
		EmailTemplate emailTemplate = emailTemplateRepository.findById(emailTemplateId)
				.orElseThrow(() -> new ResourceNotFoundException(
						String.format("Email Template with id %s not found.", emailTemplateId)));
		if (emailTemplate.getResearchGroup() != null) {
			currentUserProvider().assertCanAccessResearchGroup(emailTemplate.getResearchGroup());
		}
		return emailTemplate;
	}

	/**
	 * Creates an email template; an existing template for the same case and research group is updated instead.
	 *
	 * @param researchGroupId the research group, {@code null} for a default template (admins only)
	 * @param templateCase the case the template is used for
	 * @param description the description
	 * @param subject the subject
	 * @param bodyHtml the body as HTML
	 * @param language the language of the template
	 * @return the saved template
	 */
	public EmailTemplate createEmailTemplate(
			UUID researchGroupId,
			String templateCase,
			String description,
			String subject,
			String bodyHtml,
			String language
	) {
		ResearchGroup researchGroup = null;
		if (researchGroupId != null) {
			researchGroup = researchGroupRepository.findById(researchGroupId)
					.orElseThrow(() -> new ResourceNotFoundException(
							String.format("Research Group with id %s not found.", researchGroupId)));
		} else if (!currentUserProvider().isAdmin()) { // Allow only admins to create default templates
			throw new AccessDeniedException("Only admins can create default email templates without ResearchGroupId.");
		}

		currentUserProvider().assertCanAccessResearchGroup(researchGroup);
		validateTemplateCase(templateCase, researchGroup);
		TemplateValidator.validateTemplateContent(subject);
		TemplateValidator.validateTemplateContent(bodyHtml);

		// Check if a template with the same case and research group already exists -> update instead of create
		EmailTemplate emailTemplate = emailTemplateRepository
				.findByResearchGroupAndTemplateCase(researchGroupId, templateCase)
				.orElse(new EmailTemplate());

		emailTemplate.setTemplateCase(templateCase);
		emailTemplate.setDescription(description);
		emailTemplate.setSubject(subject);
		emailTemplate.setBodyHtml(bodyHtml);
		emailTemplate.setLanguage(language);
		emailTemplate.setResearchGroup(researchGroup);
		if (emailTemplate.getId() == null) {
			emailTemplate.setCreatedAt(Instant.now()); //only set createdAt if it's a new template
		}
		emailTemplate.setUpdatedAt(Instant.now());
		emailTemplate.setUpdatedBy(currentUserProvider().getUser());

		return emailTemplateRepository.save(emailTemplate);
	}

	/**
	 * Updates an email template.
	 *
	 * @param emailTemplate the template to update
	 * @param templateCase the case the template is used for
	 * @param description the description
	 * @param subject the subject
	 * @param bodyHtml the body as HTML
	 * @param language the language of the template
	 * @return the saved template
	 */
	public EmailTemplate updateEmailTemplate(
			EmailTemplate emailTemplate,
			String templateCase,
			String description,
			String subject,
			String bodyHtml,
			String language
	) {
		if (emailTemplate.getResearchGroup() == null && !currentUserProvider().isAdmin()) {
			throw new AccessDeniedException("Only admins can update default email templates without ResearchGroupId.");
		}

		currentUserProvider().assertCanAccessResearchGroup(emailTemplate.getResearchGroup());
		validateTemplateCase(templateCase, emailTemplate.getResearchGroup());
		TemplateValidator.validateTemplateContent(subject);
		TemplateValidator.validateTemplateContent(bodyHtml);

		emailTemplate.setTemplateCase(templateCase);
		emailTemplate.setDescription(description);
		emailTemplate.setSubject(subject);
		emailTemplate.setBodyHtml(bodyHtml);
		emailTemplate.setLanguage(language);
		emailTemplate.setUpdatedAt(Instant.now());
		emailTemplate.setUpdatedBy(currentUserProvider().getUser());

		return emailTemplateRepository.save(emailTemplate);
	}

	/**
	 * Deletes an email template.
	 *
	 * @param emailTemplateId the ID of the template to delete
	 */
	public void deleteEmailTemplate(UUID emailTemplateId) {
		EmailTemplate emailTemplate = emailTemplateRepository.findById(emailTemplateId)
				.orElseThrow(() -> new ResourceNotFoundException(
						String.format("Email Template with id %s not found.", emailTemplateId)));

		if (emailTemplate.getResearchGroup() == null && !currentUserProvider().isAdmin()) {
			throw new AccessDeniedException("Only admins can delete default email templates without ResearchGroupId.");
		}

		currentUserProvider().assertCanAccessResearchGroup(emailTemplate.getResearchGroup());

		emailTemplateRepository.deleteById(emailTemplateId);
	}

	private void validateTemplateCase(String templateCase, ResearchGroup researchGroup) {
		if (!VALID_TEMPLATE_CASES.contains(templateCase)) {
			throw new IllegalArgumentException("Invalid template case: " + templateCase);
		}
		if (researchGroup != null && DEFAULT_ONLY_TEMPLATE_CASES.contains(templateCase)) {
			throw new ResourceInvalidParametersException("Research groups cannot have their own template for this email.");
		}
	}

	/**
	 * Returns template variables available for a given email template. The example of the email
	 * signature is the signature the research group's emails end with, so previews match them: the
	 * template's own research group, or for a default template the research group being previewed.
	 *
	 * @param emailTemplateId the email template ID
	 * @param researchGroupId the research group being previewed, or null
	 * @return available mail variable descriptors
	 */
	public List<MailVariableDto> getVariablesForTemplate(UUID emailTemplateId, UUID researchGroupId) {
		EmailTemplate emailTemplate = findById(emailTemplateId);

		UUID signatureGroupId = null;
		if (emailTemplate.getResearchGroup() != null) {
			signatureGroupId = emailTemplate.getResearchGroup().getId();
		} else if (researchGroupId != null) {
			ResearchGroup researchGroup = researchGroupRepository.findById(researchGroupId)
					.orElseThrow(() -> new ResourceNotFoundException(
							String.format("Research Group with id %s not found.", researchGroupId)));
			currentUserProvider().assertCanAccessResearchGroup(researchGroup);
			signatureGroupId = researchGroupId;
		}

		String signature = signatureGroupId == null ? null
				: researchGroupSettingsRepository.findById(signatureGroupId)
						.map(ResearchGroupSettings::getEmailSignature)
						.orElse(null);

		MailVariablesBuilder mailVariablesBuilder = new MailVariablesBuilder();
		return mailVariablesBuilder.getMailVariables(emailTemplate.getTemplateCase(), signature);
	}
}
