package de.tum.cit.aet.thesis.feedback.review;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import org.junit.jupiter.api.Test;
import org.springframework.ai.chat.client.ChatClient;
import org.springframework.ai.chat.messages.AssistantMessage;
import org.springframework.ai.chat.metadata.ChatResponseMetadata;
import org.springframework.ai.chat.metadata.DefaultUsage;
import org.springframework.ai.chat.model.ChatModel;
import org.springframework.ai.chat.model.ChatResponse;
import org.springframework.ai.chat.model.Generation;
import org.springframework.ai.chat.prompt.Prompt;
import tools.jackson.core.JacksonException;

import java.util.Iterator;
import java.util.List;

/**
 * Runs a {@link CategoryReviewer} through a real {@link ChatClient}, so the call is counted the way
 * production counts it rather than the way a mocked chain does.
 */
class MeteringAdvisorTest {

	/** Gives the texts as answers, one per call, and reports 120 prompt and 30 completion tokens for each. */
	private static ChatModel answering(String... texts) {
		Iterator<String> answers = List.of(texts).iterator();
		return new ChatModel() {
			@Override
			public ChatResponse call(Prompt prompt) {
				return new ChatResponse(List.of(new Generation(new AssistantMessage(answers.next()))),
						ChatResponseMetadata.builder().usage(new DefaultUsage(120, 30)).build());
			}
		};
	}

	private static CategoryReviewer reviewer(ChatModel model, ReviewMeter meter) {
		return new CategoryReviewer("Shared.", "Task.", "Rules.", ChatClient.builder(model).build(), meter);
	}

	@Test
	void callsWhoseAnswersCannotBeParsedAreStillCounted() {
		// Truncated JSON: the provider billed the call and its repetition, and conversion then fails.
		ReviewMeter meter = new ReviewMeter();

		assertThatThrownBy(() -> reviewer(answering("{\"findings\":[", "{\"findings\":["), meter)
				.review(List.of("Page."), List.of()))
				.isInstanceOf(JacksonException.class);

		ReviewRunMetrics metrics = meter.snapshot("test", 1, 1);
		assertThat(metrics.llmCalls()).isEqualTo(2);
		assertThat(metrics.promptTokens()).isEqualTo(240);
		assertThat(metrics.completionTokens()).isEqualTo(60);
	}

	@Test
	void anUnreadableAnswerIsAskedForOnceMore() {
		// Unescaped quotes inside a string, the mistake that local models made in practice.
		ReviewMeter meter = new ReviewMeter();

		CategoryFindings findings = reviewer(answering(
				"{\"findings\": [{\"title\": \"The term \"agile\" is not defined\"}]}",
				"{\"findings\": [{\"title\": \"The term is not defined\"}]}"), meter)
				.review(List.of("Page."), List.of());

		assertThat(findings.findings()).singleElement()
				.satisfies(finding -> assertThat(finding.title()).isEqualTo("The term is not defined"));
		assertThat(meter.llmCalls()).isEqualTo(2);
	}

	@Test
	void aSuccessfulCallIsCountedOnce() {
		ReviewMeter meter = new ReviewMeter();

		reviewer(answering("{\"findings\": []}"), meter).review(List.of("Page."), List.of());

		assertThat(meter.llmCalls()).isEqualTo(1);
	}
}
