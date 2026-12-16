package de.tum.cit.aet.thesis.core.application.cron;

import de.tum.cit.aet.thesis.core.admin.service.MailingService;
import de.tum.cit.aet.thesis.core.application.constants.ApplicationState;
import de.tum.cit.aet.thesis.core.application.entity.Application;
import de.tum.cit.aet.thesis.core.application.repository.ApplicationRepository;
import de.tum.cit.aet.thesis.core.group.constants.ApplicationDigestInterval;
import de.tum.cit.aet.thesis.core.group.entity.ResearchGroup;
import de.tum.cit.aet.thesis.core.group.entity.ResearchGroupSettings;
import de.tum.cit.aet.thesis.core.group.repository.ResearchGroupRepository;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Component;

import java.time.Clock;
import java.time.DayOfWeek;
import java.time.Instant;
import java.time.LocalTime;
import java.time.ZoneId;
import java.time.ZonedDateTime;
import java.time.temporal.TemporalAdjusters;
import java.util.List;
import java.util.UUID;

/**
 * Scheduled task that sends the application digests: every day at 8:00 German time for research groups with a daily
 * digest, every Monday at 8:00 for those with a weekly one.
 *
 * <p>An application created while its research group's digest is on is marked as waiting for the digest
 * ({@link Application#getDigestPendingSince()}) instead of being emailed to the staff members. Each run sends all
 * waiting applications of every research group whose digest is due and then clears their mark, so no application
 * is lost or sent twice when the digest is switched on or off or its interval changes:</p>
 * <ul>
 *   <li>Applications of a research group that has turned the digest off since are sent at the next run.</li>
 *   <li>A weekly digest whose Monday run was missed (server down at 8:00) is sent at the next run.</li>
 *   <li>A missed daily run needs no special case: the next run sends everything that is waiting.</li>
 * </ul>
 */
@Component
public class ApplicationDigest {
	static final ZoneId ZONE = ZoneId.of("Europe/Berlin");
	static final LocalTime SEND_TIME = LocalTime.of(8, 0);

	private static final Logger log = LoggerFactory.getLogger(ApplicationDigest.class);

	private final ApplicationRepository applicationRepository;
	private final ResearchGroupRepository researchGroupRepository;
	private final MailingService mailingService;
	private final Clock clock;

	/**
	 * Injects the repositories, the mailing service and the clock.
	 *
	 * @param applicationRepository the application repository
	 * @param researchGroupRepository the research group repository
	 * @param mailingService the mailing service
	 * @param clock the clock used to decide which digests are due; injected so tests can pin it
	 */
	public ApplicationDigest(ApplicationRepository applicationRepository, ResearchGroupRepository researchGroupRepository,
			MailingService mailingService, Clock clock) {
		this.applicationRepository = applicationRepository;
		this.researchGroupRepository = researchGroupRepository;
		this.mailingService = mailingService;
		this.clock = clock;
	}

	/** Sends the due digests of all research groups. A failure in one research group does not stop the others. */
	@Scheduled(cron = "0 0 8 * * *", zone = "Europe/Berlin")
	public void sendDigests() {
		Instant now = Instant.now(clock);
		int sentEmails = 0;

		for (UUID researchGroupId : applicationRepository.findResearchGroupIdsWithDigestPending()) {
			try {
				sentEmails += sendDigest(researchGroupId, now);
			} catch (RuntimeException exception) {
				// The applications stay marked and are sent at the next run.
				log.error("Failed to send the application digest of research group {}", researchGroupId, exception);
			}
		}

		log.info("Application digest task executed at {}: {} emails sent", now, sentEmails);
	}

	private int sendDigest(UUID researchGroupId, Instant now) {
		ResearchGroup researchGroup = researchGroupRepository.findByIdWithSettings(researchGroupId).orElse(null);
		if (researchGroup == null) {
			return 0;
		}

		List<Application> applications = applicationRepository.findDigestPendingByResearchGroupId(researchGroupId);
		if (applications.isEmpty()) {
			return 0;
		}

		// Only the applications that are due belong to this digest, also when older ones make the group due, so an
		// application never depends on the fate of a digest it was not due for.
		Instant markedBefore = sendApplicationsMarkedBefore(researchGroup.getResearchGroupSettings(), now);
		List<Application> dueApplications = applications.stream()
				.filter(application -> application.getDigestPendingSince().isBefore(markedBefore))
				.toList();
		if (dueApplications.isEmpty()) {
			return 0;
		}

		// Applications that were accepted or rejected before the digest went out are no longer new to the members.
		List<Application> openApplications = dueApplications.stream()
				.filter(application -> application.getState() == ApplicationState.NOT_ASSESSED
						|| application.getState() == ApplicationState.INTERVIEWING)
				.toList();

		// Sending first and marking second: if no digest email is delivered, this throws and the applications stay
		// marked; if the update fails, they are sent again at the next run rather than lost.
		int sentEmails = mailingService.sendApplicationDigestEmails(researchGroup, openApplications);
		applicationRepository.clearDigestPending(dueApplications.stream().map(Application::getId).toList());

		log.info("Sent the application digest of research group {} with {} applications to {} members",
				researchGroupId, openApplications.size(), sentEmails);
		return sentEmails;
	}

	/**
	 * Returns the time before which a research group's waiting applications were marked to be sent now.
	 *
	 * <p>For a weekly digest, this is the latest Monday send time up to now: today's on a Monday from 8:00, otherwise
	 * the previous Monday's. The same rule on every day means that applications of a missed or failed Monday digest
	 * are sent at the next run, and applications marked after Monday's send time wait for the next Monday, even if
	 * the run started a moment late.</p>
	 *
	 * @param settings the research group's settings, or null if it has none
	 * @param now the current time
	 * @return the latest Monday send time for a weekly digest; no limit for a daily digest and a digest that is off
	 */
	static Instant sendApplicationsMarkedBefore(ResearchGroupSettings settings, Instant now) {
		if (settings == null || !settings.isApplicationDigestEnabled()
				|| settings.getApplicationDigestInterval() != ApplicationDigestInterval.WEEKLY) {
			return Instant.MAX;
		}

		ZonedDateTime localNow = now.atZone(ZONE);
		ZonedDateTime lastMondaySendTime = localNow.with(TemporalAdjusters.previousOrSame(DayOfWeek.MONDAY)).with(SEND_TIME);
		if (lastMondaySendTime.isAfter(localNow)) {
			lastMondaySendTime = lastMondaySendTime.minusWeeks(1);
		}
		return lastMondaySendTime.toInstant();
	}
}
