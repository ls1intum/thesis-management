package de.tum.cit.aet.thesis.core.utility;

import org.springframework.util.StringUtils;

/** Reads parts of file names. */
public final class FileNames {
	private FileNames() {
	}

	/**
	 * Returns the extension of a file name, for example {@code pdf} for {@code thesis.final.pdf}.
	 *
	 * @param filename the name of a file, may contain folders of any operating system or be {@code null}
	 * @return the extension without the dot, or an empty text if there is none
	 */
	public static String extensionOf(String filename) {
		String extension = filename == null ? null : StringUtils.getFilenameExtension(filename.replace('\\', '/'));
		return extension == null ? "" : extension;
	}
}
