import type { GameConfig } from '../types';

export interface ParsedVoiceCommand {
  intent:
    | 'play'
    | 'attack'
    | 'defend'
    | 'activate'
    | 'counter'
    | 'inspect'
    | 'graveyard'
    | 'coin'
    | 'dice'
    | 'token'
    | 'stat_mod'
    | 'chain'
    | 'half_life';
  transcript: string;
  cardQuery?: string;
  dieSides?: 6 | 20;
  statDelta?: number;
  statSetValue?: number;
  statTarget?: 'atk' | 'def';
  tokenAtk?: number;
  tokenDef?: number;
  graveSide?: 'self' | 'enemy';
  chainAction?: 'push' | 'resolve';
}

interface SpeechRecognitionAlternativeLike {
  transcript: string;
}

interface SpeechRecognitionResultLike {
  isFinal: boolean;
  0: SpeechRecognitionAlternativeLike;
}

interface SpeechRecognitionEventLike {
  resultIndex: number;
  results: ArrayLike<SpeechRecognitionResultLike>;
}

interface SpeechRecognitionLike {
  continuous: boolean;
  interimResults: boolean;
  lang: string;
  onresult: ((ev: SpeechRecognitionEventLike) => void) | null;
  onerror: ((ev: { error: string }) => void) | null;
  onend: (() => void) | null;
  start(): void;
  stop(): void;
}

type SpeechRecognitionCtor = new () => SpeechRecognitionLike;

function getSpeechCtor(): SpeechRecognitionCtor | null {
  const win = window as unknown as {
    SpeechRecognition?: SpeechRecognitionCtor;
    webkitSpeechRecognition?: SpeechRecognitionCtor;
  };
  return win.SpeechRecognition ?? win.webkitSpeechRecognition ?? null;
}

export function isVoiceSupported(): boolean {
  return getSpeechCtor() !== null;
}

