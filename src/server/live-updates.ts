// Open play pages follow their play's changes (decision 0007). Each keeps an
// event stream open; a change sends it "changed", never what changed: the
// page then asks again for what its reader may see.

import type { ServerResponse } from 'node:http';
import type { LinkKind } from './html.ts';
import { SECURITY_HEADERS } from './http.ts';

export type FollowerLimits = { perPlay: number; onServer: number };

// Streams stay open, so their number is bounded. A troupe of twenty, each on
// a phone and a computer with a few pages open, stays well below a play's.
export const FOLLOWER_LIMITS: FollowerLimits = { perPlay: 100, onServer: 1000 };

export type LiveUpdates = {
  follow: (playId: number, linkKind: LinkKind, response: ServerResponse) => void;
  notify: (playId: number) => void;
  stopFollowing: (playId: number, linkKind: LinkKind) => void;
};

type Follower = { linkKind: LinkKind; response: ServerResponse };

// Proxies close a connection that stays silent for a minute or so.
const KEEP_ALIVE_MILLISECONDS = 25_000;
// How long a page waits before connecting again, once cut off.
const RETRY_MILLISECONDS = 3_000;

export function createLiveUpdates(limits: FollowerLimits = FOLLOWER_LIMITS): LiveUpdates {
  const followersByPlay = new Map<number, Set<Follower>>();
  const allFollowers = () => [...followersByPlay.values()].flatMap((followers) => [...followers]);
  const keepAlive = setInterval(() => {
    for (const { response } of allFollowers()) {
      response.write(': still here\n\n');
    }
  }, KEEP_ALIVE_MILLISECONDS);
  keepAlive.unref();

  const remove = (playId: number, follower: Follower) => {
    const followers = followersByPlay.get(playId);
    followers?.delete(follower);
    if (followers?.size === 0) {
      followersByPlay.delete(playId);
    }
  };

  return {
    follow(playId, linkKind, response) {
      const followers = followersByPlay.get(playId) ?? new Set();
      if (followers.size >= limits.perPlay || allFollowers().length >= limits.onServer) {
        // The page then says it no longer follows the play.
        response.writeHead(503, {
          ...SECURITY_HEADERS,
          'Content-Type': 'text/plain; charset=utf-8',
        });
        response.end('Trop de pages suivent déjà cette pièce.');
        return;
      }
      response.writeHead(200, {
        ...SECURITY_HEADERS,
        'Content-Type': 'text/event-stream; charset=utf-8',
        // Some proxies hold a response back until it ends, unless told not to.
        'X-Accel-Buffering': 'no',
      });
      response.write(`retry: ${RETRY_MILLISECONDS}\n\n`);
      const follower = { linkKind, response };
      followers.add(follower);
      followersByPlay.set(playId, followers);
      // Whether the page went or the stream was ended: its place is free.
      response.on('close', () => remove(playId, follower));
    },
    notify(playId) {
      for (const { response } of followersByPlay.get(playId) ?? []) {
        response.write('data: changed\n\n');
      }
    },
    // A replaced link no longer opens the play: the streams opened with it
    // end, and free their places for the pages of the new one.
    stopFollowing(playId, linkKind) {
      for (const follower of followersByPlay.get(playId) ?? []) {
        if (follower.linkKind === linkKind) {
          remove(playId, follower);
          follower.response.end();
        }
      }
    },
  };
}
