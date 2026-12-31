package de.tum.cit.aet.thesis.core.utility;

import de.tum.cit.aet.thesis.core.application.entity.Application;
import de.tum.cit.aet.thesis.core.application.mailvariables.MailApplication;
import de.tum.cit.aet.thesis.core.topic.entity.Topic;
import de.tum.cit.aet.thesis.core.upload.service.UploadService;
import de.tum.cit.aet.thesis.core.user.entity.User;
import de.tum.cit.aet.thesis.core.user.mailvariables.MailUser;
import de.tum.cit.aet.thesis.interview.entity.InterviewSlot;
import de.tum.cit.aet.thesis.interview.entity.Interviewee;
import de.tum.cit.aet.thesis.interview.mailvariables.MailInterviewSlot;
import de.tum.cit.aet.thesis.presentation.entity.ThesisPresentation;
import de.tum.cit.aet.thesis.presentation.mailvariables.MailThesisPresentation;
import de.tum.cit.aet.thesis.proposal.entity.ThesisProposal;
import de.tum.cit.aet.thesis.proposal.mailvariables.MailThesisProposal;
import de.tum.cit.aet.thesis.thesis.constants.ThesisRoleName;
import de.tum.cit.aet.thesis.thesis.entity.Thesis;
import de.tum.cit.aet.thesis.thesis.entity.ThesisAssessment;
import de.tum.cit.aet.thesis.thesis.entity.ThesisComment;
import de.tum.cit.aet.thesis.thesis.entity.ThesisRole;
import de.tum.cit.aet.thesis.thesis.mailvariables.MailThesis;
import de.tum.cit.aet.thesis.thesis.mailvariables.MailThesisAssessment;
import de.tum.cit.aet.thesis.thesis.mailvariables.MailThesisComment;
import lombok.Getter;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.web.util.HtmlUtils;
import org.thymeleaf.context.Context;

import jakarta.activation.DataHandler;
import jakarta.activation.FileDataSource;
import jakarta.mail.BodyPart;
import jakarta.mail.Message;
import jakarta.mail.Multipart;
import jakarta.mail.internet.InternetAddress;
import jakarta.mail.internet.MimeBodyPart;
import jakarta.mail.internet.MimeMessage;
import jakarta.mail.internet.MimeMultipart;
import jakarta.mail.util.ByteArrayDataSource;

import java.util.ArrayList;
import java.util.HashMap;
import java.util.HashSet;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.UUID;
import java.util.stream.Collectors;
import java.util.stream.Stream;

/**
 * Builds and sends template-based emails with recipients, placeholders, and attachments.
 */
public class MailBuilder {
	/** The sign-off used when a research group has not configured its own; already HTML. */
	static final String DEFAULT_SIGNATURE_HTML = "Regards,<br/>The Thesis Management Team.";

	private static final Logger log = LoggerFactory.getLogger(MailBuilder.class);
	private final MailConfig config;

	private final List<User> primarySenders;
	private final List<User> primaryRecipients;
	private final List<User> secondaryRecipients;
	private final List<InternetAddress> bccRecipients;

	/** Block below the rendered template, already HTML; empty without a personal message. */
	private String personalMessageHtml = "";

	@Getter
	private final String subject;

	@Getter
	private final String templateHtml;

	@Getter
	private final Map<String, Object> variables;

	@Getter
	private final Set<String> notificationNames;

	@Getter
	private final List<StoredAttachment> fileAttachments;

	@Getter
	private final List<RawAttachment> rawAttachments;

	private record RawAttachment(String filename, ByteArrayDataSource file) {}
	private record StoredAttachment(String filename, String file) {}

