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

## 1. Calculate a Proportional Command in Simulation

Calculate a proportional command and display it for inspection. This exercise measures the proposed command in simulation. Try 15, 40 and 90 cm. The display should show 0, 30 and 75.

```appyscript
-- Display a proposed speed using a simulated distance reading
when start
  let target = 25
  let err = distance - target
  if err > 5
    -- Clamp speed smoothly between 20% and 75%
    let raw_speed = err * 2
    let safe_speed = max of 20 and min of raw_speed and 75
    let cmd = round safe_speed
    show number cmd
  else
    show number 0
  end
end
```

Save the example as `wall_follower.appy` in your AppyScript checkout.

```bash
node dist/cli.js simulate wall_follower.appy --sensor-distance=15
node dist/cli.js simulate wall_follower.appy --sensor-distance=40
node dist/cli.js simulate wall_follower.appy --sensor-distance=90
```

**Bug hunt** — Change the upper limit to 65 and predict which result changes. Run all three cases to check your prediction.

**Mini-quiz** — Which event in the trace shows the proposed speed? Check whether any movement events appear.

---

## 2. Peeking Under the Hood — AppyScript → MicroPython / C++ / ROS 2

At Badge 5, students inspect the exact generated code using `--source-map` to bridge cleanly into professional Python & C++ engineering:

```bash
node dist/cli.js compile wall_follower.appy --target esp32 --source-map
node dist/cli.js compile wall_follower.appy --target arduino --strict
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
node dist/cli.js --mcp
```

Students learn **Agentic Robotics Safety**:
1. Never let an LLM send raw untested motor voltages to real hardware.
2. Always run **`appyscript_validate` → `appyscript_simulate` → Digital Twin check → Human Arming → Real Hardware**.

---

## 4. 🏅 Badge 5 Capstone Project — *AI-Guided Autonomous Rover*
1. Connect an MCP client to the AppyScript server with `node dist/cli.js --mcp`.
2. Ask the agent to validate the example and simulate all three distances. Compare the predicted command with the display.
3. Inspect the generated MicroPython and source map. Explain what further evidence would be needed to run a feedback controller on a supervised rover.

---

⬅️ [Badge 4](badge-4-autonomy-architect.md) · ➡️ **Next Up:** [👑 Badge 6: Humanoid Master (Ages 16+ Capstone)](badge-6-humanoid-master.md)
