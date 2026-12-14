package de.tum.cit.aet.thesis.core.group.dto;

import static org.assertj.core.api.Assertions.assertThat;

import de.tum.cit.aet.thesis.core.group.entity.ResearchGroup;
import org.junit.jupiter.api.Test;

import java.util.UUID;

/** Theses, topics and applications link the research group's name to its website (#1090). */
class ResearchGroupDtoWebsiteTest {

	private static ResearchGroup group(String websiteUrl) {
		ResearchGroup group = new ResearchGroup();
		group.setId(UUID.randomUUID());
		group.setName("Applied Software Engineering");
		group.setAbbreviation("ASE");
		group.setWebsiteUrl(websiteUrl);
		return group;
	}

	@Test
	void minimalAndLightDtosCarryTheWebsite() {
		ResearchGroup group = group("https://ase.cit.tum.de");

		assertThat(MinimalResearchGroupDto.fromResearchGroupEntity(group).websiteUrl()).isEqualTo("https://ase.cit.tum.de");
		assertThat(LightResearchGroupDto.fromResearchGroupEntity(group).websiteUrl()).isEqualTo("https://ase.cit.tum.de");
	}

	@Test
	void groupsWithoutWebsiteHaveNone() {
		ResearchGroup group = group(null);

		assertThat(MinimalResearchGroupDto.fromResearchGroupEntity(group).websiteUrl()).isNull();
		assertThat(LightResearchGroupDto.fromResearchGroupEntity(group).websiteUrl()).isNull();
	}
}
