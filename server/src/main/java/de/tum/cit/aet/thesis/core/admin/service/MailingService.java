package de.tum.cit.aet.thesis.core.admin.service;

import de.tum.cit.aet.thesis.core.admin.entity.DataExport;
import de.tum.cit.aet.thesis.core.application.constants.ApplicationRejectReason;
import de.tum.cit.aet.thesis.core.application.cron.model.ApplicationRejectObject;
import de.tum.cit.aet.thesis.core.application.entity.Application;
import de.tum.cit.aet.thesis.core.application.mailvariables.MailApplicationDigestEntry;
import de.tum.cit.aet.thesis.core.exception.request.ResourceNotFoundException;
import de.tum.cit.aet.thesis.core.group.entity.EmailTemplate;
import de.tum.cit.aet.thesis.core.group.entity.ResearchGroup;
import de.tum.cit.aet.thesis.core.group.repository.EmailTemplateRepository;
import de.tum.cit.aet.thesis.core.topic.entity.Topic;
import de.tum.cit.aet.thesis.core.topic.mailvariables.MailTopicDigestGroup;
import de.tum.cit.aet.thesis.core.upload.service.UploadService;
import de.tum.cit.aet.thesis.core.user.entity.User;
import de.tum.cit.aet.thesis.core.utility.DataFormatter;
import de.tum.cit.aet.thesis.core.utility.FileNames;
import de.tum.cit.aet.thesis.core.utility.MailBuilder;
import de.tum.cit.aet.thesis.core.utility.MailConfig;
import de.tum.cit.aet.thesis.core.utility.MailDeliveryService;
import de.tum.cit.aet.thesis.interview.entity.InterviewSlot;
import de.tum.cit.aet.thesis.interview.entity.Interviewee;
import de.tum.cit.aet.thesis.presentation.constants.ThesisPresentationVisibility;
import de.tum.cit.aet.thesis.presentation.entity.ThesisPresentation;
import de.tum.cit.aet.thesis.presentation.entity.ThesisPresentationInvite;
import de.tum.cit.aet.thesis.proposal.entity.ThesisProposal;
import de.tum.cit.aet.thesis.thesis.constants.ThesisCommentType;
import de.tum.cit.aet.thesis.thesis.constants.ThesisFeedbackType;
import de.tum.cit.aet.thesis.thesis.entity.Thesis;
import de.tum.cit.aet.thesis.thesis.entity.ThesisAssessment;
import de.tum.cit.aet.thesis.thesis.entity.ThesisComment;
import de.tum.cit.aet.thesis.thesis.entity.ThesisFeedback;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.mail.MailSendException;
import org.springframework.stereotype.Service;
import org.springframework.web.util.HtmlUtils;

import jakarta.mail.internet.InternetAddress;
import jakarta.mail.util.ByteArrayDataSource;

import java.nio.charset.StandardCharsets;
import java.time.Instant;
import java.util.ArrayList;
import java.util.Collection;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.UUID;

/** Service for composing and sending email notifications for applications, theses, interviews, and presentations. */
@Service
public class MailingService {

	/** Names of the personal notification settings (settings page, "Notifications"). */
	public static final String NOTIFICATION_APPLICATION_REVIEW_REMINDER = "application-review-reminder";
	public static final String NOTIFICATION_AUTOMATIC_REJECT_REMINDER = "automatic-reject-reminder";
	public static final String NOTIFICATION_NEW_APPLICATIONS = "new-applications";
	public static final String NOTIFICATION_PRESENTATION_DRAFT_REMINDER = "presentation-draft-reminder";
	private static final Logger log = LoggerFactory.getLogger(MailingService.class);

	private final MailDeliveryService mailDelivery;
	private final UploadService uploadService;
	private final MailConfig config;
	private final EmailTemplateRepository emailTemplateRepository;

	private static final String NOTIFICATION_NAME_START = "thesis-";

	/**
	 * Injects the mail delivery service, upload service, mail configuration, and email template repository.
	 *
	 * @param mailDelivery the service that sends emails and retries temporary failures
	 * @param uploadService the service for handling file uploads
	 * @param config the mail configuration
	 * @param emailTemplateRepository the repository for email templates
	 */
	@Autowired
	public MailingService(
			MailDeliveryService mailDelivery,
			UploadService uploadService,
			MailConfig config,
			EmailTemplateRepository emailTemplateRepository
	) {
		this.mailDelivery = mailDelivery;
		this.uploadService = uploadService;
		this.config = config;
		this.emailTemplateRepository = emailTemplateRepository;
	}

