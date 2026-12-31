package de.tum.cit.aet.thesis.feedback.llm;

import static com.github.tomakehurst.wiremock.client.WireMock.aResponse;
import static com.github.tomakehurst.wiremock.client.WireMock.absent;
import static com.github.tomakehurst.wiremock.client.WireMock.containing;
import static com.github.tomakehurst.wiremock.client.WireMock.equalTo;
import static com.github.tomakehurst.wiremock.client.WireMock.equalToJson;
import static com.github.tomakehurst.wiremock.client.WireMock.matchingJsonPath;
import static com.github.tomakehurst.wiremock.client.WireMock.notMatching;
import static com.github.tomakehurst.wiremock.client.WireMock.okJson;
import static com.github.tomakehurst.wiremock.client.WireMock.post;
import static com.github.tomakehurst.wiremock.client.WireMock.postRequestedFor;
import static com.github.tomakehurst.wiremock.client.WireMock.urlEqualTo;
import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import com.github.tomakehurst.wiremock.WireMockServer;
import com.github.tomakehurst.wiremock.core.WireMockConfiguration;
import com.github.tomakehurst.wiremock.http.Fault;
import de.tum.cit.aet.thesis.feedback.config.LenientOutputConverter;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.ValueSource;
import org.springframework.ai.chat.client.ChatClient;
import org.springframework.ai.chat.model.ChatResponse;
import org.springframework.ai.chat.prompt.ChatOptions;
import org.springframework.ai.content.Media;
import org.springframework.ai.model.chat.client.autoconfigure.ChatClientAutoConfiguration;
import org.springframework.ai.model.tool.autoconfigure.ToolCallingAutoConfiguration;
import org.springframework.ai.tool.function.FunctionToolCallback;
import org.springframework.boot.autoconfigure.AutoConfigurations;
import org.springframework.boot.test.context.runner.ApplicationContextRunner;
import org.springframework.core.io.ByteArrayResource;
import org.springframework.util.MimeTypeUtils;
import org.springframework.web.client.ResourceAccessException;
import org.springframework.web.client.RestClientResponseException;

import java.time.Duration;
import java.util.Map;

/** Pins the requests, which are the same as those of Spring AI's OpenAI module that this class replaced. */
class OpenAiCompatibleChatModelTest {
	private static final String PATH = "/api/chat/completions";
	private static final String ANSWER = """
			{"id": "c1", "object": "chat.completion", "created": 1, "model": "m", "choices": [{"index": 0,
			"finish_reason": "stop", "message": {"role": "assistant", "content": "Hello", "reasoning_content": "Hm"}}],
			"usage": {"prompt_tokens": 3, "completion_tokens": 2, "total_tokens": 5}}""";
	private static final String TOOL_CALL = """
			{"id": "c0", "model": "m", "choices": [{"index": 0, "finish_reason": "tool_calls", "message": {
			"role": "assistant", "content": null, "tool_calls": [{"id": "t1", "type": "function",
			"function": {"name": "page", "arguments": "{\\"number\\":1}"}}]}}],
			"usage": {"prompt_tokens": 30, "completion_tokens": 20, "total_tokens": 50}}""";

	private WireMockServer server;

	private record PageRequest(Integer number) { }

	private record Greeting(String text) { }

	@BeforeEach
	void startServer() {
		server = new WireMockServer(WireMockConfiguration.options().dynamicPort());
		server.start();
	}

	@AfterEach
	void stopServer() {
		server.stop();
	}

	private ChatClient client(String basePath, Duration timeout) {
		OpenAiProperties properties = new OpenAiProperties(server.baseUrl() + basePath, "secret", timeout,
				new OpenAiProperties.Chat("google/gemma", 1.0, null, null, null, null, null, true));
		return ChatClient.create(new OpenAiCompatibleChatModel(properties, Duration.ofMillis(4)));
	}

	private ChatClient client() {
		return client("/api", Duration.ofSeconds(10));
	}

	private void answerWith(int status) {
		server.stubFor(post(PATH).willReturn(aResponse().withStatus(status).withBody("{\"error\": {\"message\": \"no\"}}")));
	}

