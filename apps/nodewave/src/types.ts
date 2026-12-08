export type Role = 'owner' | 'admin' | 'dev' | 'mod' | 'designer' | 'member';
export type Presence = 'online' | 'idle' | 'offline';
export type BotStatus = 'online' | 'degraded' | 'maintenance' | 'offline';
export type CommandCategory = 'General' | 'Media' | 'Group' | 'AI' | 'Utility' | 'Fun' | 'Admin';

export interface BotInfo {
  name: string;
  lib: string;
  status: BotStatus;
  uptime: number;
  groups: number;
  commands: number;
  prefix: string;
  number?: string;
}

export interface Socials {
  github?: string;
  wa?: string;
  website?: string;
  instagram?: string;
  x?: string;
  linkedin?: string;
}

export interface MemberStats {
  commands: number;
  commits: number;
  uptime: number;
  groups: number;
}

export interface Member {
  id: string;
  name: string;
  handle: string;
  role: Role;
  title: string;
  avatar: string;
  location: string;
  timezone: string;
  joined: string;
  status: Presence;
  bio: string;
  quote?: string;
  skills: string[];
  badges: string[];
  featured?: boolean;
  stats: MemberStats;
  bot?: BotInfo;
  socials: Socials;
}

export interface BotCommand {
  cmd: string;
  desc: string;
  category: CommandCategory;
  usage: string;
  author: string;
  cooldown?: string;
}

export interface Community {
  name: string;
  tagline: string;
  description: string;
  inviteUrl: string;
  founded: string;
  botName: string;
  prefix: string;
  location: string;
}

export type AccentKey = 'emerald' | 'lime' | 'cyan' | 'violet' | 'rose' | 'amber';

export interface ThemeState {
  mode: 'dark' | 'light';
  accent: AccentKey;
  radius: 'sharp' | 'soft' | 'pill';
  density: 'compact' | 'cozy';
  glow: number;
  motion: boolean;
}
