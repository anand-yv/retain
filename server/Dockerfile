# syntax=docker/dockerfile:1
# ---- build (the Maven cache mount keeps dependencies between builds)
FROM maven:3.9-eclipse-temurin-21 AS build
WORKDIR /app
COPY pom.xml .
RUN --mount=type=cache,target=/root/.m2 mvn -B -q dependency:resolve
COPY src ./src
RUN --mount=type=cache,target=/root/.m2 mvn -B -q -DskipTests package && cp target/retain-server-*.jar /app/app.jar

# ---- run
FROM eclipse-temurin:21-jre-alpine
RUN addgroup -S retain && adduser -S retain -G retain
WORKDIR /app
COPY --from=build /app/app.jar app.jar
USER retain
EXPOSE 8081
HEALTHCHECK --interval=10s --timeout=3s --start-period=30s --retries=5 \
  CMD wget -qO- http://127.0.0.1:8081/actuator/health || exit 1
ENV SPRING_PROFILES_ACTIVE=prod
ENTRYPOINT ["java", "-XX:MaxRAMPercentage=60", "-XX:+UseSerialGC", "-Xss512k", "-jar", "app.jar"]
