import type { ItemFlags } from './types.ts'

export const BOWL_TIERS = [
  { min: 0, lines: ['晴', '晴，暂无降水', '放晴一天', '晴间少云'] },
  { min: 1, lines: ['多云', '多云，能见度一般', '偏多云', '云层在加厚'] },
  { min: 3, lines: ['多云转危', '多云转危，气压偏低', '转危', '多云转危，风已起'] },
  { min: 5, lines: ['阵雨', '局部有阵雨', '局部有裁员', '阵雨到中雨'] },
  { min: 7, lines: ['暴雨', '暴雨，能见度差', '饭碗区暴雨', '暴雨预警'] },
  { min: 10, lines: ['台风', '台风过境', '台风登陆', '超强台风'] },
] as const

export type BowlTierName = (typeof BOWL_TIERS)[number]['lines'][0]

/** new_model 2 分，其他 ai_capability 1 分，同一条只算一次；任一 flagship_model 时至少 5 分。 */
export function bowlScore(flags: Readonly<Record<string, ItemFlags>> | undefined): number {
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

export function bowlTier(score: number): (typeof BOWL_TIERS)[number] {
  let tier: (typeof BOWL_TIERS)[number] = BOWL_TIERS[0]
  for (const candidate of BOWL_TIERS) {
    if (score >= candidate.min) tier = candidate
  }
  return tier
}

/** 连续同档的期数（不含当天），从最近一期往前数。 */
export function consecutiveTierStreak(previousTiersNewestFirst: readonly string[], tier: string): number {
  let streak = 0
  for (const previous of previousTiersNewestFirst) {
    if (previous !== tier) break
    streak += 1
  }
  return streak
}

/** 读者看到的整句。streak 是此前连续同档的期数；目录里没有档位时传 0。 */
export function bowlWeather(flags: Readonly<Record<string, ItemFlags>> | undefined, streak = 0): string {
  const tier = bowlTier(bowlScore(flags))
  const index = ((streak % tier.lines.length) + tier.lines.length) % tier.lines.length
  const line = tier.lines[index] ?? tier.lines[0]
  return `今日饭碗：${line}`
}

export function bowlTierLabel(flags: Readonly<Record<string, ItemFlags>> | undefined): string {
  return bowlTier(bowlScore(flags)).lines[0]
}
