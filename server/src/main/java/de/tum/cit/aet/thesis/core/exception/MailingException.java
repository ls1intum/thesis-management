package de.tum.cit.aet.thesis.core.exception;

import java.io.Serial;

public class MailingException extends RuntimeException {
	@Serial
	private static final long serialVersionUID = 1L;

	public MailingException(String message) {
		super(message);
	}

	public MailingException(String message, Throwable cause) {
		super(message, cause);
	}
}
