import { MarketStatus, RowStatus } from '../../../common/enums';
import { ApproveBlock, RowReviewBlock, SendBlock } from '../review.enums';
import {
  acceptBlock,
  approveBlock,
  EMPTY_ROW_COUNTS,
  markedCount,
  needsNotMarkedConsent,
  returnBlock,
  sendBlock,
  statusAfterAccept,
  statusAfterReturn,
  type ReviewMarket,
} from './market-rules';

const SENT_AT = new Date('2026-12-16T10:00:00Z');
const collected: ReviewMarket = {
  status: MarketStatus.Collected,
  sentToApprovalAt: null,
  sentToApprovalBy: null,
};
const sent: ReviewMarket = {
  ...collected,
  sentToApprovalAt: SENT_AT,
  sentToApprovalBy: 'manager',
};

describe('review rules (BE-5.03, BE-5.05, BE-5.06)', () => {
  it('rows are reviewed only before the market is sent to approval', () => {
    expect(acceptBlock(collected, RowStatus.Entered)).toBeNull();
    expect(acceptBlock(collected, RowStatus.NotMarked)).toBe(
      RowReviewBlock.RowNotMarked,
    );
    expect(acceptBlock(sent, RowStatus.Entered)).toBe(
      RowReviewBlock.MarketSent,
    );
    expect(
      acceptBlock(
        { ...sent, status: MarketStatus.Approved },
        RowStatus.Entered,
      ),
    ).toBe(RowReviewBlock.MarketApproved);
  });

  it('an accepted row can be returned; a returned one cannot be returned again', () => {
    expect(returnBlock(collected, RowStatus.OfficeChecked)).toBeNull();
    expect(returnBlock(collected, RowStatus.Rework)).toBe(
      RowReviewBlock.AlreadyReturned,
    );
  });

  it('returning rows moves a collected market to rework', () => {
    expect(statusAfterReturn(MarketStatus.Collected)).toBe(MarketStatus.Rework);
    expect(statusAfterReturn(MarketStatus.InProgress)).toBe(
      MarketStatus.InProgress,
    );
  });

  it('unmarked SKU do not block sending, but need the office consent (Q-68)', () => {
    const partly = {
      ...EMPTY_ROW_COUNTS,
      [RowStatus.NotMarked]: 78,
      [RowStatus.OfficeChecked]: 23,
    };
    expect(sendBlock(collected, partly)).toBeNull();
    expect(needsNotMarkedConsent(partly)).toBe(true);
    expect(needsNotMarkedConsent(EMPTY_ROW_COUNTS)).toBe(false);
    expect(markedCount(partly)).toBe(23);
  });

  it('a market with no marked row at all cannot be sent', () => {
    expect(
      sendBlock(collected, { ...EMPTY_ROW_COUNTS, [RowStatus.NotMarked]: 5 }),
    ).toBe(SendBlock.RowsNotMarked);
  });

  it('send to approval needs a collected market without rework or open warnings', () => {
    expect(sendBlock(collected, EMPTY_ROW_COUNTS)).toBeNull();
    expect(
      sendBlock(
        { ...collected, status: MarketStatus.Rework },
        EMPTY_ROW_COUNTS,
      ),
    ).toBe(SendBlock.NotCollected);
    expect(
      sendBlock(collected, { ...EMPTY_ROW_COUNTS, [RowStatus.Rework]: 1 }),
    ).toBe(SendBlock.RowsInRework);
    expect(
      sendBlock(collected, { ...EMPTY_ROW_COUNTS, [RowStatus.Attention]: 2 }),
    ).toBe(SendBlock.RowsNeedAttention);
    expect(sendBlock(sent, EMPTY_ROW_COUNTS)).toBe(SendBlock.AlreadySent);
  });

  it('four eyes: the approver did not review rows and did not send the market', () => {
    expect(approveBlock(sent, 'approver', new Set(['manager']))).toBeNull();
    expect(approveBlock(sent, 'manager', new Set())).toBe(
      ApproveBlock.FourEyes,
    );
    expect(approveBlock(sent, 'approver', new Set(['approver']))).toBe(
      ApproveBlock.FourEyes,
    );
    // Суперадмин (exempt) утверждает и то, что проверял и передавал сам.
    expect(
      approveBlock(sent, 'manager', new Set(['manager']), true),
    ).toBeNull();
    expect(approveBlock(collected, 'approver', new Set())).toBe(
      ApproveBlock.NotSent,
    );
  });

  it('accepting the last row in rework brings the market back to collected', () => {
    expect(statusAfterAccept(MarketStatus.Rework, EMPTY_ROW_COUNTS)).toBe(
      MarketStatus.Collected,
    );
    expect(
      statusAfterAccept(MarketStatus.Rework, {
        ...EMPTY_ROW_COUNTS,
        [RowStatus.Rework]: 1,
      }),
    ).toBe(MarketStatus.Rework);
    expect(statusAfterAccept(MarketStatus.InProgress, EMPTY_ROW_COUNTS)).toBe(
      MarketStatus.InProgress,
    );
  });
});