export function parseVoiceTranscript(game: GameConfig, transcript: string): ParsedVoiceCommand | null {
  const cleaned = transcript.trim();
  if (!cleaned) return null;
  const lower = cleaned.toLowerCase();

  // Tactical utility voice commands (checked before generic card triggers)
  if (/\b(?:pay|cut|split)?\s*half\s*(?:life|lp)\b|\bpay half\b/.test(lower)) {
    return { intent: 'half_life', transcript: cleaned };
  }
  if (/\bflip (?:a )?coin\b|\bcoin flip\b/.test(lower)) {
    return { intent: 'coin', transcript: cleaned };
  }
  const dieMatch = lower.match(/\broll (?:a )?(?:d(20|6)|die|dice)\b/);
  if (dieMatch) {
    return {
      intent: 'dice',
      transcript: cleaned,
      dieSides: dieMatch[1] === '20' ? 20 : 6,
    };
  }
  if (/\bresolve chain\b|\bpop chain\b/.test(lower)) {
    return { intent: 'chain', transcript: cleaned, chainAction: 'resolve' };
  }
  if (/\bchain link\b|\badd to chain\b/.test(lower)) {
    return { intent: 'chain', transcript: cleaned, chainAction: 'push' };
  }
  const gyMatch = lower.match(/\b(opponent'?s?|enemy|opp|my)?\s*(?:graveyard|grave|gy)\b/);
  if (gyMatch) {
    const isEnemy = /opp|enemy/.test(gyMatch[1] ?? '');
    return { intent: 'graveyard', transcript: cleaned, graveSide: isEnemy ? 'enemy' : 'self' };
  }
  const tokMatch = lower.match(/\b(?:summon|create)\s+token(?:\s+(\d+))?(?:\s+(\d+))?/);
  if (tokMatch) {
    const atk = tokMatch[1] ? Number(tokMatch[1]) : 0;
    const def = tokMatch[2] ? Number(tokMatch[2]) : atk;
    return { intent: 'token', transcript: cleaned, tokenAtk: atk, tokenDef: def };
  }
  const setStatMatch = lower.match(/\bset\s+(?:.*?\s)?(atk|attack|def|defense)\s+to\s+(\d+)\b/);
  if (setStatMatch) {
    return {
      intent: 'stat_mod',
      transcript: cleaned,
      statTarget: /def/.test(setStatMatch[1]) ? 'def' : 'atk',
      statSetValue: Number(setStatMatch[2]),
    };
  }
  const modStatMatch = lower.match(
    /\b(boost|buff|increase|add|drop|debuff|lower|reduce)\s+(?:.*?\s)?(?:(atk|attack|def|defense)\s+)?(?:by\s+)?(\d+)\b/,
  );
  if (modStatMatch) {
    const isNeg = /drop|debuff|lower|reduce/.test(modStatMatch[1]);
    const amt = Number(modStatMatch[3]) * (isNeg ? -1 : 1);
    return {
      intent: 'stat_mod',
      transcript: cleaned,
      statTarget: /def/.test(modStatMatch[2] ?? '') ? 'def' : 'atk',
      statDelta: amt,
    };
  }
  const inspMatch = cleaned.match(/\b(?:inspect|read|look up)\s+(.+)$/i);
  if (inspMatch && inspMatch[1].trim().length >= 2) {
    return {
      intent: 'inspect',
      transcript: cleaned,
      cardQuery: inspMatch[1].replace(/[.,!?]+$/, '').trim(),
    };
  }

  const intents: Array<'counter' | 'attack' | 'defend' | 'activate' | 'play'> = [
    'counter',
    'attack',
    'defend',
    'activate',
    'play',
  ];

  for (const intent of intents) {
    const phrases = game.voiceTriggers[intent] ?? [];
    for (const phrase of phrases) {
      const idx = lower.indexOf(phrase.toLowerCase());
      if (idx >= 0) {
        const trailing = cleaned
          .slice(idx + phrase.length)
          .replace(/^[,\s.:!-]+/, '')
          .replace(/[.,!?]+$/, '')
          .trim();
        return {
          intent,
          transcript: cleaned,
          cardQuery: trailing.length >= 2 ? trailing : undefined,
        };
      }
    }
  }
  return null;
}

export class VoiceEngine {
  private recognition: SpeechRecognitionLike | null = null;
  private active = false;
  private game: GameConfig;
  private onCommand: (cmd: ParsedVoiceCommand) => void;
  private onState: (listening: boolean, note?: string) => void;

  constructor(
    game: GameConfig,
    onCommand: (cmd: ParsedVoiceCommand) => void,
    onState: (listening: boolean, note?: string) => void,
  ) {
    this.game = game;
    this.onCommand = onCommand;
    this.onState = onState;
  }

  setGame(game: GameConfig): void {
    this.game = game;
  }

  start(): boolean {
    const Ctor = getSpeechCtor();
    if (!Ctor) {
      this.onState(false, 'Voice recognition is not supported in this browser.');
      return false;
    }
    this.stop();
    const rec = new Ctor();
    rec.continuous = true;
    rec.interimResults = false;
    rec.lang = 'en-US';
    this.active = true;

    rec.onresult = (ev) => {
      for (let i = ev.resultIndex; i < ev.results.length; i++) {
        const res = ev.results[i];
        if (!res.isFinal) continue;
        const text = res[0]?.transcript ?? '';
        const parsed = parseVoiceTranscript(this.game, text);
        if (parsed) this.onCommand(parsed);
      }
    };

    rec.onerror = (ev) => {
      if (ev.error === 'not-allowed' || ev.error === 'service-not-allowed') {
        this.active = false;
        this.onState(false, 'Microphone permission denied.');
      }
    };

    rec.onend = () => {
      if (this.active) {
        try {
          rec.start();
        } catch {
          this.active = false;
          this.onState(false, 'Voice listener paused.');
        }
      } else {
        this.onState(false);
      }
    };

    try {
      rec.start();
      this.recognition = rec;
      this.onState(true, 'Listening for game triggers...');
      return true;
    } catch {
      this.active = false;
      this.onState(false, 'Could not start microphone.');
      return false;
    }
  }

  stop(): void {
    this.active = false;
    if (this.recognition) {
      try {
        this.recognition.stop();
      } catch {
        // Ignore already-stopped recognition
      }
      this.recognition = null;
    }
    this.onState(false);
  }
}
