package de.tum.cit.aet.thesis.core.group.dto;

import com.fasterxml.jackson.annotation.JsonInclude;

import java.util.UUID;

/**
 * An open topic or thesis, with only what is needed to link it.
 *
 * @param id the ID of the topic or thesis
 * @param title its title
 */
@JsonInclude(JsonInclude.Include.NON_EMPTY)
public record OpenWorkItemDto(UUID id, String title) {
}
