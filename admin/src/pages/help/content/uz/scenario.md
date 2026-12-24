# Hammasi qanday işlaydi

Bir haftalik monitoring misolida: kim nima qiladi, bu qayerda körinadi va operatorga topşiriq qanday beriladi. Ekranlar tafsiloti — rollar maqolalarida.

## Asosiy ğoya

- **Savat** — narxi kerak bölgan tovarlar röyxati (KVI, SKVI, First Price).
- **Yiğiş** — savat böyiça boşlanişi va tugaş sanasi bor bitta ötiş, masalan «KVI · 28–30-dekabr». Savatda bir neçta yiğiş bölişi mumkin, bir haftada ham.
- **Topşiriq** — bitta yiğişdagi bitta dökon. Topşiriqlarni tizim özi yaratadi: savatning har bir dökoniga bittadan.
- **Operator** topşiriqni Telegramda bajaradi. Ofis tekşiradi va tasdiqlaydi. Tasdiqlangan narxlardan narx indeksi (PI) hisoblanadi.

Har bir topşiriqni qölda yaratiş kerak emas. Savatni bir marta sozlab, uni kim yiğişini tanlaysiz — keyin topşiriqlar özi paydo böladi.

## 1-qadam. Bir marta sozlaş

1. Superadmin [SKU maʼlumotnomasini](/settings/skus) yuklaydi, [raqobatçilarni](/settings/competitors) dökonlari bilan va [bizning dökonlarni](/settings/our-stores) qöşadi, öşa yerda narxlar va sotuvlarni yuklaydi.
2. Odamlarni qöşadi: [Rollar](/settings/roles) → «Xodim qöşiş». Operator uçun ism, telefon va hududlar yetarli — tizim taklif havolasini beradi.
3. [Savat](/settings/baskets)ni törtta qadamda yaratadi: nimani, qayerda, kim va qaçon tekşiradi. Keyin — «Işga tuşiriş».

## 2-qadam. Operatorga topşiriq beriş

Birinçi usuldan boşlang: savatda operatorlarni tanlang — dökonlar özi bölinadi. Qolganlari istisnolar uçun.

| Usul                      | Qaçon kerak                                            | Qayerda                                                                                           |
| ------------------------- | ------------------------------------------------------ | ------------------------------------------------------------------------------------------------- |
| **Savat operatorlari**    | Odatiy holat: savatni şu odamlar yiğadi                | [Savat](/settings/baskets) → «Kim tekşiradi» → «Özgartiriş»                                       |
| **Dökonni biriktiriş**    | Operator bu dökonga har doim boradi                    | Operator profili → «Doimiy dökonlar» → «Dökonni biriktiriş»                                       |
| **Yiğişga biriktiriş**    | Bir martalik almaştiriş: kasallik, taʼtil, yangi dökon | Operator profili → «Yiğiş uçun bir martalik biriktiriş» → «Yiğişga biriktiriş»                    |
| **Operator özi tanlaydi** | Dökonlar köp, biriktirişni istamaysiz                  | [Parametrlar](/settings/parameters) → «Operatorlar özlariga tayinlanmagan dökonlarni oliş mumkin» |

Operatorlar bir neçta bölsa, dökon kimga beriladi:

1. Avval — dökonga biriktirilgan operatorga.
2. Heç kim biriktirilmagan bölsa — dökon hududida işlaydigan savat operatorlaridan biriga. Dökonlar teng bölinadi.
3. Bunday operator bölmasa — dökon böş qoladi.

Savat sahifasida, «Qayerda tekşiramiz» → «Özgartiriş»da har bir dökonni kim yiğişi yozilgan. Şu yerda, dökon menyusida, operatorni biriktiriş ham mumkin.

Dökonni profildan qanday biriktiriş kerak:

1. [Operatorlar](/operators) → operatorni bosing.
2. «Dökonni biriktiriş» → dökonni toping. Röyxatda faqat operator hududlaridagi dökonlar bor. Kerakligi yöq bölsa — «Özgartiriş» va hududni qöşing.
3. Yiğiş boşlanganmi? «Joriy yiğişlarga qöllaş»ni yoqing — operator dökonni keyingi yiğişdan emas, darhol oladi.

Operator nimani köradi: Telegramga dökonlar va muddat yozilgan «Yangi topşiriq» xabari va «Topşiriqlarni oçiş» tugmasi keladi. Xabar yiğiş boşlanganda va yiğiş davomida unga har safar dökon qöşganingizda keladi.

Yiğiş boşlanişidan oldin tekşiring:

