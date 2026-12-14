"""
Applaa Robot Library — ESP32 / M5Stack Core S3 SE
Version: 1.0.0

Hardware defaults (all configurable via Robot config dict):
  Motor A (left):   PWM on GPIO 13 (forward) / GPIO 14 (backward)
  Motor B (right):  PWM on GPIO 25 (forward) / GPIO 26 (backward)
  Distance sensor:  Trigger GPIO 5, Echo GPIO 18
  Light sensor:     ADC on GPIO 36
  Temperature:      DS18B20 on GPIO 4  (falls back to internal ADC)
  Touch:            GPIO 15 (capacitive)
  Speaker:          GPIO 2 (PWM tone)
  NeoPixel / LED:   GPIO 27, 1 pixel

Usage:
  from applaa_robot import Robot
  robot = Robot()                     # default pin config
  robot = Robot({'motor_a_fwd': 13})  # custom pin
"""

import machine
import time
import random

try:
    from machine import Pin, PWM, ADC
    from neopixel import NeoPixel
    HAS_NEOPIXEL = True
except ImportError:
    HAS_NEOPIXEL = False

# ── Default pin configuration ─────────────────────────────────────────────────

DEFAULT_CONFIG = {
    'motor_a_fwd': 13,  'motor_a_bck': 14,
    'motor_b_fwd': 25,  'motor_b_bck': 26,
    'distance_trig': 5, 'distance_echo': 18,
    'light_pin': 36,
    'temp_pin': 4,
    'touch_pin': 15,
    'speaker_pin': 2,
    'led_pin': 27,
    'motor_freq': 1000,  # PWM frequency Hz
}

# Face expressions → NeoPixel RGB colours
EXPRESSION_COLOURS = {
    'happy':    (0, 255, 0),
    'sad':      (0, 0, 255),
    'thinking': (128, 0, 128),
    'excited':  (255, 165, 0),
    'angry':    (255, 0, 0),
    'alert':    (255, 255, 0),
    'sleep':    (0, 0, 20),
    'calm':     (0, 128, 128),
    'confused': (255, 20, 147),
    'dizzy':    (255, 255, 255),
}

# ── Motor controller ──────────────────────────────────────────────────────────

class Motors:
    def __init__(self, cfg):
        freq = cfg['motor_freq']
        self._a_fwd = PWM(Pin(cfg['motor_a_fwd']), freq=freq, duty=0)
        self._a_bck = PWM(Pin(cfg['motor_a_bck']), freq=freq, duty=0)
        self._b_fwd = PWM(Pin(cfg['motor_b_fwd']), freq=freq, duty=0)
        self._b_bck = PWM(Pin(cfg['motor_b_bck']), freq=freq, duty=0)

    def _duty(self, pct):
        # Convert 0-100% to 0-1023 (ESP32 PWM range)
        return min(1023, max(0, int(pct * 10.23)))

    def _set_pwm(self, pwm, pct):
        pct = min(100, max(0, int(pct)))
        if hasattr(pwm, 'duty_u16'):
            pwm.duty_u16(int(pct * 655.35))
        else:
            pwm.duty(min(1023, max(0, int(pct * 10.23))))

    def _set(self, a_fwd, a_bck, b_fwd, b_bck):
        self._set_pwm(self._a_fwd, a_fwd)
        self._set_pwm(self._a_bck, a_bck)
        self._set_pwm(self._b_fwd, b_fwd)
        self._set_pwm(self._b_bck, b_bck)

    def forward(self, speed=50):
        self._set(speed, 0, speed, 0)

    def backward(self, speed=50):
        self._set(0, speed, 0, speed)

    def left(self, speed=50):
        self._set(0, speed, speed, 0)

    def right(self, speed=50):
        self._set(speed, 0, 0, speed)

    def stop(self):
        self._set(0, 0, 0, 0)

    def turn_left(self, degrees=90):
        # Approximation: 90° ≈ 500ms at 50% speed
        ms = int(degrees * 1000 / 180)
        self.left(50)
        time.sleep_ms(ms)
        self.stop()

    def turn_right(self, degrees=90):
        ms = int(degrees * 1000 / 180)
        self.right(50)
        time.sleep_ms(ms)
        self.stop()

# ── Sensors ───────────────────────────────────────────────────────────────────