	/**
	 * Creates a new mail builder.
	 *
	 * @param config the mail configuration
	 * @param subject the email subject
	 * @param templateHtml the HTML template body
	 */
	public MailBuilder(MailConfig config, String subject, String templateHtml) {
		this.config = config;

		this.primarySenders = new ArrayList<>();
		this.primaryRecipients = new ArrayList<>();
		this.secondaryRecipients = new ArrayList<>();
		this.bccRecipients = new ArrayList<>();

		this.subject = subject;
		this.templateHtml = templateHtml;

		this.variables = new HashMap<>();
		this.variables.put("config", config.getConfigDto());
		this.variables.put("emailSignature", DEFAULT_SIGNATURE_HTML);

		this.fileAttachments = new ArrayList<>();
		this.rawAttachments = new ArrayList<>();
		this.notificationNames = new HashSet<>();
	}

	/**
	 * Adds an attachment that is stored in the upload storage.
	 *
	 * @param storedFile the stored file name
	 * @param filename the output attachment file name
	 * @return this builder
	 */
	public MailBuilder addStoredAttachment(String storedFile, String filename) {
		if (storedFile == null || storedFile.isBlank()) {
			return this;
		}

		fileAttachments.add(new StoredAttachment(filename, storedFile));

		return this;
	}

	/**
	 * Adds a raw in-memory attachment.
	 *
	 * @param file the file data
	 * @param filename the output attachment file name
	 */
	public void addRawAttatchment(ByteArrayDataSource file, String filename) {
		if (filename == null || filename.isBlank()) {
			return;
		}

		rawAttachments.add(new RawAttachment(filename, file));
	}

	/**
	 * Adds a notification key used for recipient preference filtering.
	 *
	 * @param name the notification name
	 * @return this builder
	 */
	public MailBuilder addNotificationName(String name) {
		notificationNames.add(name);

		return this;
	}

	/**
	 * Adds a primary sender.
	 *
	 * @param user the sender user
	 * @return this builder
	 */
	public MailBuilder addPrimarySender(User user) {
		this.primarySenders.add(user);

		return this;
	}

	/**
	 * Adds the research group head as BCC recipient.
	 *
	 * @param researchGroupHeadMail the head email address
	 * @return this builder
	 */
	public MailBuilder addDefaultBccRecipients(InternetAddress researchGroupHeadMail) {
		if (researchGroupHeadMail == null || researchGroupHeadMail.getAddress().isBlank()) {
			return this;
		}
		addBccRecipient(researchGroupHeadMail);
		return this;
	}

	/**
	 * Adds a primary recipient.
	 *
	 * @param user the recipient user
	 * @return this builder
	 */
	public MailBuilder addPrimaryRecipient(User user) {
		if (primaryRecipients.contains(user)) {
			return this;
		}

		primaryRecipients.add(user);

		return this;
	}

	/**
	 * Adds a secondary recipient.
	 *
	 * @param user the recipient user
	 * @return this builder
	 */
	public MailBuilder addSecondaryRecipient(User user) {
		if (secondaryRecipients.contains(user)) {
			return this;
		}

		secondaryRecipients.add(user);

		return this;
	}

	/**
	 * Adds a BCC recipient.
	 *
	 * @param address the email address
	 */
	public void addBccRecipient(InternetAddress address) {
		if (bccRecipients.contains(address)) {
			return;
		}

		bccRecipients.add(address);
	}

	/**
	 * Adds all chair members of a research group as primary recipients.
	 *
	 * @param researchGroupId the research group ID
	 * @return this builder
	 */
	public MailBuilder sendToChairMembers(UUID researchGroupId) {
		for (User user : config.getChairMembers(researchGroupId)) {
			addPrimaryRecipient(user);
		}

		return this;
	}

	/**
	 * Filters chair recipients for new-application notifications based on notification settings.
	 *
	 * @param topic the topic associated with the application
	 * @param notificationName the notification preference key
	 * @return this builder
	 */
	public MailBuilder filterChairMembersNewApplicationNotifications(Topic topic, String notificationName) {
		List<User> filteredMembers = new ArrayList<>();
		for (User user : primaryRecipients) {
			if (receivesNewApplicationNotification(user, topic, notificationName)) {
				filteredMembers.add(user);
			}
		}

		if (filteredMembers.size() < primaryRecipients.size()) {
			List<String> removed = primaryRecipients.stream()
					.filter(u -> !filteredMembers.contains(u))
					.map(User::getUniversityId)
					.toList();
			log.info("New-application notification filter removed {} recipients: {} (topic={})",
					removed.size(), removed, topic != null ? topic.getTitle() : "none");
		}

		primaryRecipients.clear();
		primaryRecipients.addAll(filteredMembers);

		return this;
	}