- savatning har bir dökonida uni kim yiğişi yozilgan — aks holda topşiriq böladi, lekin uni heç kim olmaydi;
- operator botga kirgan: u «Faollaştirmagan» bölimida emas;
- savatda «Qoralama» emas, «Işga tuşirilgan» yorliği turibdi.

## 3-qadam. Yiğişni kuzatiş

[Boşqaruv panelini](/) oçing:

- **uçta plitka** — «Tekşiruvni kutmoqda», «Eʼtibor talab qiladi», «Hali yiğilmoqda»: bugun nima qiliş kerak;
- **«Hozirgi yiğişlar»** — har bir yiğiş böyiça neça dökon yiğilgani va tasdiqlangani hamda muddati;
- **«Hozir dökonlarda»** va **«Eʼtibor talab qiladi»** röyxati — kim qayerda va nima töxtab qolgan.

| Nimani körasiz                              | Nima qiliş kerak                                                       |
| ------------------------------------------- | ---------------------------------------------------------------------- |
| «Boşlanmagan», muddat yaqin                 | Operatorga qönğiroq qiling yoki dökonni şu yiğiş uçun boşqasiga bering |
| «Jarayonda», operator yöqolib qolgan        | «Bandni olib taşlaş» — narxlar saqlanadi, dökonni boşqasi oladi        |
| Operator kasal bölib qoldi yoki işdan ketdi | «Arxivga ötkaziş» va dökonlarini boşqasiga tayinlaş: narxlar saqlanadi |
| «Yiğilmadi»                                 | Muddat ötdi, heç kim olmadi. Keyingi yiğişda yiğiladi                  |

## 4-qadam. Narxlarni tekşiriş

[Tekşiruv](/review) → yiğiş → «Tekşiruvni kutmoqda» guruhidagi dökon. Şu tartibda bajaring:

1. «Izohsizlarni qabul qiliş (N)»ni bosing — izohsiz qatorlar birdaniga qabul qilinadi.
2. «Eʼtibor talab qiladi» bölimidagi kartoçkalarni körib çiqing: sabab, narxlar va narx yorliği rasmi. Narx töğri — «Narx töğri». Xato rasmda körinadi — «Narxni tuzatiş». Tuşunarsiz — izoh bilan «Operatorga qaytariş»: operatorga xabar boradi.
3. Tugmalar ostidagi eslatmani öqing: unda yana nima qolgani yozilgan.
4. Hammasi tekşirildi — «Tasdiqlaşga yuboriş».

Tasdiqlovçi «Tasdiqni kutmoqda» guruhidagi dökonni oçib «Tasdiqlaş»ni bosadi. Bu boşqa odam bölişi kerak: qatorlarni tekşirgan odam tasdiqlamaydi.

## 5-qadam. Natijani köriş

- [Indekslar](/indexes) — raqobatçilar böyiça PI. 0,91 — Korzinka 9% arzon. Odatda rasmiy PI körsatiladi, faqat tasdiqlangan dökonlar böyiça. Yiğiş tasdiqlanmagan bölsa, «Barça narxlar böyiça körsatiş»ni bosing.
- [Eksport](/export) — formulalar va rasm havolalari bilan Excel.
- [Boşqaruv paneli](/) → «Grafiklar va vidjetlar» → «Mening vidjetlarim» — qimmatlagan tovarlar, aksiyalar uluşi, operatorlar işi.

## Agar nimadir mos kelmasa

| Savol                             | Sababi                                                                                                                      |
| --------------------------------- | --------------------------------------------------------------------------------------------------------------------------- |
| Yiğiş yaratilmadi                 | Savat qoralama yoki nimadir yetişmaydi. Savat sahifasida nimaligi yozilgan: tovarlar, raqobatçilar, dökonlar yoki muddatlar |
| Yiğişga vaqt yetmayapti           | Savat sahifasi → «Savat yiğişlari» → joriy yiğişda «Muddatni özgartiriş»                                                    |
| Savat özgardi, yiğişda esa eskisi | Özgarişlar keyingi yiğişdan amal qiladi, joriy yiğiş avvalgidek yakunlanadi                                                 |
| Operator dökonni körmayapti       | U savatda tanlanmagan va dökonga biriktirilmagan yoki dökon hududi unga qöşilmagan                                          |
| «Tasdiqlaşga yuboriş» tugmasi yöq | Eslatmada nima qolgani yozilgan: izohli, qayta işlaşdagi yoki belgilanmagan qatorlar                                        |
| PI böş                            | Yiğiş hali tasdiqlanmagan — «Barça narxlar böyiça körsatiş»                                                                 |
| PIda tovarlar savatdagidan kam    | Raqobatçida topilmaganlar hisoblanmaydi. Yonida neçta topilgani yozilgan                                                    |
