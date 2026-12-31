package de.tum.cit.aet.thesis.feedback.llm;

import de.tum.cit.aet.thesis.feedback.config.AIFeaturesEnabled;
import org.springframework.ai.chat.client.ChatClientBuilderCustomizer;
import org.springframework.ai.chat.model.ChatModel;
import org.springframework.boot.context.properties.EnableConfigurationProperties;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Conditional;
import org.springframework.context.annotation.Configuration;

/** Provides the chat model behind every {@code ChatClient} of the AI features. */
@Configuration
@Conditional(AIFeaturesEnabled.class)
@EnableConfigurationProperties(OpenAiProperties.class)
public class OpenAiChatModelConfig {

	@Bean
	ChatModel openAiChatModel(OpenAiProperties properties) {
		return new OpenAiCompatibleChatModel(properties);
	}

	@Bean
	ChatClientBuilderCustomizer answerSchemaCustomizer(OpenAiProperties properties) {
		return builder -> {
			if (properties.chat().enforceAnswerFormat()) {
				AnswerSchemaAdvisor.addTo(builder);
			}
		};
	}
}
