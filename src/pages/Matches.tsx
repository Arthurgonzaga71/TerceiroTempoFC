import { useState } from "react";
import {
  CalendarDays,
  Check,
  MapPin,
  Play,
  Plus,
  Square,
  UserPlus,
  X,
} from "lucide-react";
import { toast } from "sonner";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useMatches, usePlayers } from "@/hooks/useData";
import { isConfigured, supabase } from "@/lib/supabase";
import { fmtDate, statusLabel } from "@/lib/utils";
import { Empty, Loading, PageTitle, Setup } from "@/components/ui";
import { useAuth } from "@/contexts/AuthContext";
import type { Match, MatchAttendance, MatchGuest } from "@/types";

export default function Matches() {
  const { data: matches = [], isLoading } = useMatches();
  const { profile } = useAuth();
  const [visibleCount, setVisibleCount] = useState(6);
  return (
    <>
      <PageTitle eyebrow="Calendário, presença e resultados" title="Partidas" />
      {!isConfigured ? (
        <Setup />
      ) : isLoading ? (
        <Loading />
      ) : (
        <>
          <div className="section-banner mb-6">
            <div className="relative z-10">
              <p className="label text-pitch-400">DIA DE JOGO</p>
              <h2 className="mt-3 font-display text-2xl font-extrabold">A próxima resenha começa aqui.</h2>
              <p className="mt-2 text-sm leading-6 text-white/65">Confira a agenda, marque presença e convide a galera.</p>
            </div>
            <CalendarDays className="section-banner-icon" size={120} strokeWidth={1} />
          </div>
          {profile?.role === "ADMIN" && <ScheduleControls />}
          {matches.length ? (
            <div className="space-y-4">
              {matches.slice(0, visibleCount).map((match) => (
                <MatchCard key={match.id} match={match} />
              ))}
              {visibleCount < matches.length && (
                <button className="btn-ghost w-full" onClick={() => setVisibleCount(count => count + 6)}>
                  Mostrar mais partidas
                </button>
              )}
            </div>
          ) : (
            <Empty title="Nenhuma partida cadastrada" />
          )}
        </>
      )}
    </>
  );
}

function ScheduleControls() {
  const qc = useQueryClient();
  const [date, setDate] = useState("");
  const [busy, setBusy] = useState(false);
  async function generate() {
    setBusy(true);
    const { data, error } = await supabase.rpc("generate_weekly_matches", {
      months_ahead: 12,
    });
    setBusy(false);
    if (error) return toast.error(error.message);
    toast.success(`${data || 0} partidas criadas`);
    qc.invalidateQueries({ queryKey: ["matches"] });
  }
  async function extra(e: React.FormEvent) {
    e.preventDefault();
    if (!date) return;
    setBusy(true);
    const { error } = await supabase.rpc("create_extra_match", {
      match_day: date,
      venue_input: null,
    });
    setBusy(false);
    if (error) return toast.error(error.message);
    setDate("");
    toast.success("Partida extra criada");
    qc.invalidateQueries({ queryKey: ["matches"] });
  }
  return (
    <section className="panel mb-6 p-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <p className="font-display text-lg font-extrabold">
            Agenda das segundas
          </p>
          <p className="text-sm text-white/35">
            A partida é encerrada automaticamente às 22:30.
          </p>
        </div>
        <button onClick={generate} disabled={busy} className="btn-primary">
          <CalendarDays size={16} />
          Gerar próximas segundas
        </button>
      </div>
      <form onSubmit={extra} className="mt-4 flex gap-2">
        <input
          required
          type="date"
          className="field max-w-xs"
          value={date}
          onChange={(e) => setDate(e.target.value)}
        />
        <button disabled={busy} className="btn-ghost">
          <Plus size={16} />
          Partida extra
        </button>
      </form>
    </section>
  );
}

