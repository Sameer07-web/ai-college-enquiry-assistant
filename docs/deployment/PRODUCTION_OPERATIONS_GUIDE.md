# Production Operations Guide

- **Health Check:** `curl -fsS https://your-domain.example.com/api/v1/health`
- **Logs:** `docker compose -f docs/deployment/docker-compose.prod.yml logs -f --tail=100 backend`
- **Backups:** Schedule daily cron `0 2 * * * cd /opt/college-enquiry && bash scripts/deployment/backup.sh`
- **Backup Verification:** `bash scripts/deployment/restore.sh /var/backups/college-enquiry/<timestamp>`
- **Rollback:** `git checkout <previous-commit> && bash scripts/deployment/deploy.sh`
