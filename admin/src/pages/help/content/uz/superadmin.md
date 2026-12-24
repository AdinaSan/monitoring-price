# Superadmin: maʼlumotlar va yiğişni tayyorlaş

Superadmin operatorlar topşiriq oliş uçun zarur bölgan hamma narsani sozlaydi. Tartib muhim: har bir qadam oldingisiga tayanadi. Barça sozlamalar — hisob menyusi → [Sozlamalar](/settings).

## Excel fayllarini qanday tayyorlaş

Har bir yuklaşning birinçi qadamida (raqobatçilar, SKU maʼlumotnomasi, narxlar va sotuvlar, savatning yangi versiyasi, ötgan yiğiş) ustunlar röyxati va «Şablonni yuklab oliş» tugmasi bilan «Qanday fayl kerak» bloki bor. Şablonni töldiriş eng qulay:

- sarlavhasida «\*» bölgan ustunlar majburiy — ularsiz fayl yuklanmaydi, bunday ustundagi böş katak esa qator xatosi hisoblanadi; «\*» siz ustunlarni böş qoldiriş yoki öçiriş mumkin;
- şablonning birinçi varağini töldiring («Narxlar va sotuvlar»da — «Цены» va «Продажи» varaqlarini); «Пример» varağı — namuna, uni öçiriş mumkin; «Инструкция» varağıda har bir ustun tasvirlangan: format, ölçov birligi, namuna;
- şablon Excel 2007 va yangiroğida oçiladi; eski .xls faylni avval .xlsx qilib saqlang;
- ortiqça ustunlar xalaqit bermaydi — ular şunçaki yuklanmaydi;
- ötgan yiğiş şablonida barça tarmoqlar ustunlari bor — bu yiğişda bölmagan tarmoqlarni öçiring: tarmoqning böş ustuni «tovar topilmadi» deb yuklanadi;
- fayl avval töliq tekşiriladi va heç narsa yozmaydi: xato va ogohlantirişlar hisobotda körinadi, ularni tuzatib, qayta yuklang.

## 1. Hududlar, raqobatçilar va bizning dökonlar

[Sozlamalar](/settings)da bular uçta bölim.

**[Viloyatlar va şaharlar](/settings/regions).** 14 ta hudud va 120 ta şahar tayyor. Şaharça yoki yangi şaharni qöşiş mumkin.

**[Raqobatçilar](/settings/competitors).** Tarmoqlar va bozorlar, har birining içida — öz dökonlari. Röyxatni oçiş uçun nomini bosing.

1. «Raqobatçi qöşiş»: nomi, turi («Tarmoq» yoki «Bozor») va birdaniga barça dökonlari — hudud, şahar, nomi, manzili. Keyingisi — «Yana dökon».
2. Keyinroq dökon qöşiş — raqobatçi yonidagi plyusli «Dökon» tugmasi.
3. Tarmoq filiallarida narxlar har xil bölsa — «Filiallarda narxlar har xil — har bir filialni alohida tekşiramiz» belgisini qöying.

Dökon yorliqlari nimani bildiradi:

- «Operator şu yerga boradi» — asosiy dökon. Tarmoqning hududdagi birinçi dökoni asosiy böladi, keyingilari — zaxira;
- «Zaxira» — asosiy dökonni töldirib turadi. Boşqa asosiy kerak bölsa — «Asosiy qiliş», u keyingi yiğişdan amal qiladi;
- «Alohida tekşiramiz» — narxlari har xil tarmoqda operator har bir filialga boradi;
- «… bilan soliştiramiz» — bozorda: narxlar qaysi dökonimiz bilan soliştiriladi.

Tarmoqda bitta hududda bir neçta asosiy dökon bölib qolsa, ogohlantiriş çiqadi — bittasini tanlang.

Köp dökonni birdaniga qöşiş — «Excel yuklaş». Ustunlar: «Конкурент\*», «Вид\*», «Город\*», «Маркет\*», «Адрес», «Наш магазин». Qöllaşdan oldin nima qöşilişini körsatamiz. Faylda xato bölsa, heç narsa yozilmaydi. Mavjud dökonlar özgarmaydi va öçirilmaydi.

**[Bizning dökonlar](/settings/our-stores).** Kodli Korzinka dökonlari (masalan, K097): «Dökonimizni qöşiş». Narxlar va sotuvlar ham şu yerda — 3-bölim.

## 2. SKU maʼlumotnomasi

[SKU maʼlumotnomasi](/settings/skus) → «Excel yuklaş». Odatdagi eksportingiz mos keladi: «КМ» (kategoriya raqami), «Сап код», «Наименование SKU», «Бренд», «Категория товара (группа товаров)», «Спецификация». Faqat kod va nom majburiy.

