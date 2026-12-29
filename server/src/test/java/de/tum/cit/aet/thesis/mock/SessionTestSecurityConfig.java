package de.tum.cit.aet.thesis.mock;

import org.springframework.boot.test.context.TestConfiguration;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Profile;
import org.springframework.security.oauth2.jwt.JwtDecoder;

/**
 * Lets the production security chains run in tests without a Keycloak server: the only thing replaced is
 * the decoder that verifies the Keycloak access token presented to the session exchange endpoint. It
 * verifies the HMAC signature and expiry of the tokens produced by
 * {@link BaseIntegrationTest#generateTestAuthenticationHeader}.
 */
@TestConfiguration
@Profile("session-test")
public class SessionTestSecurityConfig {
	@Bean
	public JwtDecoder jwtDecoder() {
		return TestTokens.decoder();
	}
}
