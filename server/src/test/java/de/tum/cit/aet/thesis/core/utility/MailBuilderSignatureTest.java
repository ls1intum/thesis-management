package de.tum.cit.aet.thesis.core.utility;

import static org.assertj.core.api.Assertions.assertThat;

import de.tum.cit.aet.thesis.core.mailvariables.MailVariablesBuilder;
import org.junit.jupiter.api.Test;
import org.thymeleaf.context.Context;
import org.thymeleaf.spring6.SpringTemplateEngine;
import org.thymeleaf.templatemode.TemplateMode;
import org.thymeleaf.templateresolver.StringTemplateResolver;

class MailBuilderSignatureTest {

	private static final String TEMPLATE = "<p>Hello</p>\n<p>[(${emailSignature})]</p>";

	/** The same setup as the application: Spring's engine with ThymeleafConfig's string resolver in HTML mode. */
	private static String render(String template, String signatureHtml) {
		StringTemplateResolver resolver = new StringTemplateResolver();
		resolver.setTemplateMode(TemplateMode.HTML);
		SpringTemplateEngine engine = new SpringTemplateEngine();
		engine.setTemplateResolver(resolver);

		Context context = new Context();
		context.setVariable("emailSignature", signatureHtml);
		return engine.process(template, context);
	}

	@Test
	void placeholder_RendersTheDefaultSignature() {
		assertThat(render(TEMPLATE, MailBuilder.DEFAULT_SIGNATURE_HTML))
				.isEqualTo("<p>Hello</p>\n<p>Regards,<br/>The Thesis Management Team.</p>");
	}

	@Test
	void customSignature_IsEscapedAndKeepsItsLineBreaks() {
		String signatureHtml = MailBuilder.signatureToHtml("  Best,\r\nJane <script>alert(1)</script> & Co\nChair \"X\"  ");

		assertThat(signatureHtml).isEqualTo(
				"Best,<br/>Jane &lt;script&gt;alert(1)&lt;/script&gt; &amp; Co<br/>Chair &quot;X&quot;");
		assertThat(render(TEMPLATE, signatureHtml)).doesNotContain("<script>");
	}

	@Test
	void templateEditor_KnowsTheSignaturePlaceholder() {
		// The editor turns only listed variables into chips; an unlisted placeholder is lost when a
		// template is edited and saved.
		assertThat(new MailVariablesBuilder().getMailVariables("APPLICATION_REJECTED"))
				.anyMatch(variable -> variable.templateVariable().equals("[(${emailSignature})]"));
	}
}
