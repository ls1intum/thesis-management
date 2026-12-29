FROM azul/zulu-openjdk:25.0.5.1-jdk AS build
WORKDIR /home/gradle/thesis-management/server

# Copy dependency files first for layer caching
COPY server/gradlew server/build.gradle server/settings.gradle server/gradle.properties ./
COPY server/gradle ./gradle
RUN ./gradlew dependencies --no-daemon

# Copy source code and .git (needed by gradle-git-properties plugin)
COPY .git ../.git
COPY server/src ./src

# SBOMs are generated on the CI runner before this docker build (see
# .github/workflows/build_docker.yml) and picked up by processResources.
# For local builds, run `./gradlew cyclonedxBom` and `pnpm run sbom` first
# to populate these dirs; otherwise the resulting jar has no SBOM data
# and the admin dependency overview is empty.
COPY server/sbom ./sbom
COPY client/sbom ../client/sbom

RUN ./gradlew build -x test -x checkstyleMain -x checkstyleTest --no-daemon

# Unpack the JAR: the JVM loads classes much faster from separate libraries than from a JAR inside a JAR
RUN mkdir /extracted \
  && cp build/libs/*.jar /extracted/server.jar \
  && cd /extracted \
  && java -Djarmode=tools -jar server.jar extract --destination app

FROM azul/zulu-openjdk:25.0.5.1-jre

EXPOSE 8080

# The libraries change less often than the application, so they are a layer of their own
COPY --from=build /extracted/app/lib /app/lib
COPY --from=build /extracted/app/server.jar /app/server.jar

# Start the application once, up to the point where it would accept requests, and store the loaded and linked
# classes in a cache, which makes every later start faster. This must happen in the final image: the cache is
# only valid for the same JVM and the same files. It needs no other service, because nothing connects to the
# database with these settings. If the JVM cannot use the cache, it logs a warning and starts without it.
RUN mkdir /tmp/training && cd /tmp/training \
  && AI_FEATURES_ENABLED=true java -XX:AOTCacheOutput=/app/server.aot -Djava.io.tmpdir=/tmp/training -Dspring.context.exit=onRefresh -jar /app/server.jar \
    --spring.liquibase.enabled=false \
    --spring.jpa.hibernate.ddl-auto=none \
    --spring.jpa.database=POSTGRESQL \
    --spring.jpa.properties.hibernate.boot.allow_jdbc_metadata_access=false \
  && test -s /app/server.aot \
  && cd / && rm -rf /tmp/training

ENTRYPOINT ["java", "-XX:AOTCache=/app/server.aot", "-Djava.security.egd=file:/dev/./urandom", "-jar", "/app/server.jar"]
