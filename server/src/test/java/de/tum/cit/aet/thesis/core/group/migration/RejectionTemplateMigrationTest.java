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
import java.util.TreeMap;
import java.util.UUID;

/** Migration 64 rewrites the default texts of the rejection emails, but not those that somebody edited. */
@Testcontainers
class RejectionTemplateMigrationTest {

	private static final String CHANGESET_ID = "64_clearer_rejection_emails";
	private static final String REQUIREMENTS = "APPLICATION_REJECTED_STUDENT_REQUIREMENTS";

	@Container
	final PostgreSQLContainer postgres = new PostgreSQLContainer(TestContainerImages.POSTGRES);

	@Test
	void migration_RewritesOnlyUnchangedTexts() throws Exception {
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
				String original = bodies(connection, "en").get(REQUIREMENTS);
				insertTemplate(connection, "de", original.replace("\n", "\r\n "));
				insertTemplate(connection, "fr", original.replace("Unfortunately", "Sadly"));
				connection.commit();

				liquibase.update("prod");

				Map<String, String> bodies = bodies(connection, "en");
				assertThat(bodies).hasSize(6);
				for (String body : bodies.values()) {
					TemplateValidator.validateTemplateContent(body);
					assertThat(render(body))
							.contains("Dear Jane,", "Thank you for applying to Compilers for the thesis \"Fast parsers\".",
									"Unfortunately, we cannot", "Regards")
							.doesNotContain("carefully reviewed");
				}
				assertThat(bodies.get(REQUIREMENTS)).contains("your other applications to our research group",
						"Your applications to other research groups are not affected");
				assertThat(bodies(connection, "de").get(REQUIREMENTS)).isEqualTo(bodies.get(REQUIREMENTS));
				assertThat(bodies(connection, "fr").get(REQUIREMENTS)).isEqualTo(original.replace("Unfortunately", "Sadly"));
			}
		}
	}

	private static String render(String template) {
		StringTemplateResolver resolver = new StringTemplateResolver();
		resolver.setTemplateMode(TemplateMode.HTML);
		SpringTemplateEngine engine = new SpringTemplateEngine();
		engine.setTemplateResolver(resolver);
		Context context = new Context();
		context.setVariable("recipient", Map.of("firstName", "Jane"));
		context.setVariable("application", Map.of("thesisTitle", "Fast parsers", "researchGroup", "Compilers"));
		context.setVariable("emailSignature", "Regards");
		return engine.process(template, context).replace("&quot;", "\"");
	}

	private static void insertTemplate(Connection connection, String language, String bodyHtml) throws SQLException {
		try (var statement = connection.prepareStatement("INSERT INTO email_templates "
				+ "(email_template_id, template_case, subject, body_html, language) VALUES (?, ?, 'Subject', ?, ?)")) {
			statement.setObject(1, UUID.randomUUID());
			statement.setString(2, REQUIREMENTS);
			statement.setString(3, bodyHtml);
			statement.setString(4, language);
			statement.executeUpdate();
		}
	}

	private static Map<String, String> bodies(Connection connection, String language) throws SQLException {
		Map<String, String> bodies = new TreeMap<>();
		try (var statement = connection.prepareStatement("SELECT template_case, body_html FROM email_templates "
				+ "WHERE template_case LIKE 'APPLICATION_REJECTED%' AND language = ?")) {
			statement.setString(1, language);
			try (var result = statement.executeQuery()) {
				while (result.next()) {
					bodies.put(result.getString(1), result.getString(2));
				}
			}
		}
		return bodies;
	}
}
