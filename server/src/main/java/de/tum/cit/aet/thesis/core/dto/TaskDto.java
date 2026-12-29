package de.tum.cit.aet.thesis.core.dto;

import com.fasterxml.jackson.annotation.JsonInclude;

/**
 * Something the user has to do, shown on the dashboard.
 *
 * @param title what to do, naming the person it is about
 * @param subtitle what it belongs to, such as the title of the thesis, or {@code null} if there is nothing to add
 * @param actionLabel the label of the link, naming what happens next
 * @param link the page of the application or the address of a website where the user can do it
 * @param priority the higher, the earlier the task is listed
 */
@JsonInclude(JsonInclude.Include.NON_EMPTY)
public record TaskDto(
		String title,
		String subtitle,
		String actionLabel,
		String link,
		Number priority
) { }