class Sensors:
    def __init__(self, cfg):
        self._trig = Pin(cfg['distance_trig'], Pin.OUT)
        self._echo = Pin(cfg['distance_echo'], Pin.IN)
        self._light = ADC(Pin(cfg['light_pin']))
        self._light.atten(ADC.ATTN_11DB)
        self._touch = Pin(cfg['touch_pin'], Pin.IN)
        self._temp_pin = cfg['temp_pin']
        self._last_shake = 0
        self._i2c = None
        self._imu_addr = None
        try:
            from machine import I2C
            self._i2c = I2C(0, scl=Pin(cfg.get('i2c_scl', 22)), sda=Pin(cfg.get('i2c_sda', 21)), freq=400000)
            found = self._i2c.scan()
            if 0x68 in found:  # MPU6050
                self._imu_addr = 0x68
                self._i2c.writeto_mem(0x68, 0x6B, b'\x00')  # wake MPU6050
            elif 0x6B in found:  # QMI8658 (M5Stack CoreS3)
                self._imu_addr = 0x6B
        except Exception:
            self._i2c = None

    def distance(self):
        """Returns distance in cm using HC-SR04."""
        self._trig.value(0); time.sleep_us(2)
        self._trig.value(1); time.sleep_us(10)
        self._trig.value(0)
        start = time.ticks_us()
        while self._echo.value() == 0:
            if time.ticks_diff(time.ticks_us(), start) > 30000:
                return 999  # timeout = nothing detected
        pulse_start = time.ticks_us()
        while self._echo.value() == 1:
            if time.ticks_diff(time.ticks_us(), pulse_start) > 30000:
                return 999
        pulse_end = time.ticks_us()
        duration = time.ticks_diff(pulse_end, pulse_start)
        return round(duration * 0.0171, 1)  # cm

    def light(self):
        """Returns light level 0–100 (0=dark, 100=bright)."""
        raw = self._light.read()
        return round(raw / 40.95)  # 4095 → 100

    def temperature(self):
        """Returns temperature in °C. Tries DS18B20, falls back to estimate."""
        try:
            import ds18x20, onewire
            ow = onewire.OneWire(Pin(self._temp_pin))
            ds = ds18x20.DS18X20(ow)
            roms = ds.scan()
            if roms:
                ds.convert_temp()
                time.sleep_ms(750)
                return round(ds.read_temp(roms[0]), 1)
        except Exception:
            pass
        # Fallback: rough ADC estimate (not accurate, for demos only)
        adc = ADC(Pin(self._temp_pin))
        adc.atten(ADC.ATTN_11DB)
        return round(adc.read() * 0.0488 - 50, 1)

    def touch(self):
        """Returns True if capacitive touch pad is pressed."""
        return self._touch.value() == 0

    def _read_accel_xyz(self):
        if self._i2c and self._imu_addr == 0x68:
            try:
                raw = self._i2c.readfrom_mem(0x68, 0x3B, 6)
                ax = int.from_bytes(raw[0:2], 'big', True) / 16384.0
                ay = int.from_bytes(raw[2:4], 'big', True) / 16384.0
                az = int.from_bytes(raw[4:6], 'big', True) / 16384.0
                return (ax, ay, az)
            except Exception:
                pass
        return (0.0, 0.0, 1.0)

    def shaken(self):
        """Detect shake (> 1.8g acceleration spike) using MPU6050/IMU."""
        mag = self.acceleration_magnitude()
        return mag > 1.8

    def tilted(self, direction=None):
        """Detect tilt (> 0.45g lateral tilt) using MPU6050/IMU."""
        ax, ay, _ = self._read_accel_xyz()
        if direction == 'left':
            return ax < -0.45
        if direction == 'right':
            return ax > 0.45
        return abs(ax) > 0.45 or abs(ay) > 0.45

    def acceleration_magnitude(self):
        """Returns total acceleration in g's from I2C IMU."""
        ax, ay, az = self._read_accel_xyz()
        return round((ax * ax + ay * ay + az * az) ** 0.5, 2)

# ── Voice / output ────────────────────────────────────────────────────────────

class Voice:
    def __init__(self, cfg):
        self._pin = cfg['speaker_pin']

    def say(self, text):
        """Print to serial (USB) — add TTS module for real speech."""
        print(f"[SAY] {text}")
        self.beep(440, 100)

    def play(self, sound_name):
        """Play a named sound — maps to tones for now."""
        tones = {
            'success': [(523, 100), (659, 100), (784, 200)],
            'fail':    [(392, 200), (330, 400)],
            'beep':    [(440, 100)],
            'tada':    [(523, 80), (523, 80), (523, 80), (659, 300)],
            'alert':   [(880, 100), (0, 50), (880, 100)],
        }
        for freq, ms in tones.get(sound_name, [(440, 100)]):
            if freq > 0:
                self.beep(freq, ms)
            else:
                time.sleep_ms(ms)

    def beep(self, freq=440, ms=100):
        try:
            spk = PWM(Pin(self._pin), freq=freq, duty=512)
            time.sleep_ms(ms)
            spk.deinit()
        except Exception:
            pass

    def stop(self):
        try:
            PWM(Pin(self._pin)).deinit()
        except Exception:
            pass

# ── Display ───────────────────────────────────────────────────────────────────

class Display:
    def __init__(self, cfg):
        self._np = None
        if HAS_NEOPIXEL:
            try:
                self._np = NeoPixel(Pin(cfg['led_pin']), 1)
            except Exception:
                pass

    def expression(self, name):
        """Show emotion via NeoPixel colour + serial print."""
        print(f"[SHOW] {name}")
        colour = EXPRESSION_COLOURS.get(name, (128, 128, 128))
        if self._np:
            self._np[0] = colour
            self._np.write()

    def show(self, text):
        """Display text (serial + optional OLED)."""
        print(f"[DISPLAY] {text}")

    def number(self, n):
        print(f"[DISPLAY] {n}")

    def clear(self):
        if self._np:
            self._np[0] = (0, 0, 0)
            self._np.write()

