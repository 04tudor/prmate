FROM eclipse-temurin:21-jdk

WORKDIR /app

COPY back-end/target/*.jar app.jar

COPY front-end/build/ /app/static/

EXPOSE 8080

CMD ["java", "-jar", "app.jar"]
