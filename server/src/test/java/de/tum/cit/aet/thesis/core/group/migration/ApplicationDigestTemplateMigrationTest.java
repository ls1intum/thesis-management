package de.tum.cit.aet.thesis.core.group.migration;

import static org.assertj.core.api.Assertions.assertThat;

import de.tum.cit.aet.thesis.core.application.mailvariables.MailApplicationDigestEntry;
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

/** Migration 59 seeds the default application digest template; it must be valid, editable and render the list. */
@Testcontainers
class ApplicationDigestTemplateMigrationTest {

	@Container
	final PostgreSQLContainer postgres = new PostgreSQLContainer(TestContainerImages.POSTGRES);

	@Test
	void migration_SeedsAValidDigestTemplate() throws Exception {
		try (var connection = DriverManager.getConnection(postgres.getJdbcUrl(), postgres.getUsername(), postgres.getPassword())) {
			var database = DatabaseFactory.getInstance().findCorrectDatabaseImplementation(new JdbcConnection(connection));
			try (var liquibase = new Liquibase("db/changelog/db.changelog-master.xml", new ClassLoaderResourceAccessor(), database)) {
				liquibase.update("prod");

				String subject = query(connection, "SELECT subject FROM email_templates "
						+ "WHERE template_case = 'APPLICATION_DIGEST' AND research_group_id IS NULL AND language = 'en'");
				String body = query(connection, "SELECT body_html FROM email_templates "
						+ "WHERE template_case = 'APPLICATION_DIGEST' AND research_group_id IS NULL AND language = 'en'");

				assertThat(subject).isEqualTo("Thesis Application Digest");
				TemplateValidator.validateTemplateContent(subject);
				TemplateValidator.validateTemplateContent(body);
				assertThat(body).contains("th:each=\"app : ${applications}\"").endsWith("<p>[(${emailSignature})]</p>");

				String rendered = render(body, List.of(
						new MailApplicationDigestEntry("Ada Lovelace", "Analytical Engines",
								"https://thesis.example.org/applications/1"),
						new MailApplicationDigestEntry("Alan <b>Turing</b>", "",
								"https://thesis.example.org/applications/2")));
				assertThat(rendered)
						.contains("Dear Jane,", "<strong>2</strong>",
								"<strong>Ada Lovelace</strong><span> applied for \"Analytical Engines\"</span>: "
										+ "<a target=\"_blank\" rel=\"noopener noreferrer nofollow\" "
										+ "href=\"https://thesis.example.org/applications/1\">https://thesis.example.org/applications/1</a>",
								// Student names are escaped, and an empty title leaves out "applied for".
								"<strong>Alan &lt;b&gt;Turing&lt;/b&gt;</strong>: <a",
								"href=\"https://thesis.example.org/applications\"", "Regards")
						.doesNotContain("th:", "${", "applied for \"\"", "<span></span>");

				// The column defaults keep the digest off for existing research groups.
				assertThat(query(connection, "SELECT column_default FROM information_schema.columns "
						+ "WHERE table_name = 'research_group_settings' AND column_name = 'application_digest_enabled'"))
						.isEqualTo("false");
			}
		}
	}

	/** Rendered like MailBuilder does: Spring's engine, HTML mode, recipient set per addressee. */
	private static String render(String template, List<MailApplicationDigestEntry> applications) {
		StringTemplateResolver resolver = new StringTemplateResolver();
		resolver.setTemplateMode(TemplateMode.HTML);
		SpringTemplateEngine engine = new SpringTemplateEngine();
		engine.setTemplateResolver(resolver);
		Context context = new Context();
		context.setVariable("recipient", Map.of("firstName", "Jane"));
		context.setVariable("applications", applications);
		context.setVariable("applicationCount", String.valueOf(applications.size()));
		context.setVariable("applicationsUrl", "https://thesis.example.org/applications");
		context.setVariable("emailSignature", "Regards");
		return engine.process(template, context);
	}

	private static String query(Connection connection, String sql) throws SQLException {
		try (var statement = connection.createStatement(); var result = statement.executeQuery(sql)) {
			assertThat(result.next()).as("row for %s", sql).isTrue();
			return result.getString(1);
		}
	}
}