function MatchCard({ match }: { match: Match }) {
  const { profile } = useAuth();
  const qc = useQueryClient();
  const { data: players = [] } = usePlayers();
  const [guestName, setGuestName] = useState("");
  const [guestPosition, setGuestPosition] = useState("");
  const [busy, setBusy] = useState(false);
  const { data: attendance = [] } = useQuery({
    queryKey: ["attendance", match.id],
    enabled: match.status === "SCHEDULED",
    refetchInterval: 30000,
    queryFn: async () => {
      const { data, error } = await supabase
        .from("match_attendance")
        .select("*")
        .eq("match_id", match.id);
      if (error) throw error;
      return data as MatchAttendance[];
    },
  });
  const { data: guests = [] } = useQuery({
    queryKey: ["guests", match.id],
    enabled: match.status === "SCHEDULED",
    refetchInterval: 30000,
    queryFn: async () => {
      const { data, error } = await supabase
        .from("match_guests")
        .select("*")
        .eq("match_id", match.id);
      if (error) throw error;
      return data as MatchGuest[];
    },
  });
  const mine = attendance.find((a) => a.player_id === profile?.player_id);
  const confirmed = attendance.filter((a) => a.status === "CONFIRMED");
  async function changeAttendance(status: "CONFIRMED" | "DECLINED") {
    setBusy(true);
    const { error } = await supabase.rpc("set_my_attendance", {
      target_match: match.id,
      attendance_status: status,
    });
    setBusy(false);
    if (error) return toast.error(error.message);
    qc.invalidateQueries({ queryKey: ["attendance", match.id] });
  }
  async function addGuest(e: React.FormEvent) {
    e.preventDefault();
    if (!guestName.trim()) return;
    setBusy(true);
    const { error } = await supabase.rpc("add_match_guest", {
      target_match: match.id,
      guest_name: guestName,
      guest_position: guestPosition || null,
    });
    setBusy(false);
    if (error) return toast.error(error.message);
    setGuestName("");
    setGuestPosition("");
    qc.invalidateQueries({ queryKey: ["guests", match.id] });
  }
  async function start() {
    setBusy(true);
    const { error } = await supabase.rpc("start_match", {
      target_match: match.id,
    });
    setBusy(false);
    if (error) return toast.error(error.message);
    toast.success("Partida iniciada");
    qc.invalidateQueries({ queryKey: ["matches"] });
  }
  async function sendList() {
    setBusy(true);
    const { data: group, error: groupError } = await supabase.from("whatsapp_groups").select("organization_id,group_jid").eq("organization_id", profile?.organization_id).eq("name", "Terceiro Tempo FC").eq("active", true).maybeSingle();
    if (groupError || !group) { setBusy(false); return toast.error(groupError?.message || "Grupo oficial Terceiro Tempo FC ativo não encontrado"); }
    const { error } = await supabase.from("whatsapp_list_outbox").insert({ organization_id: group.organization_id, match_id: match.id, group_jid: group.group_jid });
    setBusy(false);
    if (error) return toast.error(error.message);
    toast.success("Lista adicionada à fila do bot. O envio pode levar até um minuto.");
  }
  async function finish() {
    if (!window.confirm("Encerrar esta partida agora?")) return;
    setBusy(true);
    const { error } = await supabase.rpc("finish_match", {
      target_match: match.id,
      home_score_input: match.home_score,
      away_score_input: match.away_score,
      mvp_input: null,
    });
    setBusy(false);
    if (error) return toast.error(error.message);
    toast.success("Partida encerrada");
    qc.invalidateQueries({ queryKey: ["matches"] });
    qc.invalidateQueries({ queryKey: ["players"] });
  }
  return (
    <article className="match-card panel p-5 md:p-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2 text-xs font-semibold text-white/55">
          <CalendarDays size={14} />
          {fmtDate(match.starts_at)} · {new Intl.DateTimeFormat("pt-BR", { timeZone: "America/Bahia", hour: "2-digit", minute: "2-digit" }).format(new Date(match.starts_at))}{match.ends_at ? `–${new Intl.DateTimeFormat("pt-BR", { timeZone: "America/Bahia", hour: "2-digit", minute: "2-digit" }).format(new Date(match.ends_at))}` : ""}{" "}
          <MapPin size={14} className="ml-2" />
          {match.venue || "A definir"}
        </div>
        <span className="chip chip-active">{statusLabel[match.status]}</span>
      </div>
      <div className="mt-5">
        <p className="font-display text-xl font-extrabold">
          {match.title || "Baba misturado"}
        </p>
        <p className="mt-1 text-xs text-white/35">
          Baba misturado — estatísticas individuais
        </p>
      </div>
      {match.status === "SCHEDULED" && (
        <section className="mt-6 border-t border-white/[.06] pt-5">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <p className="font-bold">Lista de presença</p>
              <p className="text-xs text-white/35">
                {confirmed.length} confirmados · {guests.length} convidados
              </p>
            </div>
            <div className="flex flex-wrap gap-2">
              <button
                disabled={busy}
                onClick={() => changeAttendance("CONFIRMED")}
                className={
                  mine?.status === "CONFIRMED" ? "btn-primary" : "btn-ghost"
                }
              >
                <Check size={16} />
                Vou jogar
              </button>
              <button
                disabled={busy}
                onClick={() => changeAttendance("DECLINED")}
                className={
                  mine?.status === "DECLINED"
                    ? "btn-ghost border-red-400/40 text-red-300"
                    : "btn-ghost"
                }
              >
                <X size={16} />
                Não vou
              </button>
            </div>
          </div>
          <div className="mt-4 flex flex-wrap gap-2">
            {confirmed.map((a) => {
              const p = players.find((player) => player.id === a.player_id);
              return (
                <span
                  key={a.player_id}
                  className="chip border-pitch-500/30 text-pitch-400"
                >
                  {p?.nickname || p?.first_name || "Jogador"}
                </span>
              );
            })}
            {guests.map((g) => (
              <span
                key={g.id}
                className="chip border-blue-400/30 text-blue-300"
              >
                {g.name} · convidado
              </span>
            ))}
          </div>
          <form
            onSubmit={addGuest}
            className="mt-4 grid gap-2 sm:grid-cols-[1fr_1fr_auto]"
          >
            <input
              className="field"
              placeholder="Nome do convidado"
              value={guestName}
              onChange={(e) => setGuestName(e.target.value)}
            />
            <input
              className="field"
              placeholder="Posição (opcional)"
              value={guestPosition}
              onChange={(e) => setGuestPosition(e.target.value)}
            />
            <button disabled={busy} className="btn-ghost">
              <UserPlus size={16} />
              Convidar
            </button>
          </form>
          {profile?.role === "ADMIN" && <div className="mt-4 flex flex-wrap gap-2"><button disabled={busy} onClick={sendList} className="btn-ghost"><CalendarDays size={16}/>Rodar lista</button><button disabled={busy} onClick={start} className="btn-primary"><Play size={16}/>Começar partida</button></div>}
        </section>
      )}
      {match.status === "LIVE" && profile?.role === "ADMIN" && (
        <>
          <LiveStats match={match} players={players} />
          <button
            disabled={busy}
            onClick={finish}
            className="btn-ghost mt-4 w-full border-red-400/40 text-red-300"
          >
            <Square size={16} />
            Encerrar partida agora
          </button>
        </>
      )}
    </article>
  );
}

