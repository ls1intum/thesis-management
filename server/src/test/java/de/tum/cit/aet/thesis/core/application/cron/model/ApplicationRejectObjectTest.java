package de.tum.cit.aet.thesis.core.application.cron.model;

import static org.assertj.core.api.Assertions.assertThat;

import de.tum.cit.aet.thesis.core.utility.DataFormatter;
import de.tum.cit.aet.thesis.core.utility.TemplateValidator;
import org.junit.jupiter.api.Test;
import org.thymeleaf.context.Context;
import org.thymeleaf.spring6.SpringTemplateEngine;
import org.thymeleaf.templatemode.TemplateMode;
import org.thymeleaf.templateresolver.StringTemplateResolver;

import java.time.Instant;
import java.util.List;
import java.util.UUID;

class ApplicationRejectObjectTest {

	/** The list from the default automatic rejection reminder, as migration 54 leaves it. */
	private static final String TEMPLATE = "<ul th:if=\"${!#lists.isEmpty(applications)}\">"
			+ "<li th:each=\"app : ${applications}\"><strong th:text=\"${app.name}\">Applicant Name</strong>"
			+ " – will be rejected on <span th:text=\"${app.formattedRejectionDate}\">yyyy-MM-dd</span></li></ul>";

	@Test
	void reminderTemplate_RendersTheFormattedRejectionDate() {
		StringTemplateResolver resolver = new StringTemplateResolver();
		resolver.setTemplateMode(TemplateMode.HTML);
		SpringTemplateEngine engine = new SpringTemplateEngine();
		engine.setTemplateResolver(resolver);
		Instant rejectionDate = Instant.parse("2027-03-15T10:00:00Z");
		Context context = new Context();
		context.setVariable("applications",
				List.of(new ApplicationRejectObject("Jane Doe", "Topic", rejectionDate, UUID.randomUUID())));

		assertThat(engine.process(TEMPLATE, context))
				.contains("<strong>Jane Doe</strong>")
				.contains("<span>" + DataFormatter.formatDate(rejectionDate) + "</span>");
	}

	@Test
	void reminderTemplate_PassesTheTemplateValidator() {
		// ${#temporals.format(...)} did not, so the template could not be saved in the editor.
		TemplateValidator.validateTemplateContent(TEMPLATE);
	}
}
