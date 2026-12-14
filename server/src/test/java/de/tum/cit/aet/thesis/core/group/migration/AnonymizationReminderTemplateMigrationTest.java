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
import java.util.List;
import java.util.Map;
import java.util.UUID;

/**
 * The thesis anonymization reminder was seeded with {{…}} placeholders that Thymeleaf does not
 * process, so the email showed them literally; migration 55 rewrites them as Thymeleaf.
 */
@Testcontainers
class AnonymizationReminderTemplateMigrationTest {

	private static final String CHANGESET_ID = "55_fix_anonymization_reminder_template";
	private static final String TEMPLATE_CASE = "THESIS_ANONYMIZATION_REMINDER";
	private static final String EACH = "<li th:each=\"thesisTitle : ${theses}\" th:text=\"${thesisTitle}\">Thesis title</li>";

	@Container
	final PostgreSQLContainer postgres = new PostgreSQLContainer(TestContainerImages.POSTGRES);

	@Test
	void migration_RewritesThePlaceholdersAsThymeleaf() throws Exception {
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

				assertThat(bodyOf(connection, "en")).contains("{{recipient}}", "{{#each theses}}");
				// A copy saved through the old editor, which wrapped the {{#each}} lines in list items.
				insertTemplate(connection, "de", "<p>Hallo {{recipient}},</p><ul><li><p>{{#each theses}}</p></li>"
						+ "<li><p>{{this}}</p></li><li><p> {{/each}}</p></li></ul><p>{{anonymizationDate}}</p>");
				connection.commit();

				liquibase.update("prod");
				// A second startup must be a no-op.
				liquibase.update("prod");

				String body = bodyOf(connection, "en");
				assertThat(body).doesNotContain("{{").contains("Dear [[${recipient.firstName}]],", EACH);
				TemplateValidator.validateTemplateContent(body);
				assertThat(bodyOf(connection, "de"))
						.isEqualTo("<p>Hallo [[${recipient.firstName}]],</p><ul>" + EACH + "</ul><p>[[${anonymizationDate}]]</p>");

				assertThat(render(body))
						.contains("Dear Jane,", "<strong>Applied Software Engineering</strong>", "<strong>2027-01-31</strong>",
								"<li>First Thesis</li>", "<li>Second Thesis</li>")
						.doesNotContain("{{", "Thesis title");
			}
		}
	}

	/** Rendered like MailBuilder does: Spring's engine, HTML mode, recipient set per addressee. */
	private static String render(String template) {
		StringTemplateResolver resolver = new StringTemplateResolver();
		resolver.setTemplateMode(TemplateMode.HTML);
		SpringTemplateEngine engine = new SpringTemplateEngine();
		engine.setTemplateResolver(resolver);
		Context context = new Context();
		context.setVariable("recipient", Map.of("firstName", "Jane"));
		context.setVariable("researchGroupName", "Applied Software Engineering");
		context.setVariable("anonymizationDate", "2027-01-31");
		context.setVariable("theses", List.of("First Thesis", "Second Thesis"));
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
