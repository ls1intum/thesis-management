package de.tum.cit.aet.thesis.feedback.config;

import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import tools.jackson.core.JacksonException;

import java.util.function.Supplier;

/**
 * Repeats a model call once if its answer is not readable JSON.
 *
 * <p>{@link LenientOutputConverter} accepts the usual small deviations, but some answers stay
 * unreadable, for example with unescaped quotes inside a string. Smaller models make this mistake
 * now and then, and the same question usually gets a readable answer the second time.
 */
public final class ModelAnswer {
	private static final Logger log = LoggerFactory.getLogger(ModelAnswer.class);

	private ModelAnswer() {
	}

	/**
	 * Runs the call, and runs it a second time if the answer cannot be read. Every other failure is
	 * passed on at once: the chat model already repeats requests that failed temporarily.
	 *
	 * @param call the complete model call, including reading its answer
	 * @param <T>  the type of the answer
	 * @return the first readable answer
	 */
	public static <T> T repeatIfUnreadable(Supplier<T> call) {
		try {
			return call.get();
		} catch (JacksonException e) {
			// The message can quote the answer, and with it the student's document, so it is not logged here.
			log.warn("The model's answer is not readable JSON ({}), asking once more", e.getClass().getSimpleName());
			return call.get();
		}
	}
}
