# Işni boşlaş

Tizim Excel'dagi narxlar monitoringini almaştiradi: operatorlar raqobatçilar narxlarini Telegram'da yiğadi, ofis ularni admin panelda tekşiradi va tasdiqlaydi, xlsx eksport va narx indeksi (PI) özi hisoblanadi.

## Davr qanday ötadi

1. Superadmin maʼlumotnomalar va savatni sozlaydi. Davr savat jadvali böyiça (yoki «Davrni hozir yaratiş» tugmasi bilan) yaratiladi.
2. Menejer operatorlarni taklif qiladi va ularga dökonlarni biriktiradi.
3. Operator Mini App'da dökonni oladi, narxlar va rasmlarni kiritadi, yiğişni yakunlaydi.
4. Menejer qatorlarni tekşiradi: qabul qiladi, narxni tuzatadi yoki qayta işlaşga qaytaradi, keyin dökonni tasdiqlaşga yuboradi.
5. Tasdiqlovçi dökonga «Tasdiqlandi» holatini qöyadi — maʼlumotlar rasmiy eksport va PI'ga tuşadi.

## Rollar

| Rol         | Qayerda işlaydi             | Asosiy vazifa                                                     |
| ----------- | --------------------------- | ----------------------------------------------------------------- |
| Superadmin  | Admin panel, barça hududlar | Maʼlumotnomalar, savatlar, dökonlar, xodimlar, parametrlar, bot   |
| Menejer     | Admin panel, öz hududlari   | Operatorlar, biriktiriş, qatorlarni tekşiriş, tasdiqlaşga yuboriş |
| Tasdiqlovçi | Admin panel, öz hududlari   | Yakuniy «Tasdiqlandi» holati                                      |
| Operator    | Telegram-bot va Mini App    | Dökonda narxlarni yiğiş                                           |

## Nima qayerda

- Bölimlar — sarlavhada: [Boşqaruv paneli](/), [Tekşiruv](/review), [Rasmlar](/photos), [Eksport](/export), [Operatorlar](/operators).
- Körilayotgan hudud — sarlavhadagi tanlagiç.
- Interfeys tili — sarlavhada RU · UZ · EN.
- Profil, sozlamalar va şu bölim — yuqori öng burçakdagi hisob menyusida.

Har bir maqolani «PDF yuklab oliş» tugmasi bilan yuklab, hamkasbga yuboriş mumkin.
