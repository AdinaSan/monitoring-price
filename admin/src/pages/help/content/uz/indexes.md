# Indekslar va vidjetlar

[Indekslar](/indexes) ekrani Korzinkaning raqobatçilarga nisbatan narx indeksini (PI) körsatadi. [Boşqaruv paneli](/)ning «Grafiklar va vidjetlar» bölimida sozlanadigan vidjetlar bor.

## PIni qanday öqiş kerak

PI = bizning savat / raqobatçi savati, raqobatçida topilgan SKUlar böyiça. 0,91 — Korzinka 9% arzonroq, 1,00 — teng, 1,04 — 4% qimmatroq. Yonida «N tadan M topildi» — savatdagi nechta SKU raqobatçida topilgani. Batafsil qoidalar ekran pastidagi «Narx indeksini (PI) qanday hisoblaymiz» blokida.

## «Indekslar» ekrani

1. Yuqorida hafta va savatni tanlang. Hudud sarlavhadan olinadi.
2. «Rasmiy» — tasdiqlangan dökonlar PIsi, «Qoralama» — barça yiğilgan qatorlar, hali tasdiqlanmaganlari ham; bunday qiymatlar «Qoralama» deb belgilanadi. Haftaning yiğişi tasdiqlanmagan bölsa, «Yiğiş hali tasdiqlanmagan» → «Qoralamani körsatiş» çiqadi.
3. «Faqat aniq mosliklar» — analoglarsiz PI.
4. Bölimlar:
   - **Raqobatçilar** — har bir raqobatçi va savat böyiça PI, yiğişlar böyiça PI trendi va «PIga eng kuçli taʼsir qiladiganlar» — indeksni eng köp siljitadigan SKUlar;
   - **Kategoriyalar va KM** — kategoriya, KM va hududlar böyiça PI: arzonroq · qimmatroq · teng;
   - **Bozor medianasi** — har bir SKU böyiça raqobatçilarning mediana, eng past va eng yuqori narxi hamda bizning narxning medianaga nisbati;
   - **Ötgan yiğişlar** — Exceldan yuklangan yiğişlar.
5. Narxi biznikidan 2 baravar va undan köp bölgan qatorlar ofis tekşirmaguncha PIga kirmaydi — bu haqda banner ogohlantiradi.

## PIni qayta hisoblaş

Tasdiqlangan yiğişning rasmiy PIsi tasdiqlaş paytidagi formula böyiça saqlanadi. Superadmin [Metrikalar va formulalar](/settings/metrics)da formulani özgartirsa, tasdiqlovçi «Qayta hisoblaş»ni bosadi — yiğiş PIsi yangi formula böyiça qayta hisoblanadi va avvalgi suratni almaştiradi.

## Ötgan yiğişni yuklaş

«Ötgan yiğişlar» → «Ötgan yiğişni yuklaş» (superadmin): savat, hudud, sana va upd.xlsx formatidagi monitoring fayli. Fayl şabloni — «Şablonni yuklab oliş» tugmasi: «*» bölgan ustunlar majburiy, bu yiğişda bölmagan tarmoqlar ustunlarini esa öçiring — tarmoqning böş ustuni «tovar topilmadi» deb yuklanadi. Tizim qaysi raqobatçilar va SKUlarni topganini körsatadi va «Yiğişni yuklaş»ni bosmaguningizça heç narsa yozmaydi. Yuklangan yiğişlar trendda «Exceldan yuklangan» belgisi bilan körinadi.

## Paneldagi vidjetlar

1. [Boşqaruv paneli](/)da «Grafiklar va vidjetlar» bölimini oçing, u yerda «Mening vidjetlarim» bloki bor. Avval unda rolingiz uçun standart töplam turadi.
2. «Sozlaş» — har bir vidjetda «Yuqoriga» / «Pastga», ölçam, «Sozlamalar» (hudud, savat, tarmoq, kategoriya, hafta, davr, SKU) va «Olib taşlaş» paydo böladi. Xato olib taşlansa — xabardagi «Qaytariş».
3. «Vidjet qöşiş» [katalog](/widgets)ni oçadi. Har bir vidjetda «Nima uçun», «Tanlaş mumkin» va «Misol» yozilgan. Vidjetni tanlang, «Oldindan köriş»ni köring, sozlang va «Panelga qöşiş»ni bosing. «SKU narxi tarixi», «Tarmoqlar böyiça SKU narxi» va «SKU böyiça raqobatçilar aksiyalari» uçun SKU tanlaş kerak.
4. Panelda vidjet nomi ostida — u nimani körsatişi va tanlangan filtrlar. Maʼlumot bölmasa, vidjet sababini tuşuntiradi va «Sozlamalarni oçiş»ni taklif qiladi.
5. «Tiklaş» standart töplamni qaytaradi. Har bir xodimning öz joylaşuvi bor va u darhol saqlanadi.

Vidjetlar: «SKU narxi tarixi», «Tarmoqlar böyiça SKU narxi», «Eng köp qimmatlaganlar», «Kategoriyalar böyiça narxlar», «Savat qiymati», «Aksiya uluşi», «SKU böyiça raqobatçilar aksiyalari», «Hududlarni soliştiriş», «Yiğiş qamrovi», «Operatorlar reytingi», «Qayerda yiğişdi», «Kiritiş sifati».

## Tekşiruvda aksiyalar tarixi

[Tekşiruv](/review)da SKU panelida raqobatçilar aksiyalari tarixi bor: tarmoq bu tovarga qançalik tez-tez aksiya qilişi va çegirma hamda mexanikasi bilan oxirgi epizodlar.
