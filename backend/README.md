# Backend — Spring Boot REST API

Spring Boot 4 / Java 21 backend service for the **AI College Enquiry Assistant**.

## 1. Current Status & Scope

### Phase 1 — Backend Foundation (Completed)
- **Clean Package Architecture:** Layered under root package `com.college.enquiry`.
- **Health Endpoints:** `GET /api/v1/health` (custom JSON) and `GET /actuator/health` (Spring Boot Actuator).
- **Standardized API Response:** Generic [`ApiResponse<T>`](src/main/java/com/college/enquiry/dto/ApiResponse.java) wrapper (`success`, `message`, `data`, `timestamp`).
- **Centralized Exception Handling:** [`GlobalExceptionHandler`](src/main/java/com/college/enquiry/exception/GlobalExceptionHandler.java) preventing stack trace and SQL leakage.
- **Jakarta Bean Validation:** Request constraints matching relational column definitions.

### Phase 2 — Database Persistence (Approved with Non-Blocking Limitations)
- **Relational Persistence:** Spring Data JPA + Hibernate (`ddl-auto: validate`) verified against MySQL `8.4.13`.
- **Versioned Flyway Migrations:** Schema creation managed via Flyway (`V1__create_enquiries_table.sql`), applied and validated against MySQL `8.4.13`.
- **JPA Entity & Repository:** [`EnquiryEntity`](src/main/java/com/college/enquiry/entity/EnquiryEntity.java) and [`EnquiryRepository`](src/main/java/com/college/enquiry/repository/EnquiryRepository.java).
- **Tenant-Scoped Enquiry Queries:** Custom repository lookups (`findByCollegeId`, `findByEnquiryIdAndCollegeId`, `existsByEnquiryIdAndCollegeId`, `countByCollegeId`) filter by `college_id`. `GET /api/v1/enquiries/{id}` requires the `X-College-Id` header and returns `404` on cross-college lookup without disclosing existence. *(Temporary tenant context only — NOT authentication or authorization.)*
- **Validated Configuration:** Production/default profile fails fast if required `DB_*` environment variables are missing; local defaults are isolated to the `local` profile (`application-local.yaml`).
- **Automated & Live MySQL 8.4.13 Verification:** Automated H2 (`MODE=MySQL`) test suite passes (**45 passed, 0 failed**). Real MySQL `8.4.13` verification also passed: Flyway `V1` applied and validated, Hibernate `ddl-auto: validate` passed, enquiry creation/retrieval and cross-college isolation verified, and persistence across application restart confirmed. *(Non-blocking limitations: `UPDATE`/`DELETE` enquiry endpoints are not implemented, MySQL `TIMESTAMP` rounds sub-second values to whole seconds, and `X-College-Id` is not authentication or authorization.)*

### Explicitly Deferred to Later Phases (Out of Scope for Phase 2)
- **Authentication & Trusted Tenant Resolution (Phase 3+):** Spring Security, JWT authentication, and server-side user-to-college membership checks are **not** implemented yet.
- **Document Ingestion & Extraction:** Apache PDFBox and controlled file storage.
- **Vector Search & LLM RAG:** Chunking, embeddings, Qdrant retrieval, and Spring AI chat orchestration.
- **Frontend UI:** React + TypeScript student chat and admin interfaces.

---

## 2. Technology Stack & Prerequisites

- **Java Development Kit (JDK):** Version 21 (Eclipse Temurin / OpenJDK 21)
- **Framework:** Spring Boot 4.1.1 (Spring Framework 7)
- **Build Tool:** Apache Maven Wrapper (`./mvnw` / `.\mvnw.cmd`)
- **Persistence:** Spring Data JPA, Hibernate ORM
- **Database:** MySQL 8 (runtime), H2 Database (test scope only)
- **Database Migrations:** Flyway (`spring-boot-starter-flyway`, `flyway-mysql`)
- **Key Modules:** Spring Web (MVC), Spring Boot Actuator, Spring Boot Validation
- **Testing:** JUnit Jupiter, Mockito, AssertJ, MockMvc

---

## 3. Package Structure

The backend source code is structured under `com.college.enquiry`:

