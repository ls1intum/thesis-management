FROM azul/zulu-openjdk-alpine:25.0.5.1-jdk AS build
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

# Store the files in the libraries without compression. The layers of the image are compressed as a whole, which works
# much better this way: a third less to download, for more space on the disk. Order and dates of the files are fixed,
# so that the layer stays the same as long as the libraries do.
RUN apk add --no-cache zip && cd /extracted/app/lib && for jar in *.jar; do \
    mkdir /unpacked && unzip -qo "$jar" -d /unpacked \
    && (cd /unpacked && { echo META-INF/MANIFEST.MF; find . -type f ! -path ./META-INF/MANIFEST.MF | sed 's|^\./||' | LC_ALL=C sort; } \
      | zip -q -0 -X /unpacked.jar -@) \
    && touch -r "$jar" /unpacked.jar && mv /unpacked.jar "$jar" && rm -r /unpacked || exit 1; \
  done && touch -d @0 .

# A Java runtime with only the modules that the server needs. The one of the vendor also contains a compiler, a debugger
# and other tools. java.se has everything of the Java standard; the others are for more character sets and languages,
# diagnosis in production (jcmd, Flight Recorder), and libraries that use internal functions of the JDK. If a library
# needs another module, it fails with "module not found" or NoClassDefFoundError: add the module here. Names of months,
# countries and so on are only included in English and German.
RUN jlink --no-header-files --no-man-pages --include-locales=en,de --output /jre --add-modules java.se,\
jdk.charsets,jdk.crypto.ec,jdk.localedata,jdk.naming.dns,jdk.net,jdk.nio.mapmode,jdk.unsupported,jdk.zipfs,\
jdk.jcmd,jdk.jfr,jdk.management,jdk.management.agent,jdk.management.jfr

FROM alpine:3.25.1

# Java needs these to draw text in images
RUN apk add --no-cache fontconfig freetype font-dejavu

ENV LANG=en_US.UTF-8 JAVA_HOME=/opt/java PATH=/opt/java/bin:$PATH
COPY --from=build /jre /opt/java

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

# Prepare the queries of a repository when it is used for the first time, which saves almost a third of the startup time.
# Everywhere else, for example in the tests, the server checks all queries when it starts. This comes after the training
# run, so that the cache also contains what the queries need.
ENV SPRING_DATA_JPA_REPOSITORIES_BOOTSTRAP_MODE=lazy

ENTRYPOINT ["java", "-XX:AOTCache=/app/server.aot", "-Djava.security.egd=file:/dev/./urandom", "-jar", "/app/server.jar"]
