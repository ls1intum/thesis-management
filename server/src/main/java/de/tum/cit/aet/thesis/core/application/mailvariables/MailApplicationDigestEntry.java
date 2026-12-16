package de.tum.cit.aet.thesis.core.application.mailvariables;

import de.tum.cit.aet.thesis.core.application.entity.Application;
import de.tum.cit.aet.thesis.core.dto.MailVariableDto;
import de.tum.cit.aet.thesis.core.user.entity.User;

import java.util.List;

/**
 * One application in the application digest. Only the student's name, the thesis topic and the link: the digest
 * never contains the other personal details or attachments, whatever the research group's email content setting.
 *
 * @param studentName the applying student's name
 * @param thesisTitle the topic's title, or the suggested thesis title for an application without a topic
 * @param applicationUrl the link to the application
 */
public record MailApplicationDigestEntry(
		String studentName,
		String thesisTitle,
		String applicationUrl
) {
	/**
	 * Bound to the template variable {@code app} for the whole digest, so that a list variable placed outside the
	 * {@code th:each} loop renders empty instead of failing every digest of the research group. Inside the loop, the
	 * loop variable takes precedence.
	 */
	public static final MailApplicationDigestEntry OUTSIDE_THE_LIST = new MailApplicationDigestEntry("", "", "");

	/**
	 * Builds the digest entry of an application.
	 *
	 * @param application the application, with its topic loaded
	 * @param clientHost the client host the link points to
	 * @return the digest entry
	 */
	public static MailApplicationDigestEntry fromApplication(Application application, String clientHost) {
		return new MailApplicationDigestEntry(
				studentName(application.getUser()),
				thesisTitle(application),
				clientHost + "/applications/" + application.getId()
		);
	}

	/**
	 * Returns the variables of the application digest template.
	 *
	 * @return the digest variable descriptors
	 */
	public static List<MailVariableDto> templateVariables() {
		return List.of(
				new MailVariableDto("Application Count", "[[${applicationCount}]]", "3", "Application Digest"),
				new MailVariableDto("Review Applications URL", "[[${applicationsUrl}]]",
						"https://thesis-management.com/applications", "Application Digest"),
				new MailVariableDto("Student Name (in the list)", "[[${app.studentName}]]", "Max Mustermann",
						"Application Digest"),
				new MailVariableDto("Thesis Title (in the list)", "[[${app.thesisTitle}]]",
						"Automated Feedback for Programming Exercises", "Application Digest"),
				new MailVariableDto("Application URL (in the list)", "[[${app.applicationUrl}]]",
						"https://thesis-management.com/applications/3fa85f64-5717-4562-b3fc-2c963f66afa6", "Application Digest")
		);
	}

	private static String studentName(User user) {
		if (user == null) {
			return "";
		}
		String firstName = user.getFirstName() == null ? "" : user.getFirstName();
		String lastName = user.getLastName() == null ? "" : user.getLastName();
		return (firstName + " " + lastName).trim();
	}

	private static String thesisTitle(Application application) {
		if (application.getTopic() != null && application.getTopic().getTitle() != null
				&& !application.getTopic().getTitle().isBlank()) {
			return application.getTopic().getTitle();
		}
		return application.getThesisTitle() == null ? "" : application.getThesisTitle();
	}
}
