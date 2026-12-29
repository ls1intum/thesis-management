package de.tum.cit.aet.thesis.dependency.service;

import org.semver4j.Semver;

import java.util.Locale;
import java.util.regex.Matcher;
import java.util.regex.Pattern;

/**
 * Reads the versions of Maven and npm packages. Many of them are no semantic versions, for example
 * {@code 7.4.18.Final}, {@code 1.2} or {@code 2.9.10.8}, and are brought into that form first.
 */
final class DependencyVersions {
	/** Endings of Maven releases that do not change the order of versions as far as vulnerabilities are concerned. */
	private static final Pattern RELEASE_QUALIFIER =
			Pattern.compile("(?i)\\.(release|final|ga|sp\\d+|cr\\d+|jbossorg\\S*)$");
	/** One to three numbers without their leading zeros, further parts after a dot, and a pre-release or build. */
	private static final Pattern VERSION =
			Pattern.compile("[v=]?0*(\\d+)(?:\\.0*(\\d+))?(?:\\.0*(\\d+))?(?:\\.([^-+]+))?([-+].*)?");

	private DependencyVersions() {
	}

	/**
	 * Reads a version. Missing numbers count as 0, and a fourth part becomes a pre-release, so that
	 * {@code 2.9.10.4} is lower than {@code 2.9.10.8}.
	 *
	 * @param version the version as the package manager writes it
	 * @return the semantic version, or {@code null} if the text does not start with a number
	 */
	static Semver parse(String version) {
		if (version == null) {
			return null;
		}
		Matcher matcher = VERSION.matcher(RELEASE_QUALIFIER.matcher(version.trim()).replaceFirst(""));
		if (!matcher.matches()) {
			return null;
		}
		String numbers = matcher.group(1) + "." + orElse(matcher.group(2), "0") + "." + orElse(matcher.group(3), "0");
		String furtherParts = matcher.group(4) == null ? "" : "-" + matcher.group(4).toLowerCase(Locale.ROOT);
		Semver complete = Semver.parse(numbers + furtherParts + orElse(matcher.group(5), ""));
		return complete != null ? complete : Semver.parse(numbers);
	}

	private static String orElse(String text, String fallback) {
		return text == null ? fallback : text;
	}
}
