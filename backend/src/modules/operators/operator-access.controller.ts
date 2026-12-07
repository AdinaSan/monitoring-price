import { HttpCode, HttpStatus, Param, Post } from '@nestjs/common';
import { ApiOkResponse, ApiOperation } from '@nestjs/swagger';
import { AdminController } from '../../common/decorators/admin-controller.decorator';
import {
  ApiErrorResponse,
  ApiStandardErrors,
} from '../../common/decorators/api-error-responses.decorator';
import { ErrorCode } from '../../common/errors/error-code.enum';
import type { ActorContext } from '../../common/http/actor-context';
import { ApiTag } from '../../common/swagger/api-tags';
import type { AdminPrincipal } from '../access/admin-principal';
import {
  Actor,
  CurrentAdmin,
} from '../access/decorators/current-admin.decorator';
import { RequirePermissions } from '../access/decorators/require-permissions.decorator';
import { Permission } from '../access/permission.enum';
import {
  type Operator,
  OperatorSchema,
  type OperatorWithInvitation,
  OperatorWithInvitationSchema,
} from './dto/operator.dto';
import { OperatorIdParamSchema } from './dto/operator-requests.dto';
import {
  OPERATOR_EXAMPLE,
  OPERATOR_WITH_INVITATION_EXAMPLE,
} from './dto/operators.examples';
import { OperatorAccessService } from './operator-access.service';
import { OperatorUnlinkService } from './operator-unlink.service';
import {
  ApiBotLinkUnavailable,
  ApiOperatorStateConflict,
} from './operators.api-docs';
import { OPERATORS_DOCS } from './operators.docs';

const IdParam = () => Param('id', { schema: OperatorIdParamSchema });

const ApiInvitationRace = () =>
  ApiErrorResponse(ErrorCode.INVITATION_ALREADY_ACTIVE, {
    description:
      'Параллельный запрос уже выдал действующую ссылку на этот номер — обновите карточку. `details.field = phone`.',
    details: { field: 'phone' },
  });

@AdminController('operators', ApiTag.AdminOperators)
@RequirePermissions(Permission.OperatorsManage)
export class OperatorAccessController {
  constructor(
    private readonly access: OperatorAccessService,
    private readonly unlink: OperatorUnlinkService,
  ) {}

  @Post(':id/invite')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({
    summary: 'Перевыпустить ссылку-приглашение',
    description: OPERATORS_DOCS.reissue,
  })
  @ApiOkResponse({
    description:
      'Новая ссылка выдана, прежняя погашена; `invitation.link` показывается один раз.',
    standardSchema: OperatorWithInvitationSchema,
    example: OPERATOR_WITH_INVITATION_EXAMPLE,
  })
  @ApiOperatorStateConflict(
    'Оператор не в статусе `invited` (активному перевыпуск не нужен, отвязанному — восстановление).',
  )
  @ApiInvitationRace()
  @ApiBotLinkUnavailable()
  @ApiStandardErrors(ErrorCode.NOT_FOUND)
  reissue(
    @IdParam() id: string,
    @CurrentAdmin() admin: AdminPrincipal,
    @Actor() actor: ActorContext,
  ): Promise<OperatorWithInvitation> {
    return this.access.reissue(id, admin.regionScope, actor);
  }

  @Post(':id/invitation/revoke')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({
    summary: 'Отозвать ссылку-приглашение',
    description: OPERATORS_DOCS.revokeInvitation,
  })
  @ApiOkResponse({
    description:
      'Оператор после отзыва (`access = no_invitation`, если он ещё не входил).',
    standardSchema: OperatorSchema,
    example: OPERATOR_EXAMPLE,
  })
  @ApiStandardErrors(ErrorCode.NOT_FOUND)
  revokeInvitation(
    @IdParam() id: string,
    @CurrentAdmin() admin: AdminPrincipal,
    @Actor() actor: ActorContext,
  ): Promise<Operator> {
    return this.access.revokeInvitation(id, admin.regionScope, actor);
  }

  @Post(':id/revoke')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({
    summary: 'Отвязать оператора',
    description: OPERATORS_DOCS.revoke,
  })
  @ApiOkResponse({
    description: 'Оператор отвязан (`status = disabled`, `access = unlinked`).',
    standardSchema: OperatorSchema,
    example: OPERATOR_EXAMPLE,
  })
  @ApiStandardErrors(ErrorCode.NOT_FOUND)
  revoke(
    @IdParam() id: string,
    @CurrentAdmin() admin: AdminPrincipal,
    @Actor() actor: ActorContext,
  ): Promise<Operator> {
    return this.unlink.revoke(id, admin.regionScope, actor);
  }

  @Post(':id/restore')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({
    summary: 'Восстановить доступ оператора',
    description: OPERATORS_DOCS.restore,
  })
  @ApiOkResponse({
    description:
      'Оператор снова `invited`, выдана новая ссылка (показывается один раз).',
    standardSchema: OperatorWithInvitationSchema,
    example: OPERATOR_WITH_INVITATION_EXAMPLE,
  })
  @ApiOperatorStateConflict('Оператор не отвязан (восстанавливать нечего).')
  @ApiInvitationRace()
  @ApiBotLinkUnavailable()
  @ApiStandardErrors(ErrorCode.NOT_FOUND)
  restore(
    @IdParam() id: string,
    @CurrentAdmin() admin: AdminPrincipal,
    @Actor() actor: ActorContext,
  ): Promise<OperatorWithInvitation> {
    return this.unlink.restore(id, admin.regionScope, actor);
  }
}
