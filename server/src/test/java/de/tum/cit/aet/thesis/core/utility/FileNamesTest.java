package de.tum.cit.aet.thesis.core.utility;

import static org.assertj.core.api.Assertions.assertThat;

import org.junit.jupiter.api.Test;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.CsvSource;

class FileNamesTest {
	@ParameterizedTest
	@CsvSource({
			"thesis.pdf, pdf",
			"thesis.final.PDF, PDF",
			"thesis, ''",
			"thesis., ''",
			"folder.d/thesis, ''",
			"C:\\folder.d\\thesis, ''",
			"C:\\folder\\thesis.docx, docx",
			".gitignore, gitignore",
	})
	void readsTheExtension(String filename, String extension) {
		assertThat(FileNames.extensionOf(filename)).isEqualTo(extension);
	}

	@Test
	void aMissingNameHasNoExtension() {
		assertThat(FileNames.extensionOf(null)).isEmpty();
	}
}
