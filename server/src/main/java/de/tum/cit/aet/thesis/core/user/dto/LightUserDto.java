package de.tum.cit.aet.thesis.core.user.dto;

import com.fasterxml.jackson.annotation.JsonInclude;
import de.tum.cit.aet.thesis.core.user.entity.User;

import java.time.Instant;
import java.util.List;
import java.util.Map;
import java.util.UUID;

@JsonInclude(JsonInclude.Include.NON_EMPTY)
public record LightUserDto(
	UUID userId,
	String avatar,
	String universityId,
	String matriculationNumber,
	String firstName,
	String lastName,
	String email,
	String studyDegree,
	String studyProgram,
	UUID studyProgramId,
	Map<String, String> customData,
	Instant joinedAt,
	List<String> groups
) {
	/** Only name and picture, for people who have no reason to see the contact and study data of the user. */
	public static LightUserDto withoutPersonalData(User user) {
		return user == null ? null : new LightUserDto(user.getId(), user.getAdjustedAvatar(), null, null,
				user.getFirstName(), user.getLastName(), null, null, null, null, null, null, null);
	}

	public static LightUserDto fromUserEntity(User user) {
		if (user == null) {
			return null;
		}

		return new LightUserDto(
				user.getId(), user.getAdjustedAvatar(), user.getUniversityId(), user.getMatriculationNumber(),
				user.getFirstName(), user.getLastName(), user.getEmail() != null ? user.getEmail().toString() : null, user.getStudyDegree(), user.getStudyProgramName(),
				user.getStudyProgram() == null ? null : user.getStudyProgram().getId(),
				user.getCustomData(),
				user.getJoinedAt(), user.getGroups().stream().map(x -> x.getId().getGroup()).toList()
		);
	}
}