	/**
	 * Sends application creation notification emails to the research group members and the student. Applications
	 * that wait for the research group's application digest are not emailed to the members one by one; the
	 * additional notification address and the student still get their email right away.
	 *
	 * @param application the newly created application
	 */
	public void sendApplicationCreatedEmail(Application application) {
		boolean includeData = application.getResearchGroup().getResearchGroupSettings() != null
				&& application.getResearchGroup().getResearchGroupSettings().isIncludeApplicationDataInEmail();

		EmailTemplate researchGroupEmailTemplate = includeData
				? loadTemplate(application.getResearchGroup().getId(), "APPLICATION_CREATED_CHAIR", "en")
				: null;

		if (application.getDigestPendingSince() == null) {
			MailBuilder researchGroupMailBuilder = includeData
					? prepareApplicationCreatedMailBuilder(application, researchGroupEmailTemplate)
					: prepareMinimalApplicationMailBuilder(application);
			researchGroupMailBuilder
				.sendToChairMembers(application.getResearchGroup().getId())
				.addNotificationName(NOTIFICATION_NEW_APPLICATIONS)
				.filterChairMembersNewApplicationNotifications(application.getTopic(), NOTIFICATION_NEW_APPLICATIONS)
				.send(mailDelivery, uploadService);
		}

		MailBuilder notificationCopyMailBuilder = includeData
				? prepareApplicationCreatedMailBuilder(application, researchGroupEmailTemplate)
				: prepareMinimalApplicationMailBuilder(application);
		sendNotificationCopy(application.getResearchGroup(), notificationCopyMailBuilder);

		EmailTemplate studentEmailTemplate = loadTemplate(
				application.getResearchGroup().getId(),
				"APPLICATION_CREATED_STUDENT",
				"en");
		MailBuilder studentMailBuilder = new MailBuilder(config,
				studentEmailTemplate.getSubject(), studentEmailTemplate.getBodyHtml());
		applyGroupSignature(studentMailBuilder, application.getResearchGroup());
		studentMailBuilder
				.addPrimaryRecipient(application.getUser())
				.addStoredAttachment(application.getUser().getCvFilename(),
						getUserFilename(application.getUser(), "CV",
								application.getUser().getCvFilename()))
				.addStoredAttachment(application.getUser().getExaminationFilename(),
						getUserFilename(application.getUser(), "Examination Report",
								application.getUser().getExaminationFilename()))
				.addStoredAttachment(application.getUser().getDegreeFilename(),
						getUserFilename(application.getUser(), "Degree Report",
								application.getUser().getDegreeFilename()))
				.fillApplicationPlaceholders(application)
				.send(mailDelivery, uploadService);
	}

	private MailBuilder prepareApplicationCreatedMailBuilder(Application application, EmailTemplate template) {
		MailBuilder builder = new MailBuilder(config, template.getSubject(), template.getBodyHtml())
				.addStoredAttachment(application.getUser().getCvFilename(),
						getUserFilename(application.getUser(), "CV",
								application.getUser().getCvFilename()))
				.addStoredAttachment(application.getUser().getExaminationFilename(),
						getUserFilename(application.getUser(), "Examination Report",
								application.getUser().getExaminationFilename()))
				.addStoredAttachment(application.getUser().getDegreeFilename(),
						getUserFilename(application.getUser(), "Degree Report",
								application.getUser().getDegreeFilename()))
				.fillApplicationPlaceholders(application);
		applyGroupSignature(builder, application.getResearchGroup());
		return builder;
	}

	private MailBuilder prepareMinimalApplicationMailBuilder(Application application) {
		String applicantName = "";
		if (application.getUser() != null) {
			String firstName = application.getUser().getFirstName();
			String lastName = application.getUser().getLastName();
			applicantName = ((firstName != null ? firstName : "") + " " + (lastName != null ? lastName : "")).trim();
		}

		String thesisTitle = "";
		if (application.getThesisTitle() != null && !application.getThesisTitle().isBlank()) {
			thesisTitle = application.getThesisTitle();
		} else if (application.getTopic() != null && application.getTopic().getTitle() != null
				&& !application.getTopic().getTitle().isBlank()) {
			thesisTitle = application.getTopic().getTitle();
		}

		String applicationUrl = config.getClientHost() + "/applications/" + application.getId();

		// HTML-escape user-provided values to prevent XSS
		String safeApplicantName = HtmlUtils.htmlEscape(applicantName);
		String safeThesisTitle = HtmlUtils.htmlEscape(thesisTitle);

		String subject = "New Thesis Application";
		String body = "<p th:inline=\"text\">Dear [[${recipient.firstName}]],</p>"
				+ "<p>A new thesis application has been submitted by <strong>" + safeApplicantName + "</strong>"
				+ (thesisTitle.isEmpty() ? "." : " for the topic <strong>" + safeThesisTitle + "</strong>.")
				+ "</p>"
				+ "<p>You can view the full application details here: "
				+ "<a target=\"_blank\" rel=\"noopener noreferrer nofollow\" href=\"" + applicationUrl + "\">"
				+ applicationUrl + "</a></p>"
				// Match the rest of the templates (which all end with the
				// emailSignature placeholder so the per-research-group
				// signature gets injected by Thymeleaf).
				+ "<p>[(${emailSignature})]</p>";

		MailBuilder builder = new MailBuilder(config, subject, body);
		applyGroupSignature(builder, application.getResearchGroup());
		return builder;
	}

	/**
	 * Sends a copy of the application created notification to an additional email address
	 * when specified in the research group's settings.
	 *
	 * @param researchGroup The ResearchGroup associated with the email.
	 * @param mailBuilder The MailBuilder instance used to construct the email.
	 */
	private void sendNotificationCopy(ResearchGroup researchGroup, MailBuilder mailBuilder) {
		if (researchGroup == null || researchGroup.getResearchGroupSettings() == null) {
			return;
		}

		String additionalEmail = researchGroup.getResearchGroupSettings().getApplicationNotificationEmail();

		if (additionalEmail == null || additionalEmail.isBlank()) {
			return;
		}

		mailBuilder
				.addPrimaryRecipient(buildNotificationRecipientForCopy(researchGroup, additionalEmail))
				.send(mailDelivery, uploadService);
	}

