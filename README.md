# Rogue Streets Mobile (v7.4.1)

เกมแนว **Open-World Destructible 2.5D Pixel-Art Sandbox** ที่ได้แรงบันดาลใจจาก *Streets of Rogue 2*  
สร้างด้วย **TypeScript + HTML5 Canvas 2D + Vite + Capacitor (Android APK)**

## ไฮไลต์อัปเดต v7.4.1 — แต่งโลกใหม่
- **พื้นและถนน**: รอยแตก ฝาท่อ ท่อระบายน้ำ น้ำขัง คราบน้ำมัน ใบปลิว ใบไม้ หญ้าและดอกไม้
- **ข้างทาง**: เสาไฟ สายไฟ ม้านั่ง กระถาง กลุ่มต้นไม้ และลานกลางเมืองแบบมีสวน
- **อาคาร**: หลังคาปั้นหยา ฟันเลื่อย โดม สกายไลต์ ดาดฟ้า หน้าจั่ว ปล่องไฟ ระเบียง กันสาด
- **ภายในอาคาร**: เฟอร์นิเจอร์ พรม และของติดผนัง
- **ปรับแต่งได้**: ค่าความหนาแน่นและระยะวางของอยู่ใน `src/game/decorConfig.ts`

## การดาวน์โหลดไฟล์ APK
ไปที่แท็บ **Releases** ของ Repository นี้ แล้วดาวน์โหลดไฟล์ `rogue-streets-v*.apk` ไปติดตั้งบน Android ได้ทันที  
(เปิดอนุญาต *Install unknown apps* บนมือถือ และแนะนำเล่นแนวนอน)

## การควบคุม
- **มือถือ (Multi-Touch)**:
  - **เดินเท้า**: จอยซ้ายเดิน, จอยขวาลากเล็ง/ปล่อยยิง, กด `HIT` ค้างเพื่อชาร์จซัดทะลุกำแพง, `DSH`, `BMB`, `BST`, `MED`, `SWP`
  - **ขับรถ**: ซ้ายกดเลี้ยว `◀` / `▶`, ขวากด `GAS` / `BRK` / `NITRO` / `HORN` / `EXIT`
  - **สมาร์ทโฟน & แผนที่**: กดปุ่ม `PHONE` หรือ `MAP` ใต้เรดาร์เพื่อเปิดแอปและแตะปักหมุด GPS
- **คอมพิวเตอร์**: `WASD` เดิน/ขับ, เมาส์เล็ง/คลิกซ้ายยิง, กด `F/Q` ค้างชาร์จต่อย, `Space` Dash, `G` ระเบิด, `E` ใช้งาน/ขึ้นรถ, `H` ฮีล/บีบแตร, `R` บูสต์, `Tab` สลับอาวุธ

## การพัฒนา & Build
```bash
npm install
npm run dev       # รันบนเบราว์เซอร์ (port 3000)
npm run build     # ตรวจสอบ TypeScript + Build Web bundle
npm run cap:sync  # Build + Sync เข้าโปรเจกต์ Android
```

## การออก Release APK อัตโนมัติ
เมื่ออัปเดตเลข `"version"` ใน `package.json` แล้ว Push เข้าสาขา `main` (หรือสร้าง Tag `v*`) GitHub Actions จะ Build ไฟล์ `rogue-streets-v<version>.apk` และสร้าง **GitHub Release** ให้อัตโนมัติ
