package de.tum.cit.aet.thesis.core.group.entity;

import de.tum.cit.aet.thesis.core.group.constants.ApplicationDigestInterval;
import lombok.Getter;
import lombok.Setter;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.EnumType;
import jakarta.persistence.Enumerated;
import jakarta.persistence.Id;
import jakarta.persistence.Table;

import java.util.UUID;

@Getter
@Setter
@Entity
@Table(name = "research_group_settings")
public class ResearchGroupSettings {
	@Id
	@Column(name = "research_group_id")
	private UUID researchGroupId;

	@Column(name = "automatic_reject_enabled", nullable = false)
	private boolean automaticRejectEnabled;

	@Column(name = "reject_duration", nullable = false)
	private int rejectDuration;

	@Column(name = "presentation_slot_duration")
	private Integer presentationSlotDuration;

	/** Whether presentations are shown for the theses and the people of the group. */
	@Column(name = "presentations_enabled", nullable = false)
	private boolean presentationsEnabled = true;

	/** Whether interviews are shown to the people of the group. */
	@Column(name = "interviews_enabled", nullable = false)
	private boolean interviewsEnabled = true;

	@Column(name = "proposal_phase_active", nullable = false)
	private boolean proposalPhaseActive = true;

	@Column(name = "application_notification_email")
	private String applicationNotificationEmail;

	@Column(name = "scientific_writing_guide_link")
	private String scientificWritingGuideLink;

	@Column(name = "include_application_data_in_email", nullable = false)
	private boolean includeApplicationDataInEmail = false;

	@Column(name = "email_signature")
	private String emailSignature;

	@Column(name = "application_limit_enabled", nullable = false)
	private boolean applicationLimitEnabled = false;

	@Column(name = "max_open_applications", nullable = false)
	private int maxOpenApplications = 3;

	/** Whether staff members get new applications bundled in one digest instead of one email per application. */
	@Column(name = "application_digest_enabled", nullable = false)
	private boolean applicationDigestEnabled = false;

	@Enumerated(EnumType.STRING)
	@Column(name = "application_digest_interval", nullable = false)
	private ApplicationDigestInterval applicationDigestInterval = ApplicationDigestInterval.DAILY;
}