	private User buildNotificationRecipientForCopy(ResearchGroup researchGroup, String email) {
		User recipient = new User();
		recipient.setEmail(email);
		recipient.setResearchGroup(researchGroup);

		if (researchGroup != null) {
			recipient.setFirstName(researchGroup.getName());
			recipient.setLastName("");
		} else {
			recipient.setFirstName("Research Group");
			recipient.setLastName("");
		}

		return recipient;
	}

	/**
	 * Sends an application acceptance email to the student with supervisor and thesis details.
	 *
	 * @param application the accepted application
	 * @param thesis the thesis created from the application
	 */
	public void sendApplicationAcceptanceEmail(Application application, Thesis thesis) {
		// Variable named "advisor" to match the email template placeholder key ${advisor.*}
		User advisor = thesis.getSupervisors().getFirst();
		User examiner = thesis.getExaminers().getFirst();

		String templateCase = advisor.getId().equals(examiner.getId()) ? "APPLICATION_ACCEPTED_NO_SUPERVISOR" :
				"APPLICATION_ACCEPTED";

		EmailTemplate emailTemplate = loadTemplate(
				application.getResearchGroup().getId(),
				templateCase,
				"en");
		MailBuilder mailBuilder = new MailBuilder(config, emailTemplate.getSubject(), emailTemplate.getBodyHtml());
		applyGroupSignature(mailBuilder, application.getResearchGroup());
		mailBuilder
				.addPrimaryRecipient(application.getUser())
				.addSecondaryRecipient(advisor)
				.addDefaultBccRecipients(application.getResearchGroup().getHead().getEmail())
				.fillUserPlaceholders(advisor, "advisor")
				.fillApplicationPlaceholders(application)
				.fillThesisPlaceholders(thesis)
				.send(mailDelivery, uploadService);
	}

	/**
	 * Sends an application rejection email to the student with the specified rejection reason.
	 *
	 * @param application the rejected application
	 * @param reason the reason for rejection
	 * @param reviewer the user who rejected the application
	 * @param message personal message of the reviewer in plain text, or null
	 */
	public void sendApplicationRejectionEmail(Application application, ApplicationRejectReason reason, User reviewer, String message) {
		EmailTemplate emailTemplate = loadTemplate(
				application.getResearchGroup().getId(),
				reason.getTemplateCase(),
				"en");
		MailBuilder mailBuilder = new MailBuilder(config, emailTemplate.getSubject(), emailTemplate.getBodyHtml());
		applyGroupSignature(mailBuilder, application.getResearchGroup());
		mailBuilder
				.addPrimaryRecipient(application.getUser())
				.addDefaultBccRecipients(application.getResearchGroup().getHead().getEmail())
				.fillApplicationPlaceholders(application)
				.withPersonalMessage(reviewer, message)
				.send(mailDelivery, uploadService);
	}

	/**
	 * Sends a reminder email to a user about their unreviewed applications.
	 *
	 * @param user the user to send the reminder to
	 * @param unreviewedApplications the number of unreviewed applications
	 */
	public void sendApplicationReminderEmail(User user, long unreviewedApplications) {
		EmailTemplate emailTemplate = loadTemplate(
				user.getResearchGroup().getId(),
				"APPLICATION_REMINDER",
				"en");
		MailBuilder mailBuilder = new MailBuilder(config, emailTemplate.getSubject(), emailTemplate.getBodyHtml());
		applyGroupSignature(mailBuilder, user.getResearchGroup());
		mailBuilder
				.addPrimaryRecipient(user)
				.addNotificationName(NOTIFICATION_APPLICATION_REVIEW_REMINDER)
				.fillPlaceholder("unreviewedApplications", String.valueOf(unreviewedApplications))
				.fillPlaceholder("reviewApplicationsLink", config.getClientHost() + "/applications")
				.send(mailDelivery, uploadService);
	}

	/**
	 * Sends a reminder email warning about applications that will be automatically rejected.
	 *
	 * @param user the user to send the reminder to
	 * @param applications the list of applications pending automatic rejection
	 */
	public void sendApplicationAutomaticRejectReminderEmail(User user, List<ApplicationRejectObject> applications) {
		EmailTemplate emailTemplate = loadTemplate(
				user.getResearchGroup().getId(),
				"APPLICATION_AUTOMATIC_REJECT_REMINDER",
				"en");

		Map<String, Object> model = new HashMap<>();
		model.put("applications", applications);
		model.put("clientHost", config.getClientHost());

		MailBuilder mailBuilder = new MailBuilder(config, emailTemplate.getSubject(), emailTemplate.getBodyHtml());
		applyGroupSignature(mailBuilder, user.getResearchGroup());
		mailBuilder
				.addPrimaryRecipient(user)
				.addNotificationName(NOTIFICATION_AUTOMATIC_REJECT_REMINDER)
				.fillPlaceholders(model)
				.send(mailDelivery, uploadService);
	}

