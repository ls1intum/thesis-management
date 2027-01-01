package de.tum.cit.aet.thesis.core.exception;

import java.io.Serial;

public class UploadException extends RuntimeException {
	@Serial
	private static final long serialVersionUID = 1L;

	public UploadException(String message) {
		super(message);
	}

	public UploadException(final String message, final Throwable cause) {
		super(message, cause);
	}
}
