import type { ErrorCode } from '../error-code.enum';

/** Тексты ошибок на узбекском (латиница). */
export const ERROR_MESSAGES_UZ: Record<ErrorCode, string> = {
  BAD_REQUEST: 'Sörov notöğri.',
  IDEMPOTENCY_KEY_MISSING: 'Idempotency-Key sarlavhasi yuborilmagan.',
  UNAUTHORIZED: 'Tizimga kiriş talab etiladi.',
  SESSION_EXPIRED: 'Sessiya muddati tugadi. Qaytadan kiring.',
  TELEGRAM_INIT_DATA_INVALID:
    'Telegram orqali kirişni tasdiqlab bölmadi. Ilovani botdan qayta oçing.',
  FORBIDDEN: 'Bu amal uçun huquqingiz yetarli emas.',
  NOT_FOUND: 'Söralgan obyekt topilmadi.',
  CONFLICT: 'Maʼlumotlar ziddiyati. Sahifani yangilang va qayta urinib köring.',
  TASK_LOCKED: 'Bu market allaqaçon boşqa operator tomonidan olingan.',
  ROW_VERSION_CONFLICT:
    'Qatorni boşqa foydalanuvçi özgartirgan. Maʼlumotlarni yangilang va qayta urinib köring.',
  IDEMPOTENCY_REQUEST_IN_PROGRESS:
    'Uşbu idempotentlik kaliti bilan sörov hali bajarilmoqda.',
  GONE: 'Resurs endi mavjud emas.',
  INVITE_EXPIRED: 'Taklif havolasi eskirgan. Yangisini sörang.',
  PAYLOAD_TOO_LARGE: 'Sörovdagi maʼlumotlar hajmi juda katta.',
  VALIDATION_FAILED: 'Maʼlumotlar tekşiruvdan ötmadi.',
  IDEMPOTENCY_KEY_REUSED:
    'Idempotentlik kaliti boşqa maʼlumotlar bilan allaqaçon işlatilgan.',
  TOO_MANY_REQUESTS: 'Sörovlar juda köp. Keyinroq qayta urinib köring.',
  INTERNAL_ERROR: 'Serverda içki xatolik. Biz allaqaçon tekşiryapmiz.',
  SERVICE_UNAVAILABLE:
    'Xizmat vaqtinça işlamayapti. Keyinroq qayta urinib köring.',
  AUTH_INVALID_CREDENTIALS: 'Login yoki parol notöğri.',
  AUTH_ACCESS_DENIED: 'Admin panelga ruxsat yöq. Superadminga murojaat qiling.',
  ORIGIN_NOT_ALLOWED:
    'Sörov ruxsat etilmagan manzildan yuborilgan. Admin panelni öz manzilida oçing va qayta urinib köring.',
  USER_ALREADY_EXISTS: 'Bunday login yoki poçtali xodim allaqaçon mavjud.',
  LAST_SUPERADMIN:
    'Oxirgi superadminni öçirib yoki rolini pasaytirib bölmaydi. Avval boşqasini tayinlang.',
  PASSWORD_POLICY_VIOLATION: 'Parol talablarga javob bermaydi.',
  AUTH_LOCKED:
    'Bir neça muvaffaqiyatsiz urinişdan söng kiriş vaqtinça bloklandi. Keyinroq urinib köring.',
  OPERATOR_NOT_REGISTERED:
    'Siz hali taklif havolasi orqali kirmagansiz. Botda ofis yuborgan havolani oçing.',
  OPERATOR_REVOKED:
    'Ruxsat ofis tomonidan öçirilgan. Menejerga murojaat qiling.',
  OPERATOR_PHONE_TAKEN: 'Bu telefon raqami tizimda allaqaçon mavjud.',
  INVITATION_ALREADY_ACTIVE:
    'Bu raqamga amaldagi taklifnoma allaqaçon bor. Sahifani yangilang va qayta urinib köring.',
  OPERATOR_STATE_CONFLICT:
    'Operatorning joriy holatida bu amal mavjud emas. Sahifani yangilang.',
  // locations
  REGION_CODE_TAKEN: 'Bunday kodli hudud allaqaçon mavjud.',
  LOCATION_NAME_TAKEN:
    'Bunday nomli yoki kodli yozuv allaqaçon mavjud. Qiymatni özgartiring.',
  LOCATION_IN_USE:
    'Arxivlab bölmaydi: boğliq faol yozuvlar bor. Avval ularni arxivlang yoki köçiring.',
  LOCATION_ARCHIVED:
    'Tanlangan hudud, şahar, tarmoq yoki dökon arxivda. Faol birini tanlang.',
  STORE_PAIR_REGION_MISMATCH:
    '“Bizning dökon — raqobatçi dökoni” juftligi faqat bitta hudud içida mumkin.',
  // catalog
  CATEGORY_HAS_SKUS:
    'Kategoriyani arxivlab bölmaydi: unda faol SKU lar bor. Ularni köçiring yoki arxivlang.',
  CATALOG_CODE_TAKEN: 'Bu kod band. Boşqasini kiriting.',
  CATALOG_ITEM_ARCHIVED: 'Yozuv arxivda. Avval uni tiklang.',
  CATALOG_ITEM_PROTECTED:
    'Bu tizim elementi, uni öçirib yoki arxivlab bölmaydi. Uni yaşiriş mumkin.',
  PARAMETER_VALUE_INVALID:
    'Parametr qiymati mos emas: turi va ruxsat etilgan oraliqni tekşiring.',
  // waves
  BASKET_CODE_TAKEN: 'Bunday kodli savat allaqaçon mavjud.',
  BASKET_ARCHIVED: 'Savat arxivda. Avval uni tiklang.',
  BASKET_NO_ACTIVE_VERSION:
    'Savatning faol versiyasi yöq — yiğişni boşlab bölmaydi.',
  BASKET_NOTHING_TO_COLLECT:
    'Yiğadigan narsa yöq: savatga raqobatçilarining dökonlari biriktirilmagan.',
  WAVE_CLOSED: 'Yiğiş allaqaçon yopilgan.',
  TASK_ASSIGNMENT_CONFLICT:
    'Tayinlovni özgartirib bölmaydi: market allaqaçon işda yoki yiğilgan.',
  QUEUE_JOB_NOT_FAILED:
    'Faqat xatolik bilan tugagan vazifani qayta işga tuşiriş mumkin.',
  ASSIGNMENT_OPERATOR_NOT_ELIGIBLE:
    'Bu operatorni marketga tayinlab bölmaydi: u öçirilgan yoki boşqa hududda işlaydi.',
  // imports
  IMPORT_HAS_ERRORS:
    'Faylda xatolar bor — ularni tuzatib, faylni qayta yuklang. Xatoli fayl qöllanmaydi.',
  IMPORT_ALREADY_APPLIED:
    'Yuklaş allaqaçon qöllangan — uni bekor qilib bölmaydi.',
  IMPORT_OUTDATED:
    'Fayl tekşirilgandan keyin maʼlumotlar özgardi (savatning yangi versiyasi yoki maʼlumotnoma). Faylni qayta yuklang.',
  IMPORT_EXPIRED: 'Fayl tekşiruvi eskirdi. Faylni qayta yuklang.',
  IMPORT_DISCARDED: 'Yuklaş bekor qilingan. Faylni qayta yuklang.',
  IMPORT_FILE_INVALID:
    'Fayl mos emas: şablon böyiça .xlsx kerak. Sababi — xato tafsilotlarida.',
  // exports
  EXPORT_NOTHING_TO_EXPORT:
    'Yuklab oladigan narsa yöq: bu yiğişda hali mos narxli dökonlar yöq. «Tekşiruv»da dökonlarni tasdiqlang yoki boşqa yiğişni tanlang.',
  // locks
  OPERATOR_HAS_ACTIVE_TASK:
    'Sizda allaqaçon işdagi market bor. Avval uni böşating.',
  TASK_NOT_LOCKED_BY_YOU:
    'Market endi sizga biriktirilmagan: blokirovka muddati tugagan yoki olib taşlangan. Maʼlumotlar saqlangan — marketni qayta oling.',
  TASK_NOT_AVAILABLE: 'Bu market siz uçun mavjud emas.',
  ROW_LOCKED_BY_OFFICE:
    'Qator ofis tomonidan tekşirilgan — uni özgartirib bölmaydi. Narx özgargan bölsa, ofis qatorni qayta işlaşga qaytaradi.',
  // photos
  PHOTO_FILE_INVALID:
    'Fayl rasmga öxşamaydi. Narx yorliğini qayta suratga oling.',
  PHOTO_LINK_INVALID: 'Rasm havolasi eskirgan. Ekranni yangilang.',
  METRIC_FORMULA_INVALID: 'Formulada xato bor. Belgilangan joyni tuzating.',
  METRIC_CODE_TAKEN: 'Bu kodli metrika allaqaçon bor. Boşqa kod tanlang.',
};
