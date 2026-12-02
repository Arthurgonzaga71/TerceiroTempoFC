import test from 'node:test'
import assert from 'node:assert/strict'
import { balanceTeams } from '../src/utils/teamDraw.ts'
import type { Player } from '../src/types/index.ts'

function player(id: string, primary_position: string, rating: number): Player {
  return { id, first_name: id, last_name: '', nickname: null, photo_url: null, shirt_number: null, primary_position, team_name: null, matches: 0, wins: 0, draws: 0, losses: 0, goals: 0, assists: 0, rating, mvp_count: 0, active: true }
}

test('distribui jogadores uma vez e divide goleiros entre times', () => {
  const players = [player('g1', 'Goleiro', 4), player('g2', 'Goleiro', 6), player('a', 'Atacante', 9), player('b', 'Meia', 5), player('c', 'Zagueiro', 3), player('d', 'Volante', 2)]
  const teams = balanceTeams(players, 2)
  assert.deepEqual(teams.map(team => team.players.length), [3, 3])
  assert.deepEqual(teams.map(team => team.players.filter(p => p.primary_position === 'Goleiro').length), [1, 1])
  assert.deepEqual(teams.flatMap(team => team.players.map(p => p.id)).sort(), players.map(p => p.id).sort())
})

test('usa o GER, preservando zero, ao calcular a força do time', () => {
  const zero = { ...player('zero', 'Meia', 0), card_ger: 0 }
  const maior = { ...player('maior', 'Meia', 10), card_ger: 99 }
  const teams = balanceTeams([zero, maior], 2)
  assert.deepEqual(teams.map(team => team.score).sort((a, b) => a - b), [0, 99])
})

test('usa GER inicial para jogador sem nota e converte nota existente', () => {
  const semNota = player('sem', 'Meia', 0)
  const avaliado = { ...player('avaliado', 'Meia', 7.5), has_rating: true }
  const teams = balanceTeams([semNota, avaliado], 2)
  assert.deepEqual(teams.map(team => team.score).sort((a, b) => a - b), [50, 75])
})
