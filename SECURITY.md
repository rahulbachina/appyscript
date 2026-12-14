# Security & Physical Hardware Safety Policy

AppyScript compiles code that runs on **real physical robots and smart-home IoT devices** used by children and schools. We treat both software security and physical safety as critical.

## Reporting a Vulnerability or Hardware Safety Issue

Please **do not** open a public GitHub issue for security vulnerabilities (e.g., Parent PIN bypasses, code injection in generated Python/C++, or unsafe motor/voltage behavior).

Instead, report privately via **GitHub Security Advisories** (`Security` tab → `Report a vulnerability`) or email the maintainer (`rahul.bachin@gmail.com`). We aim to acknowledge reports within 48 hours.

## Non-Negotiable Hardware Safety Guardrails
- Generated robot code must always support `stop` / `stop all` emergency stop.
- Smart-home and IoT integrations must enforce tier-based access control, rate limiting, and parent PIN verification for guarded devices.
- Never hardcode Wi-Fi passwords, API keys, or cloud tokens in examples or tests.
