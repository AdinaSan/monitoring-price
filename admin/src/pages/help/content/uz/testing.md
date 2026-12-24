# Tizimni tekşiriş

Töliq sinov — bitta savat, bitta dökon, törtta rol — taxminan bir soat oladi.

## Tekşiruv röyxati

1. Superadmin: «Raqobatçilar»da dökoni va şahri bilan tarmoq, «Bizning dökonlar»da dökonimiz bor.
2. Superadmin: SKU maʼlumotnomasi yuklangan, kategoriyalar, qadoq va töplamlar joyida; «Narxlar va sotuvlar» yuklangan.
3. Superadmin: «Savat yaratiş»da «Nima», «Qayerda» va «Qaçon»ni töldirib, qoralama saqladi.
4. Superadmin: haqiqiy poçtali menejer va tasdiqlovçi kiritilgan.
5. Menejer: operator yaratildi, havola yuborildi. Superadmin uni «Kim tekşiradi»da tanlab, «Işga tuşiriş», keyin «Yiğişni hozir boşlaş»ni bosdi — topşiriqlar paydo böldi.
6. Operator: havola orqali kirdi, dökonni oldi, «Dolzarb», yangi narx, analog, «Mavjud emas» va rasm kiritdi, ikkita narxni oldingisidan yoki biznikidan keskin farq bilan kiritdi, yiğişni yakunladi.
7. Menejer: [Tekşiruv](/review)da «Izohlar» qadamida kartoçka sabab, narxlar va rasmni körsatadi; bir narxni tuzatdi («Narxni tuzatiş»), boşqa qatorni qaytardi («Operatorga qaytariş») — kartoçkalar yiğildi; «Izohsiz» qadamida «Hammasini qabul qiliş»ni bosdi; «Yakun» qadamida sonlar mos, tugma örniga operator qatorni tuzatayotgani yozilgan.
8. Operator: bildirişnoma oldi va qatorni tuzatdi.
9. Menejer: tuzatişni qabul qildi («Hammasini qabul qiliş» yoki «Narx töğri») va «Yakun» qadamida «Tasdiqlaşga yuboriş»ni bosdi; şundan keyin qatorlar özgarmaydi.
10. Tasdiqlovçi: «Tasdiqni kutmoqda»dan dökonni oçib «Dökonni tasdiqlaş»ni bosdi; tekşirgan menejer özi tasdiqlay olmadi.
11. Ofis: «Faqat tasdiqlanganlar» eksportida dökon bor, narxlar va rasmlar mos.
12. Tasdiqlovçi: [Indekslar](/indexes) ekranida raqobatçining rasmiy PIsi paydo böldi, «N tadan M topildi» yiğilgan bilan mos.
13. Menejer yoki tasdiqlovçi: [boşqaruv paneli](/)da plitkalar va «Hozirgi yiğişlar» kerakli dökon yoki yiğişga olib boradi; «Grafiklar va vidjetlar»ni oçdi → «Sozlaş» → vidjet qöşdi, ölçam va tartibni özgartirdi, olib taşladi, «Tiklaş»; sahifa qayta yuklangandan keyin bölim oçiq qoldi.
14. Operator: Mini Appda savatdagi tovar ştrix-kodini skanerladi — uning kartoçkasi oçildi; notaniş ştrix-kodni analog sifatida boğladi.
15. Menejer: [Tekşiruv](/review)da «Batafsil» yoki qatorni bosganda raqobatçilar aksiyalari tarixi körinadi.

## Hisob-kitobni tekşiriş

Tayyor misol: beşta tovardan «Öz töplamim» savatini yarating, narx va sotuvlarimizni «Narxlar va sotuvlar» orqali yuklang, narxlarni kiriting va indeksni javob bilan soliştiring. Tizim xuddi şu sonlarni avtotestda ham tekşiradi.

