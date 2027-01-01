package de.tum.cit.aet.thesis.core.exception.request;

import java.io.Serial;

public class ResourceInvalidParametersException extends RuntimeException {
	@Serial
	private static final long serialVersionUID = 1L;

	public ResourceInvalidParametersException(String message) {
		super(message);
	}
}
