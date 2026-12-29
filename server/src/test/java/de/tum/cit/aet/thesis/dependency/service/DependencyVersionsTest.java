package de.tum.cit.aet.thesis.dependency.service;

import static org.assertj.core.api.Assertions.assertThat;

import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.CsvSource;
import org.junit.jupiter.params.provider.NullSource;
import org.junit.jupiter.params.provider.ValueSource;

class DependencyVersionsTest {
	@ParameterizedTest
	@CsvSource({
			"1.2.3, 1.2.3",
			"v1.2.3, 1.2.3",
			"1, 1.0.0",
			"1.2, 1.2.0",
			"1.2-beta, 1.2.0-beta",
			"1.2.3-rc.1, 1.2.3-rc.1",
			"33.4.0-jre, 33.4.0-jre",
			"7.4.18.Final, 7.4.18",
			"3.1.5.RELEASE, 3.1.5",
			"2.9.10.8, 2.9.10-8",
			"2024.01.05, 2024.1.5",
			"1.2.3-01, 1.2.3",
			"0, 0.0.0",
	})
	void bringsVersionsIntoTheSemanticForm(String version, String expected) {
		assertThat(DependencyVersions.parse(version).getVersion()).isEqualTo(expected);
	}

	@ParameterizedTest
	@CsvSource({
			"0, 0.10.3",
			"1.2, 1.2.3",
			"1.2.9, 1.2.10",
			"1.2.3-beta.2, 1.2.3-beta.11",
			"1.2.3-rc.1, 1.2.3",
			"2.9.10.4, 2.9.10.8",
			"2.9.10.8, 2.9.11",
			"4.2.12.Final, 5",
	})
	void ordersVersions(String lower, String higher) {
		assertThat(DependencyVersions.parse(lower)).isLessThan(DependencyVersions.parse(higher));
	}

	@ParameterizedTest
	@NullSource
	@ValueSource(strings = {"", " ", "garbage~~", "RELEASE", "x"})
	void returnsNothingForOtherTexts(String version) {
		assertThat(DependencyVersions.parse(version)).isNull();
	}
}
