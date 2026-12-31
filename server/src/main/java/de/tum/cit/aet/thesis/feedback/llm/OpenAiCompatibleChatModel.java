package de.tum.cit.aet.thesis.feedback.llm;

import de.tum.cit.aet.thesis.core.utility.HttpRequestFactories;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.ai.chat.messages.AssistantMessage;
import org.springframework.ai.chat.messages.Message;
import org.springframework.ai.chat.messages.SystemMessage;
import org.springframework.ai.chat.messages.ToolResponseMessage;
import org.springframework.ai.chat.messages.UserMessage;
import org.springframework.ai.chat.metadata.ChatGenerationMetadata;
import org.springframework.ai.chat.metadata.ChatResponseMetadata;
import org.springframework.ai.chat.metadata.DefaultUsage;
import org.springframework.ai.chat.model.ChatModel;
import org.springframework.ai.chat.model.ChatResponse;
import org.springframework.ai.chat.model.Generation;
import org.springframework.ai.chat.prompt.ChatOptions;
import org.springframework.ai.chat.prompt.Prompt;
import org.springframework.ai.content.Media;
import org.springframework.ai.model.tool.ToolCallingChatOptions;
import org.springframework.ai.tool.ToolCallback;
import org.springframework.http.HttpHeaders;
import org.springframework.http.MediaType;
import org.springframework.util.CollectionUtils;
import org.springframework.util.StringUtils;
import org.springframework.web.client.ResourceAccessException;
import org.springframework.web.client.RestClient;
import org.springframework.web.client.RestClientResponseException;
import tools.jackson.core.JacksonException;
import tools.jackson.databind.PropertyNamingStrategies;
import tools.jackson.databind.json.JsonMapper;

import java.net.URI;
import java.nio.charset.StandardCharsets;
import java.time.Duration;
import java.util.ArrayList;
import java.util.Base64;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.concurrent.ThreadLocalRandom;

/**
 * Calls the Chat Completions API of an OpenAI-compatible endpoint.
 *
 * <p>It replaces the OpenAI module of Spring AI, whose SDK alone made up more than a third of the
 * server's size. Everything above the HTTP request still is Spring AI: {@code ChatClient}, advisors,
 * structured output and the execution of tools. This class only supports what the AI features use, that is
 * text, images, function tools and token usage, without streaming.
 */
public class OpenAiCompatibleChatModel implements ChatModel {
	private static final Logger log = LoggerFactory.getLogger(OpenAiCompatibleChatModel.class);

	private static final String RESPONSE_FORMAT = "response_format";
	private static final int MAX_RETRIES = 3;
	private static final Duration FIRST_RETRY_DELAY = Duration.ofMillis(500);
	private static final Duration MAX_REQUESTED_DELAY = Duration.ofMinutes(1);
	private static final int MAX_ERROR_LENGTH = 500;

	private static final JsonMapper MAPPER = JsonMapper.builder()
			.propertyNamingStrategy(PropertyNamingStrategies.SNAKE_CASE)
			.build();

	private final RestClient client;
	private final URI uri;
	private final OpenAiProperties.Chat defaults;
	private final Duration firstRetryDelay;
	/** Set once the endpoint has answered a request without the schema that it had rejected with it. */
	private volatile boolean schemaUnsupported;

	/**
	 * Creates the chat model.
	 *
	 * @param properties the endpoint and the options sent with every request
	 */
	public OpenAiCompatibleChatModel(OpenAiProperties properties) {
		this(properties, FIRST_RETRY_DELAY);
	}

	OpenAiCompatibleChatModel(OpenAiProperties properties, Duration firstRetryDelay) {
		this.uri = URI.create(StringUtils.trimTrailingCharacter(properties.baseUrl(), '/') + "/chat/completions");
		this.defaults = properties.chat();
		this.firstRetryDelay = firstRetryDelay;
		this.client = RestClient.builder()
				.requestFactory(HttpRequestFactories.withReadTimeout(properties.requestTimeout()))
				.defaultHeaders(headers -> {
					headers.setAccept(List.of(MediaType.APPLICATION_JSON));
					if (StringUtils.hasText(properties.apiKey())) {
						headers.setBearerAuth(properties.apiKey());
					}
				})
				.build();
	}

	@Override
	public ChatOptions getOptions() {
		return ToolCallingChatOptions.builder()
				.model(defaults.model())
				.temperature(defaults.temperature())
				.build();
	}

	@Override
	public ChatResponse call(Prompt prompt) {
		Map<String, Object> body = requestBody(prompt);
		String schema = AnswerSchemaAdvisor.schemaOf(prompt.getOptions());
		if (schema == null || schemaUnsupported || body.containsKey(RESPONSE_FORMAT)) {
			return toChatResponse(send(body));
		}
		return toChatResponse(sendWithSchema(body, schema));
	}