function LiveStats({
  match,
  players,
}: {
  match: Match;
  players: {
    id: string;
    first_name: string;
    nickname: string | null;
    primary_position: string;
  }[];
}) {
  const [metric, setMetric] = useState("goals");
  const [busy, setBusy] = useState("");
  const qc = useQueryClient();
  const { data: stats = [] } = useQuery({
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
    setBusy(playerId);
    const { error } = await supabase.rpc("record_match_stat", {
      target_match: match.id,
      target_player: playerId,
      metric,
      amount,
    });
    setBusy("");
    if (error) return toast.error(error.message);
    qc.invalidateQueries({ queryKey: ["match-stats", match.id] });
    qc.invalidateQueries({ queryKey: ["players"] });
  }
  return (
    <section className="mt-6 border-t border-white/[.06] pt-5">
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <div>
          <p className="font-bold">Partida em andamento</p>
          <p className="text-xs text-white/35">
            O número entre − e + mostra o total na partida.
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
      <div className="space-y-2">
        {players.map((player) => (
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
            <button
              disabled={busy === player.id}
              onClick={() => change(player.id, -1)}
              className="btn-ghost !px-3"
            >
              −
            </button>
            <span className="w-9 text-center font-display text-xl font-extrabold text-pitch-400">
              {values.get(player.id) || 0}
            </span>
            <button
              disabled={busy === player.id}
              onClick={() => change(player.id, 1)}
              className="btn-primary !px-3"
            >
              +
            </button>
          </div>
        ))}
      </div>
    </section>
  );
}