	/**
	 * Sends a research group's application digest: one email per chair member, listing the applications they would
	 * have been emailed about one by one, following the same notification settings. Members without such
	 * applications get no email. The digest lists the student's name, the thesis topic and a link per application;
	 * it never has attachments or other personal details, whatever the group's email content setting.
	 *
	 * <p>All emails are prepared before the first one is sent, so a missing template sends none of them. Each email is
	 * tried once, without the background retry, because the waiting applications are the durable record: if none of
	 * the emails is delivered (the mail server is unreachable or rejects the login, or the template does not render),
	 * this method throws and the caller keeps the applications for the next run. If only some members' emails fail,
	 * the others' are not sent again, so one undeliverable address cannot make them get the same applications every
	 * day; the failures are logged.</p>
	 *
	 * @param researchGroup the research group, with its settings loaded
	 * @param applications the applications in the digest, with their topics loaded, in the order to list them
	 * @return the number of digest emails delivered
	 * @throws MailSendException if there were digest emails to send and none of them was delivered
	 */
	public int sendApplicationDigestEmails(ResearchGroup researchGroup, List<Application> applications) {
		if (applications.isEmpty()) {
			return 0;
		}

		EmailTemplate emailTemplate = loadTemplate(researchGroup.getId(), "APPLICATION_DIGEST", "en");

		List<MailBuilder> mailBuilders = new ArrayList<>();
		for (User member : config.getChairMembersWithNotificationSettings(researchGroup.getId())) {
			List<MailApplicationDigestEntry> entries = applications.stream()
					.filter(application -> MailBuilder.receivesNewApplicationNotification(
							member, application.getTopic(), NOTIFICATION_NEW_APPLICATIONS))
					.map(application -> MailApplicationDigestEntry.fromApplication(application, config.getClientHost()))
					.toList();

			if (entries.isEmpty()) {
				continue;
			}

			MailBuilder mailBuilder = new MailBuilder(config, emailTemplate.getSubject(), emailTemplate.getBodyHtml());
			applyGroupSignature(mailBuilder, researchGroup);
			mailBuilder
					.addPrimaryRecipient(member)
					.addNotificationName(NOTIFICATION_NEW_APPLICATIONS)
					.fillPlaceholder("applications", entries)
					.fillPlaceholder("app", MailApplicationDigestEntry.OUTSIDE_THE_LIST)
					.fillPlaceholder("applicationCount", String.valueOf(entries.size()))
					.fillPlaceholder("applicationsUrl", config.getClientHost() + "/applications");
			mailBuilders.add(mailBuilder);
		}

		int delivered = 0;
		for (MailBuilder mailBuilder : mailBuilders) {
			if (mailBuilder.sendWithoutRetry(mailDelivery, uploadService) == 0) {
				delivered++;
			}
		}

		if (delivered == 0 && !mailBuilders.isEmpty()) {
			throw new MailSendException(String.format("None of the %d application digest emails of research group %s could be delivered",
					mailBuilders.size(), researchGroup.getId()));
		}

		return delivered;
	}

	/**
	 * Sends a user the new topics of the research groups they chose. The email is tried once, without the background
	 * retry, because the caller keeps the record of what is sent.
	 *
	 * @param user the user
	 * @param topicsByGroup the new topics per name of a research group, in the order to list them
	 * @throws MailSendException if the email was not delivered
	 */
	public void sendTopicDigestEmail(User user, Map<String, List<Topic>> topicsByGroup) {
		EmailTemplate emailTemplate = loadTemplate(null, "TOPIC_DIGEST", "en");
		List<MailTopicDigestGroup> researchGroups = topicsByGroup.entrySet().stream()
				.map(entry -> MailTopicDigestGroup.fromTopics(entry.getKey(), entry.getValue(), config.getClientHost()))
				.toList();

		int failed = new MailBuilder(config, emailTemplate.getSubject(), emailTemplate.getBodyHtml())
				.addPrimaryRecipient(user)
				.fillPlaceholder("researchGroups", researchGroups)
				.sendWithoutRetry(mailDelivery, uploadService);
		if (failed > 0) {
			throw new MailSendException("The email about new topics could not be delivered");
		}
	}

	/**
	 * Sends an interview invitation or reminder email to an interviewee.
	 *
	 * @param interviewee the interviewee to send the invitation to
	 * @param firstInvitation whether this is the first invitation or a reminder
	 */
	public void sendInterviewInvitationEmail(Interviewee interviewee, Boolean firstInvitation) {
		EmailTemplate emailTemplate = loadTemplate(
				interviewee.getApplication().getResearchGroup().getId(),
				firstInvitation ? "INTERVIEW_INVITATION" : "INTERVIEW_INVITATION_REMINDER",
				"en");

		MailBuilder mailBuilder = new MailBuilder(config, emailTemplate.getSubject(), emailTemplate.getBodyHtml());
		applyGroupSignature(mailBuilder, interviewee.getApplication().getResearchGroup());
		mailBuilder
				.addPrimaryRecipient(interviewee.getApplication().getUser())
				.addNotificationName(emailTemplate.getSubject())
				.fillApplicationPlaceholders(interviewee.getApplication())
				.fillIntervieweePlaceholders(interviewee)
				.send(mailDelivery, uploadService);
	}

