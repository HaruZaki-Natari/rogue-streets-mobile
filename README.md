# Rogue Streets Mobile

เกมแนว **Open-World Destructible Pixel-Art Sandbox** ที่ได้แรงบันดาลใจจาก *Streets of Rogue 2*
สร้างด้วย **TypeScript + HTML5 Canvas 2D + Vite + Capacitor (Android APK)**

## ฟีเจอร์เด่น
- **ภาพ 3/4 Top-Down Pixel Art** พร้อมแสงเงา วงจรกลางวัน/กลางคืน ไฟถนน และไฟหน้ารถ
- **แผนที่สุ่ม (Procedural Open World)** แบ่งโซน City Hall, Downtown, Slums, Forest และ Beach
- **ทำลายแมพได้จริง**: รั้วไม้, ผนังไม้, ผนังอิฐ, ผนังเหล็ก, กระจก, ต้นไม้, หิน, กล่อง, ถังน้ำมันระเบิด, ตู้ ATM และรูปปั้นนายก มีรอยแตกและดรอปของ/เงิน/วัสดุ
- **ขับรถพุ่งชนสิ่งกีดขวางได้**: Sedan, Police Car (ไซเรนกระพริบ), Bulldozer Truck (ชนกำแพงทะลุ!), Muscle GT
- **ระบบอาวุธ & คอมแบต**: Bat, Pistol, Shotgun, SMG, Rocket, ระเบิด (Grenade), Dash หลบกระสุน
- **4 คลาสตัวละคร**: Soldier, Rebel, Enforcer, Rogue
- **AI & Factions**: พลเรือน (หนีเมื่อเกิดความวุ่นวาย), ตำรวจ (ไล่ล่าตามดาว Wanted 1–4), แก๊งสลัม, การ์ด และบอส **Corrupt Mayor**
- **รองรับมือถือ 100% (Multi-touch)**: Virtual Twin-Stick Joystick + ปุ่ม USE / DASH / BOMB / HIT / สลับอาวุธ + Auto-Aim

## การดาวน์โหลดไฟล์ APK
ไปที่แท็บ **Releases** ของ Repository นี้ แล้วดาวน์โหลดไฟล์ `rogue-streets-v*.apk` ไปติดตั้งบน Android ได้ทันที

## การพัฒนา & Build บนเครื่อง
```bash
npm install
npm run dev       # รันเล่นบนเบราว์เซอร์
npm run build     # Build Web bundle
npm run cap:sync  # Build + Sync เข้าโปรเจกต์ Android
```

## การสร้าง Release APK ใหม่อัตโนมัติ
```bash
git tag v2.0.1
git push origin v2.0.1
```
GitHub Actions จะ Build APK และเปิด Release ให้ดาวน์โหลดอัตโนมัติ
