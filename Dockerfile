FROM eclipse-temurin:21-jdk-noble AS build
WORKDIR /app
COPY pom.xml .
RUN mvn -B -q dependency:go-offline
COPY src ./src
RUN mvn -B -DskipTests package

FROM eclipse-temurin:21-jre-noble
RUN groupadd --system rovark && useradd --system --gid rovark rovark
WORKDIR /app
COPY --from=build --chown=rovark:rovark /app/target/rovark.jar ./rovark.jar
USER rovark
EXPOSE 8080
ENTRYPOINT ["java", "-XX:MaxRAMPercentage=75.0", "-jar", "rovark.jar"]
