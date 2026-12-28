# WhatsApp Bridge on Oracle Always Free — Mark's exact steps

Free forever if you stay inside Always Free limits and never tap
"Upgrade to Pay As You Go". Bridge needs almost nothing: 1 OCPU / 6 GB is
plenty (current Always Free Ampere A1 pool: 2 OCPU / 12 GB total).

## ⚠️ Card warning (read first)
- Oracle asks for a **credit card, or debit card that works like a credit
  card**, for identity verification. PIN-only debit, virtual, single-use
  and prepaid cards are usually rejected.
- Oracle may place a **small temporary authorization hold** (about US$1).
  It is not a charge; your bank removes it in about 3–5 days.
- You are **not charged** unless you upgrade to Pay As You Go. Do not tap
  any "Upgrade" button.
- Always Free resources only work in your **home region**, chosen at
  signup and **cannot be changed later**.

## 1) Sign up (Mark, ~10 minutes)
1. Open https://www.oracle.com/cloud/free/ → **Start for free**.
2. Country: **United Arab Emirates**. Name + email (use
   vampiee001@gmail.com so all free accounts stay together) → verify email
   link (expires in ~30 minutes).
3. Set password, cloud account name e.g. `vampiee`.
4. **Home Region: UAE East (Dubai)** — if Dubai is not offered, choose
   **UAE Central (Abu Dhabi)**; if neither, **Saudi Arabia West (Jeddah)**,
   then **India West (Mumbai)**. Pick the closest one shown; it is permanent.
5. Address + mobile number → enter the SMS code.
6. Add card for verification (see warning above) → accept terms →
   **Start my free trial**.
7. Wait for the "account ready" email, then sign in to the OCI Console.

## 2) Create the free server (exact taps)
1. Console menu ☰ → **Compute → Instances → Create instance**.
2. Name: `vampiee-whatsapp`.
3. Image: **Canonical Ubuntu 24.04** (Change image if needed).
4. Shape: **Change shape → Ampere → VM.Standard.A1.Flex → 1 OCPU, 6 GB**
   (must show "Always Free eligible"). If you see "Out of host capacity",
   retry later or try another Availability Domain — do not pick a paid shape.
5. Networking: keep defaults, **Assign a public IPv4 address: Yes**.
6. SSH keys: **Generate a key pair for me → Save private key** (keep the
   .key file safe, never send it in chat) → or upload your own public key.
7. Boot volume: default (≤50 GB, inside 200 GB free). **Create**.
8. When state = **Running**, copy the **Public IP address**.
9. Security list: leave only **SSH (22)** open. The bridge needs no inbound
   ports (QR page is localhost + SSH tunnel only).

## 3) Install the bridge (Spark can drive this with Mark watching)
From a terminal (Mark's laptop, or Spark guiding):
```bash
ssh -i <private-key-file> ubuntu@<PUBLIC-IP>
git clone -b whatsapp-bridge https://github.com/Vampiee001/EstatePulse-.git
cd EstatePulse-/whatsapp-bridge
./install.sh        # installs Docker first run; log out/in, run again
docker compose logs -f
```
Optional auto-start on reboot:
```bash
sudo cp systemd/vampiee-whatsapp-bridge.service /etc/systemd/system/
sudo mkdir -p /opt && sudo ln -sfn "$PWD" /opt/vampiee-whatsapp-bridge
sudo systemctl enable vampiee-whatsapp-bridge
```

## 4) Scan the QR (Mark, 1 minute)
1. `docker compose logs -f` shows a QR code in the terminal.
   (Or SSH tunnel: `ssh -L 8787:127.0.0.1:8787 -i <key> ubuntu@<PUBLIC-IP>`,
   open http://127.0.0.1:8787/?token=<BRIDGE_ADMIN_TOKEN from .env>.)
2. Phone WhatsApp (number +971585538382) → **Settings → Linked devices →
   Link a device** → scan.
3. Log shows `connected as …8382`. Done — test: message the number from
   another phone "Hi, interested in KORE off-plan" → one welcome reply,
   lead appears in EstatePulse Pipeline (Cloudflare). A second message
   within 24h gets no second welcome. Personal chats are ignored.

## Security rules
- Never share the SSH private key, `.env`, or `data/auth` (WhatsApp
  session). They live only on the VM, gitignored.
- Keep port 8787 closed to the internet (compose binds 127.0.0.1 only).
- Ubuntu updates: `sudo apt update && sudo apt upgrade -y` monthly.
- This is an unofficial WhatsApp Web linked device: 1-to-1 welcome
  acknowledgement only, max 30/hour, no bulk/broadcast — that protects
  Mark's number. It cannot post to WhatsApp Channels/groups/status.
- Idle Always Free VMs can be reclaimed by Oracle; the bridge's constant
  WhatsApp connection counts as activity, but check monthly.
- Backup: copy `data/` (auth + claims) somewhere private before rebuilding
  the VM, or simply re-scan the QR on the new VM.
