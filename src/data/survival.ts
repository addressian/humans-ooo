import type { ItemFlags } from './types.ts'

export const SURVIVAL_TIERS = [
  { min: 0, label: '安稳' },
  { min: 1, label: '留神' },
  { min: 3, label: '吃紧' },
  { min: 5, label: '告急' },
  { min: 10, label: '抢救中' },
] as const

/** new_model 2 分，其他 ai_capability 1 分，同一条只算一次；任一 flagship_model 时至少 5 分。 */
export function survivalScore(flags: Readonly<Record<string, ItemFlags>> | undefined): number {
  let score = 0
  let flagship = false
  for (const flag of Object.values(flags ?? {})) {
    if (flag.new_model) score += 2
    else if (flag.ai_capability) score += 1
    if (flag.flagship_model) flagship = true
  }
  if (flagship) score = Math.max(score, 5)
  return score
}

export function survivalTier(score: number): (typeof SURVIVAL_TIERS)[number] {
  let tier: (typeof SURVIVAL_TIERS)[number] = SURVIVAL_TIERS[0]
  for (const candidate of SURVIVAL_TIERS) {
    if (score >= candidate.min) tier = candidate
  }
  return tier
}

/** 读者在「续命指数」一栏看到的档位，没有依据说明。 */
export function survivalLabel(flags: Readonly<Record<string, ItemFlags>> | undefined): string {
  return survivalTier(survivalScore(flags)).label
}
