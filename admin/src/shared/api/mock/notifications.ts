import type { AdminApi } from "../admin-api";
import type {
  AdminRole,
  EmailEvent,
  EmailSubscription,
  LocalizedText,
  NotificationTemplate,
  UpdateNotificationTemplateRequest,
} from "../types";
import { MOCK_NOW_ISO } from "./common";
import { requireSuper, requireUser, type MockContext } from "./context";
import { notFoundError } from "./errors";
import { seedTemplateDefaults, type TemplateDefaults } from "./notifications-seed";
import { validationError } from "./staff-validation";

type NotificationHandlers = Pick<
  AdminApi,
  | "listNotificationTemplates"
  | "updateNotificationTemplate"
  | "resetNotificationTemplate"
  | "getBotStatus"
  | "listEmailSubscriptions"
  | "updateEmailSubscriptions"
>;

/** Какие письма доступны роли: подписываться можно только на то, что роль вправе получать. */
const EMAILS_BY_ROLE: Record<AdminRole, readonly EmailEvent[]> = {
  manager: ["rows_pending_review", "wave_collected", "export_ready"],
  approver: ["rows_pending_review", "export_ready"],
  super: ["rows_pending_review", "wave_collected", "export_ready", "operator_login_denied"],
};

/** Мок: бот «на связи» 20 секунд назад, порог как на бэкенде по умолчанию. */
const MOCK_BOT_LAST_SEEN_AGO_MS = 20_000;
const MOCK_BOT_ONLINE_THRESHOLD_SECONDS = 180;

const PLACEHOLDER = /\{\{[^{}]*\}\}/g;
const STRICT_PLACEHOLDER = /^\{\{([a-z_]+)\}\}$/;
const BRACES = /\{\{|\}\}/g;
const LANGUAGES = ["ru", "uz", "en"] as const;

interface FieldIssue {
  path: string;
  code: string;
  message: string;
}

/** Проверка плейсхолдеров одного текста: имя из `variables` и ни одной «висящей» скобки. */
function checkText(value: string, variables: readonly string[], path: string): FieldIssue[] {
  const issues: FieldIssue[] = [];
  const found = value.match(PLACEHOLDER) ?? [];
  for (const placeholder of found) {
    const name = STRICT_PLACEHOLDER.exec(placeholder)?.[1];
    if (name === undefined) {
      issues.push({ path, code: "malformed_placeholder", message: placeholder });
    } else if (!variables.includes(name)) {
      issues.push({ path, code: "unknown_variable", message: name });
    }
  }
  const stray = value.replace(PLACEHOLDER, "").match(BRACES);
  if (stray) issues.push({ path, code: "malformed_placeholder", message: stray.join("") });
  return issues;
}

function checkLocalized(
  value: LocalizedText | undefined,
  variables: readonly string[],
  field: "subject" | "body" | "button",
): FieldIssue[] {
  if (!value) return [];
  return LANGUAGES.flatMap((language) =>
    checkText(value[language], variables, `${field}.${language}`),
  );
}

interface TemplateState {
  defaults: TemplateDefaults;
  current: TemplateDefaults;
  isEnabled: boolean;
  isCustomized: boolean;
  updatedAt: string | null;
}

function view(state: TemplateState): NotificationTemplate {
  return {
    ...structuredClone(state.current),
    is_enabled: state.isEnabled,
    is_customized: state.isCustomized,
    updated_at: state.updatedAt,
  };
}

function validate(state: TemplateState, body: UpdateNotificationTemplateRequest): FieldIssue[] {
  const { variables, channel, button } = state.current;
  const issues = [
    ...checkLocalized(body.subject, variables, "subject"),
    ...checkLocalized(body.body, variables, "body"),
    ...checkLocalized(body.button, variables, "button"),
  ];
  if (body.subject && channel !== "email") {
    issues.push({ path: "subject", code: "no_subject", message: "no subject" });
  }
  if (body.button && button === null) {
    issues.push({ path: "button", code: "no_button", message: "no button" });
  }
  if (body.is_enabled === false && !state.current.can_disable) {
    issues.push({ path: "is_enabled", code: "not_disableable", message: "cannot be disabled" });
  }
  return issues;
}

/** Шаблоны уведомлений и свои подписки на письма: проверка плейсхолдеров, сброс к стандартному, состав писем по роли. */
export function createNotificationHandlers(ctx: MockContext): NotificationHandlers {
  const states = seedTemplateDefaults().map<TemplateState>((defaults) => ({
    defaults,
    current: structuredClone(defaults),
    isEnabled: true,
    isCustomized: false,
    updatedAt: null,
  }));
  const disabledEmails = new Map<string, Set<EmailEvent>>();

  const find = (channel: string, event: string): TemplateState => {
    const found = states.find(
      (item) => item.current.channel === channel && item.current.event === event,
    );
    if (!found) throw notFoundError();
    return found;
  };
  const subscriptions = (): EmailSubscription[] => {
    const { user } = requireUser(ctx);
    const disabled = disabledEmails.get(user.id) ?? new Set<EmailEvent>();
    return EMAILS_BY_ROLE[user.role].map((event) => ({ event, is_enabled: !disabled.has(event) }));
  };

  return {
    listNotificationTemplates: async (channel) => {
      await ctx.pause();
      requireUser(ctx);
      return states.filter((item) => item.current.channel === channel).map(view);
    },
    updateNotificationTemplate: async (channel, event, body) => {
      await ctx.pause();
      requireSuper(ctx);
      const state = find(channel, event);
      const issues = validate(state, body);
      if (issues.length > 0) throw validationError(issues);
      if (body.is_enabled !== undefined) state.isEnabled = body.is_enabled;
      const textChanged = body.subject ?? body.body ?? body.button;
      if (textChanged) {
        if (body.subject) state.current.subject = { ...body.subject };
        if (body.body) state.current.body = { ...body.body };
        if (body.button) state.current.button = { ...body.button };
        state.isCustomized = true;
        state.updatedAt = MOCK_NOW_ISO;
      }
      return view(state);
    },
    resetNotificationTemplate: async (channel, event) => {
      await ctx.pause();
      requireSuper(ctx);
      const state = find(channel, event);
      state.current = structuredClone(state.defaults);
      state.isCustomized = false;
      state.updatedAt = null;
      return view(state);
    },
    getBotStatus: async () => {
      await ctx.pause();
      requireSuper(ctx);
      return {
        online: true,
        last_seen_at: new Date(ctx.now() - MOCK_BOT_LAST_SEEN_AGO_MS).toISOString(),
        threshold_seconds: MOCK_BOT_ONLINE_THRESHOLD_SECONDS,
      };
    },
    listEmailSubscriptions: async () => {
      await ctx.pause();
      return subscriptions();
    },
    updateEmailSubscriptions: async (items) => {
      await ctx.pause();
      const { user } = requireUser(ctx);
      const allowed = EMAILS_BY_ROLE[user.role];
      const disabled = disabledEmails.get(user.id) ?? new Set<EmailEvent>();
      const issues = items
        .map((item, index) => ({ item, index }))
        .filter(({ item }) => !allowed.includes(item.event))
        .map(({ index }) => ({
          path: `items.${index}.event`,
          code: "not_available",
          message: "email is not available for the role",
        }));
      if (issues.length > 0) throw validationError(issues);
      for (const item of items) {
        if (item.is_enabled) disabled.delete(item.event);
        else disabled.add(item.event);
      }
      disabledEmails.set(user.id, disabled);
      return subscriptions();
    },
  };
}
