package de.tum.cit.aet.thesis.core.utility;

import static org.assertj.core.api.Assertions.assertThat;

import de.tum.cit.aet.thesis.core.notification.entity.NotificationSetting;
import de.tum.cit.aet.thesis.core.notification.entity.key.NotificationSettingId;
import de.tum.cit.aet.thesis.core.topic.entity.Topic;
import de.tum.cit.aet.thesis.core.topic.entity.TopicRole;
import de.tum.cit.aet.thesis.core.topic.entity.key.TopicRoleId;
import de.tum.cit.aet.thesis.core.user.entity.User;
import de.tum.cit.aet.thesis.thesis.constants.ThesisRoleName;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.CsvSource;

import java.util.ArrayList;
import java.util.List;
import java.util.UUID;

/** Which new applications a member of the research group gets emails about. */
class NewApplicationNotificationTest {

	private static final String NEW_APPLICATIONS = "new-applications";

	@ParameterizedTest(name = "{0}: supervised {1}, examined {2}, of others {3}")
	@CsvSource({
			"none,       false, false, false",
			"supervised, true,  false, false",
			"own,        true,  true,  false",
			"all,        true,  true,  true"
	})
	void topics_DependOnTheRole(String setting, boolean supervised, boolean examined, boolean ofOthers) {
		User user = userWith(NEW_APPLICATIONS, setting);

		assertThat(isNotified(user, topicWith(user, ThesisRoleName.SUPERVISOR))).isEqualTo(supervised);
		assertThat(isNotified(user, topicWith(user, ThesisRoleName.EXAMINER))).isEqualTo(examined);
		assertThat(isNotified(user, topicWith(new User(), ThesisRoleName.SUPERVISOR))).isEqualTo(ofOthers);
		assertThat(isNotified(user, topicWith(user, ThesisRoleName.EXAMINER, ThesisRoleName.SUPERVISOR))).isEqualTo(supervised);
	}

	@ParameterizedTest
	@CsvSource({"none, false", "supervised, true", "own, true", "all, true"})
	void suggestedTopics_HaveTheirOwnSwitch(String setting, boolean notified) {
		assertThat(isNotified(userWith(NEW_APPLICATIONS, setting), null)).isEqualTo(notified);

		User without = userWith(NEW_APPLICATIONS, setting);
		addSetting(without, "include-suggested-topics", "none");
		assertThat(isNotified(without, null)).isFalse();
	}

	private static boolean isNotified(User user, Topic topic) {
		return MailBuilder.receivesNewApplicationNotification(user, topic, NEW_APPLICATIONS);
	}

	private static User userWith(String name, String value) {
		User user = new User();
		user.setId(UUID.randomUUID());
		user.setNotificationSettings(new ArrayList<>());
		addSetting(user, name, value);
		return user;
	}

	private static void addSetting(User user, String name, String value) {
		NotificationSettingId id = new NotificationSettingId();
		id.setUserId(user.getId());
		id.setName(name);
		NotificationSetting setting = new NotificationSetting();
		setting.setId(id);
		setting.setEmail(value);
		user.getNotificationSettings().add(setting);
	}

	private static Topic topicWith(User user, ThesisRoleName... roles) {
		Topic topic = new Topic();
		topic.setRoles(new ArrayList<>(List.of(roles).stream().map(role -> {
			TopicRoleId id = new TopicRoleId();
			id.setUserId(user.getId() == null ? UUID.randomUUID() : user.getId());
			id.setRole(role);
			TopicRole topicRole = new TopicRole();
			topicRole.setId(id);
			return topicRole;
		}).toList()));
		return topic;
	}
}
