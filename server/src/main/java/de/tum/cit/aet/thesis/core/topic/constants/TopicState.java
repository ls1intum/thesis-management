package de.tum.cit.aet.thesis.core.topic.constants;

import lombok.AllArgsConstructor;
import lombok.Getter;

@AllArgsConstructor
@Getter
public enum TopicState {
	OPEN("OPEN"),
	/** Published and open, but new applications are paused until someone resumes them or the resume date passes. */
	PAUSED("PAUSED"),
	CLOSED("WRITING"),
	DRAFT("DRAFT"),
	EXPIRED("EXPIRED");

	private final String value;
}
