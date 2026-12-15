package de.tum.cit.aet.thesis.core.group.migration;

import static org.assertj.core.api.Assertions.assertThat;

import de.tum.cit.aet.thesis.core.utility.TemplateValidator;
import de.tum.cit.aet.thesis.mock.TestContainerImages;
import liquibase.Liquibase;
import liquibase.database.DatabaseFactory;
import liquibase.database.jvm.JdbcConnection;
import liquibase.resource.ClassLoaderResourceAccessor;
import org.junit.jupiter.api.Test;
import org.testcontainers.junit.jupiter.Container;
import org.testcontainers.junit.jupiter.Testcontainers;
import org.testcontainers.postgresql.PostgreSQLContainer;
import org.thymeleaf.context.Context;
import org.thymeleaf.spring6.SpringTemplateEngine;
import org.thymeleaf.templatemode.TemplateMode;
import org.thymeleaf.templateresolver.StringTemplateResolver;

import java.sql.Connection;
import java.sql.DriverManager;
import java.sql.SQLException;
import java.util.Map;
import java.util.UUID;

/**
 * The final grade email always showed a "Feedback" heading, even when there was no feedback;
 * migration 56 shows the feedback paragraph only when there is feedback.
 */
@Testcontainers
class FinalGradeFeedbackTemplateMigrationTest {

	private static final String CHANGESET_ID = "56_hide_empty_final_grade_feedback";
	private static final String TEMPLATE_CASE = "THESIS_FINAL_GRADE";
	private static final String CONDITION = "<p th:if=\"${thesis.finalFeedback != ''}\">";

	@Container
	final PostgreSQLContainer postgres = new PostgreSQLContainer(TestContainerImages.POSTGRES);

	@Test
	void migration_ShowsTheFeedbackParagraphOnlyWithFeedback() throws Exception {
		try (var connection = DriverManager.getConnection(postgres.getJdbcUrl(), postgres.getUsername(), postgres.getPassword())) {
			var database = DatabaseFactory.getInstance().findCorrectDatabaseImplementation(new JdbcConnection(connection));
			try (var liquibase = new Liquibase("db/changelog/db.changelog-master.xml", new ClassLoaderResourceAccessor(), database)) {
				int before = 0;
				for (var changeSet : liquibase.getDatabaseChangeLog().getChangeSets()) {
					if (changeSet.getId().equals(CHANGESET_ID)) {
						break;
					}
					before++;
				}
				liquibase.update(before, "prod");

				String seeded = bodyOf(connection, "en");
				assertThat(seeded).contains("<strong>Feedback</strong>").doesNotContain("th:if");
				// A copy saved through the template editor, which inlines the feedback expression.
				insertTemplate(connection, "de", "<p>Hallo [[${recipient.firstName}]],</p>"
						+ "<p><strong>Feedback</strong><br>[(${thesis.finalFeedback})]</p><p>[(${emailSignature})]</p>");
				connection.commit();

				liquibase.update("prod");
				// A second startup must be a no-op.
				liquibase.update("prod");

				String body = bodyOf(connection, "en");
				assertThat(body).isEqualTo(seeded.replace("<p>\n<strong>Feedback</strong>", CONDITION + "\n<strong>Feedback</strong>"));
				TemplateValidator.validateTemplateContent(body);
				assertThat(bodyOf(connection, "de")).isEqualTo("<p>Hallo [[${recipient.firstName}]],</p>"
						+ CONDITION + "<strong>Feedback</strong><br>[(${thesis.finalFeedback})]</p><p>[(${emailSignature})]</p>");

				assertThat(render(body, ""))
						.contains("Dear Jane,", "<strong>Final Grade</strong>: 1.3", "Regards")
						.doesNotContain("Feedback");
				assertThat(render(body, "<p>Very <strong>good</strong> work</p>"))
						.contains("<strong>Final Grade</strong>: 1.3", "<strong>Feedback</strong>",
								"<p>Very <strong>good</strong> work</p>");
				assertThat(render(bodyOf(connection, "de"), "")).doesNotContain("Feedback");
			}
		}
	}

	/** Rendered like MailBuilder does: Spring's engine, HTML mode, recipient set per addressee. */
	private static String render(String template, String finalFeedback) {
		StringTemplateResolver resolver = new StringTemplateResolver();
		resolver.setTemplateMode(TemplateMode.HTML);
		SpringTemplateEngine engine = new SpringTemplateEngine();
		engine.setTemplateResolver(resolver);
		Context context = new Context();
		context.setVariable("recipient", Map.of("firstName", "Jane"));
		context.setVariable("thesis", Map.of("title", "My Thesis", "examiners", "Maria Musterfrau",
				"supervisors", "Alex Example", "finalGrade", "1.3", "finalFeedback", finalFeedback));
		context.setVariable("thesisUrl", "https://thesis.example/theses/1");
		context.setVariable("emailSignature", "Regards");
		return engine.process(template, context);
	}

	private static void insertTemplate(Connection connection, String language, String bodyHtml) throws SQLException {
		try (var statement = connection.prepareStatement("INSERT INTO email_templates "
				+ "(email_template_id, template_case, subject, body_html, language) VALUES (?, ?, 'Subject', ?, ?)")) {
			statement.setObject(1, UUID.randomUUID());
			statement.setString(2, TEMPLATE_CASE);
			statement.setString(3, bodyHtml);
			statement.setString(4, language);
			statement.executeUpdate();
		}
	}

	private static String bodyOf(Connection connection, String language) throws SQLException {
		try (var statement = connection.prepareStatement(
				"SELECT body_html FROM email_templates WHERE template_case = ? AND language = ?")) {
			statement.setString(1, TEMPLATE_CASE);
			statement.setString(2, language);
			try (var result = statement.executeQuery()) {
				assertThat(result.next()).as("template in %s exists", language).isTrue();
				return result.getString(1);
			}
		}
	}
}
