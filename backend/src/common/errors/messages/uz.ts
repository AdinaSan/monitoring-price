import type { ErrorCode } from '../error-code.enum';

/** Тексты ошибок на узбекском (латиница). */
export const ERROR_MESSAGES_UZ: Record<ErrorCode, string> = {
  BAD_REQUEST: 'Soʻrov notoʻgʻri.',
  IDEMPOTENCY_KEY_MISSING: 'Idempotency-Key sarlavhasi yuborilmagan.',
  UNAUTHORIZED: 'Tizimga kirish talab etiladi.',
  SESSION_EXPIRED: 'Sessiya muddati tugadi. Qaytadan kiring.',
  TELEGRAM_INIT_DATA_INVALID:
    'Telegram orqali kirishni tasdiqlab boʻlmadi. Ilovani botdan qayta oching.',
  FORBIDDEN: 'Bu amal uchun huquqingiz yetarli emas.',
  NOT_FOUND: 'Soʻralgan obyekt topilmadi.',
  CONFLICT:
    'Maʼlumotlar ziddiyati. Sahifani yangilang va qayta urinib koʻring.',
  TASK_LOCKED: 'Bu market allaqachon boshqa operator tomonidan olingan.',
  ROW_VERSION_CONFLICT:
    'Qatorni boshqa foydalanuvchi oʻzgartirgan. Maʼlumotlarni yangilang va qayta urinib koʻring.',
  IDEMPOTENCY_REQUEST_IN_PROGRESS:
    'Ushbu idempotentlik kaliti bilan soʻrov hali bajarilmoqda.',
  GONE: 'Resurs endi mavjud emas.',
  INVITE_EXPIRED: 'Taklif havolasi eskirgan. Yangisini soʻrang.',
  PAYLOAD_TOO_LARGE: 'Soʻrovdagi maʼlumotlar hajmi juda katta.',
  VALIDATION_FAILED: 'Maʼlumotlar tekshiruvdan oʻtmadi.',
  IDEMPOTENCY_KEY_REUSED:
    'Idempotentlik kaliti boshqa maʼlumotlar bilan allaqachon ishlatilgan.',
  TOO_MANY_REQUESTS: 'Soʻrovlar juda koʻp. Keyinroq qayta urinib koʻring.',
  INTERNAL_ERROR: 'Serverda ichki xatolik. Biz allaqachon tekshiryapmiz.',
  SERVICE_UNAVAILABLE:
    'Xizmat vaqtincha ishlamayapti. Keyinroq qayta urinib koʻring.',
  AUTH_INVALID_CREDENTIALS: 'Login yoki parol notoʻgʻri.',
  AUTH_ACCESS_DENIED:
    'Admin panelga ruxsat yoʻq. Superadminga murojaat qiling.',
  ORIGIN_NOT_ALLOWED:
    'Soʻrov ruxsat etilmagan manzildan yuborilgan. Admin panelni oʻz manzilida oching va qayta urinib koʻring.',
  USER_ALREADY_EXISTS: 'Bunday login yoki pochtali xodim allaqachon mavjud.',
  LAST_SUPERADMIN:
    'Oxirgi superadminni oʻchirib yoki rolini pasaytirib boʻlmaydi. Avval boshqasini tayinlang.',
  PASSWORD_POLICY_VIOLATION: 'Parol talablarga javob bermaydi.',
  AUTH_LOCKED:
    'Bir necha muvaffaqiyatsiz urinishdan soʻng kirish vaqtincha bloklandi. Keyinroq urinib koʻring.',
  OPERATOR_NOT_REGISTERED:
    'Siz hali taklif havolasi orqali kirmagansiz. Botda ofis yuborgan havolani oching.',
  OPERATOR_REVOKED:
    'Ruxsat ofis tomonidan oʻchirilgan. Menejerga murojaat qiling.',
  OPERATOR_PHONE_TAKEN: 'Bu telefon raqami tizimda allaqachon mavjud.',
  INVITATION_ALREADY_ACTIVE:
    'Bu raqamga amaldagi taklifnoma allaqachon bor. Sahifani yangilang va qayta urinib koʻring.',
  OPERATOR_STATE_CONFLICT:
    'Operatorning joriy holatida bu amal mavjud emas. Sahifani yangilang.',
  // locations
  REGION_CODE_TAKEN: 'Bunday kodli hudud allaqachon mavjud.',
  LOCATION_NAME_TAKEN:
    'Bunday nomli yoki kodli yozuv allaqachon mavjud. Qiymatni oʻzgartiring.',
  LOCATION_IN_USE:
    'Arxivlab boʻlmaydi: bogʻliq faol yozuvlar bor. Avval ularni arxivlang yoki koʻchiring.',
  LOCATION_ARCHIVED:
    'Tanlangan hudud, shahar, tarmoq yoki doʻkon arxivda. Faol birini tanlang.',
  STORE_PAIR_REGION_MISMATCH:
    '“Bizning doʻkon — raqobatchi doʻkoni” juftligi faqat bitta hudud ichida mumkin.',
  // catalog
  CATEGORY_HAS_SKUS:
    'Kategoriyani arxivlab boʻlmaydi: unda faol SKU lar bor. Ularni koʻchiring yoki arxivlang.',
  CATALOG_CODE_TAKEN: 'Bu kod band. Boshqasini kiriting.',
  CATALOG_ITEM_ARCHIVED: 'Yozuv arxivda. Avval uni tiklang.',
  CATALOG_ITEM_PROTECTED:
    'Bu tizim elementi, uni oʻchirib yoki arxivlab boʻlmaydi. Uni yashirish mumkin.',
  PARAMETER_VALUE_INVALID:
    'Parametr qiymati mos emas: turi va ruxsat etilgan oraliqni tekshiring.',
  // waves
  BASKET_CODE_TAKEN: 'Bunday kodli savat allaqachon mavjud.',
  BASKET_ARCHIVED: 'Savat arxivda. Avval uni tiklang.',
  BASKET_NO_ACTIVE_VERSION:
    'Savatning faol versiyasi yoʻq — toʻlqin yaratib boʻlmaydi.',
  BASKET_NOTHING_TO_COLLECT:
    'Savatda yigʻish uchun raqobatchilar yoki marketlar yoʻq.',
  WAVE_CLOSED: 'Toʻlqin allaqachon yopilgan.',
  TASK_ASSIGNMENT_CONFLICT:
    'Tayinlovni oʻzgartirib boʻlmaydi: market allaqachon ishda yoki yigʻilgan.',
  QUEUE_JOB_NOT_FAILED:
    'Faqat xatolik bilan tugagan vazifani qayta ishga tushirish mumkin.',
  ASSIGNMENT_OPERATOR_NOT_ELIGIBLE:
    'Bu operatorni marketga tayinlab boʻlmaydi: u oʻchirilgan yoki boshqa hududda ishlaydi.',
  // imports
  IMPORT_HAS_ERRORS:
    'Faylda xatolar bor — ularni tuzatib, faylni qayta yuklang. Xatoli fayl qoʻllanmaydi.',
  IMPORT_ALREADY_APPLIED:
    'Yuklash allaqachon qoʻllangan — uni bekor qilib boʻlmaydi.',
  IMPORT_OUTDATED:
    'Fayl tekshirilgandan keyin maʼlumotlar oʻzgardi (savatning yangi versiyasi yoki maʼlumotnoma). Faylni qayta yuklang.',
  IMPORT_EXPIRED: 'Fayl tekshiruvi eskirdi. Faylni qayta yuklang.',
  IMPORT_DISCARDED: 'Yuklash bekor qilingan. Faylni qayta yuklang.',
  IMPORT_FILE_INVALID:
    'Fayl mos emas: shablon boʻyicha .xlsx kerak. Sababi — xato tafsilotlarida.',
  // locks
  OPERATOR_HAS_ACTIVE_TASK:
    'Sizda allaqachon ishdagi market bor. Avval uni boʻshating.',
  TASK_NOT_LOCKED_BY_YOU:
    'Market endi sizga biriktirilmagan: blokirovka muddati tugagan yoki olib tashlangan. Maʼlumotlar saqlangan — marketni qayta oling.',
  TASK_NOT_AVAILABLE: 'Bu market siz uchun mavjud emas.',
  ROW_LOCKED_BY_OFFICE:
    'Qator ofis tomonidan tekshirilgan — uni oʻzgartirib boʻlmaydi. Narx oʻzgargan boʻlsa, ofis qatorni qayta ishlashga qaytaradi.',
  // photos
  PHOTO_FILE_INVALID:
    'Fayl rasmga oʻxshamaydi. Narx yorligʻini qayta suratga oling.',
  PHOTO_LINK_INVALID: 'Rasm havolasi eskirgan. Ekranni yangilang.',
  METRIC_FORMULA_INVALID: 'Formulada xato bor. Belgilangan joyni tuzating.',
  METRIC_CODE_TAKEN: 'Bu kodli metrika allaqachon bor. Boshqa kod tanlang.',
};
