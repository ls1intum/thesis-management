package de.tum.cit.aet.thesis.architecture;

import static org.assertj.core.api.Assertions.assertThat;

import org.junit.jupiter.api.Test;

import java.io.IOException;
import java.nio.file.Files;
import java.nio.file.Path;
import java.nio.file.Paths;
import java.util.ArrayList;
import java.util.List;
import java.util.regex.Pattern;
import java.util.stream.Stream;

/**
 * Architecture test for the project convention that only repositories declare transactions.
 *
 * <p>A transaction around a service method holds a database connection for the whole method, including the time
 * spent sending mails and writing files, and large transaction scopes cause lock contention. Services therefore rely
 * on the transaction of each repository call and are written so that repeating an operation completes it. Only
 * {@code @Modifying} repository methods, which Spring Data requires to run in a transaction, declare one.</p>
 */
class NoServiceTransactionsArchitectureTest {
	private static final Path MAIN_SRC = Paths.get("src/main/java");

	private static final Pattern TRANSACTIONAL_ANNOTATION = Pattern.compile("^\\s*@([\\w.]+\\.)?Transactional\\b");
	private static final Pattern TRANSACTIONAL_IMPORT = Pattern.compile(
			"^import\\s+(org\\.springframework\\.transaction\\.annotation|jakarta\\.transaction)\\.Transactional;");

	@Test
	void onlyRepositoriesDeclareTransactions() throws IOException {
		List<String> violations = new ArrayList<>();

		try (Stream<Path> files = Files.walk(MAIN_SRC)) {
			files.filter(p -> p.toString().endsWith(".java"))
					.filter(p -> !p.getFileName().toString().endsWith("Repository.java"))
					.forEach(file -> collectViolations(file, violations));
		}

		assertThat(violations)
				.as("@Transactional outside repositories. Do not wrap service methods in a transaction: validate first, "
						+ "write in an order that can be repeated, and let each repository call be its own transaction. "
						+ "Violations:\n  - " + String.join("\n  - ", violations))
				.isEmpty();
	}

	private static void collectViolations(Path file, List<String> violations) {
		try {
			List<String> lines = Files.readAllLines(file);
			for (int i = 0; i < lines.size(); i++) {
				String line = lines.get(i);
				if (TRANSACTIONAL_ANNOTATION.matcher(line).find() || TRANSACTIONAL_IMPORT.matcher(line.trim()).find()) {
					violations.add(MAIN_SRC.relativize(file) + ":" + (i + 1) + " → " + line.trim());
				}
			}
		} catch (IOException e) {
			throw new RuntimeException("Failed to read " + file, e);
		}
	}
}
