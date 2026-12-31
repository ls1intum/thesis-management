package de.tum.cit.aet.thesis.core.application.controller.payload;

import de.tum.cit.aet.thesis.core.application.constants.ApplicationRejectReason;

/**
 * Why an application is rejected, and what the student is told about it.
 *
 * @param reason the reason for the rejection
 * @param notifyUser whether the student gets an email
 * @param message personal plain text for that email, or null; ignored if the student is not notified
 */
public record RejectApplicationPayload(
		ApplicationRejectReason reason,
		Boolean notifyUser,
		String message
) {
	/**
	 * Creates a rejection without a personal message.
	 *
	 * @param reason the reason for the rejection
	 * @param notifyUser whether the student gets an email
	 */
	public RejectApplicationPayload(ApplicationRejectReason reason, Boolean notifyUser) {
		this(reason, notifyUser, null);
	}
}