```
src/main/java/com/college/enquiry/
├── CollegeEnquiryAssistantApplication.java    # Application entry point & startup event logging
├── config/
│   ├── AppProperties.java                     # Strongly-typed configuration properties (prefix: "app")
│   └── DatabaseConfigValidator.java           # Fail-fast validation of required DB env vars
├── controller/
│   ├── HealthController.java                  # Custom health endpoint (GET /api/v1/health)
│   └── EnquiryController.java                 # Enquiry submission & tenant-scoped lookup endpoints
├── dto/
│   ├── ApiResponse.java                       # Generic standardized API response wrapper
│   ├── HealthResponse.java                    # Custom health response DTO
│   ├── EnquiryRequest.java                    # Jakarta-validated enquiry request DTO
│   ├── EnquiryResponse.java                   # Enquiry confirmation response DTO
│   └── ValidationErrorDetail.java             # Field-level validation error details DTO
├── entity/
│   └── EnquiryEntity.java                     # JPA Entity mapping the durable 'enquiries' table
├── exception/
│   ├── GlobalExceptionHandler.java            # Centralized @RestControllerAdvice exception handler
│   ├── InvalidTenantException.java            # 400 Bad Request for missing/invalid tenant context
│   └── ResourceNotFoundException.java         # 404 Not Found domain exception
├── repository/
│   └── EnquiryRepository.java                 # Spring Data JPA Repository with college-scoped queries
├── service/
│   └── EnquiryService.java                    # Enquiry business logic backed by JPA Repository
└── tenant/
    └── CollegeTenant.java                     # Multi-college identifier normalization & validation
```

---

## 4. Database Setup & Environment Variables

### Option A: Local MySQL via Docker Compose
From the repository root, copy `.env.example` to `.env`, set local passwords, and start MySQL:
```bash
docker compose -f deployment/docker-compose.yml up -d mysql
```

### Option B: Manual Local MySQL 8 Setup
If using an existing local MySQL 8 installation instead of Docker, create the database and application user (use your own password):
```sql
CREATE DATABASE college_enquiry CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
CREATE USER 'college_app'@'localhost' IDENTIFIED BY '<your-local-password>';
GRANT ALL PRIVILEGES ON college_enquiry.* TO 'college_app'@'localhost';
FLUSH PRIVILEGES;
```

### Environment Variables
In the default (production-safe) profile (`application.yaml`), there are **no hardcoded database credential defaults**. The application validates configuration on startup and fails fast if required variables are missing.

| Variable | Default (Default Profile) | Default (`local` Profile) | Description |
|---|---|---|---|
| `DB_HOST` | *(required unless `DB_URL` set)* | `localhost` | MySQL hostname or container name |
| `DB_PORT` | `3306` | `3306` | MySQL port |
| `DB_NAME` | *(required unless `DB_URL` set)* | `college_enquiry` | Target database name |
| `DB_USERNAME` | *(required)* | `college_app` | Database username |
| `DB_PASSWORD` | *(required)* | `change_me_local_only` | Database password |
| `DB_URL` | *(constructed from `DB_HOST`/`DB_PORT`/`DB_NAME`)* | *(constructed with `useSSL=false`)* | Full JDBC URL override |
| `FLYWAY_ENABLED` | `true` | `true` | Enables/disables Flyway schema migrations on startup |

For production deployments, provide explicit environment variables (and enable TLS in `DB_URL` if needed). Never activate the `local` profile in staging or production.

---

## 5. Database Schema & Flyway Migrations

Database migrations are located in `src/main/resources/db/migration/`.

### `V1__create_enquiries_table.sql`
```sql
CREATE TABLE enquiries (
    id BIGINT AUTO_INCREMENT PRIMARY KEY,
    enquiry_id VARCHAR(36) NOT NULL,
    college_id VARCHAR(50) NOT NULL,
    student_name VARCHAR(100) NOT NULL,
    student_email VARCHAR(255) NOT NULL,
    category VARCHAR(50) NOT NULL,
    question VARCHAR(1000) NOT NULL,
    status VARCHAR(30) NOT NULL DEFAULT 'RECEIVED',
    received_at TIMESTAMP NOT NULL,
    created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT uk_enquiries_enquiry_id UNIQUE (enquiry_id)
);

CREATE INDEX idx_enquiries_college_id ON enquiries (college_id);
CREATE INDEX idx_enquiries_college_received ON enquiries (college_id, received_at DESC);
CREATE INDEX idx_enquiries_email ON enquiries (student_email);
```

- **`id`**: Surrogate auto-increment primary key for internal indexing.
- **`enquiry_id`**: External public UUID ensuring internal surrogate IDs are not exposed in URLs.
- **`college_id`**: Tenant identifier (`^[a-z0-9-]{2,50}$`). Foreign key to a `colleges` table is deferred until tenant management is introduced.
- **`idx_enquiries_college_id` / `idx_enquiries_college_received`**: Indexes supporting college-scoped queries.

---

## 6. Building and Running

All commands should be executed from the `backend/` directory using the Maven Wrapper.

### Run Automated Tests
```powershell
.\mvnw.cmd clean test
```
*Note: Automated tests use `src/test/resources/application.yaml` with an in-memory H2 database (`MODE=MySQL`) and Flyway migrations. H2 tests do not require a running MySQL server; live MySQL `8.4.13` behavior is verified separately against the Docker MySQL container.*

### Build Executable Package
```powershell
.\mvnw.cmd package
```
Produces `target/college-enquiry-assistant-0.0.1-SNAPSHOT.jar`.

