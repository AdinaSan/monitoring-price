# Işni boşlaş

Tizim Excel'dagi narxlar monitoringini almaştiradi: operatorlar raqobatçilar narxlarini Telegram'da yiğadi, ofis ularni admin panelda tekşiradi va tasdiqlaydi, xlsx eksport va narx indeksi (PI) özi hisoblanadi.

## Yiğiş qanday ötadi

1. Superadmin maʼlumotnomalar va savatni sozlaydi, operatorlar va muddatlarni tanlaydi. Yiğiş boşlaniş kuni (yoki istalgan kuni «Yiğişni hozir boşlaş» tugmasi bilan) yaratiladi.
2. Menejer operatorlarni taklif qiladi va kerak bölsa, ularga dökonlarni biriktiradi.
3. Operator Mini App'da dökonni oladi, narxlar va rasmlarni kiritadi, yiğişni yakunlaydi.
4. Menejer qatorlarni tekşiradi: qabul qiladi, narxni tuzatadi yoki qayta işlaşga qaytaradi, keyin dökonni tasdiqlaşga yuboradi.
5. Tasdiqlovçi dökonga «Tasdiqlandi» holatini qöyadi — maʼlumotlar rasmiy eksport va PI'ga tuşadi.
6. [Indekslar](/indexes) ekranida va boşqaruv paneli vidjetlarida Korzinka narxlari raqobatçilarnikiga nisbatan qanday ekani körinadi — [Indekslar va vidjetlar](/help/indexes)ga qarang.

## Rollar

| Rol         | Qayerda işlaydi             | Asosiy vazifa                                                     |
| ----------- | --------------------------- | ----------------------------------------------------------------- |
| Superadmin  | Admin panel, barça hududlar | Maʼlumotnomalar, savatlar, dökonlar, xodimlar, parametrlar, bot   |
| Menejer     | Admin panel, öz hududlari   | Operatorlar, biriktiriş, qatorlarni tekşiriş, tasdiqlaşga yuboriş |
| Tasdiqlovçi | Admin panel, öz hududlari   | Yakuniy «Tasdiqlandi» holati, PIni qayta hisoblaş                 |
| Operator    | Telegram-bot va Mini App    | Dökonda narxlarni yiğiş                                           |

## Nima qayerda

- Bölimlar — sarlavhada: [Boşqaruv paneli](/), [Tekşiruv](/review), [Rasmlar](/photos), [Eksport](/export), [Savatlar](/settings/baskets), [Indekslar](/indexes). Qaysi bölimlar körinişi rolga boğliq.
- [Boşqaruv paneli](/) — bugun nima qiliş kerak: «Tekşiruvni kutmoqda», «Eʼtibor talab qiladi», «Hali yiğilmoqda» plitkalari; pastroqda «Hozirgi yiğişlar», «Eʼtibor talab qiladi» va «Hozir dökonlarda». Grafiklar va vidjetlar — «Grafiklar va vidjetlar» bölimida, uni oçmaguningizça u yiğilgan turadi.
- Operatorlar — superadminda «Sozlamalar → [Rollar](/settings/roles?tab=operators)»da, menejerda sarlavhadagi [Operatorlar](/operators) bölimida.
- Körilayotgan hudud — sarlavhadagi tanlagiç.
- Interfeys tili — sarlavhada RU · UZ · EN.
- «Öqitiş» — sarlavhadagi tugma va yuqori öng burçakdagi hisob menyusidagi band. Profil va sozlamalar ham şu menyuda.
- Menejer va tasdiqlovçiga «Barça hududlar» berilsa, tanlagiçda barça hududlar böladi.

## Nimadan boşlaş kerak

1. Umumiy manzara va operatorga topşiriq beriş: [Hammasi qanday işlaydi](/help/scenario).
2. Rolingiz maqolasini öqing: [Superadmin](/help/superadmin), [Menejer](/help/manager), [Tasdiqlovçi](/help/approver). Operatorlarga [operator uçun körsatma](/help/operator)ni yuboring.
3. [Tizimni tekşiriş](/help/testing)dan öting — savatdan tasdiqlangan eksportgaça töliq yöl.
4. Oxirgi versiyalarda nima özgargani — [Nima yangi](/help/whats-new) maqolasida.

Har bir maqolani «PDF yuklab oliş» tugmasi bilan yuklab, hamkasbga yuboriş mumkin.
