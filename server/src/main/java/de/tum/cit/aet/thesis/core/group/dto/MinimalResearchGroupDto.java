package de.tum.cit.aet.thesis.core.group.dto;

import com.fasterxml.jackson.annotation.JsonInclude;
import de.tum.cit.aet.thesis.core.group.entity.ResearchGroup;

import java.util.UUID;

@JsonInclude(JsonInclude.Include.NON_EMPTY)
public record MinimalResearchGroupDto(UUID id, String name, String websiteUrl) {
	public static MinimalResearchGroupDto fromResearchGroupEntity(ResearchGroup group) {
		if (group == null) {
			return null;
		}

		return new MinimalResearchGroupDto(
			group.getId(),
			group.getName(),
			group.getWebsiteUrl()
		);
	}
}
