---
title: "Badge 4: Autonomy Architect (Ages 12-14)"
parent: AppyScript Robotics Academy
nav_order: 5
---

# 💎 Badge 4 — Autonomy Architect *(Ages 12–14)*

> **Mission:** Engineer reusable parameterized behaviors, multi-state autonomous machines, real ESP32 hardware wiring, IMU balance/tilt sensing, and wireless ESP-NOW robot-to-robot swarms!

| Field | Details |
| :--- | :--- |
| **Target Age** | 12–14 years (Prerequisite: Badge 3) |
| **Estimated Time** | 6 sessions × 60 minutes |
| **Hardware Needed** | 2× ESP32 DevKit / M5Stack Rovers + MPU6050 IMU + HC-SR04 + L298N + Servo Gripper |
| **New Words** | `define ... with`, `do ... with`, `match` / `case`, `wait until`, `send`, `when received`, `when tilted` |

---

## 1. Visual Hardware Wiring — Build the Standard ESP32 Robot

Before flashing autonomous swarm code, wire your ESP32 board using the standard AppyScript pin map:

![ESP32 Robot Wiring Guide — AppyScript Standard Kit](./assets/esp32-wiring-diagram.jpg)

| Module | Signal | ESP32 Pin | Engineering Note |
| :--- | :--- | :---: | :--- |
| **HC-SR04 Ultrasonic** | TRIG / ECHO | `GPIO 5` / `GPIO 18` | Use 1kΩ / 2kΩ voltage divider on ECHO (5V → 3.3V) |
| **L298N Motor Driver** | Left A / Right B | `GPIO 13, 14` / `GPIO 25, 26` | Tie Battery GND to ESP32 GND (**Common Ground**) |
| **Servo Gripper** | 50Hz PWM | `GPIO 19` | Power high-torque servos from external 5V BEC |
| **MPU6050 / QMI8658 IMU** | I2C SDA / SCL | `GPIO 21` / `GPIO 22` | Auto-detected by `applaa_robot.py` for `shaken`/`tilted` |

---

## 2. Parameterized Behaviors (`define ... with`) & State Machines (`match`)

Write clean, modular robotics code like a real software engineer:

```appyscript
define search_sweep with turns
  repeat turns times
    turn right 45°
    wait 250ms
    if distance < 35cm
      stop
      show excited
      send "TARGET_FOUND"
    end
  end
end

when start
  show thinking
  do search_sweep with 4
end

forever
  match distance
    case < 20cm
      stop all
      show angry
      play "alert"
    case 20cm to 50cm
      move forward at slow
      show alert
    default
      move forward at 60%
      show happy
  end
  wait 60ms
end
```

---

## 3. Wireless Robot-to-Robot Swarms (`send` & `when received`)

With ESP-NOW built into `runtime/esp32/applaa_robot.py`, Robot A can broadcast directly to Robot B with millisecond latency and zero Wi-Fi router:

```appyscript
-- Robot B: Swarm Follower
when received
  show excited
  say "Message received from Leader!"
  move forward at 50% for 2s
  open gripper
end
```

---

## 4. 🏅 Badge 4 Capstone Project — *Two-Robot Relay Swarm*
1. Wire and flash two ESP32 rovers using `mpremote`.
2. **Rover A** scans until `distance < 30cm`, grabs a block (`close gripper`), and broadcasts `send "RELAY_GO"`.
3. **Rover B** waits for `when received`, drives forward, and flashes `show excited` + `play "tada"`.

---

⬅️ [Badge 3](badge-3-smart-inventor.md) · ➡️ **Next Up:** [🚀 Badge 5: Physical AI Engineer (Ages 14–16)](badge-5-physical-ai-engineer.md)
