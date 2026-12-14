---
title: Instructor, Classroom & Parent Guide
parent: AppyScript Robotics Academy
nav_order: 8
---

# 👩‍🏫 Instructor, Classroom & Parent Guide

This guide equips **schools, STEM training institutes, coding clubs, and parents** to run the **AppyScript Robotics Academy** smoothly and safely across Ages 6–16+.

---

## 1. Recommended Hardware Kits by Age & Budget

| Badge / Age | Zero-Cost Option | Recommended Classroom Hardware | Est. Kit Cost |
| :--- | :--- | :--- | :---: |
| **Badge 1 (6–8)** | Browser Simulator | BBC micro:bit V2 or M5Stack CoreS3 | \$20–\$55 |
| **Badge 2 (8–10)** | 3D Digital Twin | 2WD ESP32 or Pico W Rover + HC-SR04 + L298N | \$25–\$40 |
| **Badge 3 (10–12)** | 3D Twin + Virtual Room | Badge 2 Rover + MG90S Servo Gripper + 5V Relay | \$35–\$55 |
| **Badge 4 (12–14)** | Multi-Sim | 2× ESP32 Rovers + MPU6050 I2C IMU (ESP-NOW) | \$60–\$80 |
| **Badge 5 (14–16)** | Sim + MCP | ESP32-S3 / Raspberry Pi 5 + USB Camera | \$80–\$150 |
| **Badge 6 (16+)** | MuJoCo / Isaac Sim | 12–16 DOF Educational Mini Humanoid Kit + PCA9685 + Hardware E-STOP | \$250–\$600 |

---

## 2. Official Badge Assessment Rubric (100 Points — Pass >= 80)

| Criterion | Weight | What Instructors Check |
| :--- | :---: | :--- |
| **1. Clean Compilation & Zero Warnings** | 25 pts | Program passes `node dist/cli.js validate <file.appy>` and `node dist/cli.js compile <file.appy> --strict` |
| **2. Live Simulation & Edge-Case Testing** | 25 pts | Tested with sensor extremes (`--sensor-distance=15`, `--shaken`, `--button-a`) |
| **3. Safe Operation & Recovery** | 25 pts | In simulation, demonstrate a stop, identify a failure and explain recovery. For an approved hardware lab, demonstrate the equivalent checks in the instructor checklist. |
| **4. Original Creativity & Explanation** | 25 pts | Student explains their robot's behavior in plain English & demonstrates Capstone |

---

## 3. Classroom Hardware Safety Checklist (Mandatory Before Power-On)
- [ ] **Common Ground:** Battery negative (`GND`) is tied to ESP32/Arduino `GND`.
- [ ] **Separate Motor Power:** Motors & servos are powered from battery/BEC, never from the MCU's `3.3V` regulator.
- [ ] **3.3V Sensor Protection:** HC-SR04 `ECHO` uses a 1kΩ / 2kΩ voltage divider on 3.3V boards (ESP32, Pico).
- [ ] **Bench Test Lift:** Lift rover wheels off the desk on first flash so a bug cannot send the robot off the table.
- [ ] **Parent Shield Active:** Smart-home IoT labs enforce Tier 1 rate limits and Tier 3 Parent PIN.

---

## 4. Printable Certificate Text (For Training Institutes)

> **CERTIFICATE OF ROBOTICS MASTERY**
> *This certifies that **[Student Name]** has successfully designed, simulated, wired, and programmed their Capstone Robot to earn **Badge [1–6]: [Rank Title]** in the **AppyScript Robotics Academy**.*
> *Verified by Instructor: ___________________ · Date: ____________*

---

⬅️ [Back to Academy Home](index.md)
