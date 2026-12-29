package de.tum.cit.aet.thesis.feedback.llm;

import org.springframework.boot.context.properties.ConfigurationProperties;
import org.springframework.boot.context.properties.bind.DefaultValue;

import java.time.Duration;
import java.util.Map;

/**
 * The OpenAI-compatible endpoint the AI features call. The names are those of Spring AI's own OpenAI
 * module, which this application used before, so existing configurations stay valid.
 *
 * @param baseUrl the address of the API, to which {@code /chat/completions} is appended
 * @param apiKey  the key sent as bearer token; no {@code Authorization} header is sent if it is blank
 * @param timeout how long one request may take; a full thesis review needs minutes
 * @param chat    the options sent with every request
 */
@ConfigurationProperties(prefix = "spring.ai.openai")
public record OpenAiProperties(String baseUrl, String apiKey, @DefaultValue("10m") Duration timeout,
		@DefaultValue Chat chat) {

	/**
	 * The options sent with every request. Unset options are left out, so the endpoint's defaults apply.
	 *
	 * @param model       the name of the model
	 * @param temperature the sampling temperature
	 * @param seed        the sampling seed
	 * @param extraBody   additional fields of the request body, sent as they are
	 */
	public record Chat(String model, Double temperature, Integer seed, Map<String, Object> extraBody) {
		/** Replaces missing additional fields with none. */
		public Chat {
			extraBody = extraBody == null ? Map.of() : Map.copyOf(extraBody);
		}
	}

	@Override
	public String toString() {
		// The key must not end up in a log
		return "OpenAiProperties[baseUrl=" + baseUrl + ", timeout=" + timeout + ", chat=" + chat + "]";
	}
}
