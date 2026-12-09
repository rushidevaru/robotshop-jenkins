# Stage 1: Use Maven and Java 8 to compile and package the shipping application.
FROM maven:3.8.6-openjdk-8 AS build

# Set the working directory inside the build image.
WORKDIR /app

# Copy Maven project files into the image.
COPY pom.xml .
COPY src ./src

# Build the application JAR without running tests.
RUN mvn -B package -DskipTests

# Stage 2: Use a Java 8 runtime image to run the packaged application.
FROM eclipse-temurin:8-jre

# Set the runtime working directory.
WORKDIR /app

# Copy the JAR produced in the build stage into the runtime image.
COPY --from=build /app/target/shipping-1.0.jar app.jar

# Document the port used by the shipping application.
EXPOSE 8080

# Start the shipping application when the container runs.
CMD ["java", "-jar", "app.jar"]
