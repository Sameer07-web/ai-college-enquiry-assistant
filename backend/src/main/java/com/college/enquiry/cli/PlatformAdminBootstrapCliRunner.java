package com.college.enquiry.cli;

import com.college.enquiry.service.PlatformAdminBootstrapService;
import com.college.enquiry.service.PlatformAdminBootstrapService.BootstrapResult;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.boot.CommandLineRunner;
import org.springframework.boot.SpringApplication;
import org.springframework.context.ApplicationContext;
import org.springframework.boot.autoconfigure.condition.ConditionalOnProperty;
import org.springframework.stereotype.Component;

import java.io.Console;
import java.util.Scanner;

/**
 * Explicit CLI command runner for one-time initial Platform Admin provisioning:
 * {@code java -jar application.jar bootstrap-platform-admin}.
 * Normal application startup never triggers provisioning.
 */
@Component
@ConditionalOnProperty(name = "BOOTSTRAP_DB_URL")
public class PlatformAdminBootstrapCliRunner implements CommandLineRunner {

    public static final String COMMAND = "bootstrap-platform-admin";
    private static final Logger log = LoggerFactory.getLogger(PlatformAdminBootstrapCliRunner.class);

    public interface CredentialPrompt {
        String readLine(String label);

        char[] readPassword(String label);
    }

    private final PlatformAdminBootstrapService bootstrapService;
    private final ApplicationContext applicationContext;
    private final CredentialPrompt prompt;

    @org.springframework.beans.factory.annotation.Autowired
    public PlatformAdminBootstrapCliRunner(
            PlatformAdminBootstrapService bootstrapService,
            ApplicationContext applicationContext) {
        this(bootstrapService, applicationContext, defaultPrompt());
    }

    public PlatformAdminBootstrapCliRunner(
            PlatformAdminBootstrapService bootstrapService,
            ApplicationContext applicationContext,
            CredentialPrompt prompt) {
        this.bootstrapService = bootstrapService;
        this.applicationContext = applicationContext;
        this.prompt = prompt;
    }

    @Override
    public void run(String... args) {
        int exitCode = executeIfRequested(args);
        if (exitCode >= 0) {
            int resolved = SpringApplication.exit(applicationContext, () -> exitCode);
            System.exit(resolved);
        }
    }

    /**
     * Returns {@code -1} when normal server startup is requested (command not invoked),
     * {@code 0} on successful provisioning, or {@code 1} on validation/security/claim failure.
     */
    public int executeIfRequested(String... args) {
        if (args == null || args.length == 0 || !COMMAND.equals(args[0])) {
            return -1;
        }
        final PlatformAdminBootstrapPreflight.Options options;
        try {
            options = PlatformAdminBootstrapPreflight.validate(args);
            bootstrapService.validateExecutionEnvironment();
            PlatformAdminBootstrapService.DatabaseTarget target = bootstrapService.verifyDatabaseTarget();
            String confirmationPhrase = target.catalog() + "/"
                    + target.environmentType() + "/" + target.environmentId();
            String confirmation = prompt.readLine("Detected target " + target.displayName() + " / catalog "
                    + target.catalog() + " / verified db identity " + target.environmentType()
                    + " (" + target.environmentId() + ") / server " + target.serverIdentity()
                    + ". Type " + confirmationPhrase + " exactly to continue: ");
            if (!options.expectedCatalog().equals(target.catalog())
                    || !options.expectedEnvironmentType().equals(target.environmentType())
                    || !options.expectedEnvironmentId().equals(target.environmentId())
                    || !options.expectedServerId().equals(target.serverIdentity())
                    || !confirmationPhrase.equals(confirmation)) {
                throw new IllegalStateException("Database target confirmation did not match");
            }
            String fullName = prompt.readLine("Platform Admin Full Name: ");
            String email = prompt.readLine("Platform Admin Email: ");
            char[] password = prompt.readPassword("Platform Admin Password (masked): ");
            BootstrapResult result;
            try {
                bootstrapService.validateInputs(fullName, email, password, "CLI_COMMAND");
                bootstrapService.checkPreMigrationConditions(email);
                result = bootstrapService.bootstrapInitialPlatformAdmin(fullName, email, password, "CLI_COMMAND");
            } finally {
                if (password != null) java.util.Arrays.fill(password, '\0');
            }
            log.info("Initial Platform Admin provisioned successfully: userId={}, source={}",
                    result.userId(), result.executionSource());
            return 0;
        } catch (Exception ex) {
            log.error("Initial Platform Admin bootstrap failed: {}", ex.getMessage());
            return 1;
        }
    }

    private static CredentialPrompt defaultPrompt() {
        return new CredentialPrompt() {
            private final Scanner fallbackScanner = new Scanner(System.in);

            @Override
            public String readLine(String label) {
                Console console = System.console();
                if (console != null) {
                    return console.readLine("%s", label);
                }
                System.out.print(label);
                return fallbackScanner.hasNextLine() ? fallbackScanner.nextLine() : "";
            }

            @Override
            public char[] readPassword(String label) {
                Console console = System.console();
                if (console == null) {
                    throw new IllegalStateException(
                            "Interactive masked Console is required for password input (Console.readPassword)");
                }
                return console.readPassword("%s", label);
            }
        };
    }
}
