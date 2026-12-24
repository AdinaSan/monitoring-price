# Superadmin: maʼlumotlar va yiğişni tayyorlaş

Superadmin operatorlar topşiriq oliş uçun zarur bölgan hamma narsani sozlaydi. Tartib muhim: har bir qadam oldingisiga tayanadi. Barça sozlamalar — hisob menyusi → [Sozlamalar](/settings).

## Excel fayllarini qanday tayyorlaş

Har bir yuklaşning birinçi qadamida (SKU maʼlumotnomasi, savatning yangi versiyasi, ötgan yiğiş) ustunlar röyxati va «Şablonni yuklab oliş» tugmasi bilan «Qanday fayl kerak» bloki bor. Şablonni töldiriş eng qulay:

- sarlavhasida «\*» bölgan ustunlar majburiy — ularsiz fayl yuklanmaydi, bunday ustundagi böş katak esa qator xatosi hisoblanadi; «\*» siz ustunlarni böş qoldiriş yoki öçiriş mumkin;
- şablonning birinçi varağini töldiring; «Пример» varağı — namuna, uni öçiriş mumkin; «Инструкция» varağıda har bir ustun tasvirlangan: format, ölçov birligi, namuna;
- şablon Excel 2007 va yangiroğida oçiladi; eski .xls faylni avval .xlsx qilib saqlang;
- ortiqça ustunlar xalaqit bermaydi — ular şunçaki yuklanmaydi;
- ötgan yiğiş şablonida barça tarmoqlar ustunlari bor — bu yiğişda bölmagan tarmoqlarni öçiring: tarmoqning böş ustuni «tovar topilmadi» deb yuklanadi;
- fayl avval töliq tekşiriladi va heç narsa yozmaydi: xato va ogohlantirişlar hisobotda körinadi, ularni tuzatib, qayta yuklang.

## 1. Marketlar va hududlar

[Marketlar va hududlar](/settings/locations):

1. «Viloyatlar va şaharlar» — 14 ta hudud va 120 ta şahar tayyor. Şaharça yoki yangi şaharni qöşiş mumkin.
2. «Tarmoqlar va bozorlar» — raqobatçi tarmoqlar («Tarmoq» turi) va bozorlar («Bozor» turi).
3. «Bizning dökonlar» — kodli Korzinka dökonlari (masalan, K097). Hali narxi yöq pozitsiyalarga narxni kiritiş mumkin.
4. «Dökonlar» → «Dökon qöşiş»: tarmoq, şahar, nomi, manzili. Bozor uçun juftini — şu hududdagi bizning dökonni belgilang.

## 2. SKU maʼlumotnomasi

[SKU maʼlumotnomasi](/settings/skus) → xlsx yuklaş. Odatdagi eksportingiz mos keladi: «КМ» (kategoriya raqami), «Сап код», «Наименование SKU», «Бренд», «Категория товара (группа товаров)», «Спецификация». Faqat kod va nom majburiy:

- kategoriya nomi böyiça olinadi, yangisi qöllaşda yaratiladi;
- qadoq nomdan olinadi («1,5л», «900г», «500гр ± 20гр», «вес» = 1 kg);
- «Товар к товару» operatorga körsatma sifatida yozilmaydi.

Hisobotda xatolar (yuklaşni töxtatadi) va ogohlantirişlar (töxtatmaydi) körinadi. «Qöllaş» ni bosing.

## 3. Savat va yiğiş

[Savatlar](/settings/baskets) → «Savat yaratiş»: kod (masalan, KVI), nomi, operatorlar va yiğiş muddatlari. Operatorlar va muddatlarni keyinroq ham tanlaş mumkin. «Ofisdagi masʼul» — savatni kuzatadigan xodim; u narx yiğmaydi. Savat kartoçkasidagi «Birinçi yiğişgaça nima qoldi» bloki nima yetişmayotganini körsatadi:

1. «Yangi versiyani yuklaş» — savat tarkibi xlsx'dan («Сап код», «Розн цена Korzinka» va «Объём продаж» ustunlari majburiy; sarlavhada davr bölişi mumkin, masalan «Объём продаж 12.09 - 22.09»).
2. «Raqobatçilar» → «Raqobatçi qöşiş».
3. «Savat dökonlari» → «Dökonlarni biriktiriş». Dökon tarmoği savat raqobatçilari orasida bölişi kerak. Bölmasa, yuqorida «Barça dökonlar ham yiğişga kirmaydi» yozuvi çiqadi — «Raqobatçilarga qöşiş»ni bosing.
4. «Savat operatorlari» → «Operatorlarni tayinlaş». Bir neçtasini tanlaş mumkin: dökonlar ularning hududlari içida teng bölinadi. «Joriy yiğişlarga qöllaş» joriy yiğişning boşlanmagan dökonlarini ham qayta taqsimlaydi.
5. «Yiğiş muddatlari» → boşlanişi, tugaşi va takrorlaniş → «Muddatlarni saqlaş». Tugaşi — yiğişning oxirgi kuni, şu kun ham kiradi. Savatda bir neçta yiğiş bölişi mumkin, bir haftada va bir vaqtda ham.
6. Boşlanişini kutmaslik uçun — istalgan kuni «Yiğişni hozir boşlaş»; tugaş sanasini darhol körsatiş mumkin.
7. Joriy yiğiş muddati — «Savat yiğişlari» → «Muddatni özgartiriş». Operatorlar yangi sanani köradi.

Eng uzun yiğiş: bir martalik — 31 kun, har hafta — 7, har 2 haftada — 14, har oy — 28. Şunda takrorlanadigan yiğişlar ustma-ust tuşmaydi.

## 4. Xodimlar

[Rollar](/settings/roles) → «Xodim qöşiş»: login, FISh, poçta, rol, hududlar yoki «Barça hududlar», til, boşlanğiç parol (kamida 12 belgi). Parolni şaxsan ayting.

Operator ham şu yerda qöşiladi: «Operator» rolini tanlang, ism, telefon va bitta yoki bir neçta hududni kiriting. Parol örniga tizim taklif havolasini beradi — uni operatorga yuboring. Barça operatorlar «Operatorlar» bölimida: «Özgartiriş» ism, telefon va hududlarni özgartiradi.

## 5. Parametrlar, formulalar, bot

- [Parametrlar](/settings/parameters) — narx oğiş çegarasi, dökon band qiliş muddati, eslatma, taklif muddati, dökonni özi tanlaş, promo turlari.
- [Metrikalar va formulalar](/settings/metrics) — PI va boşqa metrikalar formulalari. Özgariş yangi eksportlarda, admin paneldagi PI va boşqaruv panelida darhol amal qiladi; tasdiqlangan yiğişlarning rasmiy PI'si avvalgi formula böyiça saqlanadi va [Indekslar](/indexes) ekranidagi «Qayta hisoblaş» tugmasi bilan alohida qayta hisoblanadi.
- [Telegram-bot](/settings/bot) — bot holati, bildirişnomalar va ularning matnlari.

## 6. Exceldan ötgan yiğişlar

Tizimni işga tuşirişdan oldingi tarix PI trendida körinişi uçun eski monitoring fayllarini yuklang: [Indekslar](/indexes) → «Ötgan yiğişlar» → «Ötgan yiğişni yuklaş». Batafsil — [Indekslar va vidjetlar](/help/indexes).

Superadmin barça hududlarda menejer va tasdiqlovçi qila oladigan hamma narsani qila oladi. «Törtta köz» qoidasi unga taalluqli emas: özi tekşirgan dökonni «Dökonni tasdiqlaş» tugmasi bilan tasdiqlaydi.
