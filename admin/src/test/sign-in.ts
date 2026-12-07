import { adminApi } from "@/shared/api";
import { MOCK_ACCOUNTS } from "@/shared/api/mock";

/** Входит под тестовой учётной записью мока: дальше запросы идут «с сессией». Пароль берётся из сида. */
export async function signIn(login: string): Promise<void> {
  const account = MOCK_ACCOUNTS.find((item) => item.login === login);
  if (!account) throw new Error(`Нет тестовой учётной записи ${login}`);
  await adminApi.login({ login, password: account.password, remember: false });
}