### Start the Application
With explicit environment variables (recommended):
```powershell
$env:DB_HOST="localhost"
$env:DB_PORT="3306"
$env:DB_NAME="college_enquiry"
$env:DB_USERNAME="college_app"
$env:DB_PASSWORD="<your-password>"
java -jar target/college-enquiry-assistant-0.0.1-SNAPSHOT.jar
```
Or using the local development profile (matches `deployment/docker-compose.yml` defaults):
```powershell
.\mvnw.cmd spring-boot:run "-Dspring-boot.run.profiles=local"
```
Or with the packaged JAR:
```powershell
java -jar target/college-enquiry-assistant-0.0.1-SNAPSHOT.jar --spring.profiles.active=local
```

---

## 7. API Endpoints

### Health Endpoints

| Method | Endpoint | Description | Expected Status |
|---|---|---|---|
| `GET` | `/api/v1/health` | Custom service health & version | `200 OK` |
| `GET` | `/actuator/health` | Spring Boot Actuator health check | `200 OK` |

### Enquiry Endpoints

#### 1. Submit an Enquiry (`POST /api/v1/enquiries`)
**Request:**
```json
{
  "collegeId": "mit-coe",
  "studentName": "Rahul Verma",
  "studentEmail": "rahul.verma@example.com",
  "category": "ADMISSIONS",
  "question": "What are the eligibility criteria and key dates for Computer Science 2026?"
}
```

**Success Response (`201 Created`):**
```json
{
  "success": true,
  "message": "Enquiry submitted successfully",
  "data": {
    "enquiryId": "6c3a697e-884f-4a9a-96a0-562c2216216e",
    "collegeId": "mit-coe",
    "studentName": "Rahul Verma",
    "studentEmail": "rahul.verma@example.com",
    "category": "ADMISSIONS",
    "question": "What are the eligibility criteria and key dates for Computer Science 2026?",
    "status": "RECEIVED",
    "receivedAt": "2026-10-19T10:40:29.199756900Z"
  },
  "timestamp": "2026-10-19T10:40:29.201748100Z"
}
```

#### 2. Retrieve Enquiry by ID (`GET /api/v1/enquiries/{id}`)
Requires the `X-College-Id` request header (e.g. `X-College-Id: mit-coe`).

**Success Response (`200 OK`):**
```json
{
  "success": true,
  "message": "Request completed successfully",
  "data": {
    "enquiryId": "6c3a697e-884f-4a9a-96a0-562c2216216e",
    "collegeId": "mit-coe",
    "studentName": "Rahul Verma",
    "studentEmail": "rahul.verma@example.com",
    "category": "ADMISSIONS",
    "question": "What are the eligibility criteria and key dates for Computer Science 2026?",
    "status": "RECEIVED",
    "receivedAt": "2026-10-19T10:40:29.199756900Z"
  },
  "timestamp": "2026-10-19T10:40:29.242781400Z"
}
```

**Missing or Invalid `X-College-Id` Header (`400 Bad Request`):**
```json
{
  "success": false,
  "message": "College identifier is required",
  "data": null,
  "timestamp": "2026-10-19T10:42:02.815515800Z"
}
```

**Non-Existent ID or Mismatched College Scope (`404 Not Found`):**
```json
{
  "success": false,
  "message": "Enquiry not found with ID: 00000000-0000-0000-0000-000000000000",
  "data": null,
  "timestamp": "2026-10-19T10:42:02.815515800Z"
}
```

---

## 8. Multi-College Architecture & Current Security Limitations

1. **Identifier Standard:** Lowercase alphanumeric characters separated by hyphens (2–50 chars, e.g., `mit-coe`, `stanford-eng`), normalized and validated via [`CollegeTenant.requireValid()`](src/main/java/com/college/enquiry/tenant/CollegeTenant.java).
2. **Relational Database Scoping:**
   - The `enquiries` table stores `college_id VARCHAR(50) NOT NULL`.
   - Custom methods in [`EnquiryRepository`](src/main/java/com/college/enquiry/repository/EnquiryRepository.java) (`findByCollegeId`, `findByEnquiryIdAndCollegeId`, `existsByEnquiryIdAndCollegeId`, `countByCollegeId`) require `collegeId`, and `EnquiryService` uses only college-scoped queries. (Standard inherited `JpaRepository` methods such as `findById(Long)` remain part of Spring Data's interface and must not be called in tenant-facing paths without college verification.)
3. **Current Phase 2 Security Limitation (IMPORTANT):**
   - **Client-supplied `collegeId` is temporary requested context only, NOT authentication or authorization.** Any unauthenticated client can still specify an arbitrary `collegeId` when submitting or querying enquiries.
   - Server-side user authentication, JWT/session verification, and trusted user-to-college membership authorization are deferred to later phases. Secure multi-tenancy is **not** complete until server-side authentication and membership enforcement are implemented.
