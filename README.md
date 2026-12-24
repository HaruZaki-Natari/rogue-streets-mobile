# Rogue Streets Mobile (v5.0)

เกมแนว **Open-World Destructible 2.5D Pixel-Art Sandbox** ที่ได้แรงบันดาลใจจาก *Streets of Rogue 2*  
สร้างด้วย **TypeScript + HTML5 Canvas 2D + Vite + Capacitor (Android APK)**

## ไฮไลต์อัปเดต v5.0 — Metropolis Overhaul
- **UI & Title Screen ใหม่สไตล์ Tactical Urban**:
  - หน้าเริ่มเกมแบบโลโก้โลหะมุมตอกหมุดพร้อมเมนูฝั่งซ้ายบนฉากเมือง 2.5D ที่เคลื่อนไหวจริงตลอดเวลา
  - **Circular Radar Minimap** พร้อมเข็มทิศ **N / E / S / W**, จุดเควส/ค่าหัวแบบกระพริบ และลูกศรบอกทิศทางผู้เล่น
  - ปุ่มควบคุมมือถือแบบวงกลมทรงโค้งรับนิ้วพร้อมไอคอน SVG และสล็อตอาวุธทรงสี่เหลี่ยมกรอบพิกเซล
- **AI สมจริงขึ้น (Realistic Faction & Line-of-Sight)**:
  - การ์ดและนายกเทศมนตรีไม่ยิงผู้เล่นมั่วบนถนนอีกต่อไป (เตือนก่อนเมื่อบุกรุกพื้นที่หวงห้ามใน City Hall)
  - NPC และตำรวจตรวจสอบ **Line-of-Sight** ก่อนยิง ไม่ยิงทะลุกำแพงหรือหลังคาตึกปิด
  - อีเวนต์ `TURF WAR` / `RIOT PROTEST` เป็นการปะทะกันระหว่างแก๊งกับตำรวจจริง ไม่ล็อกเป้าผู้เล่นที่ไม่เกี่ยวข้อง
  - `MAD MANIAC` จะโจมตีเฉพาะเมื่อผู้เล่นเข้าใกล้หรือโจมตีก่อน
- **ระบบรับจ้าง / สัญญาอิสระ (Freelance Contracts)**:
  - เปิดกระดาน `JOBS` เพื่อรับงาน **Bounty**, **Vault Heist**, **Turf Clearance**, **ATM Breacher**, **Wrecking Crew** พร้อมกด `REFRESH` สุ่มงานใหม่ได้เรื่อยๆ
  - เป้าหมาย Bounty และงาน Heist แสดงจุดมาร์กบนเรดาร์มินิแมป
- **12 ยานพาหนะ & อีเวนต์ Armored Van**:
  - `Sedan`, `Taxi`, `Cop Car`, `SWAT Van`, `Armored Van` (รถขนเงินปล้นได้จริง!), `Truck`, `Muscle GT`, `Ambulance`, `Firetruck`, `Garbage Truck`, `Ice Cream Van`, `Bike`
- **เมือง Open World 128×128 & Cutaway Buildings**:
  - อาคาร 22+ หลังแบบเปิด-ปิดหลังคาเมื่อเดินเข้า/ออก พร้อมเฟอร์นิเจอร์ภายใน เซฟ และตู้เอทีเอ็ม
  - ธรรมชาติและพร็อพถนนครบขึ้น: ไฟจราจรเปลี่ยนสี, ป้ายรถเมล์, ตู้ไปรษณีย์, แบริเออร์, ต้นปาล์มชายหาด, ต้นเบิร์ช และต้นไม้ใบไม้ร่วง
  - ระบบแต่งตัวละคร 12+ เลเยอร์ และเซฟเกม **3 สล็อต + Auto-Save**

## การดาวน์โหลดไฟล์ APK
ไปที่แท็บ **Releases** ของ Repository นี้ แล้วดาวน์โหลดไฟล์ `rogue-streets-v*.apk` ไปติดตั้งบน Android ได้ทันที  
(เปิดอนุญาต *Install unknown apps* บนมือถือ และแนะนำเล่นแนวนอน)

## การควบคุม
- **มือถือ (Multi-Touch)**:
  - จอยซ้าย: เดิน / ขับรถ (+ ปุ่มวงกลม `USE` / `DRIVE` ข้างจอยเมื่อเข้าใกล้วัตถุหรือรถ)
  - จอยขวา: **ลากเพื่อเล็ง / ปล่อยเพื่อยิง**
  - ปุ่มรอบวง: `HIT` (ประชิด), `DSH` (พุ่งหลบ), `BMB` (ระเบิด), `BST` (สกิลบูสต์), `MED` (ฮีล), `SWP` (สลับอาวุธ)
- **คอมพิวเตอร์**: `WASD` เดิน, เมาส์เล็ง/คลิกซ้ายยิง, `F/Q` ประชิด, `Space` Dash, `G` ระเบิด, `E` ใช้งาน/ขึ้นรถ, `H` ฮีล, `R` บูสต์, `Tab` สลับอาวุธ

## การพัฒนา & Build
```bash
npm install
npm run dev       # รันบนเบราว์เซอร์ (port 3000)
npm run build     # ตรวจสอบ TypeScript + Build Web bundle
npm run cap:sync  # Build + Sync เข้าโปรเจกต์ Android
```

## การออก Release APK อัตโนมัติ
เมื่ออัปเดตเลข `"version"` ใน `package.json` แล้ว Push เข้าสาขา `main` (หรือสร้าง Tag `v*`) GitHub Actions จะ Build ไฟล์ `rogue-streets-v<version>.apk` และสร้าง **GitHub Release** ให้อัตโนมัติ
