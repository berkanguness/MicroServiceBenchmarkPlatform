# ---- Build aşaması ----
FROM eclipse-temurin:21-jdk AS build
WORKDIR /workspace

COPY pom.xml ./pom.xml
COPY services ./services

RUN chmod +x services/PatientService/mvnw \
 && services/PatientService/mvnw -f pom.xml -pl services/PatientService -am \
    -DskipTests package

# ---- Çalışma aşaması ----
FROM eclipse-temurin:21-jre AS runtime
WORKDIR /app

RUN useradd --system --no-create-home appuser
COPY --from=build /workspace/services/PatientService/target/patient-service-*.jar /app/app.jar
USER appuser

EXPOSE 8085
ENTRYPOINT ["java", "-jar", "/app/app.jar"]