	@Test
	void sendsTextAndReadsTheAnswerWithItsUsage() {
		server.stubFor(post(PATH).willReturn(okJson(ANSWER)));

		ChatResponse response = client().prompt().system("Be brief").user("Grüße \"x\"\nä").call().chatResponse();

		assertThat(response.getResult().getOutput().getText()).isEqualTo("Hello");
		assertThat(response.getResult().getMetadata().getFinishReason()).isEqualTo("STOP");
		assertThat(response.getMetadata().getModel()).isEqualTo("m");
		assertThat(response.getMetadata().getUsage().getPromptTokens()).isEqualTo(3);
		assertThat(response.getMetadata().getUsage().getCompletionTokens()).isEqualTo(2);
		server.verify(postRequestedFor(urlEqualTo(PATH))
				.withHeader("Authorization", equalTo("Bearer secret"))
				.withHeader("Content-Type", equalTo("application/json"))
				.withHeader("Upgrade", absent())
				.withRequestBody(equalToJson("""
						{"model": "google/gemma", "temperature": 1.0, "messages": [{"role": "system", "content": "Be brief"},
						{"role": "user", "content": "Grüße \\"x\\"\\nä"}]}""")));
	}

	@Test
	void acceptsABaseUrlWithATrailingSlash() {
		server.stubFor(post(PATH).willReturn(okJson(ANSWER)));

		assertThat(client("/api/", Duration.ofSeconds(10)).prompt().user("x").call().content()).isEqualTo("Hello");
	}

	@Test
	void sendsImagesAsDataUrls() {
		server.stubFor(post(PATH).willReturn(okJson(ANSWER)));
		Media image = Media.builder().mimeType(MimeTypeUtils.IMAGE_PNG).data(new ByteArrayResource(new byte[]{1, 2, 3})).build();

		client().prompt().user(user -> user.text("Look").media(image)).call().content();

		server.verify(postRequestedFor(urlEqualTo(PATH)).withRequestBody(equalToJson("""
				{"model": "google/gemma", "temperature": 1.0, "messages": [{"role": "user", "content": [
				{"type": "text", "text": "Look"},
				{"type": "image_url", "image_url": {"url": "data:image/png;base64,AQID"}}]}]}""")));
	}

	@Test
	void offersToolsAndReturnsTheirResults() {
		server.stubFor(post(PATH).inScenario("tools").whenScenarioStateIs("Started").willReturn(okJson(TOOL_CALL)).willSetStateTo("called"));
		server.stubFor(post(PATH).inScenario("tools").whenScenarioStateIs("called").willReturn(okJson(ANSWER)));

		ChatResponse response = client().prompt().user("Use it")
				.tools(FunctionToolCallback.builder("page", (PageRequest request) -> Map.of("text", "Page " + request.number()))
						.description("Reads a page").inputType(PageRequest.class).build())
				.call().chatResponse();

		assertThat(response.getResult().getOutput().getText()).isEqualTo("Hello");
		server.verify(1, postRequestedFor(urlEqualTo(PATH)).withRequestBody(equalToJson("""
				{"model": "google/gemma", "temperature": 1.0, "messages": [{"role": "user", "content": "Use it"}],
				"tools": [{"type": "function", "function": {"name": "page", "description": "Reads a page", "strict": false,
				"parameters": {"$schema": "https://json-schema.org/draft/2020-12/schema", "type": "object",
				"properties": {"number": {"type": "integer", "format": "int32"}}, "required": ["number"],
				"additionalProperties": false}}}]}""")));
		server.verify(1, postRequestedFor(urlEqualTo(PATH)).withRequestBody(equalToJson("""
				{"messages": [{"role": "user", "content": "Use it"},
				{"role": "assistant", "content": "", "tool_calls": [{"id": "t1", "type": "function",
				"function": {"name": "page", "arguments": "{\\"number\\":1}"}}]},
				{"role": "tool", "tool_call_id": "t1", "content": "{\\"text\\":\\"Page 1\\"}"}]}""", true, true)));
	}

	@ParameterizedTest
	@ValueSource(ints = {408, 409, 429, 500, 503})
	void repeatsRequestsThatFailedTemporarily(int status) {
		answerWith(status);

		assertThatThrownBy(() -> client().prompt().user("x").call().content())
				.isInstanceOf(RestClientResponseException.class).hasMessageContaining(String.valueOf(status));

		server.verify(4, postRequestedFor(urlEqualTo(PATH)));
	}

	@ParameterizedTest
	@ValueSource(ints = {400, 401, 404})
	void doesNotRepeatRequestsThatWereRejected(int status) {
		answerWith(status);

		assertThatThrownBy(() -> client().prompt().user("x").call().content())
				.isInstanceOf(RestClientResponseException.class).hasMessageContaining("no");

		server.verify(1, postRequestedFor(urlEqualTo(PATH)));
	}

