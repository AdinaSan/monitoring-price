import { IncomingMessage, ServerResponse } from 'node:http';
import { Socket } from 'node:net';
import {
  HttpHeader,
  REQUEST_ID_MAX_LENGTH,
} from '../constants/http-headers.constants';
import { isValidRequestId, resolveRequestId } from './request-id';

const UUID_PATTERN =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;

function createExchange(requestIdHeader?: string | string[]) {
  const request = new IncomingMessage(new Socket());
  if (requestIdHeader !== undefined) {
    request.headers[HttpHeader.RequestId.toLowerCase()] = requestIdHeader;
  }
  const response = new ServerResponse(request);
  return { request, response };
}

describe('resolveRequestId', () => {
  it('reuses a valid X-Request-Id from the client and echoes it back', () => {
    const { request, response } = createExchange('req-42.trace:abc_1');

    const requestId = resolveRequestId(request, response);

    expect(requestId).toBe('req-42.trace:abc_1');
    expect(response.getHeader(HttpHeader.RequestId)).toBe(requestId);
  });

  it('generates a UUID when the header is absent', () => {
    const { request, response } = createExchange();

    const requestId = resolveRequestId(request, response);

    expect(requestId).toMatch(UUID_PATTERN);
    expect(response.getHeader(HttpHeader.RequestId)).toBe(requestId);
  });

  it.each([
    ['too long', 'a'.repeat(REQUEST_ID_MAX_LENGTH + 1)],
    ['unsafe characters', 'id with spaces\n<script>'],
    ['empty', ''],
  ])('replaces an invalid header (%s) with a generated UUID', (_, header) => {
    const { request, response } = createExchange(header);

    expect(resolveRequestId(request, response)).toMatch(UUID_PATTERN);
  });

  it('generates a new id for every request', () => {
    const first = createExchange();
    const second = createExchange();

    expect(resolveRequestId(first.request, first.response)).not.toBe(
      resolveRequestId(second.request, second.response),
    );
  });
});

describe('isValidRequestId', () => {
  it('accepts the maximum allowed length', () => {
    expect(isValidRequestId('a'.repeat(REQUEST_ID_MAX_LENGTH))).toBe(true);
  });
});