| Tovar       | Bizning narx | Sotuv | Makro                                      | Havas                                  |
| ----------- | ------------ | ----- | ------------------------------------------ | -------------------------------------- |
| Suv         | 5 000        | 100   | 4 500                                      | 5 200                                  |
| Yoğ         | 20 000       | 10    | 22 000                                     | 19 000                                 |
| Guruç, 1 kg | 15 000       | 40    | analog 900 g 13 500 → 1 kg uçun 15 000     | 16 000                                 |
| Şarbat      | 12 000       | 20    | 1+1 aksiyasi böyiça 20 000 → donasi 10 000 | 12 500                                 |
| Pişloq      | 80 000       | 5     | mavjud emas                                | avval 200 000, keyin 78 000 ga tuzatiş |

Ikkala dökon tasdiqlangaç, natija şunday bölişi kerak:

- **Makro — 1,05**, 5 tadan 4 topildi: 1 540 000 / 1 470 000. Pişloq topilmagan, şuning uçun bizda ham, ularda ham hisobga olinmaydi.
- **Havas — 0,97**, 5 tadan 5 topildi: 1 940 000 / 1 990 000.
- Havasda pişloq 200 000 turganda, u tekşiruvni kutadi va indeksga kirmaydi: qoralama — 0,96, 5 tadan 4 topildi.
- Eksportda PI xuddi şunday: faylda u Excel formulalari bilan hisoblangan.

Boşqaruv paneli vidjetlari narx yorliğidagi narxni aksiya qoidalarisiz körsatadi. Şuning uçun şarbat ularda 20 000, indeksda esa 10 000.

## Tizim ruxsat bermasligi kerak bölgan holatlar

| Sinab köring                                                    | Nima bölişi kerak                                              |
| --------------------------------------------------------------- | -------------------------------------------------------------- |
| Operator: narxsiz «Bor»                                         | Xato, qator saqlanmaydi                                        |
| Operator: narxda ortiqça nol                                    | Ogohlantiriş va «Diqqat» holati                                |
| Operator: taklif havolasini boşqa telefondan ikkinçi marta oçiş | Bot havola endi amal qilmasligini aytadi                       |
| Arxivdagi raqam bilan operator qöşiş                            | Tizim uni qaytarişni taklif qiladi, ikkinçi yozuv yaratilmaydi |
| Menejer: «Diqqat» qatori bor dökonni tasdiqlaşga yuboriş        | Qator tekşirilmagunça yuboriş tugmasi yöq                      |
| Menejer yoki tasdiqlovçi: özi tekşirganini tasdiqlaş            | Rad etiladi: tekşiruvçi va tasdiqlovçi boşqa-boşqa odam        |
| Ikki menejer bitta qatorni tuzatadi                             | Ikkinçisi qator özgartirilganini köradi                        |
| Menejer: boşqa hududni oçiş                                     | «Ruxsat yöq»                                                   |
| Bitta qatorida xatosi bor faylni yuklaş                         | Fayl yuklanmaydi, xato katak böyiça körsatiladi                |
| Parolni beş marta notöğri kiritiş                               | Kiriş 15 daqiqaga yopiladi                                     |

## Qölda tekşiriladigan narsalar

| Nima                          | Qanday                                                                                   | Kim                 |
| ----------------------------- | ---------------------------------------------------------------------------------------- | ------------------- |
| Telefonlarda Mini App         | Telegram'da Android 9+ va iOS 15+: kiriş, yiğiş, kamera bilan rasm, qoronği mavzu        | Operatorlar         |
| Yomon aloqa                   | Yiğiş örtasida parvoz rejimi, 3–5 narx, öçiriş — «Yuborilmagan» hisoblagiçi nolga tuşadi | Operatorlar         |
| Safari va Edge'da admin panel | Kiriş, «Tekşiruv», «Eksport», «Sozlamalar → Rollar»                                      | Menejer, superadmin |
| Özbekça matnlar               | Admin panel, Mini App va botda tilni özbekçaga almaştiriş                                | Til egasi           |
| Xatlar                        | Eksportdan keyin «Eksport tayyor», ertalab «Qatorlar tekşiruvni kutmoqda»                | Menejer             |

## Xato haqida qanday xabar beriş

Sizga stendga kiriş bergan odamga yozing. Körsating:

- rol va login;
- bölim va nimani bosdingiz;
- nima kutdingiz va nima böldi;
- skrinşot va taxminiy vaqt.

Xabarlarda parollarni yubormang.
