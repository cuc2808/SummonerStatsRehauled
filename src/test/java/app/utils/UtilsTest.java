package app.utils;

import org.junit.jupiter.api.Test;

import java.nio.charset.StandardCharsets;
import java.nio.file.Path;
import java.util.concurrent.TimeUnit;

import static org.junit.jupiter.api.Assertions.*;

class UtilsTest {
    private static final String PROPERTY = "SUMMONERSTATS_CONFIG_TEST_VALUE";

    @Test
    void productionUsesEnvironmentWithoutAPropertiesFile() throws Exception {
        Result result = readProperty("true", "  environment-test-value  ", "missing.properties");
        assertEquals(0, result.exitCode(), result.output());
        assertEquals("environment-test-value", result.output().trim());
    }

    @Test
    void productionRejectsMissingEnvironmentInsteadOfUsingLocalConfiguration() throws Exception {
        Result result = readProperty("true", null, "deployment-config-test.properties");
        assertNotEquals(0, result.exitCode());
        assertTrue(result.output().contains("Required environment variable " + PROPERTY + " is missing."), result.output());
        assertFalse(result.output().contains("local-test-value"));
    }

    @Test
    void localDevelopmentStillReadsProperties() throws Exception {
        Result result = readProperty(null, null, "deployment-config-test.properties");
        assertEquals(0, result.exitCode(), result.output());
        assertEquals("local-test-value", result.output().trim());
    }

    @Test
    void missingLocalConfigurationHasAnActionableError() throws Exception {
        Result result = readProperty(null, null, "missing.properties");
        assertNotEquals(0, result.exitCode());
        assertTrue(result.output().contains("Configuration resource missing.properties was not found."), result.output());
    }

    private Result readProperty(String deployed, String value, String resource) throws Exception {
        ProcessBuilder builder = new ProcessBuilder(
                Path.of(System.getProperty("java.home"), "bin", "java").toString(),
                "-cp", System.getProperty("surefire.test.class.path", System.getProperty("java.class.path")),
                Probe.class.getName(), resource).redirectErrorStream(true);
        builder.environment().remove("DEPLOYED");
        builder.environment().remove(PROPERTY);
        if (deployed != null) builder.environment().put("DEPLOYED", deployed);
        if (value != null) builder.environment().put(PROPERTY, value);
        Process process = builder.start();
        if (!process.waitFor(15, TimeUnit.SECONDS)) {
            process.destroyForcibly();
            fail("Configuration probe did not exit within 15 seconds");
        }
        return new Result(process.exitValue(), new String(process.getInputStream().readAllBytes(), StandardCharsets.UTF_8));
    }

    private record Result(int exitCode, String output) {}

    public static class Probe {
        public static void main(String[] args) {
            System.out.print(Utils.getPropertyValue(PROPERTY, args[0]));
        }
    }
}
