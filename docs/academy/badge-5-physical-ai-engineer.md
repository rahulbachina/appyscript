---
title: "Badge 5: Physical AI Engineer (Ages 14-16)"
parent: AppyScript Robotics Academy
nav_order: 6
---

# 🚀 Badge 5 — Physical AI Engineer *(Ages 14–16)*

> **Mission:** Graduate from reactive scripts to **closed-loop PID control**, **real MicroPython/C++ code inspection**, **ROS 2**, and **AI-Agent-powered robotics via MCP**!

| Field | Details |
| :--- | :--- |
| **Target Age** | 14–16 years (Prerequisite: Badge 4) |
| **Estimated Time** | 8 sessions × 60 minutes |
| **Hardware Needed** | ESP32-S3 / Raspberry Pi 4 or 5 / Jetson Orin Nano + Camera / LiDAR |
| **Key Concepts** | Proportional Control & PID loops, `min`/`max`/`round`/`abs` math, Source Maps, AppyScript MCP Server, ROS 2 (`/cmd_vel`, `/scan`) |

---

## 1. Closed-Loop Proportional Control in AppyScript

Real industrial robots don't just bang between `0%` and `100%` speed — they compute smooth **proportional error** so they slow down gracefully as they approach a wall:

```appyscript
-- Smooth Proportional Wall-Approach Controller
when start
  let target = 25
  show thinking
end

forever
  let err = distance - target
  if err > 5
    -- Clamp speed smoothly between 20% and 75%
    let raw_speed = err * 2
    let safe_speed = max of 20 and min of raw_speed and 75
    let cmd = round safe_speed
    move forward at 50%
    show happy
  else
    stop
    show calm
    say "Target distance reached!"
  end
  wait 50ms
end
```

---

## 2. Peeking Under the Hood — AppyScript → MicroPython / C++ / ROS 2

At Badge 5, students inspect the exact generated code using `--source-map` to bridge cleanly into professional Python & C++ engineering:

```bash
appyscript compile wall_follower.appy --target esp32 --source-map
appyscript compile wall_follower.appy --target arduino --strict
```

| AppyScript Concept | ESP32 MicroPython Runtime | ROS 2 Equivalent |
| :--- | :--- | :--- |
| `when distance < 30cm` | `async def _handler_0_sensor_distance()` | Subscriber on `/scan` (`LaserScan`) |
| `move forward at 60%` | `robot.move.forward(speed=60)` | Publisher on `/cmd_vel` (`Twist`) |
| `stop all` | `robot.stop_all()` | Zero `Twist` + Safety Mux E-STOP |

---

## 3. Connecting AI Agents to Robots via AppyScript MCP

AppyScript ships with a built-in **Model Context Protocol (MCP) Server** (`src/mcp/server.ts`) exposing 7 verified tools (`appyscript_validate`, `appyscript_compile`, `appyscript_simulate`, `appyscript_explain`, `appyscript_hardware_info`, `appyscript_list_targets`, `appyscript_list_keywords`).

```bash
# Start the AppyScript MCP Server for Claude, Gemini, or FreeHand agents:
npx appyscript --mcp
```

Students learn **Agentic Robotics Safety**:
1. Never let an LLM send raw untested motor voltages to real hardware.
2. Always run **`appyscript_validate` → `appyscript_simulate` → Digital Twin check → Human Arming → Real Hardware**.

---

## 4. 🏅 Badge 5 Capstone Project — *AI-Guided Autonomous Rover*
1. Connect an AI coding agent (Claude / Gemini / GeniForge FreeHand harness) to `appyscript --mcp`.
2. Prompt the agent to generate and verify a proportional wall-following + obstacle-avoiding rover.
3. Inspect the generated MicroPython & source map, flash to real ESP32 hardware, and log sensor distance over USB Serial.

---

⬅️ [Badge 4](badge-4-autonomy-architect.md) · ➡️ **Next Up:** [👑 Badge 6: Humanoid Master (Ages 16+ Capstone)](badge-6-humanoid-master.md)
