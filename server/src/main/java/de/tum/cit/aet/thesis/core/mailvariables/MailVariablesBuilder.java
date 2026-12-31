package de.tum.cit.aet.thesis.core.mailvariables;

import de.tum.cit.aet.thesis.core.application.mailvariables.MailApplication;
import de.tum.cit.aet.thesis.core.application.mailvariables.MailApplicationDigestEntry;
import de.tum.cit.aet.thesis.core.application.mailvariables.MailApplicationReminder;
import de.tum.cit.aet.thesis.core.dto.MailVariableDto;
import de.tum.cit.aet.thesis.core.topic.mailvariables.MailTopicDigestGroup;
import de.tum.cit.aet.thesis.core.user.mailvariables.MailUser;
import de.tum.cit.aet.thesis.core.utility.MailBuilder;
import de.tum.cit.aet.thesis.interview.mailvariables.MailInterview;
import de.tum.cit.aet.thesis.interview.mailvariables.MailInterviewSlot;
import de.tum.cit.aet.thesis.presentation.mailvariables.MailThesisPresentation;
import de.tum.cit.aet.thesis.proposal.mailvariables.MailThesisProposal;
import de.tum.cit.aet.thesis.thesis.mailvariables.MailThesis;
import de.tum.cit.aet.thesis.thesis.mailvariables.MailThesisAssessment;
import de.tum.cit.aet.thesis.thesis.mailvariables.MailThesisComment;

import java.util.ArrayList;
import java.util.List;

/** Builds the available template variables per email template case. */
public class MailVariablesBuilder {

	/**
	 * Returns all selectable template variables for a template case.
	 *
	 * @param templateCase the template case identifier
	 * @return variable descriptors grouped by source domain
	 */
	public List<MailVariableDto> getMailVariables(String templateCase) {
		return getMailVariables(templateCase, null);
	}

	/**
	 * Returns the variables of a template case, with the given research group signature as the
	 * example of the email signature, so previews show what the group's emails will end with.
	 *
	 * @param templateCase the template case
	 * @param signature the research group's plain-text signature, or null for the default
	 * @return the available mail variables
	 */
	public List<MailVariableDto> getMailVariables(String templateCase, String signature) {
		List<MailVariableDto> mailVariables = createGeneralVariables(signature);

		switch (templateCase) {
			case "APPLICATION_ACCEPTED", "APPLICATION_ACCEPTED_NO_SUPERVISOR" -> {
				mailVariables.addAll(MailApplication.templateVariables());
				mailVariables.addAll(MailThesis.templateVariables());
				mailVariables.addAll(userTemplateVariables(templateCase));
			}
			case "APPLICATION_REJECTED_TOPIC_REQUIREMENTS",
					"APPLICATION_REJECTED_TOPIC_OUTDATED",
					"APPLICATION_REJECTED_TITLE_NOT_INTERESTING",
					"APPLICATION_REJECTED",
					"APPLICATION_REJECTED_TOPIC_FILLED",
					"APPLICATION_REJECTED_STUDENT_REQUIREMENTS",
					"APPLICATION_CREATED_STUDENT",
					"APPLICATION_CREATED_CHAIR" ->
					mailVariables.addAll(MailApplication.templateVariables());
			case "THESIS_CREATED", "THESIS_CLOSED" -> {
				mailVariables.addAll(MailThesis.templateVariables());
				mailVariables.addAll(userTemplateVariables(templateCase));
			}
			case "THESIS_PROPOSAL_UPLOADED", "THESIS_PROPOSAL_REJECTED", "THESIS_PROPOSAL_ACCEPTED" -> {
				mailVariables.addAll(MailThesisProposal.templateVariables());
				mailVariables.addAll(MailThesis.templateVariables());
				mailVariables.addAll(userTemplateVariables(templateCase));
				if ("THESIS_PROPOSAL_REJECTED".equals(templateCase)) {
					mailVariables.addAll(proposalRejectedTemplateVariables());
				}
			}
			case "THESIS_PRESENTATION_UPDATED",
					"THESIS_PRESENTATION_SCHEDULED",
					"THESIS_PRESENTATION_INVITATION_CANCELLED",
					"THESIS_PRESENTATION_INVITATION_UPDATED",
					"THESIS_PRESENTATION_INVITATION" -> {
				mailVariables.addAll(MailThesisPresentation.templateVariables());
				mailVariables.addAll(MailThesis.templateVariables());
			}
			case "THESIS_PRESENTATION_DELETED" -> {
				mailVariables.addAll(MailThesisPresentation.templateVariables());
				mailVariables.addAll(MailThesis.templateVariables());
				mailVariables.addAll(userTemplateVariables(templateCase));
			}
			case "THESIS_PRESENTATION_DRAFT_REMINDER" -> {
				mailVariables.addAll(MailThesisPresentation.templateVariables());
				mailVariables.add(new MailVariableDto("Schedule Presentation URL", "[[${schedulePresentationUrl}]]",
						"https://thesis-management.com/theses/123?phase=presentation", "Presentation"));
				mailVariables.addAll(MailThesis.templateVariables());
			}
			case "THESIS_FINAL_SUBMISSION" -> mailVariables.addAll(MailThesis.templateVariables());
			case "THESIS_FINAL_GRADE" -> {
				mailVariables.addAll(MailThesis.templateVariables());
				mailVariables.addAll(MailThesis.gradeTemplateVariables());
			}
			case "THESIS_ASSESSMENT_ADDED" -> {
				mailVariables.addAll(MailThesisAssessment.templateVariables());
				mailVariables.addAll(MailThesis.templateVariables());
			}
			case "THESIS_COMMENT_POSTED" -> {
				mailVariables.addAll(MailThesisComment.templateVariables());
				mailVariables.addAll(MailThesis.templateVariables());
			}
			case "APPLICATION_REMINDER" -> mailVariables.addAll(MailApplicationReminder.templateVariables());
			case "APPLICATION_AUTOMATIC_REJECT_REMINDER" -> mailVariables.addAll(automaticRejectReminderTemplateVariables());
			case "APPLICATION_DIGEST" -> mailVariables.addAll(MailApplicationDigestEntry.templateVariables());
			case "TOPIC_DIGEST" -> mailVariables.addAll(MailTopicDigestGroup.templateVariables());
			case "THESIS_ANONYMIZATION_REMINDER" -> mailVariables.addAll(anonymizationReminderTemplateVariables());
			case "DATA_EXPORT_READY" -> mailVariables.add(new MailVariableDto(
					"Download Link", "[[${downloadUrl}]]", "https://thesis-management.com/data-export", "Data Export"));
			case "INTERVIEW_INVITATION", "INTERVIEW_INVITATION_REMINDER" -> {
				mailVariables.addAll(MailApplication.templateVariables());
				mailVariables.addAll(MailInterview.templateVariables());
			}
			case "INTERVIEW_SLOT_BOOKED_CONFORMATION", "INTERVIEW_SLOT_BOOKED_CANCELLATION" -> {
				mailVariables.addAll(MailApplication.templateVariables());
				mailVariables.addAll(MailInterview.templateVariables());
				mailVariables.addAll(MailInterviewSlot.templateVariables());
			}
			default -> {
			}
		}

		return mailVariables;
	}