	/**
	 * Sends an interview slot booking confirmation or cancellation email.
	 *
	 * @param slot the interview slot that was booked or cancelled
	 * @param interviewee the interviewee who has or had the slot
	 * @param type the email type, either "BOOK" or "CANCEL"
	 */
	public void sendInterviewSlotConfirmationEmail(InterviewSlot slot, Interviewee interviewee, String type) {
		String templateCase = switch (type) {
			case "BOOK" -> "INTERVIEW_SLOT_BOOKED_CONFORMATION";
			case "CANCEL" -> "INTERVIEW_SLOT_BOOKED_CANCELLATION";
			default -> throw new IllegalArgumentException("Invalid interview slot email type: " + type);
		};
		EmailTemplate emailTemplate = loadTemplate(
				interviewee.getApplication().getResearchGroup().getId(),
				templateCase,
				"en");

		User supervisor = slot.getInterviewProcess().getTopic().getSupervisors().getFirst();

		MailBuilder mailBuilder = new MailBuilder(config, emailTemplate.getSubject(), emailTemplate.getBodyHtml());
		applyGroupSignature(mailBuilder, interviewee.getApplication().getResearchGroup());
		mailBuilder
				.addPrimaryRecipient(interviewee.getApplication().getUser())
				.addSecondaryRecipient(supervisor)
				.addNotificationName(emailTemplate.getSubject())
				.fillApplicationPlaceholders(interviewee.getApplication())
				.fillIntervieweePlaceholders(interviewee)
				.fillInterviewSlotPlaceholders(slot)
				.send(mailDelivery, uploadService);
	}

	/**
	 * Sends a thesis creation notification email to the thesis students.
	 *
	 * @param creatingUser the user who created the thesis
	 * @param thesis the newly created thesis
	 */
	public void sendThesisCreatedEmail(User creatingUser, Thesis thesis) {
		EmailTemplate emailTemplate = loadTemplate(
				thesis.getResearchGroup().getId(),
				"THESIS_CREATED",
				"en");
		MailBuilder mailBuilder = new MailBuilder(config, emailTemplate.getSubject(), emailTemplate.getBodyHtml());
		applyGroupSignature(mailBuilder, thesis.getResearchGroup());
		mailBuilder
				.sendToThesisStudents(thesis)
				.addDefaultBccRecipients(thesis.getResearchGroup().getHead().getEmail())
				.addNotificationName(NOTIFICATION_NAME_START + thesis.getId())
				.fillThesisPlaceholders(thesis)
				.fillUserPlaceholders(creatingUser, "creatingUser")
				.send(mailDelivery, uploadService);
	}

	/**
	 * Sends a thesis closure notification email to the thesis students.
	 *
	 * @param deletingUser the user who closed the thesis
	 * @param thesis the closed thesis
	 */
	public void sendThesisClosedEmail(User deletingUser, Thesis thesis) {
		EmailTemplate emailTemplate = loadTemplate(
				thesis.getResearchGroup().getId(),
				"THESIS_CLOSED",
				"en");
		MailBuilder mailBuilder = new MailBuilder(config, emailTemplate.getSubject(), emailTemplate.getBodyHtml());
		applyGroupSignature(mailBuilder, thesis.getResearchGroup());
		mailBuilder
				.sendToThesisStudents(thesis)
				.addDefaultBccRecipients(thesis.getResearchGroup().getHead().getEmail())
				.addNotificationName(NOTIFICATION_NAME_START + thesis.getId())
				.fillThesisPlaceholders(thesis)
				.fillUserPlaceholders(deletingUser, "deletingUser")
				.send(mailDelivery, uploadService);
	}

	/**
	 * Sends a proposal upload notification email to thesis supervisors with the proposal as an attachment.
	 *
	 * @param proposal the uploaded thesis proposal
	 */
	public void sendProposalUploadedEmail(ThesisProposal proposal) {
		EmailTemplate emailTemplate = loadTemplate(
			proposal.getResearchGroup().getId(),
			"THESIS_PROPOSAL_UPLOADED",
			"en");
		MailBuilder mailBuilder = new MailBuilder(config, emailTemplate.getSubject(), emailTemplate.getBodyHtml());
		applyGroupSignature(mailBuilder, proposal.getResearchGroup());
		mailBuilder
				.addPrimarySender(proposal.getCreatedBy())
				.sendToThesisSupervisors(proposal.getThesis())
				.addNotificationName(NOTIFICATION_NAME_START + proposal.getThesis().getId())
				.fillThesisProposalPlaceholders(proposal)
				.addStoredAttachment(proposal.getProposalFilename(), getThesisFilename(proposal.getThesis(), "Proposal", proposal.getProposalFilename()))
				.send(mailDelivery, uploadService);
	}

	/**
	 * Sends a proposal acceptance notification email to the thesis students.
	 *
	 * @param proposal the accepted thesis proposal
	 */
	public void sendProposalAcceptedEmail(ThesisProposal proposal) {
		EmailTemplate emailTemplate = loadTemplate(
				proposal.getResearchGroup().getId(),
				"THESIS_PROPOSAL_ACCEPTED",
				"en");
		MailBuilder mailBuilder = new MailBuilder(config, emailTemplate.getSubject(), emailTemplate.getBodyHtml());
		applyGroupSignature(mailBuilder, proposal.getResearchGroup());
		mailBuilder
				.addPrimarySender(proposal.getApprovedBy())
				.sendToThesisStudents(proposal.getThesis())
				.addNotificationName(NOTIFICATION_NAME_START + proposal.getThesis().getId())
				.fillThesisPlaceholders(proposal.getThesis())
				.fillThesisProposalPlaceholders(proposal)
				.send(mailDelivery, uploadService);
	}