# ── Wireless ──────────────────────────────────────────────────────────────────

class Radio:
    def __init__(self):
        self._inbox = []
        self._esp = None
        try:
            import network, espnow
            sta = network.WLAN(network.STA_IF)
            sta.active(True)
            self._esp = espnow.ESPNow()
            self._esp.active(True)
            self._esp.add_peer(b'\xff\xff\xff\xff\xff\xff')
        except Exception:
            self._esp = None

    def send(self, message):
        payload = str(message)
        print(f"[SEND] {payload}")
        if self._esp:
            try:
                self._esp.send(b'\xff\xff\xff\xff\xff\xff', payload.encode('utf-8'))
            except Exception:
                pass

    def received(self):
        if self._esp:
            try:
                _host, msg = self._esp.recv(0)
                if msg:
                    self._inbox.append(msg.decode('utf-8', 'ignore'))
            except Exception:
                pass
        return len(self._inbox) > 0

    def read(self):
        return self._inbox.pop(0) if self._inbox else None

# ── Persistent memory (flash) ─────────────────────────────────────────────────

class Brain:
    """Simple key-value store using a JSON file in flash."""
    _FILE = '/appyscript_memory.json'

    def __init__(self):
        self._data = {}
        self._load_all()

    def _load_all(self):
        try:
            import json
            with open(self._FILE) as f:
                self._data = json.load(f)
        except Exception:
            self._data = {}

    def _flush(self):
        try:
            import json
            with open(self._FILE, 'w') as f:
                json.dump(self._data, f)
        except Exception:
            pass

    def save(self, key, value):
        self._data[key] = value
        self._flush()

    def load(self, key, default=0):
        return self._data.get(key, default)

    # Legacy aliases
    def remember(self, key, value): self.save(key, value)

# ── Emergency stop ─────────────────────────────────────────────────────────────

def _stop_all_motors(motors, voice, display):
    motors.stop()
    voice.stop()
    display.clear()
    print("[STOP ALL]")

# ── Main Robot class ───────────────────────────────────────────────────────────

class ServoController:
    """50Hz PWM Servo & Gripper controller for ESP32."""
    def __init__(self, cfg):
        self._pins = {'1': cfg.get('servo_1_pin', 19), 'gripper': cfg.get('servo_gripper_pin', 19)}
        self._pwms = {}

    def set_angle(self, channel='1', degrees=90):
        ch = str(channel)
        pin_num = self._pins.get(ch, 19)
        if ch not in self._pwms:
            self._pwms[ch] = PWM(Pin(pin_num), freq=50)
        deg = max(0, min(180, int(degrees)))
        duty_u16 = int(1638 + (deg / 180.0) * (8192 - 1638))
        pwm = self._pwms[ch]
        if hasattr(pwm, 'duty_u16'):
            pwm.duty_u16(duty_u16)
        else:
            pwm.duty(int(duty_u16 / 64))
        print(f"[SERVO] {ch}={deg}")


class Robot:
    """
    Main entry point for AppyScript-generated programs.

    Usage:
        robot = Robot()                       # default pins
        robot = Robot({'motor_a_fwd': 13})    # override specific pin

    Generated code calls:
        robot.move.forward(speed=50)
        robot.move.stop()
        robot.sensor.distance()
        robot.voice.say("Hello!")
        robot.display.expression("happy")
        robot.brain.save("score", score)
        robot.radio.send("hello")
        robot.button_a()
        robot.stop_all()
    """

    def __init__(self, config=None):
        cfg = {**DEFAULT_CONFIG, **(config or {})}
        self.move    = Motors(cfg)
        self.servo   = ServoController(cfg)
        self.sensor  = Sensors(cfg)
        self._gpio_outs = {}
        self.voice   = Voice(cfg)
        self.display = Display(cfg)
        self.radio   = Radio()
        self.brain   = Brain()
        self._cfg    = cfg
        self._btn_a  = Pin(0,  Pin.IN, Pin.PULL_UP)  # Boot button on most ESP32 boards
        self._btn_b  = Pin(35, Pin.IN, Pin.PULL_UP)  # Second button if available

    def button_a(self):
        return self._btn_a.value() == 0

    def button_b(self):
        return self._btn_b.value() == 0

    def pin_write(self, target, state=True):
        """Toggle a named GPIO output (fan, pump, led, relay) safely."""
        pin_map = {'led': 2, 'fan': 26, 'pump': 27, 'relay': 26}
        pin_num = pin_map.get(str(target).lower(), 2)
        if pin_num not in self._gpio_outs:
            self._gpio_outs[pin_num] = Pin(pin_num, Pin.OUT)
        self._gpio_outs[pin_num].value(1 if state else 0)
        print(f"[GPIO] {target}={'ON' if state else 'OFF'}")

    def stop_all(self):
        _stop_all_motors(self.move, self.voice, self.display)

    def begin(self):
        """Called once at startup."""
        print("Applaa Robot ready!")
        self.display.expression("calm")
