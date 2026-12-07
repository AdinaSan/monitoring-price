import type { ValidationFieldError } from '../../common/dto/error-response.dto';
import { fieldError } from '../../common/errors/field-errors';
import type { LocalizedText, TemplateDefault } from './defaults';
import type { UpdateNotificationTemplate } from './dto/notification-template.dto';
import { placeholderProblems } from './template-placeholders';

const LOCALES = ['ru', 'uz', 'en'] as const;

function textErrors(
  field: 'subject' | 'body' | 'button',
  text: LocalizedText,
  variables: readonly string[],
): ValidationFieldError[] {
  return LOCALES.flatMap((locale) =>
    placeholderProblems(text[locale], variables).map((problem) =>
      problem.kind === 'unknown'
        ? fieldError(
            `${field}.${locale}`,
            `unknown variable {{${problem.name}}}; allowed: ${variables.join(', ')}`,
            'unknown_variable',
          )
        : fieldError(
            `${field}.${locale}`,
            'unbalanced or invalid {{ }} placeholder',
            'malformed_placeholder',
          ),
    ),
  );
}

/** Бизнес-проверки правки шаблона: что схема zod выразить не может. */
export function updateErrors(
  def: TemplateDefault,
  request: UpdateNotificationTemplate,
): ValidationFieldError[] {
  const errors: ValidationFieldError[] = [];
  if (request.is_enabled === false && !def.canDisable) {
    errors.push(
      fieldError(
        'is_enabled',
        'this notification cannot be turned off',
        'not_disableable',
      ),
    );
  }
  if (request.button !== undefined && def.button === null) {
    errors.push(
      fieldError('button', 'this notification has no button', 'no_button'),
    );
  }
  if (request.subject !== undefined && def.subject === null) {
    errors.push(
      fieldError('subject', 'only emails have a subject', 'no_subject'),
    );
  }
  if (request.subject && def.subject) {
    errors.push(...textErrors('subject', request.subject, def.variables));
  }
  if (request.body)
    errors.push(...textErrors('body', request.body, def.variables));
  if (request.button && def.button) {
    errors.push(...textErrors('button', request.button, def.variables));
  }
  return errors;
}
