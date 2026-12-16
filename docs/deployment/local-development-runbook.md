# Local Development Runbook

## 1. Prerequisites
- **Java:** JDK `21`
- **Node.js:** Node `20+` / npm
- **Docker Desktop:** Running (`college-enquiry-mysql` on `3306`, `college-enquiry-qdrant` on `6333`)

## 2. Port Assignments
- **Frontend (Vite):** `http://localhost:5173` (proxies `/api` -> `http://localhost:8080`)
- **Backend (Spring Boot):** `http://localhost:8080`
- **MySQL 8.4:** `localhost:3306` (`college_enquiry`)
- **Qdrant:** `localhost:6333`
- **Note on Port `8090`:** On Windows, `WsToastNotification.exe` (Wondershare NativePush) may listen on `8090` and return `HTTP 501`. Do **not** configure Vite or Spring Boot to use `8090`.

## 3. Startup Commands
### Backend (`8080`)
```powershell
$pw = docker exec college-enquiry-mysql sh -c 'printf "%s" "$MYSQL_ROOT_PASSWORD"'
cd backend
$env:DB_HOST="localhost"; $env:DB_PORT="3306"; $env:DB_NAME="college_enquiry"
$env:DB_USERNAME="root"; $env:DB_PASSWORD=$pw
$env:SPRING_PROFILES_ACTIVE="local"; $env:SERVER_PORT="8080"
.\mvnw.cmd clean spring-boot:run
```
*(Use `clean spring-boot:run` if `target/classes` was previously compiled by a newer JDK.)*

### Frontend (`5173`)
```powershell
cd frontend
npm run dev
```

## 4. Health & Smoke Checks
- `GET http://127.0.0.1:8080/api/v1/health` -> `200` (`{"status":"UP",...}`)
- `GET http://localhost:5173/api/v1/public/colleges` -> `200` (`{"data":[],"success":true,...}` while all institutions are `PENDING_REVIEW`)
- `GET http://localhost:5173/api/v1/auth/me` -> `401` (`{"data":null,"message":"Authentication is required","success":false}`)