	private List<MailVariableDto> userTemplateVariables(String templateCase) {
		return switch (templateCase) {
			case "APPLICATION_ACCEPTED", "APPLICATION_ACCEPTED_NO_SUPERVISOR" ->
					MailUser.templateVariables("advisor", "Supervisor", "User");
			case "THESIS_CREATED" -> MailUser.templateVariables("creatingUser", "Creating User", "User");
			case "THESIS_CLOSED", "THESIS_PRESENTATION_DELETED" ->
					MailUser.templateVariables("deletingUser", "Deleting User", "User");
			case "THESIS_PROPOSAL_REJECTED" ->
					MailUser.templateVariables("reviewingUser", "Reviewing User", "User");
			default -> List.of();
		};
	}

	private List<MailVariableDto> proposalRejectedTemplateVariables() {
		return List.of(
				new MailVariableDto(
						"Requested Changes",
						"[[${requestedChanges}]]",
						"Clarify evaluation setup",
						"Proposal"
				)
		);
	}

	private List<MailVariableDto> anonymizationReminderTemplateVariables() {
		return List.of(
				new MailVariableDto("Research Group Name", "[[${researchGroupName}]]", "Applied Software Engineering",
						"Anonymization Reminder"),
				new MailVariableDto("Anonymization Date", "[[${anonymizationDate}]]", "2027-01-31",
						"Anonymization Reminder")
		);
	}

	private List<MailVariableDto> automaticRejectReminderTemplateVariables() {
		return List.of(
				new MailVariableDto(
						"Applications",
						"[[${applications}]]",
						"List of expiring applications",
						"Application Reminder"
				),
				new MailVariableDto(
						"Client Host",
						"[[${clientHost}]]",
						"https://thesis-management.com",
						"Application Reminder"
				)
		);
	}

	private List<MailVariableDto> createGeneralVariables(String signature) {
		// The notification-settings footer is appended by MailBuilder.send(); it is not a template variable.
		List<MailVariableDto> variables = new ArrayList<>(MailUser.templateVariables("recipient", "Recipient", "General"));
		// Listed so the template editor recognizes the placeholder and keeps it when a template is edited.
		variables.add(new MailVariableDto("Email Signature", "[(${emailSignature})]",
				MailBuilder.signatureHtml(signature), "General"));
		return variables;
	}
}
