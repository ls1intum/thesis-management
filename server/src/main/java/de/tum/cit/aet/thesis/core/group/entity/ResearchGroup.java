package de.tum.cit.aet.thesis.core.group.entity;

import de.tum.cit.aet.thesis.core.organization.entity.Department;
import de.tum.cit.aet.thesis.core.organization.entity.School;
import de.tum.cit.aet.thesis.core.user.entity.User;
import lombok.Getter;
import lombok.Setter;
import org.hibernate.annotations.BatchSize;
import org.hibernate.annotations.CreationTimestamp;
import org.hibernate.annotations.DynamicUpdate;
import org.hibernate.annotations.UpdateTimestamp;

import jakarta.persistence.CascadeType;
import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.FetchType;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.JoinColumn;
import jakarta.persistence.ManyToOne;
import jakarta.persistence.OneToOne;
import jakarta.persistence.PrimaryKeyJoinColumn;
import jakarta.persistence.Table;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;

import java.time.Instant;
import java.util.UUID;

@Getter
@Setter
// Only writes what changed: somebody can save the group while somebody else changes its logo
@DynamicUpdate
@Entity
@Table(name = "research_groups")
@BatchSize(size = 50)
public class ResearchGroup {

	@Id
	@GeneratedValue(strategy = GenerationType.UUID)
	@Column(name = "research_group_id", nullable = false)
	private UUID id;

	@OneToOne(fetch = FetchType.EAGER)
	@JoinColumn(name = "head_user_id", unique = true)
	private User head;

	@NotBlank
	@Column(name = "name", nullable = false, unique = true)
	private String name;

	@NotBlank
	@Column(name = "abbreviation", nullable = false, unique = true)
	private String abbreviation;

	@Column(name = "description", length = 500)
	private String description;

	@Column(name = "website_url")
	private String websiteUrl;

	/** Name of the stored file. It starts with a hash of the content, see {@link #getLogoVersion()}. */
	@Column(name = "logo_filename")
	private String logoFilename;

	@Column(name = "campus")
	private String campus;

	@ManyToOne(fetch = FetchType.EAGER)
	@JoinColumn(name = "school_id")
	private School school;

	@ManyToOne(fetch = FetchType.EAGER)
	@JoinColumn(name = "department_id")
	private Department department;

	@CreationTimestamp
	@Column(name = "created_at", nullable = false, updatable = false)
	private Instant createdAt;

	@ManyToOne(fetch = FetchType.LAZY)
	@JoinColumn(name = "created_by")
	private User createdBy;

	@UpdateTimestamp
	@Column(name = "updated_at", nullable = false)
	private Instant updatedAt;

	@ManyToOne(fetch = FetchType.LAZY)
	@JoinColumn(name = "updated_by")
	private User updatedBy;

	@NotNull
	@Column(name = "archived", nullable = false)
	private boolean archived = false;

	@OneToOne(fetch = FetchType.LAZY, cascade = CascadeType.ALL, orphanRemoval = true, optional = true)
	@PrimaryKeyJoinColumn
	private ResearchGroupSettings researchGroupSettings;

	/** Changes with the logo, so that browsers can keep each version. Is {@code null} without a logo. */
	public String getLogoVersion() {
		return logoFilename == null ? null : logoFilename.substring(0, Math.min(16, logoFilename.length()));
	}

	/** Whether the group uses presentations, which it does until it turns them off. */
	public boolean hasPresentations() {
		return researchGroupSettings == null || researchGroupSettings.isPresentationsEnabled();
	}

	/** Whether the group uses interviews, which it does until it turns them off. */
	public boolean hasInterviews() {
		return researchGroupSettings == null || researchGroupSettings.isInterviewsEnabled();
	}
}
