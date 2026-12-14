---
title: "Badge 6: Humanoid Master (Ages 16+ Capstone)"
parent: AppyScript Robotics Academy
nav_order: 7
---

# 👑 Badge 6 — Humanoid Master *(Ages 16+ Capstone)*

> **Mission:** Architect and program a real **12–18 DOF Educational Mini Humanoid Robot** — combining multi-joint servo kinematics, IMU balance stabilization, a multimodal Voice + Vision AI brain, Sim-to-Real simulation, and hard E-STOP safety!

![Badge 6 Capstone — Mini Humanoid Robot Architecture](./assets/humanoid-blueprint.jpg)

| Field | Details |
| :--- | :--- |
| **Target Age** | 16+ / High School Robotics & University Prep (Prerequisite: Badge 5) |
| **Estimated Time** | 10–12 week Capstone Track |
| **Hardware Architecture** | **Compute Brain** (Raspberry Pi 5 / Jetson Orin Nano) + **Real-Time Servo Co-Processor** (ESP32 + PCA9685 16-ch PWM) + **IMU** (MPU6050 / BNO085) + **Hardware E-STOP Switch** |
| **Career Readiness** | Humanoid Kinematics, Sim-to-Real (MuJoCo / Isaac Sim), ROS 2, Physical AI Toolchains, Safety Engineering |

---

## 1. The 5 Subsystems of a Real Humanoid Robot

1. **Multimodal AI Brain (Head / Compute Backpack):** Runs speech-to-text, vision perception, and high-level task planning (emitting safe AppyScript / ROS 2 action primitives).
2. **Real-Time Joint Controller (ESP32 + PCA9685):** Drives 12–18 servo joints (shoulders, elbows, wrists, hips, knees, ankles) at deterministic 50Hz–333Hz PWM.
3. **IMU Balance & Gait Core (Chest):** Reads pitch/roll/yaw at 100Hz+ to keep the Center of Mass (CoM) inside the support polygon during walking and waving.
4. **Sim-to-Real Digital Twin Pipeline (T0 → T3):** Every new walking gait or manipulation policy is trained and validated in simulation (MuJoCo / Isaac Sim / 3D Digital Twin) **before** powering physical actuators.
5. **Hardware E-STOP & Watchdog (Shoulder Kill Switch):** Cuts servo bus power (`VMOT`) in `<10ms` independently of software.

---

## 2. Upper-Body Humanoid Gesture & Balance Sequencing in AppyScript

Use AppyScript's high-level state & servo primitives to choreograph human-safe gestures on the real-time ESP32 co-processor while guarding tilt balance:

```appyscript
-- Badge 6: Humanoid Greeting & Balance Safety Controller
define wave_hello with count
  show happy
  say "Hello! I am your Humanoid Assistant!"
  servo 1 to 135°
  repeat count times
    servo 2 to 60°
    wait 250ms
    servo 2 to 120°
    wait 250ms
  end
  servo 1 to 90°
  servo 2 to 90°
end

define safe_stance
  servo 1 to 90°
  servo 2 to 90°
  close gripper
  show calm
end

when start
  do safe_stance
  play "tada"
end

when button_a pressed
  do wave_hello with 3
end

-- Real-time IMU Balance Guard (triggers if torso tilts > 0.45g)
when tilted
  stop all
  show alert
  say "Balance tilt detected — holding safe stance!"
  do safe_stance
end
```

---

## 3. From AppyScript to Full Sim-to-Real Physical AI (Graduation Path)

| Stage | Toolchain | What the Student Builds |
| :---: | :--- | :--- |
| **Phase A — Kinematics** | AppyScript + ESP32 + PCA9685 | 6-DOF Dual-Arm upper-body wave, pick-and-place, and IMU tilt reflexes |
| **Phase B — Digital Twin** | URDF + Three.js / MuJoCo / Isaac Sim | Virtual bipedal gait testing with zero broken servos |
| **Phase C — Multimodal Brain** | AppyScript MCP + Vision/Voice LLM + ROS 2 | Natural-language command *"Pick up the blue cup and wave"* → verified action plan |
| **Phase D — Safety Sign-Off** | Hardware E-STOP + Current Limiter + Audit Log | Live physical demonstration passing the **Humanoid Master Rubric** |

---

## 4. 👑 Badge 6 Graduation Capstone — *Autonomous Mini Humanoid Assistant*
To earn the **👑 Humanoid Master Certificate**, students must deliver:
1. A documented URDF / wiring schematic with separate logic (`5V/3.3V`) and servo power (`6V–7.4V` BEC) rails + physical E-STOP switch.
2. Verified AppyScript + MicroPython/ROS 2 firmware executing at least 3 parameterized gestures (`define ... with`), live obstacle/vision response, and automatic IMU balance protection (`when tilted → stop all`).
3. A 2-minute live demo video & open-source project README published under Apache 2.0.

---

⬅️ [Badge 5](badge-5-physical-ai-engineer.md) · 👩‍🏫 [Instructor & Classroom Guide](instructor-guide.md)
