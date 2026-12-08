package com.college.enquiry;

import com.college.enquiry.cli.PlatformAdminBootstrapCliRunner;
import com.college.enquiry.cli.PlatformAdminBootstrapPreflight;
import com.college.enquiry.cli.FlywayMigrationCli;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.boot.SpringApplication;
import org.springframework.boot.autoconfigure.SpringBootApplication;
import org.springframework.boot.context.event.ApplicationReadyEvent;
import org.springframework.context.event.EventListener;
import org.springframework.core.env.Environment;


@SpringBootApplication
public class CollegeEnquiryAssistantApplication {

	private static final Logger log = LoggerFactory.getLogger(CollegeEnquiryAssistantApplication.class);

	private final Environment environment;

	public CollegeEnquiryAssistantApplication(Environment environment) {
		this.environment = environment;
	}

	public static void main(String[] args) {
		if (args != null && args.length > 0 && FlywayMigrationCli.COMMAND.equals(args[0])) {
			int exitCode = FlywayMigrationCli.execute(args);
			if (exitCode != 0) {
				System.exit(exitCode);
			}
			return;
		}
		if (args != null && args.length > 0 && PlatformAdminBootstrapCliRunner.COMMAND.equals(args[0])) {
			PlatformAdminBootstrapPreflight.validateBootstrapDatasourceConfiguration();
			PlatformAdminBootstrapPreflight.createApplication(CollegeEnquiryAssistantApplication.class, args).run(args);
			return;
		}
		SpringApplication.run(CollegeEnquiryAssistantApplication.class, args);
	}

	@EventListener(ApplicationReadyEvent.class)
	public void onApplicationReady() {
		String port = environment.getProperty("server.port", "8080");
		String appName = environment.getProperty("spring.application.name", "college-enquiry-assistant");
		log.info("Application '{}' successfully started on port {}", appName, port);
		log.info("Health endpoint: http://localhost:{}/api/v1/health", port);
		log.info("Actuator health: http://localhost:{}/actuator/health", port);
	}
}
