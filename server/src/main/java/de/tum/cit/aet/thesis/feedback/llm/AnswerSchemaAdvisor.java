package de.tum.cit.aet.thesis.feedback.llm;

import org.springframework.ai.chat.client.ChatClient;
import org.springframework.ai.chat.client.ChatClientAttributes;
import org.springframework.ai.chat.client.ChatClientRequest;
import org.springframework.ai.chat.client.ChatClientResponse;
import org.springframework.ai.chat.client.advisor.api.CallAdvisor;
import org.springframework.ai.chat.client.advisor.api.CallAdvisorChain;
import org.springframework.ai.chat.prompt.ChatOptions;
import org.springframework.ai.model.tool.ToolCallingChatOptions;

/**
 * Hands the JSON schema of the expected answer to {@link OpenAiCompatibleChatModel}.
 *
 * <p>Spring AI either describes the format in the prompt or passes the schema to the model's options, not
 * both. Here the description has to stay: it tells the model what the fields mean, and it is all there is
 * if the endpoint does not support schemas. The schema therefore travels in the tool context, which is
 * never sent to the endpoint.
 */
final class AnswerSchemaAdvisor implements CallAdvisor {
	private static final String SCHEMA = "answerSchema";

	/** Adds this advisor to every request of a client and makes Spring AI provide the schema to it. */
	static void addTo(ChatClient.Builder builder) {
		builder.defaultAdvisors(advisors -> advisors.advisors(new AnswerSchemaAdvisor())
				.param(ChatClientAttributes.STRUCTURED_OUTPUT_NATIVE.getKey(), true));
	}

	/** Returns the schema the answer has to match, or {@code null} if any text will do. */
	static String schemaOf(ChatOptions options) {
		return options instanceof ToolCallingChatOptions toolOptions
				&& toolOptions.getToolContext() != null
				&& toolOptions.getToolContext().get(SCHEMA) instanceof String schema ? schema : null;
	}

	@Override
	public ChatClientResponse adviseCall(ChatClientRequest request, CallAdvisorChain chain) {
		if (request.context().get(ChatClientAttributes.STRUCTURED_OUTPUT_SCHEMA.getKey()) instanceof String schema
				&& request.prompt().getOptions() instanceof ToolCallingChatOptions options) {
			return chain.nextCall(request.mutate()
					.prompt(request.prompt().mutate()
							.chatOptions(options.mutate().toolContext(SCHEMA, schema).build()).build())
					.build());
		}
		return chain.nextCall(request);
	}

	@Override
	public String getName() {
		return "answer-schema";
	}

	@Override
	public int getOrder() {
		return 0;
	}
}
