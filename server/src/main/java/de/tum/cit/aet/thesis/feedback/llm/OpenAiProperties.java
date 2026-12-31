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
 * @param timeout how long one request may take, unless {@code chat} has its own limit; a full thesis review needs minutes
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
	 * @param topP        the share of the most probable tokens to sample from
	 * @param maxTokens   the maximum number of tokens in an answer
	 * @param seed        the sampling seed
	 * @param timeout     how long one request may take; takes precedence over the general timeout
	 * @param extraBody   additional fields of the request body, sent as they are, for example for options not listed here
	 * @param enforceAnswerFormat whether to send the JSON schema of the expected answer, so that the endpoint only
	 *                    lets the model write answers that match it
	 */
	public record Chat(String model, Double temperature, Double topP, Integer maxTokens, Integer seed, Duration timeout,
			Map<String, Object> extraBody, @DefaultValue("true") boolean enforceAnswerFormat) {
		/** Replaces missing additional fields with none. */
		public Chat {
			extraBody = extraBody == null ? Map.of() : Map.copyOf(extraBody);
		}
	}

	/**
	 * Returns the time limit that applies to a request.
	 *
	 * @return the limit of the chat options if there is one, otherwise the general one
	 */
	public Duration requestTimeout() {
		return chat.timeout() != null ? chat.timeout() : timeout;
	}

	@Override
	public String toString() {
		// The key must not end up in a log
		return "OpenAiProperties[baseUrl=" + baseUrl + ", timeout=" + timeout + ", chat=" + chat + "]";
	}
}