	/**
	 * Sends a proposal change request email to thesis students with the requested changes.
	 *
	 * @param reviewingUser the user who requested changes
	 * @param thesis the thesis whose proposal needs changes
	 */
	public void sendProposalChangeRequestEmail(User reviewingUser, Thesis thesis) {
		EmailTemplate emailTemplate = loadTemplate(
				thesis.getResearchGroup().getId(),
				"THESIS_PROPOSAL_REJECTED",
				"en");
		MailBuilder mailBuilder = new MailBuilder(config, emailTemplate.getSubject(), emailTemplate.getBodyHtml());
		applyGroupSignature(mailBuilder, thesis.getResearchGroup());
		mailBuilder
				.sendToThesisStudents(thesis)
				.addNotificationName(NOTIFICATION_NAME_START + thesis.getId())
				.fillUserPlaceholders(reviewingUser, "reviewingUser")
				.fillThesisPlaceholders(thesis)
				.fillThesisProposalPlaceholders(thesis.getProposals().getFirst())
				.fillPlaceholder(
						"requestedChanges",
						thesis.getFeedback().stream()
								.filter(item -> item.getType() == ThesisFeedbackType.PROPOSAL && item.getCompletedAt() == null)
								.map(ThesisFeedback::getFeedback)
								.toList()
				)
				.send(mailDelivery, uploadService);
	}

	/**
	 * Sends a new comment notification email to supervisors or students depending on the comment type.
	 *
	 * @param comment the newly posted thesis comment
	 */
	public void sendNewCommentEmail(ThesisComment comment) {
		EmailTemplate emailTemplate = loadTemplate(
				comment.getResearchGroup().getId(),
				"THESIS_COMMENT_POSTED",
				"en");
		MailBuilder mailBuilder = new MailBuilder(config, emailTemplate.getSubject(), emailTemplate.getBodyHtml());
		applyGroupSignature(mailBuilder, comment.getResearchGroup());

		if (comment.getType() == ThesisCommentType.SUPERVISOR) {
			mailBuilder.sendToThesisSupervisors(comment.getThesis());
		} else {
			mailBuilder.sendToThesisStudents(comment.getThesis());
		}

		mailBuilder
				.addPrimarySender(comment.getCreatedBy())
				.addNotificationName("thesis-comments")
				.addNotificationName(NOTIFICATION_NAME_START + comment.getThesis().getId())
				.fillThesisCommentPlaceholders(comment)
				.addStoredAttachment(comment.getFilename(), getUserFilename(comment.getCreatedBy(), "Comment", comment.getUploadName()))
				.send(mailDelivery, uploadService);
	}

	/**
	 * Sends scheduled or updated presentation notification emails to students and optionally to public invitees.
	 *
	 * @param action the action type, e.g. "UPDATED" or "SCHEDULED"
	 * @param presentation the thesis presentation
	 * @param icsFile the ICS calendar file content, or null if not applicable
	 */
	public void sendScheduledPresentationEmail(String action, ThesisPresentation presentation, String icsFile) {
		if (presentation.getScheduledAt().isBefore(Instant.now())) {
			return;
		}

		String updatedString = "UPDATED";

		EmailTemplate privateEmailTemplate = loadTemplate(
				presentation.getResearchGroup().getId(),
				action.equals(updatedString) ? "THESIS_PRESENTATION_UPDATED" : "THESIS_PRESENTATION_SCHEDULED",
				"en");
		MailBuilder privateMailBuilder = new MailBuilder(config, privateEmailTemplate.getSubject(),
				privateEmailTemplate.getBodyHtml());
		applyGroupSignature(privateMailBuilder, presentation.getResearchGroup());
		privateMailBuilder
				.addPrimarySender(presentation.getCreatedBy())
				.sendToThesisStudents(presentation.getThesis())
				.addNotificationName(NOTIFICATION_NAME_START + presentation.getThesis().getId())
				.fillThesisPresentationPlaceholders(presentation)
				.send(mailDelivery, uploadService);

		if (presentation.getVisibility() == ThesisPresentationVisibility.PUBLIC) {
			EmailTemplate publicEmailTemplate = loadTemplate(
					presentation.getResearchGroup().getId(),
					action.equals(updatedString) ? "THESIS_PRESENTATION_INVITATION_UPDATED" : "THESIS_PRESENTATION_INVITATION",
					"en");
			MailBuilder publicMailBuilder = new MailBuilder(config, publicEmailTemplate.getSubject(),
					publicEmailTemplate.getBodyHtml());
			applyGroupSignature(publicMailBuilder, presentation.getResearchGroup());
			publicMailBuilder
					.addPrimaryRecipient(presentation.getThesis().getStudents().getFirst())
					.fillThesisPresentationPlaceholders(presentation);

			for (ThesisPresentationInvite invite : presentation.getInvites()) {
				publicMailBuilder.addBccRecipient(invite.getEmail());
			}

			if (icsFile != null && !icsFile.isBlank()) {
				publicMailBuilder.addRawAttatchment(
						new ByteArrayDataSource(icsFile.getBytes(StandardCharsets.UTF_8), "application/octet-stream"),
						"event.ics"
				);
			}

			publicMailBuilder.send(mailDelivery, uploadService);
		}
	}

