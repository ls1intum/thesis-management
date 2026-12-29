package de.tum.cit.aet.thesis.core.utility;

import org.springframework.http.client.ClientHttpRequestFactory;
import org.springframework.http.client.JdkClientHttpRequestFactory;

import java.net.http.HttpClient;
import java.time.Duration;

/** Request factories for the {@code RestClient}s that call other services, based on the HTTP client of the JDK. */
public final class HttpRequestFactories {
	private static final Duration CONNECT_TIMEOUT = Duration.ofSeconds(30);

	private HttpRequestFactories() {
	}

	/**
	 * Creates a request factory with its own connection pool. It stays on HTTP/1.1, because the JDK client
	 * otherwise asks every plain-http server to upgrade the connection, which some of them answer with an error.
	 *
	 * @param readTimeout how long a request may take until its response has arrived
	 * @return the request factory
	 */
	public static ClientHttpRequestFactory withReadTimeout(Duration readTimeout) {
		HttpClient client = HttpClient.newBuilder()
				.version(HttpClient.Version.HTTP_1_1)
				.connectTimeout(CONNECT_TIMEOUT)
				.build();
		JdkClientHttpRequestFactory factory = new JdkClientHttpRequestFactory(client);
		factory.setReadTimeout(readTimeout);
		return factory;
	}
}