	/**
	 * Returns whether a chair member is notified about a new application, following their new-application
	 * notification settings: none, only topics they supervise, all their own topics (supervised or examined) or all
	 * topics, each with or without suggested topics.
	 *
	 * @param user the chair member, with their notification settings loaded
	 * @param topic the topic of the application, or null for a suggested topic
	 * @param notificationName the notification preference key
	 * @return true if the user is notified about the application
	 */
	public static boolean receivesNewApplicationNotification(User user, Topic topic, String notificationName) {
		String notificationEmail = user.getNotificationEmail(notificationName);
		boolean includeSuggested = !user.getNotificationEmail("include-suggested-topics").equals("none");

		return switch (notificationEmail) {
			case "all" -> topic != null || includeSuggested;
			case "own" -> topic == null ? includeSuggested
					: topic.getRoles().stream().anyMatch(r -> r.getId().getUserId().equals(user.getId()));
			case "supervised" -> topic == null ? includeSuggested
					: topic.getRoles().stream().anyMatch(r -> r.getId().getUserId().equals(user.getId())
							&& r.getId().getRole() == ThesisRoleName.SUPERVISOR);
			case "none" -> false;
			default -> {
				// Unknown value (e.g. legacy 'yes'/'no') — treat as enabled to avoid silently dropping emails
				log.warn("Unknown notification setting value '{}' for user {} and notification '{}', treating as enabled",
						notificationEmail, user.getUniversityId(), notificationName);
				yield true;
			}
		};
	}

	/**
	 * Adds all thesis examiners as primary recipients.
	 *
	 * @param thesis the thesis
	 * @return this builder
	 */
	public MailBuilder sendToThesisExaminers(Thesis thesis) {
		for (ThesisRole role : thesis.getRoles()) {
			if (role.getId().getRole() == ThesisRoleName.EXAMINER) {
				addPrimaryRecipient(role.getUser());
			}
		}

		return this;
	}

	/**
	 * Adds all thesis supervisors and examiners as primary recipients.
	 *
	 * @param thesis the thesis
	 * @return this builder
	 */
	public MailBuilder sendToThesisSupervisors(Thesis thesis) {
		for (ThesisRole role : thesis.getRoles()) {
			if (role.getId().getRole() == ThesisRoleName.SUPERVISOR) {
				addPrimaryRecipient(role.getUser());
			} else if (role.getId().getRole() == ThesisRoleName.EXAMINER) {
				addPrimaryRecipient(role.getUser());
			}
		}

		return this;
	}

	/**
	 * Adds thesis students as primary recipients and other roles as secondary recipients.
	 *
	 * @param thesis the thesis
	 * @return this builder
	 */
	public MailBuilder sendToThesisStudents(Thesis thesis) {
		for (ThesisRole role : thesis.getRoles()) {
			if (role.getId().getRole() == ThesisRoleName.STUDENT) {
				addPrimaryRecipient(role.getUser());
			} else {
				addSecondaryRecipient(role.getUser());
			}
		}

		return this;
	}

	/**
	 * Adds all placeholder values from a model map.
	 *
	 * @param model placeholder model values
	 * @return this builder
	 */
	public MailBuilder fillPlaceholders(Map<String, Object> model) {
		this.variables.putAll(model);
		return this;
	}

	/**
	 * Adds a single placeholder value.
	 *
	 * @param placeholder the placeholder key
	 * @param value the placeholder value
	 * @return this builder
	 */
	public MailBuilder fillPlaceholder(String placeholder, Object value) {
		this.variables.put(placeholder, value);

		return this;
	}

