// Open play pages follow their play's changes (decision 0007). Each keeps an
// event stream open; a change sends it "changed", never what changed: the
// page then asks again for what its reader may see.

import type { IncomingMessage, ServerResponse } from 'node:http';
import { SECURITY_HEADERS } from './http.ts';

export type LiveUpdates = {
  follow: (playId: number, request: IncomingMessage, response: ServerResponse) => void;
  notify: (playId: number) => void;
};

// Proxies close a connection that stays silent for a minute or so.
const KEEP_ALIVE_MILLISECONDS = 25_000;
// How long a page waits before connecting again, once cut off.
const RETRY_MILLISECONDS = 3_000;

export function createLiveUpdates(): LiveUpdates {
  const followersByPlay = new Map<number, Set<ServerResponse>>();
  const keepAlive = setInterval(() => {
    for (const followers of followersByPlay.values()) {
      for (const follower of followers) {
        follower.write(': still here\n\n');
      }
    }
  }, KEEP_ALIVE_MILLISECONDS);
  keepAlive.unref();

  return {
    follow(playId, request, response) {
      response.writeHead(200, {
        ...SECURITY_HEADERS,
        'Content-Type': 'text/event-stream; charset=utf-8',
        // Some proxies hold a response back until it ends, unless told not to.
        'X-Accel-Buffering': 'no',
      });
      response.write(`retry: ${RETRY_MILLISECONDS}\n\n`);
      const followers = followersByPlay.get(playId) ?? new Set();
      followers.add(response);
      followersByPlay.set(playId, followers);
      request.on('close', () => {
        followers.delete(response);
        if (followers.size === 0 && followersByPlay.get(playId) === followers) {
          followersByPlay.delete(playId);
        }
      });
    },
    notify(playId) {
      for (const follower of followersByPlay.get(playId) ?? []) {
        follower.write('data: changed\n\n');
      }
    },
  };
}
