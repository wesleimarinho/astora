// Tipos espelhando src/net/protocol.rs do astora-server (serde snake_case).

export type ClientAction =
  | { kind: "idle" }
  | { kind: "move"; dir: number }
  | { kind: "skill"; skill_id: number; dir: number };

export type ClientMessage =
  | { type: "input"; seq: number; action: ClientAction }
  | { type: "ping"; ts: number };

export interface MapInfo {
  width: number;
  height: number;
  tile_size: number;
  rows: string[];
}

export interface CastingSnapshot {
  skill_id: number;
  progress: number;
}

export interface CooldownSnapshot {
  skill_id: number;
  remaining_ticks: number;
}

export interface PlayerSnapshot {
  id: number;
  name: string;
  team: number;
  x: number;
  y: number;
  facing: number;
  moving: boolean;
  hp: number;
  max_hp: number;
  mana: number;
  max_mana: number;
  es: number;
  max_es: number;
  dead: boolean;
  casting: CastingSnapshot | null;
  cooldowns: CooldownSnapshot[];
  last_seq: number;
  /** Ticks simulados desde que last_seq foi processado (1 logo após processar). */
  ack_ticks?: number;
  /** [skill_id, tick] */
  last_skill: [number, number] | null;
}

export interface EnemySnapshot {
  id: number;
  kind: string;
  team: number;
  x: number;
  y: number;
  facing: number;
  hp: number;
  max_hp: number;
  mana: number;
  max_mana: number;
  es: number;
  max_es: number;
  flying: boolean;
  dead: boolean;
  casting: CastingSnapshot | null;
}

export interface ProjectileSnapshot {
  id: number;
  skill_id: number;
  x: number;
  y: number;
}

export type SnapshotEvent =
  | {
      type: "hit";
      target: number;
      amount: number;
      to_shield: number;
      to_hp: number;
      crit: boolean;
      dtype: string;
    }
  | { type: "death"; target: number }
  | { type: "melee"; x: number; y: number; dir: number; range: number; arc: number }
  | { type: "area"; x: number; y: number; radius: number }
  | { type: "respawn"; target: number };

export interface WelcomeMessage {
  type: "welcome";
  player_id: number;
  room_id: string;
  tick_rate: number;
  map: MapInfo;
}

export interface SnapshotMessage {
  type: "snapshot";
  tick: number;
  players: PlayerSnapshot[];
  enemies: EnemySnapshot[];
  projectiles: ProjectileSnapshot[];
  events: SnapshotEvent[];
}

export interface StatsMessage {
  type: "stats";
  net_id: number;
  stats: Record<string, number>;
  tags: string[];
  equipment: Record<string, number | null>;
}

export interface PongMessage {
  type: "pong";
  ts: number;
}

export type ServerMessage = WelcomeMessage | SnapshotMessage | StatsMessage | PongMessage;
