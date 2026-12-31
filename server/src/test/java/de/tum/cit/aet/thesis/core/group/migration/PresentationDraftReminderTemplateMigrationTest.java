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

import java.sql.DriverManager;
import java.util.Map;

/** Migration 61 seeds the default template of the presentation draft reminder; it must be valid and render. */
@Testcontainers
class PresentationDraftReminderTemplateMigrationTest {

	@Container
	final PostgreSQLContainer postgres = new PostgreSQLContainer(TestContainerImages.POSTGRES);

	@Test
	void migration_SeedsAValidReminderTemplate() throws Exception {
		try (var connection = DriverManager.getConnection(postgres.getJdbcUrl(), postgres.getUsername(), postgres.getPassword())) {
			var database = DatabaseFactory.getInstance().findCorrectDatabaseImplementation(new JdbcConnection(connection));
			try (var liquibase = new Liquibase("db/changelog/db.changelog-master.xml", new ClassLoaderResourceAccessor(), database)) {
				liquibase.update("prod");

				try (var statement = connection.createStatement();
						var result = statement.executeQuery("SELECT subject, body_html FROM email_templates "
								+ "WHERE template_case = 'THESIS_PRESENTATION_DRAFT_REMINDER' AND research_group_id IS NULL AND language = 'en'")) {
					assertThat(result.next()).isTrue();
					String body = result.getString("body_html");
					TemplateValidator.validateTemplateContent(result.getString("subject"));
					TemplateValidator.validateTemplateContent(body);

					assertThat(render(body))
							.contains("Dear Jane,", "Ada Lovelace", "\"Analytical Engines\"", "2027-01-11 10:00 (CET)", "Room 101",
									"href=\"https://thesis.example.org/theses/1?phase=presentation\"", "Regards")
							.doesNotContain("th:", "${");
				}
			}
		}
	}

	/** Rendered like MailBuilder does: Spring's engine, HTML mode. */
	private static String render(String template) {
		StringTemplateResolver resolver = new StringTemplateResolver();
		resolver.setTemplateMode(TemplateMode.HTML);
		SpringTemplateEngine engine = new SpringTemplateEngine();
		engine.setTemplateResolver(resolver);
		Context context = new Context();
		context.setVariable("recipient", Map.of("firstName", "Jane"));
		context.setVariable("thesis", Map.of("students", "Ada Lovelace", "title", "Analytical Engines"));
		context.setVariable("presentation", Map.of("type", "Final", "scheduledAt", "2027-01-11 10:00 (CET)",
				"location", "Room 101", "streamUrl", "Not available"));
		context.setVariable("schedulePresentationUrl", "https://thesis.example.org/theses/1?phase=presentation");
		context.setVariable("emailSignature", "Regards");
		return engine.process(template, context);
	}
}
