package de.tum.cit.aet.thesis.presentation.cron;

import de.tum.cit.aet.thesis.core.admin.service.MailingService;
import de.tum.cit.aet.thesis.core.utility.BackgroundSessionRunner;
import de.tum.cit.aet.thesis.presentation.entity.ThesisPresentation;
import de.tum.cit.aet.thesis.presentation.repository.ThesisPresentationRepository;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Component;

import java.time.Clock;
import java.time.Duration;
import java.time.Instant;
import java.time.LocalDate;
import java.time.LocalTime;
import java.time.ZoneId;
import java.util.UUID;

/**
 * Scheduled task that reminds the supervisors of a thesis, every day at 8:00 German time, of a presentation that is
 * still a draft although it takes place today or within the next seven days.
 *
 * <p>There is one reminder per presentation and date ({@link ThesisPresentation#getDraftReminderSentFor()}). The task
 * looks at the whole week and not only at its last day, so a missed run is made up for by the next one. A presentation
 * created less than a day ago waits for a later run, because somebody is probably still working on it, unless it takes
 * place before the next run.</p>
 */
@Component
public class PresentationDraftReminder {
	private static final Logger log = LoggerFactory.getLogger(PresentationDraftReminder.class);
	private static final ZoneId ZONE = ZoneId.of("Europe/Berlin");
	private static final int DAYS_AHEAD = 7;
	private static final Duration MINIMUM_AGE = Duration.ofDays(1);
	private static final LocalTime TIME_OF_RUN = LocalTime.of(8, 0);

	private final ThesisPresentationRepository presentationRepository;
	private final MailingService mailingService;
	private final BackgroundSessionRunner sessionRunner;
	private final Clock clock;

	/**
	 * Injects the presentation repository, the mailing service, the session runner and the clock.
	 *
	 * @param presentationRepository the presentation repository
	 * @param mailingService the mailing service
	 * @param sessionRunner the runner that opens a persistence session for each presentation
	 * @param clock the clock used to decide which presentations are due; injected so tests can pin it
	 */
	public PresentationDraftReminder(ThesisPresentationRepository presentationRepository, MailingService mailingService,
			BackgroundSessionRunner sessionRunner, Clock clock) {
		this.presentationRepository = presentationRepository;
		this.mailingService = mailingService;
		this.sessionRunner = sessionRunner;
		this.clock = clock;
	}

	/** Sends the due reminders. A failure for one presentation does not stop the others; the next run tries it again. */
	@Scheduled(cron = "0 0 8 * * *", zone = "Europe/Berlin")
	public void sendReminders() {
		Instant now = Instant.now(clock);
		LocalDate today = LocalDate.ofInstant(now, ZONE);
		Instant endOfLastDay = today.plusDays(DAYS_AHEAD + 1).atStartOfDay(ZONE).toInstant();
		// Not simply 24 hours later, because of the clock changes
		Instant nextRun = today.plusDays(1).atTime(TIME_OF_RUN).atZone(ZONE).toInstant();

		for (UUID presentationId : presentationRepository.findIdsForDraftReminder(
				now, endOfLastDay, now.minus(MINIMUM_AGE), nextRun)) {
			try {
				sessionRunner.run(() -> sendReminder(presentationId, now, endOfLastDay));
			} catch (RuntimeException exception) {
				log.error("Failed to send the draft reminder of presentation {}", presentationId, exception);
			}
		}

		log.info("Presentation draft reminder task executed at {}", now);
	}

	private void sendReminder(UUID presentationId, Instant after, Instant before) {
		ThesisPresentation presentation = presentationRepository.findById(presentationId).orElse(null);
		// Claimed before sending, so neither a second server instance nor a failed update can repeat the email.
		if (presentation == null) {
			return;
		}
		Instant scheduledAt = presentation.getScheduledAt();
		if (presentationRepository.claimDraftReminder(presentationId, scheduledAt, after, before) == 0) {
			return;
		}

		try {
			if (!mailingService.sendPresentationDraftReminderEmail(presentation)) {
				// Somebody may turn the reminder on or become supervisor before the presentation
				presentationRepository.releaseDraftReminder(presentationId, scheduledAt);
			}
		} catch (RuntimeException exception) {
			presentationRepository.releaseDraftReminder(presentationId, scheduledAt);
			throw exception;
		}
	}
}
