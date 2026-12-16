# Phase 9.3 — VPS Provider Comparison

**Date:** 2026-12-16  
**Status:** Proposed (No cloud resources provisioned)

## 1. Comparison Matrix (4 vCPU / 8 GB RAM Target)

| Provider | Plan | Region (India Latency) | Specs | Advertised Base Price | Est. Total Monthly (incl. IPv4/Backups/18% GST) |
| :--- | :--- | :--- | :--- | :--- | :--- |
| **DigitalOcean** | Basic Droplet | **Bangalore (`blr1`)** | 4 vCPU, 8 GB RAM, 160 GB SSD, 5 TB transfer | **$48.00/mo** | ~$57.60/mo (+20% weekly backups) + 18% GST (~$67.97/mo) |
| **Hetzner Cloud** | CPX31 | **Singapore (`sin`)** (no Mumbai/BLR) | 4 vCPU (AMD), 8 GB RAM, 160 GB NVMe | **€30.49–€32.00/mo** (~$33–$35) | ~$34–$36/mo (+€0.50 IPv4 + 20% backups) |
| **Vultr** | Regular Cloud Compute | **Mumbai / Bangalore** | 4 vCPU, 8 GB RAM, 160 GB SSD | **$48.00/mo** (typical; verify live quote) | ~$57.60/mo + 18% GST |
| **AWS Lightsail** | 8 GB Bundle | **Mumbai (`ap-south-1`)** | 2 vCPU (not 4 vCPU), 8 GB RAM, 160 GB SSD | **$44.00/mo** | ~$44/mo + snapshots + 18% GST (~₹4,400–₹4,900/mo) |

## 2. Recommendation
- **Recommended Provider:** **DigitalOcean**
- **Recommended Plan:** **Basic Droplet — 4 vCPU / 8 GB RAM / 160 GB SSD**
- **Recommended Region:** **Bangalore (`blr1`)** — lowest latency for Indian users, native Indian region, predictable $48/mo base pricing, built-in cloud firewall, and 20% automated weekly backups.
- **Estimated Cost:** ~$57.60/mo (~$67.97/mo with 18% GST) | **~$691–$816/year** (exact total requires live provider checkout/GSTIN check).