	/**
	 * Reminds the supervisors of a thesis that a presentation is still a draft. Supervisors who turned off the
	 * reminder or the emails about this thesis are left out.
	 *
	 * <p>Each email is tried once, without the background retry, because the caller keeps the record of what is sent.
	 * If only some supervisors' emails fail, the failures are logged and the others are not reminded twice.</p>
	 *
	 * @param presentation the drafted presentation
	 * @return whether there was somebody to remind
	 * @throws MailSendException if there were emails to send and none of them was delivered
	 */
	public boolean sendPresentationDraftReminderEmail(ThesisPresentation presentation) {
		Thesis thesis = presentation.getThesis();
		List<User> recipients = thesis.getSupervisors().stream()
				// Deleted accounts keep their role but have no address anymore
				.filter(user -> user.getEmail() != null
						&& user.isNotificationEnabled(NOTIFICATION_PRESENTATION_DRAFT_REMINDER)
						&& user.isNotificationEnabled(NOTIFICATION_NAME_START + thesis.getId()))
				.toList();
		if (recipients.isEmpty()) {
			return false;
		}

		EmailTemplate emailTemplate = loadTemplate(
				presentation.getResearchGroup().getId(),
				"THESIS_PRESENTATION_DRAFT_REMINDER",
				"en");
		MailBuilder mailBuilder = new MailBuilder(config, emailTemplate.getSubject(), emailTemplate.getBodyHtml());
		applyGroupSignature(mailBuilder, presentation.getResearchGroup());
		recipients.forEach(mailBuilder::addPrimaryRecipient);
		int failed = mailBuilder
				.fillThesisPresentationPlaceholders(presentation)
				// The page of the presentation itself has no button to schedule it and does not show private ones.
				.fillPlaceholder("schedulePresentationUrl",
						config.getClientHost() + "/theses/" + thesis.getId() + "?phase=presentation")
				.sendWithoutRetry(mailDelivery, uploadService);

		if (failed == recipients.size()) {
			throw new MailSendException(String.format("None of the %d draft reminders of presentation %s could be delivered",
					failed, presentation.getId()));
		}
		return true;
	}

	/**
	 * Sends presentation deletion notification emails to students and optionally to public invitees.
	 *
	 * @param deletingUser the user who deleted the presentation
	 * @param presentation the deleted thesis presentation
	 * @param invitees the invited addresses, read before the presentation and its invites were deleted
	 */
	public void sendPresentationDeletedEmail(User deletingUser, ThesisPresentation presentation, Collection<InternetAddress> invitees) {
		if (presentation.getScheduledAt().isBefore(Instant.now())) {
			return;
		}

		EmailTemplate emailTemplate = loadTemplate(
				presentation.getResearchGroup().getId(),
				"THESIS_PRESENTATION_DELETED",
				"en");
		MailBuilder mailBuilder = new MailBuilder(config, emailTemplate.getSubject(),
				emailTemplate.getBodyHtml());
		applyGroupSignature(mailBuilder, presentation.getResearchGroup());
		mailBuilder
				.sendToThesisStudents(presentation.getThesis())
				.addNotificationName(NOTIFICATION_NAME_START + presentation.getThesis().getId())
				.fillThesisPresentationPlaceholders(presentation)
				.fillUserPlaceholders(deletingUser, "deletingUser")
				.send(mailDelivery, uploadService);

		if (presentation.getVisibility() == ThesisPresentationVisibility.PUBLIC) {
			EmailTemplate publicEmailTemplate = loadTemplate(
					presentation.getResearchGroup().getId(),
					"THESIS_PRESENTATION_INVITATION_CANCELLED",
					"en");
			MailBuilder publicMailBuilder = new MailBuilder(config, publicEmailTemplate.getSubject(),
					publicEmailTemplate.getBodyHtml());
			applyGroupSignature(publicMailBuilder, presentation.getResearchGroup());
			publicMailBuilder
					.addPrimaryRecipient(presentation.getThesis().getStudents().getFirst())
					.fillThesisPresentationPlaceholders(presentation);

			for (InternetAddress invitee : invitees) {
				publicMailBuilder.addBccRecipient(invitee);
			}

			publicMailBuilder.send(mailDelivery, uploadService);
		}
	}

	/**
	 * Sends a final thesis submission notification email to the thesis supervisors.
	 *
	 * @param thesis the submitted thesis
	 */
	public void sendFinalSubmissionEmail(Thesis thesis) {
		EmailTemplate emailTemplate = loadTemplate(
				thesis.getResearchGroup().getId(),
				"THESIS_FINAL_SUBMISSION",
				"en");
		MailBuilder mailBuilder = new MailBuilder(config, emailTemplate.getSubject(),
				emailTemplate.getBodyHtml());
		applyGroupSignature(mailBuilder, thesis.getResearchGroup());
		mailBuilder
				.sendToThesisSupervisors(thesis)
				.addNotificationName(NOTIFICATION_NAME_START + thesis.getId())
				.fillThesisPlaceholders(thesis)
				//.addStoredAttachment(thesis.getFinalThesisFilename(), getThesisFilename(thesis, "File", thesis.getFinalThesisFilename()))
				//.addStoredAttachment(thesis.getFinalPresentationFilename(), getThesisFilename(thesis, "Presentation", thesis.getFinalPresentationFilename()))
				.send(mailDelivery, uploadService);
	}

	/**
	 * Sends an assessment added notification email to thesis supervisors.
	 *
	 * @param assessment the newly added thesis assessment
	 */
	public void sendAssessmentAddedEmail(ThesisAssessment assessment) {
		EmailTemplate emailTemplate = loadTemplate(
				assessment.getThesis().getResearchGroup().getId(),
				"THESIS_ASSESSMENT_ADDED",
				"en");
		MailBuilder mailBuilder = new MailBuilder(config, emailTemplate.getSubject(),
				emailTemplate.getBodyHtml());
		applyGroupSignature(mailBuilder, assessment.getThesis().getResearchGroup());
		mailBuilder
				.addPrimarySender(assessment.getCreatedBy())
				.sendToThesisExaminers(assessment.getThesis())
				.addNotificationName(NOTIFICATION_NAME_START + assessment.getThesis().getId())
				.fillThesisAssessmentPlaceholders(assessment)
				.send(mailDelivery, uploadService);
	}

