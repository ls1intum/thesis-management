package de.tum.cit.aet.thesis.core.utility;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import de.tum.cit.aet.thesis.core.topic.entity.Topic;
import de.tum.cit.aet.thesis.core.topic.repository.TopicRepository;
import de.tum.cit.aet.thesis.mock.BaseIntegrationTest;
import org.hibernate.LazyInitializationException;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.orm.jpa.EntityManagerFactoryUtils;
import org.springframework.test.context.DynamicPropertyRegistry;
import org.springframework.test.context.DynamicPropertySource;
import org.springframework.transaction.support.TransactionSynchronizationManager;
import org.testcontainers.junit.jupiter.Testcontainers;

import jakarta.persistence.EntityManager;
import jakarta.persistence.EntityManagerFactory;

import java.util.UUID;
import java.util.concurrent.atomic.AtomicReference;

@Testcontainers
class BackgroundSessionRunnerTest extends BaseIntegrationTest {
	@DynamicPropertySource
	static void configureDynamicProperties(DynamicPropertyRegistry registry) {
		configureProperties(registry);
	}

	@Autowired
	private BackgroundSessionRunner sessionRunner;

	@Autowired
	private TopicRepository topicRepository;

	@Autowired
	private EntityManagerFactory entityManagerFactory;

	@Test
	void entitiesLoadedInTheSessionLoadTheirLazyAssociations() throws Exception {
		UUID topicId = createTestTopic("Lazy topic");
		AtomicReference<String> groupName = new AtomicReference<>();

		sessionRunner.run(() -> {
			Topic topic = topicRepository.findById(topicId).orElseThrow();
			// The research group of a topic is loaded lazily, by a later statement of the same session.
			groupName.set(topic.getResearchGroup().getName());
		});

		assertThat(groupName.get()).isNotBlank();
	}

	@Test
	void withoutTheSessionTheSameAccessFails() throws Exception {
		UUID topicId = createTestTopic("Detached topic");

		Topic topic = topicRepository.findById(topicId).orElseThrow();

		assertThatThrownBy(() -> topic.getResearchGroup().getName()).isInstanceOf(LazyInitializationException.class);
	}

	@Test
	void theSessionStartsNoTransaction() {
		AtomicReference<Boolean> transactionActive = new AtomicReference<>();
		AtomicReference<Boolean> sessionBound = new AtomicReference<>();

		sessionRunner.run(() -> {
			transactionActive.set(TransactionSynchronizationManager.isActualTransactionActive());
			sessionBound.set(TransactionSynchronizationManager.hasResource(entityManagerFactory));
		});

		assertThat(sessionBound.get()).isTrue();
		assertThat(transactionActive.get()).isFalse();
	}

	@Test
	void theSessionIsClosedAndUnboundAfterwards() {
		AtomicReference<EntityManager> session = new AtomicReference<>();

		sessionRunner.run(() -> session.set(EntityManagerFactoryUtils.getTransactionalEntityManager(entityManagerFactory)));

		assertThat(session.get()).isNotNull();
		assertThat(session.get().isOpen()).isFalse();
		assertThat(TransactionSynchronizationManager.hasResource(entityManagerFactory)).isFalse();
	}

	@Test
	void aFailingTaskStillClosesTheSessionAndPassesTheExceptionOn() {
		AtomicReference<EntityManager> session = new AtomicReference<>();

		assertThatThrownBy(() -> sessionRunner.run(() -> {
			session.set(EntityManagerFactoryUtils.getTransactionalEntityManager(entityManagerFactory));
			throw new IllegalStateException("task failed");
		})).isInstanceOf(IllegalStateException.class).hasMessage("task failed");

		assertThat(session.get().isOpen()).isFalse();
		assertThat(TransactionSynchronizationManager.hasResource(entityManagerFactory)).isFalse();
	}

	@Test
	void aNestedRunReusesTheSessionAndLeavesItOpen() {
		AtomicReference<EntityManager> outer = new AtomicReference<>();
		AtomicReference<EntityManager> inner = new AtomicReference<>();
		AtomicReference<Boolean> openAfterInner = new AtomicReference<>();

		sessionRunner.run(() -> {
			outer.set(EntityManagerFactoryUtils.getTransactionalEntityManager(entityManagerFactory));
			sessionRunner.run(() -> inner.set(EntityManagerFactoryUtils.getTransactionalEntityManager(entityManagerFactory)));
			openAfterInner.set(outer.get().isOpen());
		});

		// As in a web request, where the session belongs to the request and not to the code running within it.
		assertThat(inner.get()).isSameAs(outer.get());
		assertThat(openAfterInner.get()).isTrue();
		assertThat(outer.get().isOpen()).isFalse();
	}
}
