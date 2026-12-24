# Operator uçun körsatma

Raqobatçilar narxlarini Telegram'da qanday yiğiş. Iş ikki joyda: @price_mo_bot boti topşiriq va bildirişnomalarni yuboradi, narxlar esa botdan oçiladigan ilovada (Mini App) kiritiladi.

## 1. Kiriş (bir marta)

1. Menejerdan kelgan taklif havolasini oçing — bot oçiladi.
2. Ekran pastidagi «Raqamni yuboriş» ni bosing. Raqamni qölda kiritiş şart emas, boşqa odamning kontakti mos kelmaydi.
3. Bot «Raqam tasdiqlandi» deb yozadi. Keyin topşiriqlar çatdagi «Mening topşiriqlarim» tugmasi yoki kiritiş maydoni çapidagi «Topşiriqlar» orqali oçiladi.

Havola 72 soat va faqat bir marta amal qiladi. Bot havola işlamayotganini yoki raqam mos kelmaganini yozsa — menejerdan yangi havola söring.

## 2. Mening topşiriqlarim

Yuqorida — sizga biriktirilgan dökonlar; pastda — ofis ruxsat bergan bölsa, «Özingiz tanlaşingiz mumkin». «Boşlaş» (yoki «Davom etiş») ni bosing — dökon sizga biriktiriladi.

![Mening topşiriqlarim](/help/img/uz/operator-1-tasks.webp)

- Sizda bir vaqtda faqat bitta dökon bölişi mumkin.
- 3 soat harakat bölmasa, dökon özi böşaydi; 15 daqiqa oldin bot eslatadi. Kiritilgan narxlar yöqolmaydi.

## 3. Tovarlar röyxati

Qidiruv, «Barçasi», «Belgilanmagan», «Diqqat», «Qayta işlaşda» filtrlari bor.

![Tovarlar röyxati](/help/img/uz/operator-2-list.webp)

- Narx özgarmagan — qatorning özida «Dolzarb» ni bosing.
- Butun kategoriya uçun — «Qolgan N tasi — dolzarb».
- Narx boşqa yoki tovar yöq — qatorni oçing.

## 4. Tovar kartoçkasi

![Tovar kartoçkasi](/help/img/uz/operator-3-card.webp)

1. «Mavjudligi»: «Bor», «Mavjud emas» yoki «Analog».
2. «Javondagi narx» — yorliqdagi narx. Mahsulot aksiyada bölsa, 6-bölimga qarang.
3. «Nimani qidiriş» — kategoriya menejerining körsatmasi.
4. Izoh va rasm — ixtiyoriy.
5. «Keyingi SKU» — keyingi qatorga. Hammasi özi saqlanadi («Avtomatik saqlandi»).

## 5. Analog

Bizning tovar yöq, lekin öxşaşi bor bölsa — «Analog» ni tanlang va brendi, javondagi qadoği (g, kg, ml, l, dona) va tavsifini kiriting. Narx özi bizning qadoqqa qayta hisoblanadi: masalan, 900 g 29 900 → 1 kg uçun 33 222 söm.

![Analog](/help/img/uz/operator-4-analog.webp)

## 6. Aksiya

«Mahsulot aksiyadami? Aksiyasiz narxni kiriting» ni bosing. «Aksiyasiz narx» ga yorliqdagi eski, çizilgan narxni yozing; bölmasa, böş qoldiring. Mexanikani tanlang. «Aksiya muddati» raqamlar bilan kiritiladi: 3112 deb yozsangiz 31.12 böladi, yilni yozmasa ham böladi.

![Aksiya](/help/img/uz/operator-5-promo.webp)

## 7. «Narxni tekşiring» ogohlantirişi

Narx oldingisidan 30% dan köp farq qilsa yoki ortiqça nolga öxşasa, ogohlantiriş çiqadi. Yorliqni qayta tekşiring va suratga oling.

![Ogohlantiriş](/help/img/uz/operator-6-warning.webp)

## 8. Rasm

Röyxat pastidagi «Rasm» — kamera yoki galereya. Bitta rasmda bir neçta tovarni belgilaş mumkin.

## 9. Yiğişni yakunlaş

«Yakunlaş» xulosani körsatadi: belgilangan, rasmlar, ogohlantirişlar, belgilanmagan. Belgilanmagan qatorlar bilan ham yakunlaş mumkin. Ofis tekşiruvini kutiş şart emas: xulosa çatga keladi, keyingi dökonni oliş mumkin.

![Yiğişni yakunlaş](/help/img/uz/operator-7-finish.webp)

## 10. Qayta işlaş

Ofis qatorni qaytarsa, bot sabab va izohni yuboradi, topşiriqda «Tuzatiş» tugmasi böladi. Qatorni tuzating va saqlang — u yana ofisga ketadi. «Ofis tekşirdi» holatidagi qatorni özgartirib bölmaydi.

![Qayta işlaş](/help/img/uz/operator-8-rework.webp)

## 11. Aloqa yöq

Işni davom ettiring: narxlar telefonda saqlanadi, yuqorida «Yuborilmagan: N» körinadi. Tarmoq paydo bölganda hammasi özi yuboriladi.

## 12. Ştrix-kod skaneri

1. Tovarlar röyxatida qidiruv qatoridagi skaner belgisini bosing va kamerani qadoqdagi ştrix-kodga qarating (narx yorliğiga emas). Qoronğida fonarni yoqing. Kamera işlamasa — ştrix-kodni qölda kiriting.
2. «Savatda topildi» → «Kartoçkani oçiş» — şu tovar oçiladi, narxni odatdagidek kiriting.
3. «Analog sifatida topildi» — bu ştrix-kod avval savatdagi SKUga analog sifatida boğlangan. Kartoçka «Analog» mavjudligi va analog maʼlumotlari bilan oçiladi, narxni özingiz kiriting.
4. «Topilmadi» → röyxatdan tovar öxşaydigan topşiriq SKUsini tanlang va «Analog sifatida boğlaş»ni bosing. Keyingi yiğişlarda bu ştrix-kod şu tarmoq va hududning dökonlarida analog sifatida topiladi. Boğlaş faqat dökon sizda band bölganda mumkin.
5. Skanerga internet kerak. Aloqa yöq bölsa, tovarni röyxatdan nomi, SAP yoki ştrix-kodi böyiça qidiring.

![Skaner: ştrix-kod topilmadi](/help/img/uz/operator-9-scan.webp)

## Muammo bölsa

- «Dökon band» — uni boşqa operator yiğmoqda; kim va qaçon böşaşi körinadi.
- «Band qiliş muddati tugadi» — maʼlumotlar saqlangan, dökon böş bölsa, uni qayta oliş mumkin.
- Savollar — hududingiz menejeriga.
