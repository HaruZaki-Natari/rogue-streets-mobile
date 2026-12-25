# Rogue Streets Mobile (`v8.0.0` MEGA WORLD)

[![Latest Release](https://img.shields.io/github/v/release/HaruZaki-Natari/rogue-streets-mobile?label=APK%20Release&color=f5a623)](https://github.com/HaruZaki-Natari/rogue-streets-mobile/releases/latest)

An open-world **2.5D top-down pixel-art sandbox RPG** inspired by *Streets of Rogue 2*, *GTA*, and *Retro City Rampage* — built for **Android (APK via Capacitor)** and **Desktop/Mobile browsers** using **TypeScript + HTML5 Canvas + Vite**.

> **ภาษาไทยอยู่ด้านล่าง (Thai section below)**

---

## English

### Download Android APK
- **Latest Release (`v8.0.0`)**: [Releases Page](https://github.com/HaruZaki-Natari/rogue-streets-mobile/releases/latest)
- **Direct Download**: [rogue-streets-v8.0.0.apk](https://github.com/HaruZaki-Natari/rogue-streets-mobile/releases/download/v8.0.0/rogue-streets-v8.0.0.apk)

**Install steps:** Download the APK on Android -> open it -> allow *Install unknown apps* -> launch and play in fullscreen landscape!

---

### What's Inside `v8.0.0`
- **Massive Seamless Open World (`560 × 320` tiles)** with **12 distinct districts**:
  - *Capitol Citadel*, *Downtown Core*, *The Trenches*, *Cliffside Heights*, *Timberwood Wilderness*, *Ironworks Yard*, *Mega Cargo Port*, *Maplewood Suburbs*, *Skyway Airfield*, *Sunset Bayshore*, *Botanical Park*, and *Red Zone Military Base*.
- **20 Weapons (12 Classic + 8 New Wacky Weapons)**:
  - **Classic / Tactical:** Fists, Pipe, Bat, Katana, Taser, 9mm Pistol, Shotgun, SMG, Carbine, Flamer, Molotov, RPG.
  - **New Wacky Chaos (`v8.0.0`):**
    - `PLUNGER` — Sticky melee knockback + stun
    - `GIANT TUNA` — Comedy slap weapon with huge knockback
    - `BANANA GUN` — Slippery ranged stun blaster
    - `PARTY CANNON` — 8-pellet rainbow confetti burst
    - `FREEZE RAY` — Freezes enemies solid
    - `SHRINK RAY` — Sci-fi stun/shrink blaster
    - `TESLA COIL` — Rapid electric arcs
    - `BASS CANNON` — Sonic shockwave AoE launcher
- **20 Rideable Vehicles & Mounts (2.5D Z-Stack Sprites)**:
  - **Classic City Rides:** Sedan, City Taxi, Tuk-Tuk, City Bus, Police Cruiser, SWAT Van, Armored Van, Ambulance, Fire Truck, Pickup, Trash Truck, Ice Cream Truck, Muscle GT, Motorbike.
  - **New Hilarious Mounts & Heavy Rigs (`v8.0.0`):**
    - `MONKEY MOUNT` — Agile hopping monkey with swinging tail
    - `TURBO CHAIR` — Rocket-boosted wheelchair
    - `HOVERBOARD` — Glowing futuristic levitating board
    - `GOLD CART` — VIP resort golf cart
    - `MINI TANK` — Armored turret beast that smashes right through walls
    - `MONSTER TRUCK` — Giant knobby tires and heavy ramming power
- **Dynamic Open-World Systems**:
  - **Destructible Environments** (fences, wood/brick/steel walls, windows, trees, ATMs, fuel tanks, safes, street props).
  - **Auto Mod Garages** (engine, turbo, armor, tires, paint jobs, neon underglow, bribe).
  - **Metro Fast Travel** (11 stations across the city).
  - **Character Customization, Stealth, Farming, Base Building, Crew/Followers, In-Game Radio Stations**, and **Smartphone Apps**.
  - **Factory Assembly Press Minigame**, Safe Cracking, and Hacking minigames.
  - **Random Encounters & Wild Events**: High-Speed Pursuit, Carjacker Chase, Street Race, Armored Van, Turf War, Riot Protest, Building Fire, Smuggler Drop, plus **5 new chaotic events in `v8.0.0`**:
    - *Monkey Stampede*, *Wheelchair Derby*, *Banana Heist*, *Disco Flash Mob*, and *Alien Probe Drop*.
- **Upgraded Graphics Presets & Granular Video Settings (`v8.0.0`)**:
  - 5 One-Tap Presets: **`POTATO (Max FPS)`**, **`LOW`**, **`BALANCED`**, **`HIGH`**, and **`ULTRA (Bloom + Max FX)`**.
  - Individual toggles: **Shadows** (`OFF / BLOB / DYNAMIC`), **Lighting & Bloom** (`OFF / BASIC / BLOOM`), **Post FX** (grading & vignette), **Resolution Scale** (`65%–125%`), FPS counter, Gore level, Screen Shake, and Hitstop.
- **Full Mobile Controls**: Multi-touch twin-stick joysticks, customizable **HUD Layout Editor**, Auto-Aim / Aim-Release options, and Android **Immersive Sticky Fullscreen** (hides status bar & navigation buttons).

---

### Local Development & Build
```bash
npm install
npm run dev       # Start local dev server (port 3000)
npm run build     # Type-check & build production bundle
npm run cap:sync  # Build & sync into Android project
```

To build and publish a new Android APK automatically via GitHub Actions:
```bash
git tag v8.1.0
git push origin v8.1.0
```

---

## ภาษาไทย (Thai)

### ดาวน์โหลดไฟล์ APK สำหรับ Android
- **หน้า Release ล่าสุด (`v8.0.0`)**: [เปิดหน้า Releases](https://github.com/HaruZaki-Natari/rogue-streets-mobile/releases/latest)
- **ดาวน์โหลดตรง**: [rogue-streets-v8.0.0.apk](https://github.com/HaruZaki-Natari/rogue-streets-mobile/releases/download/v8.0.0/rogue-streets-v8.0.0.apk)

**วิธีติดตั้ง:** ดาวน์โหลดไฟล์ `.apk` ลงมือถือ Android -> กดเปิดไฟล์ -> อนุญาต *"ติดตั้งแอปจากแหล่งที่ไม่รู้จัก"* -> เข้าเล่นแบบเต็มจอแนวนอนได้เลย!

---

### เกมนี้มีอะไรน่าเล่นบ้าง? (`v8.0.0 MEGA WORLD`)
เกมแนว **Open-World Sandbox RPG พิกเซล 2.5D** ที่ได้แรงบันดาลใจจาก *Streets of Rogue 2*, *GTA* และ *Retro City Rampage* ให้คุณทำอะไรก็ได้ในเมืองขนาดยักษ์!

- **แผนที่ Open World ไร้รอยต่อขนาดใหญ่ (`560 × 320` tiles)** รวม **12 ย่าน**:
  - *Capitol Citadel (ทำเนียบ)*, *Downtown Core (ใจกลางเมือง)*, *The Trenches (สลัม)*, *Cliffside Heights (ย่านหรู)*, *Timberwood Wilderness (ป่า)*, *Ironworks Yard (โรงงาน)*, *Mega Cargo Port (ท่าเรือ)*, *Maplewood Suburbs (ชานเมือง)*, *Skyway Airfield (สนามบิน)*, *Sunset Bayshore (ชายหาด)*, *Botanical Park (สวนสาธารณะ)* และ *Red Zone Base (ฐานทัพ)*
- **20 อาวุธ (สายลุย 12 + สายปั่นสุดฮา 8 ชิ้นใหม่ใน `v8.0.0`)**:
  - **อาวุธคลาสสิก:** หมัด, ท่อเหล็ก, ไม้เบสบอล, คาตานะ, ปืนช็อตไฟฟ้า (Taser), ปืนพก 9mm, ลูกซอง, SMG, คาร์ไบน์, ปืนพ่นไฟ, ขวดระเบิดเพลิง (Molotov), RPG
  - **อาวุธฮาๆ แปลกๆ มาใหม่:**
    - `PLUNGER` — ที่ดูดส้วมฟาดกระเด็น + สตัน
    - `GIANT TUNA` — ปลาทูน่ายักษ์ตบปลิว
    - `BANANA GUN` — ปืนกล้วยยิงลื่นล้มสตัน
    - `PARTY CANNON` — ปืนใหญ่กระดาษสี 8 นัดกระจาย
    - `FREEZE RAY` — ปืนแช่แข็งศัตรู
    - `SHRINK RAY` — ปืนย่อส่วนสายไซไฟ
    - `TESLA COIL` — ปืนสายฟ้าช็อตถี่
    - `BASS CANNON` — ปืนคลื่นเสียงระเบิดกระจุย
- **20 พาหนะ & สัตว์ขี่สุดเท่/สุดปั่น (โมเดล 2.5D Z-Stack)**:
  - **รถในเมือง:** Sedan, แท็กซี่, ตุ๊กตุ๊ก, รถบัส, รถตำรวจ, รถ SWAT, รถหุ้มเกราะ, รถพยาบาล, รถดับเพลิง, รถกระบะ, รถขยะ, รถไอติม, Muscle GT, มอเตอร์ไซค์
  - **พาหนะ & สัตว์ขี่ใหม่ใน `v8.0.0`:**
    - `MONKEY MOUNT` — ขี่ลิงวิ่งกระโดด หางแกว่ง แขนขยับได้!
    - `TURBO CHAIR` — วีลแชร์ติดจรวดคู่!
    - `HOVERBOARD` — โฮเวอร์บอร์ดนีออนเรืองแสงลอยตัว!
    - `GOLD CART` — รถกอล์ฟ VIP หลังคาทอง!
    - `MINI TANK` — รถถังจิ๋วป้อมปืนชนกำแพงพังยับ!
    - `MONSTER TRUCK` — รถมอนสเตอร์ทรัคล้อยักษ์!
- **ระบบโลกที่มีชีวิต & กิจกรรมเพียบ**:
  - **ทำลายข้าวของได้เกือบทั้งเมือง** (รั้ว, ผนังไม้/อิฐ/เหล็ก, กระจก, ต้นไม้, ตู้ ATM, ถังเชื้อเพลิง, ตู้เซฟ)
  - **อู่แต่งรถ (Auto Mod Garages)** — อัปเครื่อง, เทอร์โบ, เกราะ, ยาง, ทำสี, ไฟใต้ท้องรถนีออน, ติดสินบนลดดาว
  - **รถไฟใต้ดิน (Metro Fast Travel)** 11 สถานีทั่วเมือง
  - **แต่งตัวละคร, ย่อง/Stealth, ทำฟาร์ม, สร้างฐาน, จ้างลูกทีม (Crew), วิทยุในเกม, แอปสมาร์ทโฟน และมินิเกม** (โรงงาน, งัดตู้เซฟ, แฮ็ก)
  - **Random Encounters สุดป่วน** — ไล่ล่าความเร็วสูง, ขโมยรถ, แข่งรถ, สงครามแก๊ง, จลาจล, ไฟไหม้ และ **5 อีเวนต์ใหม่สายปั่นใน `v8.0.0`**:
    - *Monkey Stampede* (ฝูงลิงบุก!), *Wheelchair Derby* (ซิ่งวีลแชร์เทอร์โบ!), *Banana Heist* (กล่องกล้วย+เงินหล่น!), *Disco Flash Mob* (ปาร์ตี้ดิสโก้แจกของ!), *Alien Probe Drop* (UFO ตกพร้อม Hoverboard!)
- **ระบบปรับกราฟิก 5 Presets + ปรับละเอียด (`v8.0.0`)**:
  - Presets: **`POTATO (Max FPS)`**, **`LOW`**, **`BALANCED`**, **`HIGH`**, **`ULTRA (Bloom + Max FX)`**
  - ปรับแยกได้เอง: **Shadows** (`OFF / BLOB / DYNAMIC`), **Lighting & Bloom** (`OFF / BASIC / BLOOM`), **Post FX**, **Resolution Scale** (`65%–125%`), FPS Counter, ระดับเลือด (Gore), กล้องสั่น และ Hitstop
- **ปุ่มควบคุมสำหรับมือถือเต็มรูปแบบ**: Multi-touch Twin-Stick, ตัวปรับตำแหน่งปุ่มเอง (**HUD Layout Editor**), Auto-Aim และ **Immersive Fullscreen** ซ่อนแถบสถานะบนและปุ่ม Home/Back ของ Android ถาวร

---

### การรันบนเครื่องสำหรับนักพัฒนา
```bash
npm install
npm run dev       # รันเล่นบนเบราว์เซอร์ (port 3000)
npm run build     # เช็ก TypeScript และ Build
npm run cap:sync  # Build และ Sync เข้าโปรเจกต์ Android
```

ปล่อยเวอร์ชันใหม่พร้อม Build APK อัตโนมัติผ่าน GitHub Actions:
```bash
git tag v8.1.0
git push origin v8.1.0
```
