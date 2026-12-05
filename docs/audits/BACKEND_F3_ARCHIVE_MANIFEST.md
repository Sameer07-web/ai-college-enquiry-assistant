# Backend F3 Readiness Archive Manifest

- **Archive Path:** `docs/audits/backend-f3-readiness-review.zip` (`D:\GitHubProjects\ai-college-enquiry-assistant\docs\audits\backend-f3-readiness-review.zip`)
- **Archive Size:** `62,921` bytes
- **Entry Count:** `48` files
- **Integrity Check:** Opened cleanly via `[System.IO.Compression.ZipFile]::OpenRead(...)`; all `48` entries readable with exact uncompressed byte lengths.
- **Excluded Paths Scan:** `EXCLUDED_HITS=0` (excludes `target/`, `.git/`, `node_modules/`, `dist/`, `coverage/`, `logs/`, `.env` files, database dumps, `.pem`/`.key`/`.p12`/`.jks`/`.pfx` certificates, and secrets).

## Included Files (`48` Entries)

| # | Archive Entry | Uncompressed Size (bytes) |
|---:|---|---:|
| 1 | `.env.example` | 400 |
| 2 | `backend/.gitattributes` | 38 |
| 3 | `backend/.gitignore` | 394 |
| 4 | `backend/.mvn/wrapper/maven-wrapper.properties` | 168 |
| 5 | `backend/HELP.md` | 1,601 |
| 6 | `backend/mvnw` | 11,790 |
| 7 | `backend/mvnw.cmd` | 8,292 |
| 8 | `backend/pom.xml` | 2,766 |
| 9 | `backend/README.md` | 13,809 |
| 10 | `backend/src/.gitkeep` | 0 |
| 11 | `backend/src/main/java/com/college/enquiry/CollegeEnquiryAssistantApplication.java` | 1,302 |
| 12 | `backend/src/main/java/com/college/enquiry/config/AppProperties.java` | 1,237 |
| 13 | `backend/src/main/java/com/college/enquiry/config/DatabaseConfigValidator.java` | 2,995 |
| 14 | `backend/src/main/java/com/college/enquiry/controller/EnquiryController.java` | 2,711 |
| 15 | `backend/src/main/java/com/college/enquiry/controller/HealthController.java` | 1,029 |
| 16 | `backend/src/main/java/com/college/enquiry/dto/ApiResponse.java` | 2,216 |
| 17 | `backend/src/main/java/com/college/enquiry/dto/EnquiryRequest.java` | 2,754 |
| 18 | `backend/src/main/java/com/college/enquiry/dto/EnquiryResponse.java` | 2,338 |
| 19 | `backend/src/main/java/com/college/enquiry/dto/HealthResponse.java` | 879 |
| 20 | `backend/src/main/java/com/college/enquiry/dto/ValidationErrorDetail.java` | 942 |
| 21 | `backend/src/main/java/com/college/enquiry/entity/EnquiryEntity.java` | 3,852 |
| 22 | `backend/src/main/java/com/college/enquiry/exception/GlobalExceptionHandler.java` | 7,421 |
| 23 | `backend/src/main/java/com/college/enquiry/exception/InvalidTenantException.java` | 291 |
| 24 | `backend/src/main/java/com/college/enquiry/exception/ResourceNotFoundException.java` | 372 |
| 25 | `backend/src/main/java/com/college/enquiry/repository/EnquiryRepository.java` | 1,170 |
| 26 | `backend/src/main/java/com/college/enquiry/service/EnquiryService.java` | 4,605 |
| 27 | `backend/src/main/java/com/college/enquiry/tenant/CollegeTenant.java` | 2,860 |
| 28 | `backend/src/main/resources/application.yaml` | 880 |
| 29 | `backend/src/main/resources/application-local.yaml` | 427 |
| 30 | `backend/src/main/resources/db/migration/V1__create_enquiries_table.sql` | 780 |
| 31 | `backend/src/main/resources/META-INF/spring.factories` | 99 |
| 32 | `backend/src/test/java/com/college/enquiry/CollegeEnquiryAssistantApplicationTests.java` | 228 |
| 33 | `backend/src/test/java/com/college/enquiry/config/DatabaseConfigValidatorTests.java` | 3,125 |
| 34 | `backend/src/test/java/com/college/enquiry/controller/EnquiryControllerTests.java` | 11,285 |
| 35 | `backend/src/test/java/com/college/enquiry/controller/HealthControllerTests.java` | 2,022 |
| 36 | `backend/src/test/java/com/college/enquiry/dto/ApiResponseSerializationTests.java` | 1,687 |
| 37 | `backend/src/test/java/com/college/enquiry/exception/GlobalExceptionHandlerTests.java` | 3,891 |
| 38 | `backend/src/test/java/com/college/enquiry/repository/EnquiryRepositoryTests.java` | 7,126 |
| 39 | `backend/src/test/java/com/college/enquiry/service/EnquiryPersistenceIntegrationTests.java` | 5,050 |
| 40 | `backend/src/test/java/com/college/enquiry/tenant/CollegeTenantTests.java` | 2,093 |
| 41 | `backend/src/test/resources/application.yaml` | 814 |
| 42 | `compose.yaml` | 77 |
| 43 | `docs/api-outline.md` | 852 |
| 44 | `docs/architecture.md` | 1,292 |
| 45 | `docs/audits/F3_BACKEND_READINESS_AUDIT.md` | 47,761 |
| 46 | `docs/database-design.md` | 1,637 |
| 47 | `docs/deployment/docker-compose.yml` | 920 |
| 48 | `docs/requirements.md` | 1,364 |
