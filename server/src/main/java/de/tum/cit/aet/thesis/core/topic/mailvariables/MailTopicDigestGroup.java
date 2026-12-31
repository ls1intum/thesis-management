package de.tum.cit.aet.thesis.core.topic.mailvariables;

import de.tum.cit.aet.thesis.core.dto.MailVariableDto;
import de.tum.cit.aet.thesis.core.topic.entity.Topic;
import de.tum.cit.aet.thesis.core.utility.DataFormatter;

import java.util.List;
import java.util.Set;
import java.util.stream.Collectors;

/**
 * The new topics of one research group in the summary email.
 *
 * @param name the name of the research group
 * @param topics its new topics
 */
public record MailTopicDigestGroup(String name, List<Entry> topics) {
	/**
	 * One new topic.
	 *
	 * @param title the title
	 * @param thesisTypes the types of theses it is for, such as "Bachelor, Master", or empty for all
	 * @param url the link to the topic
	 */
	public record Entry(String title, String thesisTypes, String url) { }

	/**
	 * Builds the entry of a research group.
	 *
	 * @param name the name of the research group
	 * @param topics its new topics
	 * @param clientHost the client host the links point to
	 * @return the entry
	 */
	public static MailTopicDigestGroup fromTopics(String name, List<Topic> topics, String clientHost) {
		return new MailTopicDigestGroup(name, topics.stream()
				.map(topic -> new Entry(topic.getTitle(), formatTypes(topic.getThesisTypes()), clientHost + "/topics/" + topic.getId()))
				.toList());
	}

	/**
	 * The variables of the template, with examples for the preview.
	 *
	 * @return the variables
	 */
	public static List<MailVariableDto> templateVariables() {
		return List.of(
				new MailVariableDto("Research Group", "[[${group.name}]]", "Applied Software Engineering", "New Topics"),
				new MailVariableDto("Topic Title", "[[${topic.title}]]", "Automated Code Review", "New Topics"),
				new MailVariableDto("Topic Thesis Types", "[[${topic.thesisTypes}]]", "Bachelor, Master", "New Topics"),
				new MailVariableDto("Topic URL", "[[${topic.url}]]", "https://thesis-management.com/topics/123", "New Topics")
		);
	}

	private static String formatTypes(Set<String> thesisTypes) {
		return thesisTypes == null ? "" : thesisTypes.stream().sorted()
				.map(DataFormatter::formatConstantName)
				.collect(Collectors.joining(", "));
	}
}
