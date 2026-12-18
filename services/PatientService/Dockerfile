# ---- Build aşaması ----
FROM eclipse-temurin:21-jdk@sha256:a23dfdaf46f0fed2a5332565fe504fc02cfe0149ca68f6a58722ab96020cf68d AS build
WORKDIR /workspace

COPY pom.xml ./pom.xml
COPY services ./services

RUN chmod +x services/PatientService/mvnw \
 && services/PatientService/mvnw -f pom.xml -pl services/PatientService -am \
    -DskipTests package

# ---- Çalışma aşaması ----
FROM eclipse-temurin:21-jre@sha256:29a28010cbba870b62ada5c495c258393aef8476c9ba886059de4901024bbd6b AS runtime
WORKDIR /app

RUN useradd --system --no-create-home appuser
COPY --from=build /workspace/services/PatientService/target/patient-service-*.jar /app/app.jar
USER appuser

EXPOSE 8085
ENTRYPOINT ["java", "-jar", "/app/app.jar"]