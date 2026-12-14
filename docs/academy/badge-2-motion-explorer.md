---
title: "Badge 2: Motion Explorer (Ages 8-10)"
parent: AppyScript Robotics Academy
nav_order: 3
---

# 🥈 Badge 2 — Motion Explorer *(Ages 8–10)*

> **Mission:** Give your robot wheels, loops, shake reactions, and ultrasonic eyes so it can guard your room and dodge obstacles!

| Field | Details |
| :--- | :--- |
| **Target Age** | 8–10 years (Prerequisite: Badge 1) |
| **Estimated Time** | 4 sessions × 45 minutes |
| **Hardware Needed** | 2WD **ESP32** or **Raspberry Pi Pico W** Rover + HC-SR04 Ultrasonic Sensor |
| **New Words** | `move`, `turn`, `spin`, `stop`, `stop all`, `repeat ... times`, `forever`, `when distance < 30cm`, `when shaken` |

---

## 1. Driving & Turning Safely

You control speed with plain words (`slow`, `half`, `fast`) or percentages (`40%`, `60%`):

```appyscript
when start
  show happy
  move forward at 50% for 2s
  turn right 90°
  move backward at slow for 1s
  stop
end
```

> **Safety Rule:** Always keep indoor bench-testing speeds at **`<= 60%`** and know where your `stop all` emergency stop is!

---

## 2. Teaching Your Robot to Repeat (Loops)

Instead of writing `move forward` and `turn right 90°` four times to drive in a square, use `repeat 4 times`:

```appyscript
when button_a pressed
  show excited
  repeat 4 times
    move forward at 50% for 1s
    turn right 90°
    wait 200ms
  end
  play "tada"
end
```

---

## 3. Guided Lab — The Autonomous Room Guard Rover

Use the ultrasonic distance sensor (`distance`) and shake detector (`shaken`):

```appyscript
-- Autonomous Guard Rover (Badge 2 Capstone)
when distance < 30cm
  say "INTRUDER ALERT!"
  show angry
  play "alert"
  spin right 180°
  wait 1s
  show alert
end

when shaken
  show dizzy
  say "Whoa! Stop shaking me!"
  stop all
end
```

Test it in simulation with an object 20cm away:
```bash
node dist/cli.js simulate guard.appy --sensor-distance=20
```

---

## 4. 🐞 Bug-Hunt Challenge

Why does AppyScript show a warning `[W001]` on this code?
```appyscript
forever
  move forward at 50%
end
```
<details>
<summary>💡 Click to check the answer</summary>

A `forever` loop with no `wait` runs at 100% CPU speed and can freeze the microcontroller! Add `wait 50ms` inside the loop.
</details>

---

## 5. 🏅 Badge 2 Capstone Project — *Obstacle-Dodging Dance Rover*
Build a rover that drives a square patrol (`repeat 4 times`), stops and spins away if `distance < 30cm`, and triggers a `dizzy` emergency `stop all` when shaken.

---

⬅️ [Badge 1](badge-1-spark-starter.md) · ➡️ **Next Up:** [🥇 Badge 3: Smart Inventor (Ages 10–12)](badge-3-smart-inventor.md)
