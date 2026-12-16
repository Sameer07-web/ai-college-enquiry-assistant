# Production Deployment Guide (DigitalOcean `blr1`)

1. **Provision VPS:** Ubuntu 24.04 LTS, 4 vCPU, 8 GB RAM, 160 GB SSD in `blr1`.
2. **Harden SSH & Firewall:** Disable password auth and root login; `ufw allow 22,80,443/tcp && ufw enable`.
3. **Install Docker:** Install Docker Engine + `docker-compose-plugin`.
4. **Clone & Configure:**
   ```bash
   git clone https://github.com/Sameer07-web/ai-college-enquiry-assistant.git /opt/college-enquiry
   cd /opt/college-enquiry
   cp .env.production.example .env.production
   chmod 600 .env.production
   # Populate generated secrets in .env.production
   ```
5. **Deploy & Bootstrap:**
   ```bash
   bash scripts/deployment/deploy.sh
   docker compose --env-file .env.production -f docs/deployment/docker-compose.prod.yml --profile bootstrap run --rm bootstrap
   ```
6. **Reverse Proxy & DNS:** Configure Caddy/Nginx TLS 1.3 for `your-domain.example.com` -> `127.0.0.1:80`, and point Cloudflare DNS `A` records to the VPS IPv4.
