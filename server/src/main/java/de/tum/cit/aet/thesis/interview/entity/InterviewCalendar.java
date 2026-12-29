package de.tum.cit.aet.thesis.interview.entity;

import lombok.Getter;
import lombok.Setter;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.Id;
import jakarta.persistence.Table;
import jakarta.validation.constraints.NotNull;

import java.time.Instant;
import java.util.UUID;

/** Secret address of a person's interview calendar. Whoever knows the token can read the calendar without a login. */
@Getter
@Setter
@Entity
@Table(name = "interview_calendars")
public class InterviewCalendar {
	@Id
	@Column(name = "user_id", nullable = false)
	private UUID userId;

	@NotNull
	@Column(name = "token", nullable = false)
	private String token;

	@NotNull
	@Column(name = "created_at", nullable = false)
	private Instant createdAt;
}