	/** Lets the endpoint enforce the schema and goes on without it if the endpoint does not support that. */
	private Completion sendWithSchema(Map<String, Object> body, String schema) {
		Map<String, Object> bodyWithSchema = new LinkedHashMap<>(body);
		bodyWithSchema.put(RESPONSE_FORMAT, Map.of("type", "json_schema", "json_schema",
				Map.of("name", "answer", "strict", true, "schema", MAPPER.readTree(schema))));
		try {
			return send(bodyWithSchema);
		} catch (RestClientResponseException e) {
			int status = e.getStatusCode().value();
			if (status != 400 && status != 422) {
				throw e;
			}
			// Fails as well if the schema was not the reason, for example because the document is too long
			Completion completion = send(body);
			schemaUnsupported = true;
			log.warn("The AI service does not accept a schema for the answer, so its format is only described in the "
					+ "prompt until the next start. {}", e.getMessage());
			return completion;
		}
	}

	private Map<String, Object> requestBody(Prompt prompt) {
		ChatOptions options = prompt.getOptions();
		Map<String, Object> body = new LinkedHashMap<>();
		body.put("model", options != null && options.getModel() != null ? options.getModel() : defaults.model());
		body.put("messages", prompt.getInstructions().stream().flatMap(message -> toWireMessages(message).stream()).toList());
		putIfSet(body, "temperature",
				options != null && options.getTemperature() != null ? options.getTemperature() : defaults.temperature());
		putIfSet(body, "seed", defaults.seed());
		putIfSet(body, "max_tokens",
				options != null && options.getMaxTokens() != null ? options.getMaxTokens() : defaults.maxTokens());
		putIfSet(body, "top_p", options != null && options.getTopP() != null ? options.getTopP() : defaults.topP());
		if (options instanceof ToolCallingChatOptions toolOptions && !CollectionUtils.isEmpty(toolOptions.getToolCallbacks())) {
			body.put("tools", toolOptions.getToolCallbacks().stream().map(OpenAiCompatibleChatModel::toWireTool).toList());
		}
		body.putAll(defaults.extraBody());
		return body;
	}

	private static void putIfSet(Map<String, Object> target, String key, Object value) {
		if (value != null) {
			target.put(key, value);
		}
	}

	private static List<Map<String, Object>> toWireMessages(Message message) {
		return switch (message) {
			case SystemMessage system -> List.of(Map.of("role", "system", "content", textOf(system)));
			case UserMessage user -> List.of(Map.of("role", "user", "content", contentOf(user)));
			case AssistantMessage assistant -> List.of(toWireAssistantMessage(assistant));
			case ToolResponseMessage tools -> tools.getResponses().stream()
					.map(response -> Map.<String, Object>of("role", "tool", "tool_call_id", response.id(),
							"content", response.responseData()))
					.toList();
			default -> throw new IllegalArgumentException("Unsupported message type: " + message.getMessageType());
		};
	}

	private static String textOf(Message message) {
		return message.getText() == null ? "" : message.getText();
	}

	private static Object contentOf(UserMessage message) {
		if (message.getMedia().isEmpty()) {
			return textOf(message);
		}
		List<Map<String, Object>> parts = new ArrayList<>();
		parts.add(Map.of("type", "text", "text", textOf(message)));
		for (Media media : message.getMedia()) {
			if (!"image".equals(media.getMimeType().getType())) {
				throw new IllegalArgumentException("Unsupported attachment type: " + media.getMimeType());
			}
			String url = media.getData() instanceof byte[] bytes
					? "data:" + media.getMimeType() + ";base64," + Base64.getEncoder().encodeToString(bytes)
					: media.getData().toString();
			parts.add(Map.of("type", "image_url", "image_url", Map.of("url", url)));
		}
		return parts;
	}

	private static Map<String, Object> toWireAssistantMessage(AssistantMessage message) {
		Map<String, Object> wire = new LinkedHashMap<>();
		wire.put("role", "assistant");
		wire.put("content", textOf(message));
		if (message.hasToolCalls()) {
			wire.put("tool_calls", message.getToolCalls().stream()
					.map(call -> new ToolCall(call.id(), "function", new FunctionCall(call.name(), call.arguments())))
					.toList());
		}
		return wire;
	}

	private static Map<String, Object> toWireTool(ToolCallback callback) {
		var definition = callback.getToolDefinition();
		return Map.of("type", "function", "function", Map.of(
				"name", definition.name(),
				"description", definition.description(),
				"parameters", MAPPER.readTree(definition.inputSchema()),
				"strict", false));
	}

