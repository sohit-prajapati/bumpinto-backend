import MatchStore from '../models/Match';
import UserStore from '../models/User';
import { ICEBREAKER_TEMPLATES } from '../config/constants';
import { AppError, IcebreakerResult, User } from '../types';
import { nvidia, NVIDIA_MODEL } from '../config/nvidia';
import logger from '../config/logger';

const pickRandom = <T>(arr: readonly T[]): T => arr[Math.floor(Math.random() * arr.length)];

const fill = (template: string, shared: string): string => template.replace(/\{shared\}/g, shared);

const LIFESTYLE_FIELDS = ['smoking', 'drinking', 'workout', 'diet', 'sleepSchedule'] as const;

interface Signal {
  tag: string; // e.g. "interest:Coffee" — reported back in IcebreakerResult.basedOn
  poolKey: keyof typeof ICEBREAKER_TEMPLATES;
  value: string; // fill value for the template fallback
  context: string; // plain-language fact fed to the LLM
}

// Same shared-attribute detection as before — interest, then prompt, then
// personality, then lifestyle, capped at 3. Feeds both the LLM prompt and the
// template fallback, so a real fact always backs every opener.
const collectSignals = (me: User, other: User): Signal[] => {
  const signals: Signal[] = [];

  const sharedInterests = me.interests.filter((i) => other.interests.includes(i));
  if (sharedInterests.length > 0) {
    const interest = pickRandom(sharedInterests);
    signals.push({
      tag: `interest:${interest}`,
      poolKey: 'interest',
      value: interest,
      context: `They both share an interest in ${interest}.`,
    });
  }

  if (other.prompts.length > 0 && signals.length < 3) {
    const prompt = pickRandom(other.prompts);
    signals.push({
      tag: `prompt:${prompt.question}`,
      poolKey: 'prompt',
      value: prompt.question,
      context: `${other.firstName} answered the prompt "${prompt.question}" with: "${prompt.answer}".`,
    });
  }

  const sharedPersonality = me.personality.filter((p) => other.personality.includes(p));
  if (sharedPersonality.length > 0 && signals.length < 3) {
    const trait = pickRandom(sharedPersonality).toLowerCase();
    signals.push({
      tag: `personality:${trait}`,
      poolKey: 'personality',
      value: trait,
      context: `They're both ${trait}.`,
    });
  }

  if (signals.length < 3) {
    const sharedLifestyleField = LIFESTYLE_FIELDS.find(
      (f) => me.lifestyle[f] !== undefined && me.lifestyle[f] === other.lifestyle[f],
    );
    if (sharedLifestyleField) {
      const value = (me.lifestyle as User['lifestyle'])[sharedLifestyleField] as string;
      signals.push({
        tag: `lifestyle:${sharedLifestyleField}:${value}`,
        poolKey: 'lifestyle',
        value,
        context: `They match on ${sharedLifestyleField}: both ${value}.`,
      });
    }
  }

  return signals;
};

const templateFallback = (signals: Signal[]): string[] =>
  signals.map((s) => fill(pickRandom(ICEBREAKER_TEMPLATES[s.poolKey]), s.value));

// Real LLM-generated openers, grounded in the detected signals — one opener
// per signal, in order. Falls back to null (not a throw) on any failure so
// the caller can drop back to the deterministic templates.
const generateWithLLM = async (signals: Signal[], other: User): Promise<string[] | null> => {
  if (signals.length === 0) return null;

  const prompt =
    `You are helping someone start a conversation on a dating app with ${other.firstName}. ` +
    `Write exactly ${signals.length} short, casual, warm opening messages (under 20 words each) — ` +
    `no cheesy pickup lines, sound like a real person texting, vary the tone across the openers. ` +
    `Base each opener strictly on ONE of these facts, in order:\n` +
    signals.map((s, i) => `${i + 1}. ${s.context}`).join('\n') +
    `\n\nRespond with ONLY a JSON array of ${signals.length} strings — no other text, no markdown.`;

  try {
    const completion = await nvidia.chat.completions.create({
      model: NVIDIA_MODEL,
      messages: [{ role: 'user', content: prompt }],
      temperature: 0.8,
      top_p: 0.95,
      max_tokens: 1024,
      stream: false,
      // NVIDIA/Nemotron reasoning controls — outside the OpenAI SDK's typed surface.
      ...({ reasoning_budget: 1024, chat_template_kwargs: { enable_thinking: false } } as Record<string, unknown>),
    });

    const raw = completion.choices[0]?.message?.content?.trim();
    if (!raw) return null;

    const jsonMatch = raw.match(/\[[\s\S]*\]/);
    const parsed = JSON.parse(jsonMatch ? jsonMatch[0] : raw) as unknown;
    if (!Array.isArray(parsed) || parsed.length === 0 || !parsed.every((o) => typeof o === 'string')) {
      return null;
    }

    return parsed.slice(0, signals.length);
  } catch (err) {
    logger.warn(`icebreaker LLM generation failed, falling back to templates: ${(err as Error).message}`);
    return null;
  }
};

export const generateIcebreaker = async (matchId: string, userId: string): Promise<IcebreakerResult> => {
  const match = await MatchStore.findById(matchId);
  if (!match || !MatchStore.isMember(match, userId))
    throw new AppError('Match not found', 404);
  if (!match.active)
    throw new AppError('This match is no longer active', 403);

  const otherId = MatchStore.otherUserId(match, userId);
  const [me, other] = await Promise.all([UserStore.findById(userId), UserStore.findById(otherId)]);
  if (!me || !other) throw new AppError('User not found', 404);

  const signals = collectSignals(me, other);
  const basedOn = signals.map((s) => s.tag);

  const openers = (await generateWithLLM(signals, other)) ?? templateFallback(signals);

  while (openers.length < 3) {
    const generic = pickRandom(ICEBREAKER_TEMPLATES.generic);
    if (!openers.includes(generic)) openers.push(generic);
  }

  return { openers, basedOn };
};