	/**
	 * Overrides the default email signature with a research group's own sign-off. The signature is
	 * plain text: it is HTML-escaped and its line breaks become {@code <br/>}, so a group cannot
	 * inject markup into outgoing emails. Templates render it unescaped via {@code [(${emailSignature})]}.
	 *
	 * @param signature the custom plain-text signature
	 * @return this builder
	 */
	public MailBuilder withSignature(String signature) {
		if (signature != null && !signature.isBlank()) {
			this.variables.put("emailSignature", signatureToHtml(signature));
		}
		return this;
	}

	/**
	 * Returns the signature HTML an email gets: the group's own signature if it has one, otherwise the default.
	 *
	 * @param signature the research group's plain-text signature, or null
	 * @return the signature as HTML, as it replaces {@code [(${emailSignature})]}
	 */
	public static String signatureHtml(String signature) {
		return signature == null || signature.isBlank() ? DEFAULT_SIGNATURE_HTML : signatureToHtml(signature);
	}

	/**
	 * Adds a personal message below the content of the template, so it appears with every template. It is plain text:
	 * it is HTML-escaped and keeps its line breaks. It is added after the template is rendered, so template
	 * expressions in it are never evaluated.
	 *
	 * @param author the user who wrote the message
	 * @param message the plain-text message; nothing is added if it is null or blank
	 * @return this builder
	 */
	public MailBuilder withPersonalMessage(User author, String message) {
		if (message != null && !message.isBlank()) {
			String name = Stream.of(author.getFirstName(), author.getLastName())
					.filter(part -> part != null && !part.isBlank())
					.collect(Collectors.joining(" "));
			String label = name.isEmpty() ? "Personal message:" : "Personal message from " + name + ":";
			this.personalMessageHtml = "<p><strong>" + plainTextToHtml(label) + "</strong><br/>"
					+ plainTextToHtml(message) + "</p>";
		}
		return this;
	}

	static String signatureToHtml(String signature) {
		return plainTextToHtml(signature);
	}

	private static String plainTextToHtml(String text) {
		return HtmlUtils.htmlEscape(text.strip()).replace("\r\n", "\n").replace("\r", "\n").replace("\n", "<br/>");
	}

	/**
	 * Fills user placeholders under the given placeholder key.
	 *
	 * @param user the user entity
	 * @param placeholder the top-level placeholder key
	 * @return this builder
	 */
	public MailBuilder fillUserPlaceholders(User user, String placeholder) {
		fillPlaceholder(placeholder, MailUser.fromUser(user));

		return this;
	}

	/**
	 * Fills placeholders related to an application.
	 *
	 * @param application the application entity
	 * @return this builder
	 */
	public MailBuilder fillApplicationPlaceholders(Application application) {
		fillPlaceholder("application", MailApplication.fromApplication(application));
		fillPlaceholder("applicationUrl", config.getClientHost() + "/applications/" + application.getId());

		return this;
	}

	/**
	 * Fills placeholders related to interview invitations.
	 *
	 * @param interviewee the interviewee entity
	 * @return this builder
	 */
	public MailBuilder fillIntervieweePlaceholders(Interviewee interviewee) {
		if (interviewee == null || interviewee.getInterviewProcess() == null) {
			return this;
		}

		fillPlaceholder("inviteUrl", config.getClientHost() + "/interview_booking/" + interviewee.getInterviewProcess().getId());

		return this;
	}

	/**
	 * Fills placeholders related to interview slots.
	 *
	 * @param interviewSlot the interview slot entity
	 * @return this builder
	 */
	public MailBuilder fillInterviewSlotPlaceholders(InterviewSlot interviewSlot) {
		fillPlaceholder("slot", MailInterviewSlot.fromInterviewSlot(interviewSlot));

		return this;
	}

	/**
	 * Fills thesis-related placeholders.
	 *
	 * @param thesis the thesis entity
	 * @return this builder
	 */
	public MailBuilder fillThesisPlaceholders(Thesis thesis) {
		fillPlaceholder("thesis", MailThesis.fromThesis(thesis));
		fillPlaceholder("thesisUrl", config.getClientHost() + "/theses/" + thesis.getId());

		return this;
	}