	/**
	 * Sends the final grade notification email to the thesis students.
	 *
	 * @param thesis the graded thesis
	 */
	public void sendFinalGradeEmail(Thesis thesis) {
		EmailTemplate emailTemplate = loadTemplate(
				thesis.getResearchGroup().getId(),
				"THESIS_FINAL_GRADE",
				"en");
		MailBuilder mailBuilder = new MailBuilder(config, emailTemplate.getSubject(),
				emailTemplate.getBodyHtml());
		applyGroupSignature(mailBuilder, thesis.getResearchGroup());
		mailBuilder
				.sendToThesisStudents(thesis)
				.addNotificationName(NOTIFICATION_NAME_START + thesis.getId())
				.fillThesisGradePlaceholders(thesis)
				.send(mailDelivery, uploadService);
	}

	private EmailTemplate loadTemplate(UUID researchGroupId, String templateCase, String language) {
		return emailTemplateRepository
				.findTemplateWithFallback(researchGroupId, templateCase, language)
				.orElseThrow(() -> new ResourceNotFoundException(
						String.format("Email template not found (researchGroupId=%s, templateCase=%s, language=%s)",
								researchGroupId, templateCase, language)
				));
	}

	private String getUserFilename(User user, String name, String originalFilename) {
		StringBuilder builder = new StringBuilder();

		builder.append(name);

		if (user.getFirstName() != null) {
			builder.append(" ").append(user.getFirstName());
		}

		if (user.getLastName() != null) {
			builder.append(" ").append(user.getLastName());
		}

		if (originalFilename != null && !originalFilename.isBlank()) {
			builder.append(".").append(FileNames.extensionOf(originalFilename));
		} else {
			builder.append(".pdf");
		}

		return builder.toString();
	}

	/**
	 * Sends an email notifying the user that their data export is ready for download.
	 *
	 * @param user the user who requested the export
	 * @param export the completed data export
	 */
	public void sendDataExportReadyEmail(User user, DataExport export) {
		// Blocking: the caller records the export as EMAIL_SENT afterwards.
		EmailTemplate template = loadTemplate(null, "DATA_EXPORT_READY", "en");

		String downloadUrl = config.getClientHost() + "/data-export";

		new MailBuilder(config, template.getSubject(), template.getBodyHtml())
				.addPrimaryRecipient(user)
				.fillUserPlaceholders(user, "user")
				.fillPlaceholder("downloadUrl", downloadUrl)
				.sendBlocking(mailDelivery, uploadService);
	}

	/**
	 * Sends a reminder email to the research group head about upcoming thesis anonymization.
	 *
	 * @param researchGroup the research group whose theses will be anonymized
	 * @param theses the list of theses approaching anonymization
	 * @param anonymizationDate the formatted date when anonymization will occur
	 */
	public void sendThesisAnonymizationReminderEmail(ResearchGroup researchGroup, List<Thesis> theses, String anonymizationDate) {
		if (researchGroup.getHead() == null) {
			log.warn("Cannot send anonymization reminder for research group '{}': no head assigned", researchGroup.getName());
			return;
		}

		EmailTemplate emailTemplate = loadTemplate(
				researchGroup.getId(),
				"THESIS_ANONYMIZATION_REMINDER",
				"en");

		List<String> thesisTitles = theses.stream().map(Thesis::getTitle).toList();

		Map<String, Object> model = new HashMap<>();
		model.put("researchGroupName", researchGroup.getName());
		model.put("anonymizationDate", anonymizationDate);
		model.put("theses", thesisTitles);

		MailBuilder mailBuilder = new MailBuilder(config, emailTemplate.getSubject(), emailTemplate.getBodyHtml());
		applyGroupSignature(mailBuilder, researchGroup);
		// Blocking: the caller marks the theses as notified afterwards, before their data is anonymized.
		mailBuilder
				.addPrimaryRecipient(researchGroup.getHead())
				.fillPlaceholders(model)
				.sendBlocking(mailDelivery, uploadService);
	}

	private void applyGroupSignature(MailBuilder builder, ResearchGroup group) {
		if (group != null && group.getResearchGroupSettings() != null
				&& group.getResearchGroupSettings().getEmailSignature() != null
				&& !group.getResearchGroupSettings().getEmailSignature().isBlank()) {
			builder.withSignature(group.getResearchGroupSettings().getEmailSignature());
		}
	}

	private String getThesisFilename(Thesis thesis, String name, String originalFilename) {
		StringBuilder builder = new StringBuilder();

		builder.append(DataFormatter.formatConstantName(thesis.getType()));
		builder.append(" Thesis");

		if (name != null && !name.isBlank()) {
			builder.append(" ").append(name);
		}

		for (User student : thesis.getStudents()) {
			builder.append(" ").append(student.getFirstName());
			builder.append(" ").append(student.getLastName());
		}

		if (originalFilename != null && !originalFilename.isBlank()) {
			builder.append(".").append(FileNames.extensionOf(originalFilename));
		} else {
			builder.append(".pdf");
		}

		return builder.toString();
	}
}
