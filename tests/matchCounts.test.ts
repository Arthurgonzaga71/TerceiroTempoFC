import test from 'node:test'
import assert from 'node:assert/strict'
import { countUniqueMatches } from '../src/utils/matchCounts.ts'

test('conta uma partida uma vez mesmo presente em estatísticas e escalação',()=>{
  const result=countUniqueMatches([{player_id:'a',match_id:'one'},{player_id:'a',match_id:'two'}],[{player_id:'a',match_id:'one'},{player_id:'b',match_id:'one'}])
  assert.equal(result.get('a'),2)
  assert.equal(result.get('b'),1)
  assert.equal(result.has('c'),false)
})
