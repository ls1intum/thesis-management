package de.tum.cit.aet.thesis.core.exception.request;

import java.io.Serial;

public class ResourceAlreadyExistsException extends RuntimeException {
	@Serial
	private static final long serialVersionUID = 1L;

	public ResourceAlreadyExistsException(String message) {
		super(message);
	}
}
