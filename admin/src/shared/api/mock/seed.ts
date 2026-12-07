import type { OfficeUser, Region, UiLanguage } from "../types";

/** Контакт суперадмина, который мок отдаёт в 403 (в реальности — параметр системы). */
export const MOCK_SUPERADMIN_CONTACT = {
  name: "Азиз Каримов",
  email: "a.karimov@korzinka.uz",
  phone: "+998901234567",
};

export const MOCK_PASSWORD = "Korzinka-2026";

function region(n: number, ru: string, uz: string, en: string): Region {
  const suffix = String(n).padStart(12, "0");
  return { id: `0194a1b2-0000-7000-8000-${suffix}`, name_ru: ru, name_uz: uz, name_en: en };
}

/** Регионы Узбекистана (ISO 3166-2:UZ), как в макете RegionSelect. */
export const MOCK_REGIONS: readonly Region[] = [
  region(1, "г. Ташкент", "Toshkent sh.", "Tashkent city"),
  region(2, "Самаркандская обл.", "Samarqand v.", "Samarkand region"),
  region(3, "Ферганская обл.", "Fargʻona v.", "Fergana region"),
  region(4, "Ташкентская обл.", "Toshkent v.", "Tashkent region"),
  region(5, "Андижанская обл.", "Andijon v.", "Andijan region"),
  region(6, "Бухарская обл.", "Buxoro v.", "Bukhara region"),
  region(7, "Наманганская обл.", "Namangan v.", "Namangan region"),
  region(8, "Республика Каракалпакстан", "Qoraqalpogʻiston Resp.", "Republic of Karakalpakstan"),
];

const [TASHKENT, SAMARKAND, FERGANA, , , BUKHARA] = MOCK_REGIONS;

/** Запись сотрудника в памяти мока: данные API + пароль и служебные поля. */
export interface MockUserRecord {
  user: OfficeUser;
  password: string;
}

function user(
  n: number,
  login: string,
  fullName: string,
  role: OfficeUser["role"],
  language: UiLanguage,
  regions: readonly (Region | undefined)[],
  extra: Partial<OfficeUser> = {},
): MockUserRecord {
  return {
    password: MOCK_PASSWORD,
    user: {
      id: `0194a1b2-7c3d-7e8f-9a0b-${String(n).padStart(12, "0")}`,
      login,
      full_name: fullName,
      email: `${login}@korzinka.uz`,
      role,
      status: "active",
      language,
      all_regions: role === "super",
      regions: role === "super" ? [] : regions.filter((item) => item !== undefined),
      last_login_at: "2026-12-06T09:21:00.000Z",
      locked_until: null,
      created_at: "2026-09-01T06:00:00.000Z",
      updated_at: "2026-12-01T11:12:00.000Z",
      ...extra,
    },
  };
}

/** Сотрудники мока: входят все с паролем `MOCK_PASSWORD`; `disabled.user` получает 403 «отключён». */
export function seedUsers(): MockUserRecord[] {
  return [
    user(1, "r.saidov", "Рустам Саидов", "super", "ru", []),
    user(2, "d.yusupova", "Дилноза Юсупова", "manager", "uz", [TASHKENT, SAMARKAND]),
    user(3, "l.nuriddinova", "Лола Нуриддинова", "approver", "en", [TASHKENT]),
    user(4, "m.tursunova", "Малика Турсунова", "manager", "ru", [TASHKENT]),
    user(5, "o.kadyrov", "Отабек Кадыров", "manager", "ru", [SAMARKAND, FERGANA]),
    user(6, "g.azimova", "Гульнора Азимова", "approver", "uz", [BUKHARA, TASHKENT]),
    user(7, "b.nazarov", "Бехзод Назаров", "manager", "ru", [FERGANA], { last_login_at: null }),
    user(8, "disabled.user", "Отключённый Сотрудник", "manager", "ru", [TASHKENT], {
      status: "disabled",
    }),
  ];
}

/** Учётная запись без офисной роли (например, оператор): входит, но получает 403 `no_role`. Среди сотрудников не показывается. */
export const MOCK_NO_ROLE_LOGIN = "norole.user";

/** Логины и пароли для тестов и README. */
export const MOCK_ACCOUNTS: readonly { login: string; password: string }[] = [
  ...seedUsers().map((record) => ({ login: record.user.login, password: record.password })),
  { login: MOCK_NO_ROLE_LOGIN, password: MOCK_PASSWORD },
];
