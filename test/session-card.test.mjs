import {test} from 'node:test';import assert from 'node:assert/strict';
import {lastPlayedLabel,sessionIdentity} from '../js/session-card.js';
test('legacy save/revision times do not manufacture last-played metadata',()=>{assert.equal(lastPlayedLabel({savedAt:123,startedAt:123}),'Last played unknown');assert.equal(lastPlayedLabel({lastPlayedAt:NaN}),'Last played unknown');assert.match(lastPlayedLabel({lastPlayedAt:1700000000000}),/^Last played /);});
test('different sessions of the same puzzle have stable short identities',()=>{const a={sessionId:'game-12345678',puzzle:{id:'same'}},b={sessionId:'game-87654321',puzzle:a.puzzle};assert.equal(sessionIdentity(a),'12345678');assert.notEqual(sessionIdentity(a),sessionIdentity(b));});