- kategoriya nomi böyiça olinadi, yangisi qöllaşda yaratiladi va raqamini «КМ»dan oladi; nomi bölmasa — raqami böyiça topiladi;
- qadoq nomdan olinadi («1,5л», «900г», «500гр ± 20гр», «вес» = 1 kg);
- «Спецификация»dagi «Товар к товару» «aynan şunday tovar bilan soliştiramiz» degani; boşqa matn operatorga «nimani qidiriş» körsatmasi böladi;
- ştrix-kodlar bölsa — «Штрихкод EAN» ustunini qöşing: operator skaneri şu böyiça işlaydi.

Hisobotda xatolar (yuklaşni töxtatadi) va ogohlantirişlar (töxtatmaydi) körinadi. «Qöllaş»ni bosing.

Tovarni topiş — röyxat ustidagi qidiruv va kategoriya. Qolganlari (ştrixkodsiz, manba, PI guruhi, arxiv, tartib) — «Filtrlar»da; tanlangan filtrlar yorliq bölib körinadi, xoç bittasini olib taşlaydi.

### Töplamlar

Töplam — tovar yorliği: KVI, SKVI, TOP yoki First Price. Bitta tovar bir neçta töplamda bölişi mumkin.

- Maʼlumotnoma tepasida töplam kartoçkalari bor: har birida neçta tovar va neçtasida narx yoki sotuv yetişmaydi. Kartoçkani bosing — röyxatda faqat şu töplam qoladi.
- Bitta tovarning töplamini özgartiriş — tovar nomini bosing → töplamlar.
- Köp tovarda özgartiriş — maʼlumotnoma faylidagi «Набор» ustuni (bir neçta töplam vergul bilan). Qöllaşdan oldin hisobot har bir töplamga neçta tovar qöşiliş va neçtasi çiqişini körsatadi.
- Böş «Набор» katagi tovar töplamlarini özgartirmaydi.

Töplam böyiça savat şu yorliqli barça tovarlarni oladi va tarkibini har bir yiğiş oldidan yangilaydi.

## 3. Narxlar va sotuvlar

Bu barça savatlar uçun bitta fayl. [Bizning dökonlar](/settings/our-stores) → «Narxlar va sotuvlarni yuklaş». Faylda ikkita varaq bor, faqat bittasini töldiriş ham mumkin:

- «Цены» (narxlar): dökon kodi, SAP kod, narx, aksiyasiz narx, aksiya muddati;
- «Продажи» (sotuvlar): SAP kod, sotuv hajmi, xarid narxi.

Hisobotni tekşirib, «Qöllaş»ni bosing. Faylda yöq narx va sotuvlar öçirilmaydi.

Sotuv hajmi narx indeksi uçun kerak: bu tovarning vazni. Tovar qança köp sotilsa, uning narxi indeksni şunça kuçli suradi. Sotuv hajmi yöq tovar indeksga taʼsir qilmaydi.

«Bizning dökonlar»da narxlar va sotuvlar oxirgi marta qaçon yangilangani hamda töplamlardagi neçta tovarda narx yoki sotuv yetişmasligi körinadi. Dökonni bosing → «Dökon narxlari»:

- «Barça savatlar uçun» — şu fayldagi narxlar; ularni şu yerda tuzatiş, «Narxsiz» varağida esa yetişmaganini qöşiş mumkin;
- «Savat faylidan» — alohida savat faylidagi narxlar.

## 4. Savat va yiğiş

Avval raqobatçilar, tovarlar va operatorlarni kiriting. Keyin [Savatlar](/settings/baskets) → «Savat yaratiş». Törtta qadamli «Yangi savat» oçiladi, «Yakun» nima töldirilganini körsatadi.

1. «Nimani tekşiramiz» — turi «Doimiy» (muntazam yiğiladi) yoki «Bir martalik» (sörov böyiça bitta yiğiş). Doimiy savatda KVI, SKVI, TOP, First Price töplamini yoki «Öz töplamim»ni tanlang. Öz röyxatingizni maʼlumotnomadan tanlang yoki bitta «Сап код» ustunli xlsx fayl bilan yuklang. Nom yozing — kodni tizim özi yaratadi.
2. «Qayerda tekşiramiz» — tarmoqlarni hududlar böyiça, bozorlar va narxlari har xil tarmoqlarda esa alohida dökonlarni belgilang. Tarmoq bor har bir hududda soliştiriş uçun dökonimizni tanlang.
3. «Kim tekşiradi» — tanlangan hududlar operatorlari. Bir neçtasini tanlaş mumkin: dökonlar ular örtasida bölinadi. Har bir hududda kamida bittasi kerak.
4. «Qaçon» — boşlanişi va tugaşi (ikkala kun ham yiğişga kiradi) hamda takrorlaniş: har hafta, 2 haftada bir, oyda bir marta yoki «Qölda işga tuşiraman». Bir martalik savatda takrorlaniş yöq. Yiğiş sanalari bilan nomlanadi.

