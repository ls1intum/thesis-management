package de.tum.cit.aet.thesis.core.application.cron;

import static org.assertj.core.api.Assertions.assertThat;

import de.tum.cit.aet.thesis.core.group.constants.ApplicationDigestInterval;
import de.tum.cit.aet.thesis.core.group.entity.ResearchGroupSettings;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.CsvSource;

import java.time.Instant;
import java.time.LocalDateTime;

/** When the waiting applications of a research group are sent; the job itself runs every day at 8:00 German time. */
class ApplicationDigestTest {

	private static Instant berlin(String localDateTime) {
		return LocalDateTime.parse(localDateTime).atZone(ApplicationDigest.ZONE).toInstant();
	}

	/** Whether an application marked at the given time is in the digest of a run at the given time. */
	private static boolean isDue(ResearchGroupSettings settings, Instant pendingSince, Instant now) {
		return pendingSince.isBefore(ApplicationDigest.sendApplicationsMarkedBefore(settings, now));
	}

	private static ResearchGroupSettings settings(boolean enabled, ApplicationDigestInterval interval) {
		ResearchGroupSettings settings = new ResearchGroupSettings();
		settings.setApplicationDigestEnabled(enabled);
		settings.setApplicationDigestInterval(interval);
		return settings;
	}

	@Test
	void daily_IsDueEveryDay() {
		ResearchGroupSettings daily = settings(true, ApplicationDigestInterval.DAILY);

		// 2027-01-04 is a Monday.
		for (int day = 4; day <= 10; day++) {
			Instant now = berlin("2027-01-%02dT08:00".formatted(day));
			assertThat(isDue(daily, now.minusSeconds(3600), now)).as("January %d", day).isTrue();
		}
	}

	@Test
	void weekly_IsDueOnMonday() {
		ResearchGroupSettings weekly = settings(true, ApplicationDigestInterval.WEEKLY);

		assertThat(isDue(weekly, berlin("2027-01-10T23:00"), berlin("2027-01-11T08:00"))).isTrue();
	}

	@ParameterizedTest
	@CsvSource({
			// Waiting since after last Monday's run: not due before the next Monday.
			"2027-01-11T08:30, 2027-01-12T08:00, false",
			"2027-01-11T08:30, 2027-01-17T08:00, false",
			"2027-01-13T10:00, 2027-01-14T08:00, false",
			// Waiting since before last Monday's run, which was missed: due at the next run.
			"2027-01-11T07:59, 2027-01-12T08:00, true",
			"2027-01-06T10:00, 2027-01-12T08:00, true",
			"2027-01-06T10:00, 2027-01-17T08:00, true",
	})
	void weekly_OnOtherDays_IsDueOnlyAfterAMissedMonday(String pendingSince, String now, boolean due) {
		ResearchGroupSettings weekly = settings(true, ApplicationDigestInterval.WEEKLY);

		assertThat(isDue(weekly, berlin(pendingSince), berlin(now))).isEqualTo(due);
	}

	@Test
	void weekly_UsesGermanTimeAcrossTheDaylightSavingTimeChange() {
		ResearchGroupSettings weekly = settings(true, ApplicationDigestInterval.WEEKLY);

		// Summer time starts on Sunday, 2027-03-28; Monday 8:00 is 06:00 UTC afterwards.
		assertThat(isDue(weekly, berlin("2027-03-29T07:30"), berlin("2027-03-30T08:00"))).isTrue();
		assertThat(isDue(weekly, berlin("2027-03-29T08:30"), berlin("2027-03-30T08:00"))).isFalse();
	}

	@Test
	void weekly_MondaySendTimeIsGermanTime() {
		ResearchGroupSettings weekly = settings(true, ApplicationDigestInterval.WEEKLY);

		// Marked at 8:30 in Berlin, which is 7:30 UTC: after Monday's send time in Berlin, so not in Monday's digest.
		assertThat(isDue(weekly, berlin("2027-01-11T08:30"), berlin("2027-01-11T09:15"))).isFalse();
		// Sunday 23:30 in Berlin is Sunday, even though it is close to Monday.
		assertThat(isDue(weekly, berlin("2027-01-10T20:00"), berlin("2027-01-10T23:30"))).isFalse();
	}

	@Test
	void weekly_MondayDigestThatWasNotDelivered_IsDueAtTheNextRun() {
		ResearchGroupSettings weekly = settings(true, ApplicationDigestInterval.WEEKLY);

		assertThat(isDue(weekly, berlin("2027-01-10T20:00"), berlin("2027-01-11T08:00:00.005"))).isTrue();
		assertThat(isDue(weekly, berlin("2027-01-10T20:00"), berlin("2027-01-12T08:00"))).isTrue();
	}

	@Test
	void weekly_MarkedJustAfterMondaysSendTime_WaitsForTheNextMonday() {
		ResearchGroupSettings weekly = settings(true, ApplicationDigestInterval.WEEKLY);

		// The run starts a moment after 8:00; an application marked in between is not in this digest, so it cannot be
		// left waiting for a week by a Monday digest that fails.
		assertThat(isDue(weekly, berlin("2027-01-11T08:00:00.001"), berlin("2027-01-11T08:00:00.005"))).isFalse();
		assertThat(isDue(weekly, berlin("2027-01-11T08:00:00.001"), berlin("2027-01-12T08:00"))).isFalse();
		assertThat(isDue(weekly, berlin("2027-01-11T08:00:00.001"), berlin("2027-01-18T08:00"))).isTrue();
	}

	@Test
	void turnedOffOrNoSettings_IsDueAtTheNextRun() {
		Instant now = berlin("2027-01-13T08:00");
		Instant pendingSince = berlin("2027-01-12T20:00");

		assertThat(isDue(settings(false, ApplicationDigestInterval.WEEKLY), pendingSince, now)).isTrue();
		assertThat(isDue(settings(false, ApplicationDigestInterval.DAILY), pendingSince, now)).isTrue();
		assertThat(isDue(null, pendingSince, now)).isTrue();
	}
}
