import { useState } from 'react'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { toast } from 'sonner'
import { supabase } from '@/lib/supabase'
import { matchesPlayerSearch } from '@/utils/playerSearch'
import type { Match } from '@/types'

export default function LiveStats({
  match,
  players,
  readOnly = false,
}: {
  match: Match;
  readOnly?: boolean;
  players: {
    id: string;
    first_name: string;
    last_name?: string;
    nickname: string | null;
    primary_position: string;
  }[];
}) {
  const [metric, setMetric] = useState("goals");
  const [search, setSearch] = useState("");
  const [busy, setBusy] = useState("");
  const qc = useQueryClient();
  const { data: stats = [], isLoading, isError, refetch } = useQuery({
    queryKey: ["match-stats", match.id],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("player_match_stats")
        .select(
          "player_id,goals,assists,saves,penalties_saved,yellow_cards,blue_cards,red_cards,own_goals",
        )
        .eq("match_id", match.id);
      if (error) throw error;
      return data;
    },
  });
  const metrics = [
    ["goals", "Gols"],
    ["assists", "Assistências"],
    ["saves", "Defesas"],
    ["penalties_saved", "Pênaltis defendidos"],
    ["yellow_cards", "Cartões amarelos"],
    ["blue_cards", "Cartões azuis"],
    ["red_cards", "Cartões vermelhos"],
    ["own_goals", "Gols contra"],
  ] as const;
  const values = new Map(
    (stats || []).map((row) => [
      row.player_id,
      Number((row as Record<string, unknown>)[metric] || 0),
    ]),
  );
  async function change(playerId: string, amount: number) {
    if (busy || isLoading || isError) return;
    setBusy(playerId);
    const { error } = await supabase.rpc("record_match_stat", {
      target_match: match.id,
      target_player: playerId,
      metric,
      amount,
    });
    if (error) { setBusy(""); return toast.error(error.message); }
    await Promise.all([
      qc.invalidateQueries({ queryKey: ["match-stats", match.id] }),
      qc.invalidateQueries({ queryKey: ["card-attributes"] }),
      qc.invalidateQueries({ queryKey: ["players"] }),
    ]);
    setBusy("");
    toast.success(amount > 0 ? "Estatística registrada" : "Estatística corrigida");
  }
  return (
    <section className="mt-6 border-t border-white/[.06] pt-5">
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <div>
          <p className="font-bold">{readOnly ? "Estatísticas da partida" : "Partida em andamento"}</p>
          <p className="text-xs text-white/35">
            {new Intl.DateTimeFormat('pt-BR',{timeZone:'America/Bahia',day:'2-digit',month:'2-digit',year:'numeric',hour:'2-digit',minute:'2-digit'}).format(new Date(match.starts_at))} · {readOnly ? "Encerrada — registros vinculados à partida." : "Em andamento — lançamentos desta partida."}
          </p>
        </div>
        <select
          className="field !w-56"
          value={metric}
          onChange={(e) => setMetric(e.target.value)}
        >
          {metrics.map(([value, label]) => (
            <option key={value} value={value}>
              {label}
            </option>
          ))}
        </select>
      </div>
      <label className="mb-3 block"><span className="sr-only">Buscar jogador</span><input className="field" placeholder="Buscar jogador por nome ou apelido" value={search} onChange={event=>setSearch(event.target.value)}/></label>
      {isLoading ? <p className="text-sm text-white/60">Carregando estatísticas...</p> : isError ? <p className="text-sm text-red-300">Não foi possível carregar as estatísticas. <button type="button" className="underline" onClick={()=>void refetch()}>Tentar novamente</button></p> : <div className="space-y-2">
        {players.filter(player=>matchesPlayerSearch(player,search)&&(!readOnly||stats.some(row=>row.player_id===player.id))).map((player) => (
          <div
            className="flex items-center gap-3 rounded-xl bg-white/[.03] p-3"
            key={player.id}
          >
            <div className="flex-1">
              <p className="font-bold">
                {player.nickname || player.first_name}
              </p>
              <p className="text-xs text-white/30">{player.primary_position}</p>
            </div>
            {!readOnly && <button
              disabled={!!busy || !values.get(player.id)}
              aria-label={`Diminuir ${metric} de ${player.first_name}`}
              onClick={() => change(player.id, -1)}
              className="btn-ghost !px-3"
            >
              −
            </button>}
            <span className="w-9 text-center font-display text-xl font-extrabold text-pitch-400">
              {values.get(player.id) || 0}
            </span>
            {!readOnly && <button
              disabled={!!busy}
              aria-label={`Aumentar ${metric} de ${player.first_name}`}
              onClick={() => change(player.id, 1)}
              className="btn-primary !px-3"
            >
              +
            </button>}
          </div>
        ))}
      </div>}
    </section>
  );
}
