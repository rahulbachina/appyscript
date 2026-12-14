---
title: "Badge 1: Spark Starter (Ages 6-8)"
parent: AppyScript Robotics Academy
nav_order: 2
---

# 🥉 Badge 1 — Spark Starter *(Ages 6–8)*

> **Mission:** Make your robot wake up, speak, show 10 feelings, play music, and react when you press its buttons!

| Field | Details |
| :--- | :--- |
| **Target Age** | 6–8 years (Zero coding experience required) |
| **Estimated Time** | 3 sessions × 45 minutes |
| **Hardware Needed** | Simulator (free!) or **BBC micro:bit V2** or **ESP32 / M5Stack** |
| **New Words** | `when start`, `when button_a pressed`, `when button_b pressed`, `say`, `show`, `play`, `wait`, `end` |

---

## 1. How Every Robot Story Works

In AppyScript, you talk to your robot in **plain English**. Every story begins with `when ...` and finishes with `end`:

```appyscript
when start
  show happy
  say "Hi! I am your new robot friend!"
  play "tada"
end
```

### The 10 Robot Feelings (`show`)
Your robot can show **10 built-in emotions** on its LED face or NeoPixel light:
`happy` · `excited` · `calm` · `thinking` · `sad` · `angry` · `alert` · `sleep` · `confused` · `dizzy`

---

## 2. Guided Lab — Push My Buttons!

Let's teach your robot to react differently to **Button A** and **Button B**:

```appyscript
when start
  show calm
  say "Press Button A or B!"
end

when button_a pressed
  show excited
  say "Woohoo! High five!"
  play "success"
  wait 1s
  show happy
end

when button_b pressed
  show sleep
  say "Zzz... nap time!"
  play "beep"
end
```

### Try Running It!
```bash
node dist/cli.js simulate pet_buttons.appy --button-a
```

---

## 3. 🐞 Bug-Hunt Challenge (Spot the Mistake!)

Can you spot why this robot won't wake up?
```appyscript
when start
  show happy
  say "Good morning!
end
```
<details>
<summary>💡 Click to check the answer</summary>

Line 3 is missing the closing quotation mark `"` at the end of `"Good morning!"`. AppyScript will tell you `Unterminated string`!
</details>

---

## 4. 🏅 Badge 1 Capstone Project — *My Talking Pet Bot*

To earn your **🥉 Spark Starter Badge**, build a pet robot that:
1. Greets you with `show happy` and `say` when it starts.
2. Plays `"tada"` and shows `excited` when **Button A** is pressed.
3. Takes a nap (`show sleep`) when **Button B** is pressed.
4. Waits `2s` and wakes back up (`show calm`).

---

➡️ **Next Up:** [🥈 Badge 2: Motion Explorer (Ages 8–10)](badge-2-motion-explorer.md)
