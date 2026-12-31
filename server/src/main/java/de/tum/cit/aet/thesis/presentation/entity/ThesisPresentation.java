package de.tum.cit.aet.thesis.presentation.entity;

import de.tum.cit.aet.thesis.core.group.entity.ResearchGroup;
import de.tum.cit.aet.thesis.core.user.entity.User;
import de.tum.cit.aet.thesis.presentation.constants.ThesisPresentationState;
import de.tum.cit.aet.thesis.presentation.constants.ThesisPresentationType;
import de.tum.cit.aet.thesis.presentation.constants.ThesisPresentationVisibility;
import de.tum.cit.aet.thesis.thesis.entity.Thesis;
import lombok.Getter;
import lombok.Setter;
import org.hibernate.annotations.CreationTimestamp;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.EnumType;
import jakarta.persistence.Enumerated;
import jakarta.persistence.FetchType;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.JoinColumn;
import jakarta.persistence.ManyToOne;
import jakarta.persistence.OneToMany;
import jakarta.persistence.OrderBy;
import jakarta.persistence.Table;
import jakarta.validation.constraints.NotNull;

import java.time.Instant;
import java.util.ArrayList;
import java.util.List;
import java.util.UUID;

@Getter
@Setter
@Entity
@Table(name = "thesis_presentations")
public class ThesisPresentation {
	@Id
	@GeneratedValue(strategy = GenerationType.UUID)
	@Column(name = "presentation_id", nullable = false)
	private UUID id;

	@NotNull
	@ManyToOne(fetch = FetchType.LAZY, optional = false)
	@JoinColumn(name = "thesis_id", nullable = false)
	private Thesis thesis;

	@NotNull
	@Enumerated(EnumType.STRING)
	@Column(name = "type", nullable = false)
	private ThesisPresentationType type;

	@NotNull
	@Enumerated(EnumType.STRING)
	@Column(name = "visibility", nullable = false)
	private ThesisPresentationVisibility visibility;

	@NotNull
	@Enumerated(EnumType.STRING)
	@Column(name = "state", nullable = false)
	private ThesisPresentationState state;

	@Column(name = "location")
	private String location;

	@Column(name = "stream_url")
	private String streamUrl;

	@NotNull
	@Column(name = "language")
	private String language;

	@Column(name = "presentation_note_html")
	private String presentationNoteHtml;

	@NotNull
	@Column(name = "scheduled_at", nullable = false)
	private Instant scheduledAt;

	/**
	 * The date the supervisors were last reminded for that this presentation is still a draft. Only the queries of the
	 * repository write it, so saving an entity that was loaded before the reminder was sent cannot undo it.
	 */
	@Column(name = "draft_reminder_sent_for", insertable = false, updatable = false)
	private Instant draftReminderSentFor;

	@CreationTimestamp
	@NotNull
	@Column(name = "created_at", nullable = false)
	private Instant createdAt;

	@NotNull
	@ManyToOne(fetch = FetchType.LAZY, optional = false)
	@JoinColumn(name = "created_by", nullable = false)
	private User createdBy;

	@OneToMany(mappedBy = "presentation", fetch = FetchType.LAZY)
	@OrderBy("invitedAt ASC")
	private List<ThesisPresentationInvite> invites = new ArrayList<>();

	public boolean hasManagementAccess(User user) {
		return thesis.hasSupervisorAccess(user) || createdBy.getId().equals(user.getId());
	}

	public ResearchGroup getResearchGroup() {
		return thesis != null ? thesis.getResearchGroup() : null;
	}
}
