package de.tum.cit.aet.thesis.core.upload.constants;

import lombok.Getter;
import lombok.RequiredArgsConstructor;

import java.nio.charset.StandardCharsets;
import java.util.Arrays;
import java.util.Optional;

/** Images that browsers show and that cannot contain scripts, unlike SVG. */
@Getter
@RequiredArgsConstructor
public enum ImageType {
	PNG("png"),
	JPEG("jpg"),
	GIF("gif"),
	WEBP("webp");

	private static final byte[] PNG_SIGNATURE = {(byte) 0x89, 'P', 'N', 'G', '\r', '\n', 0x1a, '\n'};
	private static final byte[] JPEG_SIGNATURE = {(byte) 0xff, (byte) 0xd8, (byte) 0xff};

	private final String extension;

	/**
	 * Finds out the type from the first bytes, because the name of a file can say anything.
	 *
	 * @param content the content of the file
	 * @return the type, or nothing if it is not one of these images
	 */
	public static Optional<ImageType> detect(byte[] content) {
		if (hasBytes(content, 0, PNG_SIGNATURE)) {
			return Optional.of(PNG);
		}
		if (hasBytes(content, 0, JPEG_SIGNATURE)) {
			return Optional.of(JPEG);
		}
		if (hasBytes(content, 0, ascii("GIF87a")) || hasBytes(content, 0, ascii("GIF89a"))) {
			return Optional.of(GIF);
		}
		if (hasBytes(content, 0, ascii("RIFF")) && hasBytes(content, 8, ascii("WEBP"))) {
			return Optional.of(WEBP);
		}
		return Optional.empty();
	}

	private static boolean hasBytes(byte[] content, int offset, byte[] expected) {
		int end = offset + expected.length;
		return content.length >= end && Arrays.equals(content, offset, end, expected, 0, expected.length);
	}

	private static byte[] ascii(String text) {
		return text.getBytes(StandardCharsets.US_ASCII);
	}
}