«Işga tuşiriş» törtala qadam töldirilganda işlaydi. Tayyor bölmasa — «Qoralamani saqlab çiqiş»: nomi yozilgani kifoya.

Töplam yoki öz röyxatidan tuzilgan savat narx va sotuvlarni «Narxlar va sotuvlar» faylidan oladi va tarkibini har bir yiğiş oldidan yangilaydi. Joriy yiğiş özgarmaydi.

### Savat sahifasi

Nom ostida — savat turi va «Işga tuşirilgan» yoki «Qoralama». Keyin törtta kartoçka: «Nimani tekşiramiz», «Qayerda tekşiramiz», «Kim tekşiradi», «Qaçon». Tuzatiş uçun «Özgartiriş»ni bosing.

- Qoralamaning tepasida nima yetişmasligi yozilgan va «Işga tuşiriş» tugmasi bor.
- «Tarkibni hozir yangilaş» tarkib, narx yoki sotuvlar özgarib, keyingi yiğiş oldidan yangilanişi kerak bölganda çiqadi.
- «Tarkib tarixi» — tarkibning oldingi versiyalari.
- «Savat yiğişlari» — joriy va ötgan yiğişlar. Joriysida «Muddatni özgartiriş» mumkin, operatorlar yangi sanani köradi.
- «Yiğişni hozir boşlaş» — boşlanişini kutmasdan istalgan kuni yiğiş.
- «Kim tekşiradi» → «Özgartiriş»: «Joriy yiğişlarga qöllaş» joriy yiğişning boşlanmagan dökonlarini ham qayta taqsimlaydi.

Eng uzun yiğiş: bir martalik — 31 kun, har hafta — 7, har 2 haftada — 14, har oy — 28. Şunda takrorlanadigan yiğişlar ustma-ust tuşmaydi.

## 5. Xodimlar

[Rollar](/settings/roles) → «Xodim qöşiş»: login, FISh, poçta, rol, hududlar yoki «Barça hududlar», til, boşlanğiç parol (kamida 12 belgi). Parolni şaxsan ayting.

Operator ham şu yerda qöşiladi: «Operator» rolini tanlang, ism, telefon va bitta yoki bir neçta hududni kiriting. Parol örniga tizim taklif havolasini beradi — uni operatorga yuboring. Barça operatorlar «Operatorlar» bölimida: «Özgartiriş» ism, telefon va hududlarni özgartiradi.

## 6. Parametrlar, formulalar, bot

- [Parametrlar](/settings/parameters) — mavzular böyiça bölimlar, bittasi oçiq: dökondagi iş, yiğiş kunlari, narx indeksi, xabarlar, taklifnomalar va rasmlar, kontakt, kiriş va xavfsizlik. Parametr nima uçun kerak va qaysi sonlar mumkin — nomi yonidagi «i»da. Qiymatni özgartiring — yonida «Saqlaş» çiqadi. Promo turlari — ikkinçi yorliqda.
- [Metrikalar va formulalar](/settings/metrics) — har bir metrika nimani körsatişi; satrni bosing — formula va «Özgartiriş» oçiladi. Özgariş yangi eksportlarda, admin paneldagi PI va boşqaruv panelida darhol amal qiladi; tasdiqlangan yiğişlarning rasmiy PI'si avvalgi formula böyiça saqlanadi va alohida qayta hisoblanadi: [Indekslar](/indexes) → «⋯» → «Qayta hisoblaş».
- [Telegram-bot](/settings/bot) — bot holati, bildirişnomalar va ularning matnlari.

## 7. Exceldan ötgan yiğişlar

Tizimni işga tuşirişdan oldingi tarix PI trendida körinişi uçun eski monitoring fayllarini yuklang: [Indekslar](/indexes) → «Ötgan yiğişlar» → «Ötgan yiğişni yuklaş». Batafsil — [Indekslar va vidjetlar](/help/indexes).

Superadmin barça hududlarda menejer va tasdiqlovçi qila oladigan hamma narsani qila oladi. «Törtta köz» qoidasi unga taalluqli emas: özi tekşirgan dökonni «Dökonni tasdiqlaş» tugmasi bilan tasdiqlaydi.
