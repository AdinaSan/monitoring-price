import type { SessionListResponse } from './sessions.dto';

export const SESSION_LIST_EXAMPLE: SessionListResponse = {
  items: [
    {
      id: '0194a1b2-7c3d-7e8f-9a0b-1c2d3e4f5a10',
      current: true,
      browser: 'Chrome',
      os: 'macOS',
      user_agent:
        'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 Chrome/131.0 Safari/537.36',
      ip: '10.0.0.15',
      remember: false,
      created_at: '2026-12-06T04:21:00.000Z',
      last_seen_at: '2026-12-06T09:40:00.000Z',
      expires_at: '2026-12-06T21:40:00.000Z',
    },
    {
      id: '0194a1b2-7c3d-7e8f-9a0b-1c2d3e4f5a11',
      current: false,
      browser: 'Safari',
      os: 'iOS',
      user_agent:
        'Mozilla/5.0 (iPhone; CPU iPhone OS 18_1 like Mac OS X) AppleWebKit/605.1.15 Version/18.1 Mobile/15E148 Safari/604.1',
      ip: '10.0.0.77',
      remember: true,
      created_at: '2026-11-30T13:05:00.000Z',
      last_seen_at: '2026-12-05T13:05:00.000Z',
      expires_at: '2027-01-04T13:05:00.000Z',
    },
  ],
};
