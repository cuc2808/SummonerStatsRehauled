package app.utils;

import io.javalin.http.HttpStatus;
import app.exceptions.ApiException;

import java.io.IOException;
import java.io.InputStream;
import java.util.Properties;

public class Utils {

    public static String getPropertyValue(String propName, String resourceName)  {
        String environmentValue = System.getenv(propName);
        if (environmentValue != null && !environmentValue.isBlank()) {
            return environmentValue.trim();
        }
        if (System.getenv("DEPLOYED") != null) {
            throw new ApiException(HttpStatus.INTERNAL_SERVER_ERROR,
                    String.format("Required environment variable %s is missing.", propName));
        }
        try (InputStream is = Utils.class.getClassLoader().getResourceAsStream(resourceName)) {
            if (is == null) {
                throw new ApiException(HttpStatus.INTERNAL_SERVER_ERROR,
                        String.format("Configuration resource %s was not found. Set %s in the environment or add the local configuration file.", resourceName, propName));
            }
            Properties prop = new Properties();
            prop.load(is);

            String value = prop.getProperty(propName);
            if (value != null) {
                return value.trim();  // Trim whitespace
            } else {
                throw new ApiException(HttpStatus.INTERNAL_SERVER_ERROR, String.format("Property %s not found in %s", propName, resourceName));
            }
        } catch (IOException ex) {
            throw new ApiException(HttpStatus.INTERNAL_SERVER_ERROR, String.format("Could not read property %s.", propName));
        }
    }
}
