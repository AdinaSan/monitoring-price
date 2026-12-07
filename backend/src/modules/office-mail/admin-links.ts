import { Injectable } from '@nestjs/common';
import { AppConfigService } from '../../config/app-config.service';

/** Ссылки в админку для писем: `ADMIN_APP_URL` + путь экрана. */
@Injectable()
export class AdminLinks {
  constructor(private readonly config: AppConfigService) {}

  to(path: string): string {
    return new URL(path, this.config.get('ADMIN_APP_URL')).toString();
  }
}