	/** Sends the request and repeats it after failures that are likely to be temporary. */
	private Completion send(Map<String, Object> content) {
		byte[] body = MAPPER.writeValueAsBytes(content);
		for (int attempt = 0; ; attempt++) {
			Duration delay;
			try {
				return exchange(body);
			} catch (RestClientResponseException e) {
				if (attempt >= MAX_RETRIES || !isTemporary(e.getStatusCode().value())) {
					throw e;
				}
				delay = retryDelay(attempt, e.getResponseHeaders());
				log.warn("{}; trying again in {} ms", e.getMessage(), delay.toMillis());
			} catch (ResourceAccessException e) {
				// An interrupted request belongs to a review that was given up
				if (attempt >= MAX_RETRIES || Thread.currentThread().isInterrupted()) {
					throw e;
				}
				delay = retryDelay(attempt, null);
				log.warn("The AI service could not be reached ({}); trying again in {} ms", e.getMessage(), delay.toMillis());
			}
			try {
				Thread.sleep(delay);
			} catch (InterruptedException e) {
				Thread.currentThread().interrupt();
				throw new IllegalStateException("Interrupted while waiting to repeat a request to the AI service", e);
			}
		}
	}

	private Completion exchange(byte[] body) {
		byte[] answer = client.post().uri(uri).contentType(MediaType.APPLICATION_JSON).body(body)
				.exchange((request, response) -> {
					byte[] bytes = response.getBody().readAllBytes();
					if (!response.getStatusCode().is2xxSuccessful()) {
						String text = new String(bytes, StandardCharsets.UTF_8);
						throw new RestClientResponseException(
								"The AI service answered with HTTP " + response.getStatusCode().value() + ": "
										+ text.substring(0, Math.min(text.length(), MAX_ERROR_LENGTH)),
								response.getStatusCode(), response.getStatusText(), response.getHeaders(), bytes,
								StandardCharsets.UTF_8);
					}
					return bytes;
				});
		try {
			Completion completion = MAPPER.readValue(answer, Completion.class);
			if (completion == null) {
				throw new IllegalStateException("The AI service sent an empty answer");
			}
			return completion;
		} catch (JacksonException e) {
			throw new IllegalStateException("The AI service sent an answer that is not valid JSON", e);
		}
	}

	private static boolean isTemporary(int status) {
		return status == 408 || status == 409 || status == 429 || status >= 500;
	}

	/** Half a second, doubled with every attempt, unless the endpoint asks for a specific delay of up to a minute. */
	private Duration retryDelay(int attempt, HttpHeaders headers) {
		String requested = headers == null ? null : headers.getFirst(HttpHeaders.RETRY_AFTER);
		if (requested != null && requested.matches("\\d{1,9}")) {
			Duration delay = Duration.ofSeconds(Long.parseLong(requested));
			if (delay.compareTo(MAX_REQUESTED_DELAY) <= 0) {
				return delay;
			}
		}
		// Up to a quarter less, so that the parallel requests of one review do not all return at once
		long millis = firstRetryDelay.toMillis() << attempt;
		return Duration.ofMillis(millis - ThreadLocalRandom.current().nextLong(millis / 4 + 1));
	}

	private static ChatResponse toChatResponse(Completion completion) {
		List<Choice> choices = completion.choices() == null ? List.of() : completion.choices();
		ChatResponseMetadata.Builder metadata = ChatResponseMetadata.builder();
		if (completion.id() != null) {
			metadata.id(completion.id());
		}
		if (completion.model() != null) {
			metadata.model(completion.model());
		}
		TokenUsage usage = completion.usage();
		if (usage != null) {
			metadata.usage(new DefaultUsage(usage.promptTokens(), usage.completionTokens(), usage.totalTokens()));
		}
		return new ChatResponse(choices.stream().map(OpenAiCompatibleChatModel::toGeneration).toList(), metadata.build());
	}

	private static Generation toGeneration(Choice choice) {
		AnswerMessage answer = choice.message();
		List<ToolCall> toolCalls = answer == null || answer.toolCalls() == null ? List.of() : answer.toolCalls();
		AssistantMessage message = AssistantMessage.builder()
				.content(answer == null || answer.content() == null ? "" : answer.content())
				.toolCalls(toolCalls.stream()
						.map(call -> new AssistantMessage.ToolCall(call.id(), "function", call.function().name(),
								call.function().arguments() == null ? "" : call.function().arguments()))
						.toList())
				.build();
		String finishReason = choice.finishReason() == null ? "" : choice.finishReason().toUpperCase(Locale.ROOT);
		return new Generation(message, ChatGenerationMetadata.builder().finishReason(finishReason).build());
	}

	private record Completion(String id, String model, List<Choice> choices, TokenUsage usage) { }

	private record Choice(AnswerMessage message, String finishReason) { }

	private record AnswerMessage(String content, List<ToolCall> toolCalls) { }

	private record ToolCall(String id, String type, FunctionCall function) { }

	private record FunctionCall(String name, String arguments) { }

	private record TokenUsage(Integer promptTokens, Integer completionTokens, Integer totalTokens) { }
}
