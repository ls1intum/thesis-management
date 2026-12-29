package de.tum.cit.aet.thesis.core.user.service;

import static com.github.tomakehurst.wiremock.client.WireMock.aResponse;
import static com.github.tomakehurst.wiremock.client.WireMock.equalTo;
import static com.github.tomakehurst.wiremock.client.WireMock.get;
import static com.github.tomakehurst.wiremock.client.WireMock.getRequestedFor;
import static com.github.tomakehurst.wiremock.client.WireMock.okJson;
import static com.github.tomakehurst.wiremock.client.WireMock.post;
import static com.github.tomakehurst.wiremock.client.WireMock.postRequestedFor;
import static com.github.tomakehurst.wiremock.client.WireMock.urlPathEqualTo;
import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.Mockito.mock;

import com.github.tomakehurst.wiremock.WireMockServer;
import com.github.tomakehurst.wiremock.core.WireMockConfiguration;
import de.tum.cit.aet.thesis.core.exception.request.ResourceNotFoundException;
import de.tum.cit.aet.thesis.core.session.service.UserSessionService;
import de.tum.cit.aet.thesis.core.user.repository.UserGroupRepository;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.ValueSource;

/** Checks the requests that are sent to Keycloak. */
class AccessManagementServiceTest {
	private static final String TOKEN_PATH = "/realms/tum/protocol/openid-connect/token";
	private static final String USERS_PATH = "/admin/realms/tum/users";
	private static final String USERS = """
			[{"id": "00000000-0000-0000-0000-000000000001", "username": "ab12cde", "firstName": "Ada", "enabled": true,
			"attributes": {"matrikelnr": ["0123"]}}]""";

	private WireMockServer keycloak;
	private AccessManagementService service;

	@BeforeEach
	void startKeycloak() {
		keycloak = new WireMockServer(WireMockConfiguration.options().dynamicPort());
		keycloak.start();
		keycloak.stubFor(post(TOKEN_PATH).willReturn(okJson("{\"access_token\": \"t1\", \"expires_in\": 60}")));
		keycloak.stubFor(get(urlPathEqualTo(USERS_PATH)).willReturn(okJson(USERS)));
		service = new AccessManagementService(keycloak.baseUrl(), "tum", "service", "s&cret+",
				mock(UserGroupRepository.class), mock(UserSessionService.class));
	}

	@AfterEach
	void stopKeycloak() {
		keycloak.stop();
	}

	@Test
	void findsAUserWithATokenThatIsReused() {
		assertThat(service.getUserByUsername("ab12cde").getMatriculationNumber()).isEqualTo("0123");
		assertThat(service.getUserByUsername("ab12cde").firstName()).isEqualTo("Ada");

		keycloak.verify(1, postRequestedFor(urlPathEqualTo(TOKEN_PATH))
				.withFormParam("grant_type", equalTo("client_credentials"))
				.withFormParam("client_id", equalTo("service"))
				.withFormParam("client_secret", equalTo("s&cret+")));
		keycloak.verify(2, getRequestedFor(urlPathEqualTo(USERS_PATH))
				.withHeader("Authorization", equalTo("Bearer t1"))
				.withQueryParam("username", equalTo("ab12cde"))
				.withQueryParam("exact", equalTo("true"))
				.withQueryParam("briefRepresentation", equalTo("false")));
	}

	@ParameterizedTest
	@ValueSource(strings = {"Müller & Söhne", "{x}", "50%", "a=b?"})
	void searchesForAnyText(String text) {
		assertThat(service.getAllUsers(text, 5)).hasSize(1);

		keycloak.verify(getRequestedFor(urlPathEqualTo(USERS_PATH))
				.withQueryParam("search", equalTo(text)).withQueryParam("max", equalTo("5")));
	}

	@Test
	void encodesAPlusSign() {
		service.getAllUsers("a+b@tum.de");

		assertThat(keycloak.getAllServeEvents()).anyMatch(event -> event.getRequest().getUrl().endsWith("?search=a%2Bb%40tum.de"));
	}

	@Test
	void reportsAnUnknownUserAndAFailingKeycloak() {
		keycloak.stubFor(get(urlPathEqualTo(USERS_PATH)).willReturn(okJson("[]")));
		assertThatThrownBy(() -> service.getUserByUsername("nobody")).isInstanceOf(ResourceNotFoundException.class);

		keycloak.stubFor(get(urlPathEqualTo(USERS_PATH)).willReturn(aResponse().withStatus(503)));
		assertThatThrownBy(() -> service.getAllUsers("x")).hasMessageContaining("Could not fetch users from keycloak");
	}
}
