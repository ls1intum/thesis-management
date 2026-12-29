package de.tum.cit.aet.thesis.mock;

import org.springframework.security.oauth2.jose.jws.MacAlgorithm;
import org.springframework.security.oauth2.jwt.JwsHeader;
import org.springframework.security.oauth2.jwt.JwtClaimsSet;
import org.springframework.security.oauth2.jwt.JwtDecoder;
import org.springframework.security.oauth2.jwt.JwtEncoder;
import org.springframework.security.oauth2.jwt.JwtEncoderParameters;
import org.springframework.security.oauth2.jwt.MappedJwtClaimSetConverter;
import org.springframework.security.oauth2.jwt.NimbusJwtDecoder;
import org.springframework.security.oauth2.jwt.NimbusJwtEncoder;

import javax.crypto.SecretKey;
import javax.crypto.spec.SecretKeySpec;

import java.nio.charset.StandardCharsets;
import java.time.Instant;
import java.util.HashMap;
import java.util.List;
import java.util.Map;

/** Creates and verifies the tokens that take the place of Keycloak's access tokens in tests. */
final class TestTokens {
	private static final SecretKey KEY =
			new SecretKeySpec("test-secret-key-for-the-jwt-tokens".getBytes(StandardCharsets.UTF_8), "HmacSHA256");
	private static final JwtEncoder ENCODER = NimbusJwtEncoder.withSecretKey(KEY).build();

	private TestTokens() {
	}

	/** Returns a signed token of the user that is valid for an hour. */
	static String create(String universityId, List<String> roles) {
		Instant now = Instant.now();
		JwtClaimsSet claims = JwtClaimsSet.builder()
				.subject(universityId)
				.issuedAt(now)
				.expiresAt(now.plusSeconds(3600))
				.claim("roles", roles)
				.claim("given_name", universityId)
				.claim("family_name", universityId)
				.claim("email", universityId + "@example.com")
				.build();
		JwsHeader header = JwsHeader.with(MacAlgorithm.HS256).type("JWT").build();
		return ENCODER.encode(JwtEncoderParameters.from(header, claims)).getTokenValue();
	}

	/** Returns a decoder that checks the signature and the expiry. The subject is also the user name. */
	static JwtDecoder decoder() {
		NimbusJwtDecoder decoder = NimbusJwtDecoder.withSecretKey(KEY).build();
		var defaults = MappedJwtClaimSetConverter.withDefaults(Map.of());
		decoder.setClaimSetConverter(source -> {
			var claims = new HashMap<>(defaults.convert(source));
			claims.putIfAbsent("preferred_username", claims.get("sub"));
			return claims;
		});
		return decoder;
	}
}
