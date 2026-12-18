# Start with Amazon Corretto 25 Alpine base image
FROM amazoncorretto:25-alpine

# Install curl on Alpine
RUN apk add --no-cache curl

# Copy the jar file into the image
COPY target/app.jar /app.jar

# Expose the port your app runs on
EXPOSE 7070

HEALTHCHECK --interval=30s --timeout=5s --start-period=60s --retries=3 CMD curl --fail --silent http://127.0.0.1:7070/auth/test > /dev/null || exit 1

# Command to run your app
CMD ["java", "-jar", "/app.jar"]