	/**
	 * Fills thesis placeholders including grade fields.
	 *
	 * @param thesis the thesis entity
	 * @return this builder
	 */
	public MailBuilder fillThesisGradePlaceholders(Thesis thesis) {
		fillPlaceholder("thesis", MailThesis.fromThesisWithGrade(thesis));
		fillPlaceholder("thesisUrl", config.getClientHost() + "/theses/" + thesis.getId());

		return this;
	}

	/**
	 * Fills placeholders for thesis comment notifications.
	 *
	 * @param comment the thesis comment
	 * @return this builder
	 */
	public MailBuilder fillThesisCommentPlaceholders(ThesisComment comment) {
		fillThesisPlaceholders(comment.getThesis());
		fillPlaceholder("comment", MailThesisComment.fromComment(comment));

		return this;
	}

	/**
	 * Fills placeholders for thesis presentation notifications.
	 *
	 * @param presentation the thesis presentation
	 * @return this builder
	 */
	public MailBuilder fillThesisPresentationPlaceholders(ThesisPresentation presentation) {
		fillThesisPlaceholders(presentation.getThesis());
		fillPlaceholder("presentation", MailThesisPresentation.fromPresentation(presentation));
		fillPlaceholder("presentationUrl", config.getClientHost() + "/presentations/" + presentation.getId());

		return this;
	}

	/**
	 * Fills placeholders for thesis proposal notifications.
	 *
	 * @param proposal the thesis proposal
	 * @return this builder
	 */
	public MailBuilder fillThesisProposalPlaceholders(ThesisProposal proposal) {
		fillThesisPlaceholders(proposal.getThesis());
		fillPlaceholder("proposal", MailThesisProposal.fromProposal(proposal));

		return this;
	}

	/**
	 * Fills placeholders for thesis assessment notifications.
	 *
	 * @param assessment the thesis assessment
	 * @return this builder
	 */
	public MailBuilder fillThesisAssessmentPlaceholders(ThesisAssessment assessment) {
		fillThesisPlaceholders(assessment.getThesis());
		fillPlaceholder("assessment", MailThesisAssessment.fromAssessment(assessment));

		return this;
	}

	/**
	 * Renders the email with all configured recipients, placeholders, and attachments on the calling thread and hands
	 * each message to a background thread for delivery, so the caller does not wait for the mail server. Temporary
	 * delivery failures are retried, all failures are logged by the delivery service.
	 *
	 * @param mailDelivery the service that delivers the prepared messages and retries temporary failures
	 * @param uploadService upload service used for stored attachments
	 */
	public void send(MailDeliveryService mailDelivery, UploadService uploadService) {
		deliver(mailDelivery, uploadService, DeliveryMode.ASYNC);
	}

	/**
	 * Renders the email like {@link #send}, but makes the first delivery attempt on the calling thread before it
	 * returns; temporary failures are still retried in the background. For callers that record the email as sent
	 * afterwards, where handing the message to a background thread would be too early to count as sent.
	 *
	 * @param mailDelivery the service that delivers the prepared messages and retries temporary failures
	 * @param uploadService upload service used for stored attachments
	 */
	public void sendBlocking(MailDeliveryService mailDelivery, UploadService uploadService) {
		deliver(mailDelivery, uploadService, DeliveryMode.WITH_RETRY);
	}

	/**
	 * Renders the email like {@link #send}, but delivers each message once on the calling thread, without the
	 * background retry, and reports how many could not be delivered. For callers that keep a durable record of what is still to be sent.
	 *
	 * @param mailDelivery the service that delivers the prepared messages
	 * @param uploadService upload service used for stored attachments
	 * @return the number of messages that failed to render or to be delivered; failures are logged
	 */
	public int sendWithoutRetry(MailDeliveryService mailDelivery, UploadService uploadService) {
		return deliver(mailDelivery, uploadService, DeliveryMode.ONCE);
	}

	private enum DeliveryMode { ASYNC, WITH_RETRY, ONCE }

