package de.tum.cit.aet.thesis.core.utility;

import org.springframework.orm.jpa.EntityManagerFactoryUtils;
import org.springframework.orm.jpa.EntityManagerHolder;
import org.springframework.stereotype.Component;
import org.springframework.transaction.support.TransactionSynchronizationManager;

import jakarta.persistence.EntityManager;
import jakarta.persistence.EntityManagerFactory;

/**
 * Gives work outside a web request the persistence session that a request has through open-in-view.
 *
 * <p>Services do not run in a transaction (every repository call is its own short transaction), so entities
 * loaded by one call can load their lazy associations in a later call only while a session is open. A web request
 * keeps one open for its whole duration; scheduled jobs have none, and would fail with a
 * {@code LazyInitializationException} as soon as, for example, a mail is rendered from a loaded entity. Running such
 * a job through this class opens the same kind of session, which is bound to the thread, and closes it afterwards.
 * No transaction is started and no database connection is held between statements.
 */
@Component
public class BackgroundSessionRunner {
	private final EntityManagerFactory entityManagerFactory;

	/**
	 * Injects the entity manager factory sessions are created from.
	 *
	 * @param entityManagerFactory the entity manager factory
	 */
	public BackgroundSessionRunner(EntityManagerFactory entityManagerFactory) {
		this.entityManagerFactory = entityManagerFactory;
	}

	/**
	 * Runs the task with an open session. A session that is already bound to the thread, as in a web request, is
	 * used as it is and left open.
	 *
	 * @param task the work to run
	 */
	public void run(Runnable task) {
		if (TransactionSynchronizationManager.hasResource(entityManagerFactory)) {
			task.run();
			return;
		}

		EntityManager entityManager = entityManagerFactory.createEntityManager();
		TransactionSynchronizationManager.bindResource(entityManagerFactory, new EntityManagerHolder(entityManager));
		try {
			task.run();
		} finally {
			TransactionSynchronizationManager.unbindResource(entityManagerFactory);
			EntityManagerFactoryUtils.closeEntityManager(entityManager);
		}
	}
}
