import { Body, Controller, Get, Post } from '@nestjs/common';
import { z } from 'zod';
import { DomainException } from '../../src/common/errors/domain.exception';
import { ErrorCode } from '../../src/common/errors/error-code.enum';

export const PROBE_ROUTE = 'test-probe';
export const PROBE_SECRET = 'db-password=hunter2';

const ProbeBodySchema = z.object({
  shelf_price: z.number().positive(),
  availability: z.enum(['in', 'oos', 'analog']),
});

type ProbeBody = z.infer<typeof ProbeBodySchema>;

/** Тестовый контроллер: проверяет сквозную цепочку валидации и фильтра ошибок. */
@Controller(PROBE_ROUTE)
export class ProbeController {
  @Post()
  echo(@Body({ schema: ProbeBodySchema }) body: ProbeBody): ProbeBody {
    return body;
  }

  @Get('domain-error')
  domainError(): never {
    throw new DomainException(ErrorCode.TASK_LOCKED, { task_id: 't-1' });
  }

  @Get('crash')
  crash(): never {
    throw new Error(PROBE_SECRET);
  }
}
