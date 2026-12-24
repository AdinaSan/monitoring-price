# Indekslar va vidjetlar

[Indekslar](/indexes) ekrani Korzinkaning raqobatçilarga nisbatan narx indeksini (PI) körsatadi. [Boşqaruv paneli](/)ning «Grafiklar va vidjetlar» bölimida sozlanadigan vidjetlar bor.

## PIni qanday öqiş kerak

PI = bizning savat / raqobatçi savati, raqobatçida topilgan SKUlar böyiça. 0,91 — Korzinka 9% arzonroq, 1,00 — teng, 1,04 — 4% qimmatroq. Yonida «N tadan M topildi» — savatdagi nechta SKU raqobatçida topilgani. Mahsulot hissasi qanday hisoblanişi — «PIga eng kuçli taʼsir qiladiganlar» sarlavhasi yonidagi «i» belgisida. Formula — [Metrikalar va formulalar](/settings/metrics)da.

## «Indekslar» ekrani

1. Yuqorida hafta va savatni tanlang. Hudud sarlavhadan olinadi.
2. Rasmiy PI körsatiladi — faqat tasdiqlangan dökonlar böyiça. Barça kiritilgan narxlarni köriş uçun «Filtrlar» → «Qoralama: barça kiritilgan narxlar»ni oçing; bunday qiymatlar «Qoralama» deb belgilanadi. Yiğiş hali tasdiqlanmagan bölsa, filtrlar ostidagi satr buni aytadi, unda «Barça narxlar böyiça körsatiş» ham bor.
3. «Filtrlar» → «Faqat aniq mosliklar» — analoglarsiz PI. Yoqilgan filtrlar yorliq bölib körinadi, xoç bittasini olib taşlaydi.
4. Bölimlar:
   - **Raqobatçilar** — har bir raqobatçi va savat böyiça PI, yiğişlar böyiça PI trendi va «PIga eng kuçli taʼsir qiladiganlar» — indeksni eng köp siljitadigan SKUlar;
   - **Kategoriyalar va KM** — kategoriya, KM va hududlar böyiça PI: arzonroq · qimmatroq · teng;
   - **Bozor medianasi** — har bir SKU böyiça raqobatçilarning mediana, eng past va eng yuqori narxi hamda bizning narxning medianaga nisbati;
   - **Ötgan yiğişlar** — Exceldan yuklangan yiğişlar.
5. Narxi biznikidan 2 baravar va undan köp bölgan qatorlar ofis tekşirmaguncha PIga kirmaydi — bu haqda banner ogohlantiradi.

## PIni qayta hisoblaş

Tasdiqlangan yiğişning rasmiy PIsi tasdiqlaş paytidagi formula böyiça saqlanadi. Superadmin [Metrikalar va formulalar](/settings/metrics)da formulani özgartirsa, tasdiqlovçi «Indekslar» sarlavhasining öng tomonidagi «⋯»ni oçib, «Qayta hisoblaş»ni bosadi — yiğiş PIsi yangi formula böyiça qayta hisoblanadi va avvalgi suratni almaştiradi.

## Ötgan yiğişni yuklaş

«Ötgan yiğişlar» → «Ötgan yiğişni yuklaş» (superadmin): savat, hudud, sana va upd.xlsx formatidagi monitoring fayli. Fayl şabloni — «Şablonni yuklab oliş» tugmasi: «*» bölgan ustunlar majburiy, bu yiğişda bölmagan tarmoqlar ustunlarini esa öçiring — tarmoqning böş ustuni «tovar topilmadi» deb yuklanadi. Tizim qaysi raqobatçilar va SKUlarni topganini körsatadi va «Yiğişni yuklaş»ni bosmaguningizça heç narsa yozmaydi. Yuklangan yiğişlar trendda «Exceldan yuklangan» belgisi bilan körinadi.

## Paneldagi vidjetlar

1. [Boşqaruv paneli](/)da «Grafiklar va vidjetlar» bölimini oçing, u yerda «Mening vidjetlarim» bloki bor. Avval unda rolingiz uçun standart töplam turadi.
2. Vidjetlar ustida — «Hafta yiğişi» va «Grafiklar davri»: ular barça vidjetlarga birdan taʼsir qiladi. Yiğiş öz sozlamalarida tanlangan vidjetda «yiğiş biriktirilgan» deb yoziladi.
3. Ölçam kartoçkaning özida özgaradi: «Torroq» / «Kengroq» (kursor olib borilganda körinadi). Qator doim töliq töldiriladi, şuning uçun qöşni vidjetlar moslaşadi. «⋯» menyusida — «Sozlaş» (hudud, savat, tarmoq, kategoriya, hafta, davr, SKU), «Yuqoriga» / «Pastga» va «Olib taşlaş». Xato olib taşlansa — xabardagi «Qaytariş».
4. «Vidjet qöşiş» [katalog](/widgets)ni oçadi. Har bir vidjetda «Nima uçun», «Tanlaş mumkin» va «Misol» yozilgan. Vidjetni tanlang, «Oldindan köriş»ni köring, sozlang va «Panelga qöşiş»ni bosing. «SKU narxi tarixi», «Tarmoqlar böyiça SKU narxi» va «SKU böyiça raqobatçilar aksiyalari» uçun SKU tanlaş kerak.
5. Panelda vidjet nomi ostida — u nimani körsatişi va tanlangan filtrlar. Maʼlumot bölmasa, vidjet sababini tuşuntiradi va «Sozlamalarni oçiş»ni taklif qiladi.
6. «Mening vidjetlarim» sarlavhasi yonidagi «⋯» → «Standart töplamga qaytariş». Har bir xodimning öz joylaşuvi bor va u darhol saqlanadi.

Vidjetlar: «SKU narxi tarixi», «Tarmoqlar böyiça SKU narxi», «Eng köp qimmatlaganlar», «Kategoriyalar böyiça narxlar», «Savat qiymati», «Aksiya uluşi», «SKU böyiça raqobatçilar aksiyalari», «Hududlarni soliştiriş», «Yiğiş qamrovi», «Operatorlar reytingi», «Qayerda yiğişdi», «Kiritiş sifati».

## Tekşiruvda aksiyalar tarixi

[Tekşiruv](/review)da SKU panelida raqobatçilar aksiyalari tarixi bor: tarmoq bu tovarga qançalik tez-tez aksiya qilişi va çegirma hamda mexanikasi bilan oxirgi epizodlar.
