# Trivector 360 – Production Deployment & Operations Guide

This guide details the complete procedure for deploying, configuring, securing, and maintaining Trivector 360 on a Linux VPS / Cloud Server (Ubuntu 22.04 / 24.04 LTS).

---

## 1. System Requirements

- **Operating System**: Linux (Ubuntu 22.04 LTS recommended)
- **CPU**: 4 vCPU cores minimum (8 vCPU recommended for concurrent RAG embeddings)
- **RAM**: 8 GB RAM minimum (16 GB recommended)
- **Storage**: 80 GB SSD / NVMe
- **Software**: Docker Engine (v24+) and Docker Compose (v2.20+)

---

## 2. Server Initial Configuration

### 2.1 Update System & Install Docker
```bash
sudo apt update && sudo apt upgrade -y
sudo apt install -y curl git ufw fail2ban jq

# Install Docker
curl -fsSL https://get.docker.com -o get-docker.sh
sudo sh get-docker.sh
sudo usermod -aG docker $USER
```

### 2.2 Configure Firewall (UFW)
```bash
sudo ufw default deny incoming
sudo ufw default allow outgoing
sudo ufw allow 22/tcp    # SSH
sudo ufw allow 80/tcp    # HTTP
sudo ufw allow 443/tcp   # HTTPS
sudo ufw enable
```
*Note: PostgreSQL (5432) and ChromaDB (8000) are placed on an internal Docker network and must never be exposed to public ports.*

---

## 3. Clone Repository & Environment Setup

```bash
cd /opt
sudo git clone <repository-url> trivector360
cd trivector360
sudo chown -R $USER:$USER /opt/trivector360
```

### 3.1 Create Production `.env`
Create `/opt/trivector360/.env` with strong cryptographic secrets:
```ini
PORT=5000
NODE_ENV=production

# Database (Internal Docker network credentials)
POSTGRES_DB=trivector360
POSTGRES_USER=trivector_prod
POSTGRES_PASSWORD=STRONG_RANDOM_POSTGRES_PASSWORD_GENERATE_HERE

# Security & JWT
JWT_SECRET=CRYPTOGRAPHICALLY_SECURE_JWT_SECRET_MIN_64_CHARACTERS_HERE
CLIENT_URL=https://trivector360.yourdomain.com

# AI & Knowledge Base
OPENAI_API_KEY=sk-proj-YOUR_ACTUAL_OPENAI_API_KEY_HERE
OPENAI_MODEL=gpt-4o-mini
CHROMA_URL=http://chroma:8000
```

---

## 4. Launch Production Containers

Run Docker Compose in production daemon mode:
```bash
docker compose -f docker-compose.prod.yml up -d --build
```

Verify service health:
```bash
docker compose -f docker-compose.prod.yml ps
```
All containers (`db`, `chroma`, `api`, `web`) should report `healthy` or `running`.

---

## 5. Domain, HTTPS & SSL Configuration

To terminate SSL with Let's Encrypt / Certbot on the host:
```bash
sudo apt install -y certbot python3-certbot-nginx
```

Configure Nginx or Certbot standalone:
```bash
sudo certbot certonly --standalone -d trivector360.yourdomain.com
```

Mount the SSL certificates into the reverse proxy container or run host Nginx proxying to port 80.

---

## 6. Automated Daily Backups

Set up automated database backups using the included script:
```bash
chmod +x scripts/backup.sh scripts/restore.sh
```

Add a daily cron job at 02:00 AM:
```bash
crontab -e
```
Add the following line:
```cron
0 2 * * * /opt/trivector360/scripts/backup.sh >> /var/log/trivector360_backup.log 2>&1
```

### Disaster Recovery / Database Restoration
To restore a database backup:
```bash
./scripts/restore.sh ./backups/trivector360_backup_20261128_020000.sql.gz
```

---

## 7. Application Update Procedure

When updating the software in production:
```bash
git pull origin main
docker compose -f docker-compose.prod.yml build
docker compose -f docker-compose.prod.yml up -d --no-deps api web
```
Zero downtime is achieved as database volumes and storage remain persistent across updates.
