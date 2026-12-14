---
title: AppyScript Robotics Academy
nav_order: 1
has_children: true
---

# 🎓 AppyScript Robotics Academy — From First Blink to Humanoid Master

Welcome to the official **AppyScript Robotics Academy Wiki** — a structured, training-institute-grade curriculum designed to take young builders from their **very first robot greeting at age 6** all the way to **autonomous multi-DOF humanoids and Physical AI systems at age 16+**.

![AppyScript Robotics Academy 6-Badge Roadmap](./assets/academy-roadmap.jpg)

---

## 🏆 The 6-Badge Career & Mastery Ladder

Every student progresses at their own pace through **6 collectible Robotics Badges**. Each badge includes guided AppyScript labs, real-hardware wiring, a **Bug-Hunt Challenge**, a **Mini-Quiz**, and a **Capstone Project** graded with an instructor rubric.

![AppyScript 6 Collectible Robotics Badges](./assets/badges-collection.jpg)

| Badge | Rank | Recommended Age | Focus & AppyScript Mastery | Hardware Path | Capstone Robot |
| :---: | :--- | :---: | :--- | :--- | :--- |
| **🥉 1** | [**Spark Starter**](badge-1-spark-starter.md) | **6–8 yrs** | `when start`, `say`, `show` (10 emotions), `play`, `wait`, `button_a` / `button_b` | Simulator / micro:bit V2 / ESP32 | **Talking Pet Companion** |
| **🥈 2** | [**Motion Explorer**](badge-2-motion-explorer.md) | **8–10 yrs** | `move`, `turn`, `spin`, `repeat`, `forever`, `when distance < 30cm`, `shaken` | 2WD ESP32 or Pico W Rover | **Room Guard & Dance Rover** |
| **🥇 3** | [**Smart Inventor**](badge-3-smart-inventor.md) | **10–12 yrs** | `let`/`set`, `save`/`load`, `list`, `servo`, `open/close gripper`, `turn fan on`, Smart Home + Parent Shield | ESP32 + Servo Gripper + Smart Lights | **Gripper Arm & Smart Room** |
| **💎 4** | [**Autonomy Architect**](badge-4-autonomy-architect.md) | **12–14 yrs** | `define ... with`, `match`/`case`, `wait until`, real IMU (`tilted`/`shaken`), ESP-NOW radio swarms | Multi-board ESP32 / Arduino Kits | **Wireless Relay Swarm** |
| **🚀 5** | [**Physical AI Engineer**](badge-5-physical-ai-engineer.md) | **14–16 yrs** | Closed-loop PID control, sensor fusion, AppyScript → MicroPython/C++ → ROS 2, AI Agents & MCP tools | ESP32-S3 / Raspberry Pi + Camera | **AI-Guided Autonomous Bot** |
| **👑 6** | [**Humanoid Master**](badge-6-humanoid-master.md) | **16+ Capstone** | 12–18 DOF servo kinematics, IMU balance & gait sequencing, Voice+Vision AI brain, Sim-to-Real & E-STOP | Mini Bipedal / Upper-Body Humanoid | **Autonomous Humanoid Assistant** |

---

## ⚡ Quick Start in 3 Minutes (For Kids, Parents & Teachers)

### Step 1 — Install AppyScript CLI (or Open a Web Studio)
```bash
npm install -g appyscript
```

### Step 2 — Write Your First Robot Story (`hello.appy`)
```appyscript
when start
  show happy
  say "Hello! I am alive!"
  play "tada"
end
```

### Step 3 — Test in Simulator, Then Compile to Real Hardware
```bash
# Test without any hardware plugged in:
appyscript simulate hello.appy

# Compile to ESP32 MicroPython (or pico, microbit, arduino, circuitpython, home):
appyscript compile hello.appy --target esp32
```

---

## 📚 Academy Directory
- 🥉 [Badge 1: Spark Starter (Ages 6–8)](badge-1-spark-starter.md)
- 🥈 [Badge 2: Motion Explorer (Ages 8–10)](badge-2-motion-explorer.md)
- 🥇 [Badge 3: Smart Inventor (Ages 10–12)](badge-3-smart-inventor.md)
- 💎 [Badge 4: Autonomy Architect (Ages 12–14)](badge-4-autonomy-architect.md)
- 🚀 [Badge 5: Physical AI Engineer (Ages 14–16)](badge-5-physical-ai-engineer.md)
- 👑 [Badge 6: Humanoid Master (Ages 16+ Capstone)](badge-6-humanoid-master.md)
- 👩‍🏫 [Instructor, Classroom & Parent Guide (Rubrics, Kits & Safety)](instructor-guide.md)
