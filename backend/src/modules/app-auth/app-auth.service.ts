import { Injectable, Logger } from '@nestjs/common';
import type { Locale } from '../../common/constants/locale.constants';
import { SystemParameterKey, UserStatus } from '../../common/enums';
import { DomainException } from '../../common/errors/domain.exception';
import { ErrorCode } from '../../common/errors/error-code.enum';
import type { RequestMeta } from '../../common/http/request-meta';
import { Clock } from '../../common/time/clock';
import { AppConfigService } from '../../config/app-config.service';
import { ParametersService } from '../parameters/parameters.service';
import { AppOperatorsRepository } from './app-operators.repository';
import { AppSessionsService } from './app-sessions.service';
import type { AppOperator, AppSession } from './dto/app-auth.dto';
import { OperatorContactService } from './operator-contact.service';
import { verifyInitData } from './telegram-init-data';

/**
 * Вход оператора в Mini App (BE-1.10, контракт app-auth.md): подпись initData токеном бота,
 * срок `auth_date`, поиск оператора по Telegram id, выдача Bearer-сессии. Профиль и язык.
 */
@Injectable()
export class AppAuthService {
  private readonly logger = new Logger(AppAuthService.name);

  constructor(
    private readonly operators: AppOperatorsRepository,
    private readonly sessions: AppSessionsService,
    private readonly contacts: OperatorContactService,
    private readonly parameters: ParametersService,
    private readonly config: AppConfigService,
    private readonly clock: Clock,
  ) {}

  async login(initData: string, meta: RequestMeta): Promise<AppSession> {
    const botToken = this.config.get('TELEGRAM_BOT_TOKEN');
    if (botToken === undefined) {
      this.logger.error(
        'TELEGRAM_BOT_TOKEN is not set: Mini App login is impossible',
      );
    }
    const now = this.clock.now();
    const result = verifyInitData(initData, {
      botToken,
      now,
      maxAgeSeconds: await this.parameters.getInteger(
        SystemParameterKey.AppInitDataMaxAgeSeconds,
      ),
    });
    if (!result.ok) {
      throw new DomainException(ErrorCode.TELEGRAM_INIT_DATA_INVALID, {
        reason: result.reason,
      });
    }
    const operator = await this.operators.findByTelegramId(result.user.id);
    if (!operator || operator.status === UserStatus.Invited) {
      throw new DomainException(ErrorCode.OPERATOR_NOT_REGISTERED, {});
    }
    if (operator.status === UserStatus.Disabled) {
      throw await this.contacts.revokedError(operator.id);
    }
    const session = await this.sessions.create(operator.id, meta);
    await this.operators.markLoggedIn(operator.id, now);
    return {
      token: session.token,
      expires_at: session.expiresAt.toISOString(),
      operator: await this.me(operator.id),
    };
  }

  async me(operatorId: string): Promise<AppOperator> {
    const [row, regionRows] = await Promise.all([
      this.operators.findProfile(operatorId),
      this.operators.findRegions(operatorId),
    ]);
    if (!row) {
      throw new DomainException(ErrorCode.UNAUTHORIZED);
    }
    return {
      id: row.id,
      full_name: row.fullName,
      language: row.locale,
      regions: regionRows.map((region) => ({
        id: region.id,
        name_ru: region.nameRu,
        name_uz: region.nameUz,
        name_en: region.nameEn,
      })),
    };
  }

  setLanguage(operatorId: string, language: Locale): Promise<void> {
    return this.operators.updateLocale(operatorId, language);
  }
}