	@Test
	void succeedsAfterATemporaryFailure() {
		server.stubFor(post(PATH).inScenario("retry").whenScenarioStateIs("Started")
				.willReturn(aResponse().withFault(Fault.CONNECTION_RESET_BY_PEER)).willSetStateTo("limited"));
		server.stubFor(post(PATH).inScenario("retry").whenScenarioStateIs("limited")
				.willReturn(aResponse().withStatus(429).withHeader("Retry-After", "1")).willSetStateTo("up"));
		server.stubFor(post(PATH).inScenario("retry").whenScenarioStateIs("up").willReturn(okJson(ANSWER)));

		long start = System.nanoTime();
		assertThat(client().prompt().user("x").call().content()).isEqualTo("Hello");

		assertThat(Duration.ofNanos(System.nanoTime() - start)).isGreaterThanOrEqualTo(Duration.ofSeconds(1));
	}

	@Test
	void appliesTheConfiguredTimeout() {
		server.stubFor(post(PATH).willReturn(okJson(ANSWER).withFixedDelay(2_000)));

		assertThatThrownBy(() -> client("/api", Duration.ofMillis(100)).prompt().user("x").call().content())
				.isInstanceOf(ResourceAccessException.class);
	}

	@Test
	void anAnswerWithoutChoicesHasNoResult() {
		server.stubFor(post(PATH).willReturn(okJson("{\"id\": \"c\", \"choices\": []}")));

		assertThat(client().prompt().user("x").call().chatResponse().getResults()).isEmpty();
	}

	@Test
	void anAnswerThatIsNotJsonIsAnError() {
		server.stubFor(post(PATH).willReturn(aResponse().withBody("<html>")));

		assertThatThrownBy(() -> client().prompt().user("x").call().content())
				.isInstanceOf(IllegalStateException.class).hasMessageContaining("not valid JSON");
	}

	private ApplicationContextRunner application(boolean aiEnabled) {
		return new ApplicationContextRunner()
				.withConfiguration(AutoConfigurations.of(ToolCallingAutoConfiguration.class, ChatClientAutoConfiguration.class))
				.withUserConfiguration(OpenAiChatModelConfig.class)
				.withPropertyValues("thesis-management.ai.enabled=" + aiEnabled,
						"spring.ai.openai.base-url=" + server.baseUrl() + "/api", "spring.ai.openai.api-key=",
						"spring.ai.openai.chat.model=configured", "spring.ai.openai.chat.temperature=0.4",
						"spring.ai.openai.chat.seed=7",
						"spring.ai.openai.chat.extra-body[chat_template_kwargs][enable_thinking]=true");
	}

	@Test
	void theConfigurationReachesEveryRequest() {
		server.stubFor(post(PATH).willReturn(okJson(ANSWER)));

		application(true).run(context -> {
			assertThat(context.getBean(OpenAiProperties.class).requestTimeout()).isEqualTo(Duration.ofMinutes(10));
			context.getBean(ChatClient.Builder.class).build().prompt().user("x").call().content();
		});

		server.verify(postRequestedFor(urlEqualTo(PATH)).withHeader("Authorization", absent()).withRequestBody(equalToJson("""
				{"model": "configured", "temperature": 0.4, "seed": 7, "messages": [{"role": "user", "content": "x"}],
				"chat_template_kwargs": {"enable_thinking": "true"}}""")));
	}

	@Test
	void theTimeoutOfTheChatOptionsTakesPrecedence() {
		server.stubFor(post(PATH).willReturn(okJson(ANSWER).withFixedDelay(1_000)));

		application(true).withPropertyValues("spring.ai.openai.timeout=100ms", "spring.ai.openai.chat.timeout=30s")
				.run(context -> assertThat(context.getBean(ChatClient.Builder.class).build().prompt().user("x").call().content())
						.isEqualTo("Hello"));

		server.verify(1, postRequestedFor(urlEqualTo(PATH)));
	}

