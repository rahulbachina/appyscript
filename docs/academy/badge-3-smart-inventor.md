---
title: "Badge 3: Smart Inventor (Ages 10-12)"
parent: AppyScript Robotics Academy
nav_order: 4
---

# 🥇 Badge 3 — Smart Inventor *(Ages 10–12)*

> **Mission:** Add memory, variables, servo gripper arms, GPIO relays/fans, and Smart Home IoT automations protected by a Parent Safety Shield!

| Field | Details |
| :--- | :--- |
| **Target Age** | 10–12 years (Prerequisite: Badge 2) |
| **Estimated Time** | 5 sessions × 50 minutes |
| **Hardware Needed** | ESP32 + Servo Gripper (GPIO 19) + Relay/Fan + Optional Smart Lights |
| **New Words** | `let`, `set`, `change ... by`, `save`, `load`, `if / else`, `!=`, `is not`, `servo`, `open gripper`, `close gripper`, `turn <device> on/off` |

---

## 1. Robot Brain Memory (`let`, `change`, `save`, `load`)

Variables let your robot count scores, track missions, and **remember** values even after you unplug the battery (`save` / `load` writes to ESP32 flash or Arduino EEPROM!):

```appyscript
when start
  let deliveries = 0
  load deliveries
  say "Total deliveries so far: {deliveries}"
end

when button_a pressed
  open gripper
  wait 500ms
  close gripper
  change deliveries by 1
  save deliveries
  show excited
  say "Package #{deliveries} grabbed!"
  play "success"
end
```

---

## 2. Servos, Grippers & Real IoT Outputs

AppyScript v2.5 gives you direct physical control over **servo joints**, **robotic grippers**, and **GPIO devices** (fans, water pumps, LEDs):

```appyscript
when start
  servo 1 to 90°
  open gripper
end

when temperature > 28
  turn fan on
  show alert
  say "Hot room! Cooling fan ON"
end

when temperature <= 26
  turn fan off
  show calm
end
```

---

## 3. Smart Home IoT & The 3-Tier Parent Shield (`--target home`)

Compile your AppyScript to `--target home` to control real smart lights and room devices safely:

```appyscript
when start
  -- Study mode lighting (Tier 1 Play — kids free, rate-limited 10/min)
  set bedroom_light to "blue"
  set desk_lamp to 85
  say "Study mode activated!"
end

when timer 15s
  set bedroom_light to "warm"
end
```

> **Safety Invariant:** Tier 1 devices (lights, speakers) are safe for kids (max 10 commands/min). Tier 2 (thermostat) requires a Parent Grant. Tier 3 (door locks, alarms) requires a **fresh scrypt-hashed Parent PIN** on every single command.

---

## 4. 🏅 Badge 3 Capstone Project — *Delivery Gripper Bot + Smart Room*
1. Program a robot that drives to a target, closes its gripper (`close gripper`), increments and `save`s its `deliveries` counter, and turns on a status fan/LED when `temperature > 28`.
2. Write a companion `--target home` script that flashes your `bedroom_light` green when a delivery succeeds!

---

⬅️ [Badge 2](badge-2-motion-explorer.md) · ➡️ **Next Up:** [💎 Badge 4: Autonomy Architect (Ages 12–14)](badge-4-autonomy-architect.md)
