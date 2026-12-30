package de.tum.cit.aet.thesis.feedback.config;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import org.junit.jupiter.api.Test;
import tools.jackson.core.JacksonException;

import java.util.Iterator;
import java.util.List;
import java.util.concurrent.atomic.AtomicInteger;
import java.util.function.Supplier;

class ModelAnswerTest {

	private static final String UNREADABLE = "{\"title\": \"The term \"agile\" is not defined\"}";

	record Answer(String title) {}

	private final AtomicInteger calls = new AtomicInteger();

	/** Asks a model that gives these answers one after the other. */
	private Supplier<Answer> asking(String... answers) {
		Iterator<String> iterator = List.of(answers).iterator();
		return () -> {
			calls.incrementAndGet();
			return LenientOutputConverter.forType(Answer.class).convert(iterator.next());
		};
	}

	@Test
	void doesNotRepeatACallWithAReadableAnswer() {
		assertThat(ModelAnswer.repeatIfUnreadable(asking("{\"title\": \"First\"}")).title()).isEqualTo("First");
		assertThat(calls).hasValue(1);
	}

	@Test
	void repeatsTheCallWhenTheAnswerCannotBeRead() {
		assertThat(ModelAnswer.repeatIfUnreadable(asking(UNREADABLE, "{\"title\": \"Second\"}")).title())
				.isEqualTo("Second");
		assertThat(calls).hasValue(2);
	}

	@Test
	void failsWhenTheSecondAnswerCannotBeReadEither() {
		assertThatThrownBy(() -> ModelAnswer.repeatIfUnreadable(asking(UNREADABLE, UNREADABLE, UNREADABLE)))
				.isInstanceOf(JacksonException.class);
		assertThat(calls).hasValue(2);
	}

	@Test
	void doesNotRepeatACallThatFailedForAnotherReason() {
		// A model service that is down or too slow would only make the user wait twice as long.
		assertThatThrownBy(() -> ModelAnswer.repeatIfUnreadable(() -> {
			calls.incrementAndGet();
			throw new IllegalStateException("The model service is not available");
		})).isInstanceOf(IllegalStateException.class);
		assertThat(calls).hasValue(1);
	}
}
