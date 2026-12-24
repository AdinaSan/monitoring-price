import { InvitationStatus, UserStatus } from '../../common/enums';
import {
  ActivationDecisionKind,
  type ActivationState,
  decideActivation,
} from './activation-decision';
import { InviteRejectionReason } from './bot-internal.enums';

const NOW = new Date('2026-12-06T10:00:00Z');
const HOUR_MS = 3_600_000;
const TELEGRAM_ID = 123_456_789;
const OTHER_TELEGRAM_ID = 987_654_321;
const PHONE = '+998901234567';

function state(overrides: Partial<ActivationState> = {}): ActivationState {
  return {
    invitation: {
      status: InvitationStatus.Active,
      expiresAt: new Date(NOW.getTime() + HOUR_MS),
      phone: PHONE,
      usedByTelegramId: null,
    },
    user: {
      id: 'operator-1',
      status: UserStatus.Invited,
      telegramId: null,
      archivedAt: null,
    },
    telegramId: TELEGRAM_ID,
    phone: PHONE,
    now: NOW,
    mismatchAlreadyRecorded: false,
    telegramHolder: undefined,
    ...overrides,
  };
}

const base = state();
const invitation = (
  patch: Partial<NonNullable<ActivationState['invitation']>>,
) =>
  base.invitation === undefined ? undefined : { ...base.invitation, ...patch };
const user = (patch: Partial<NonNullable<ActivationState['user']>>) =>
  base.user === undefined ? undefined : { ...base.user, ...patch };

describe('decideActivation', () => {
  it('activates when the link is live and the phone matches', () => {
    expect(decideActivation(state())).toEqual({
      kind: ActivationDecisionKind.Activate,
      releaseTelegramFrom: null,
    });
  });

  it('is idempotent: a repeat by the same account after success is activated again', () => {
    expect(
      decideActivation(
        state({
          invitation: invitation({
            status: InvitationStatus.Used,
            usedByTelegramId: TELEGRAM_ID,
          }),
          user: user({ status: UserStatus.Active, telegramId: TELEGRAM_ID }),
        }),
      ),
    ).toEqual({ kind: ActivationDecisionKind.AlreadyActivated });
  });

  it('reports a used link to another account', () => {
    expect(
      decideActivation(
        state({
          invitation: invitation({
            status: InvitationStatus.Used,
            usedByTelegramId: OTHER_TELEGRAM_ID,
          }),
          user: user({
            status: UserStatus.Active,
            telegramId: OTHER_TELEGRAM_ID,
          }),
        }),
      ),
    ).toEqual({ kind: ActivationDecisionKind.Used });
  });

  it('records a phone mismatch on the first attempt', () => {
    expect(decideActivation(state({ phone: '+998931112233' }))).toEqual({
      kind: ActivationDecisionKind.PhoneMismatch,
      record: true,
      telegramInUse: false,
    });
  });

  it('treats an unparseable phone as a mismatch', () => {
    expect(decideActivation(state({ phone: null })).kind).toBe(
      ActivationDecisionKind.PhoneMismatch,
    );
  });

  it('replays phone_mismatch for a retry after the link was revoked by that mismatch', () => {
    expect(
      decideActivation(
        state({
          invitation: invitation({ status: InvitationStatus.Revoked }),
          mismatchAlreadyRecorded: true,
        }),
      ),
    ).toEqual({
      kind: ActivationDecisionKind.PhoneMismatch,
      record: false,
      telegramInUse: false,
    });
  });

  it('reports a revoked link as expired', () => {
    expect(
      decideActivation(
        state({ invitation: invitation({ status: InvitationStatus.Revoked }) }),
      ),
    ).toEqual({
      kind: ActivationDecisionKind.Expired,
      reason: InviteRejectionReason.Revoked,
      markExpired: false,
    });
  });

  it('expires a link past its deadline and asks to mark it', () => {
    expect(
      decideActivation(state({ invitation: invitation({ expiresAt: NOW }) })),
    ).toEqual({
      kind: ActivationDecisionKind.Expired,
      reason: InviteRejectionReason.Expired,
      markExpired: true,
    });
    expect(
      decideActivation(
        state({ invitation: invitation({ status: InvitationStatus.Expired }) }),
      ),
    ).toMatchObject({ markExpired: false });
  });

  it('answers expired for an unknown token or archived operator', () => {
    const notFound = {
      kind: ActivationDecisionKind.Expired,
      reason: InviteRejectionReason.NotFound,
      markExpired: false,
    };
    expect(
      decideActivation(state({ invitation: undefined, user: undefined })),
    ).toEqual(notFound);
    expect(
      decideActivation(state({ user: user({ archivedAt: NOW }) })),
    ).toEqual(notFound);
  });

  it('answers revoked for an operator disabled by the office, whatever the link state', () => {
    for (const status of Object.values(InvitationStatus)) {
      expect(
        decideActivation(
          state({
            invitation: invitation({ status }),
            user: user({ status: UserStatus.Disabled }),
          }),
        ),
      ).toEqual({ kind: ActivationDecisionKind.Revoked });
    }
  });

  it('refuses an account already bound to another operator', () => {
    expect(
      decideActivation(
        state({ telegramHolder: { id: 'other', status: UserStatus.Active } }),
      ),
    ).toEqual({
      kind: ActivationDecisionKind.PhoneMismatch,
      record: true,
      telegramInUse: true,
    });
  });

  it('takes the account over from an archived operator: the office re-added the person', () => {
    expect(
      decideActivation(
        state({
          telegramHolder: { id: 'archived', status: UserStatus.Disabled },
        }),
      ),
    ).toEqual({
      kind: ActivationDecisionKind.Activate,
      releaseTelegramFrom: 'archived',
    });
  });
});