	@Test
	void configuredLimitsApplyUnlessThePromptHasItsOwn() {
		server.stubFor(post(PATH).willReturn(okJson(ANSWER)));

		application(true).withPropertyValues("spring.ai.openai.chat.max-tokens=500", "spring.ai.openai.chat.top-p=0.5")
				.run(context -> {
					ChatClient client = context.getBean(ChatClient.Builder.class).build();
					client.prompt().user("configured").call().content();
					client.prompt().user("own").options(ChatOptions.builder().maxTokens(20).topP(0.9)).call().content();
				});

		server.verify(1, postRequestedFor(urlEqualTo(PATH)).withRequestBody(equalToJson("""
				{"max_tokens": 500, "top_p": 0.5, "messages": [{"role": "user", "content": "configured"}]}""", true, true)));
		server.verify(1, postRequestedFor(urlEqualTo(PATH)).withRequestBody(equalToJson("""
				{"max_tokens": 20, "top_p": 0.9, "messages": [{"role": "user", "content": "own"}]}""", true, true)));
	}

	private static final String GREETING = """
			{"choices": [{"finish_reason": "stop", "message": {"content": "{\\"text\\": \\"Hello\\"}"}}]}""";

	private static String greeting(ChatClient client) {
		return client.prompt().user("Greet").call().entity(LenientOutputConverter.forType(Greeting.class)).text();
	}

	@Test
	void sendsTheAnswerFormatAsSchemaAndInThePrompt() {
		server.stubFor(post(PATH).willReturn(okJson(GREETING)));

		application(true).run(context ->
				assertThat(greeting(context.getBean(ChatClient.Builder.class).build())).isEqualTo("Hello"));

		server.verify(1, postRequestedFor(urlEqualTo(PATH))
				.withRequestBody(matchingJsonPath("$.response_format", equalToJson("""
						{"type": "json_schema", "json_schema": {"name": "answer", "strict": true, "schema": {
						"$schema": "https://json-schema.org/draft/2020-12/schema", "type": "object",
						"properties": {"text": {"type": "string"}}, "required": ["text"], "additionalProperties": false}}}""")))
				.withRequestBody(matchingJsonPath("$.messages[0].content", containing("Greet")))
				.withRequestBody(matchingJsonPath("$.messages[0].content", containing("JSON Schema"))));
	}

	@Test
	void sendsNoSchemaIfItIsTurnedOff() {
		server.stubFor(post(PATH).willReturn(okJson(GREETING)));

		application(true).withPropertyValues("spring.ai.openai.chat.enforce-answer-format=false").run(context ->
				assertThat(greeting(context.getBean(ChatClient.Builder.class).build())).isEqualTo("Hello"));

		server.verify(1, postRequestedFor(urlEqualTo(PATH)));
		server.verify(1, postRequestedFor(urlEqualTo(PATH)).withRequestBody(notMatching("(?s).*response_format.*"))
				.withRequestBody(matchingJsonPath("$.messages[0].content", containing("JSON Schema"))));
	}

	@ParameterizedTest
	@ValueSource(ints = {400, 422})
	void goesOnWithoutTheSchemaIfTheEndpointRejectsIt(int status) {
		server.stubFor(post(PATH).willReturn(okJson(GREETING)));
		server.stubFor(post(PATH).withRequestBody(matchingJsonPath("$.response_format"))
				.willReturn(aResponse().withStatus(status)));

		application(true).run(context -> {
			ChatClient client = context.getBean(ChatClient.Builder.class).build();
			assertThat(greeting(client)).isEqualTo("Hello");
			assertThat(greeting(client)).isEqualTo("Hello");
		});

		// The schema is only tried once
		server.verify(1, postRequestedFor(urlEqualTo(PATH)).withRequestBody(matchingJsonPath("$.response_format")));
		server.verify(3, postRequestedFor(urlEqualTo(PATH)));
	}

	@Test
	void keepsTheSchemaIfTheRequestIsRejectedForAnotherReason() {
		answerWith(400);

		application(true).run(context -> {
			ChatClient client = context.getBean(ChatClient.Builder.class).build();
			assertThatThrownBy(() -> greeting(client)).isInstanceOf(RestClientResponseException.class);
			server.stubFor(post(PATH).willReturn(okJson(GREETING)));
			assertThat(greeting(client)).isEqualTo("Hello");
		});

		server.verify(2, postRequestedFor(urlEqualTo(PATH)).withRequestBody(matchingJsonPath("$.response_format")));
	}

	@Test
	void thereIsNoModelWithoutAiFeatures() {
		application(false).run(context -> assertThat(context).doesNotHaveBean(OpenAiCompatibleChatModel.class));
	}

	@Test
	void theKeyIsNotPartOfTheText() {
		assertThat(new OpenAiProperties("http://x", "secret", Duration.ofMinutes(1), null).toString()).doesNotContain("secret");
	}
}