	private int deliver(MailDeliveryService mailDelivery, UploadService uploadService, DeliveryMode mode) {
		List<User> toRecipients = new ArrayList<>();
		List<User> ccRecipients = new ArrayList<>();

		userLoop: for (User recipient : primaryRecipients) {
			for (String name : notificationNames) {
				if (!recipient.isNotificationEnabled(name)) {
					continue userLoop;
				}
			}

			if (primarySenders.contains(recipient) && secondaryRecipients.isEmpty()) {
				continue;
			}

			toRecipients.add(recipient);
		}

		userLoop: for (User recipient : secondaryRecipients) {
			for (String name : notificationNames) {
				if (!recipient.isNotificationEnabled(name)) {
					continue userLoop;
				}
			}

			ccRecipients.add(recipient);
		}

		if (toRecipients.isEmpty()) {
			toRecipients = ccRecipients;
			ccRecipients = new ArrayList<>();
		}

		if (toRecipients.isEmpty()) {
			log.info("No recipients for email with subject '{}' after filtering (primary={}, notifications={})",
					subject, primaryRecipients.size(), notificationNames);
		}

		int failed = 0;
		for (User recipient : toRecipients) {
			try {
				MimeMessage message = mailDelivery.createMimeMessage();

				message.setFrom("ThesisManagement <" + config.getSender().getAddress() + ">");
				message.setSender(config.getSender());

				message.addRecipient(Message.RecipientType.TO, recipient.getEmail());

				for (User secondaryRecipient : ccRecipients) {
					message.addRecipient(Message.RecipientType.CC, secondaryRecipient.getEmail());
				}

				for (InternetAddress address : bccRecipients) {
					message.addRecipient(Message.RecipientType.BCC, address);
				}

				Context templateContext = new Context();
				templateContext.setVariables(this.variables);
				templateContext.setVariable("recipient", MailUser.fromUser(recipient));
				templateContext.setVariable("DataFormatter", DataFormatter.class);

				message.setSubject(subject);

				Multipart messageContent = new MimeMultipart();

				BodyPart messageBody = new MimeBodyPart();
				String renderedHtml = config.getTemplateEngine().process(templateHtml, templateContext);
				renderedHtml += personalMessageHtml;
				// HTML-escape the client host before interpolating it into an
				// href so a misconfigured CHAIR_URL can't break the attribute
				// or open an HTML-injection vector in outgoing mail.
				String settingsUrl = HtmlUtils.htmlEscape(config.getClientHost() + "/settings/notifications");
				renderedHtml += "<hr/><div style=\"text-align: center; font-size: 10px;\">"
						+ "You can (un)subscribe to similar emails in your "
						+ "<a href=\"" + settingsUrl + "\" rel=\"noopener noreferrer nofollow\">"
						+ "notification settings in Thesis Management</a>.</div>";
				messageBody.setContent(renderedHtml, "text/html; charset=utf-8");
				messageContent.addBodyPart(messageBody);

				for (StoredAttachment data : fileAttachments) {
					MimeBodyPart attachment = new MimeBodyPart();
					attachment.setDataHandler(new DataHandler(new FileDataSource(uploadService.load(data.file()).getFile())));
					attachment.setFileName(data.filename());
					messageContent.addBodyPart(attachment);
				}

				for (RawAttachment data : rawAttachments) {
					MimeBodyPart attachment = new MimeBodyPart();
					attachment.setDataHandler(new DataHandler(data.file()));
					attachment.setFileName(data.filename());
					messageContent.addBodyPart(attachment);
				}

				message.setContent(messageContent);

				switch (mode) {
					case ONCE -> mailDelivery.sendWithoutRetry(message, subject);
					case WITH_RETRY -> mailDelivery.send(message, subject);
					case ASYNC -> mailDelivery.sendAsync(message, subject, recipient.getUniversityId());
					default -> throw new IllegalStateException("Unknown delivery mode " + mode);
				}
			} catch (Exception exception) {
				failed++;
				log.warn("Failed to send email '{}' to {}", subject, recipient.getUniversityId(), exception);
			}
		}

		return failed;
	}
}
