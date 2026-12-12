'use client'
import { theme } from '@/lib/ui/theme'
import { useLeague } from '@/lib/league/LeagueContext'
import { useSeason } from '@/lib/league/SeasonContext'
import { useMySeason } from '@/lib/league/useMySeason'
import { SectionHeader, Group } from './kit'
import { SeasonHero, RecentStrip, WeekByWeek, YourTeams, Splits } from './SeasonTop'
import { RankChart, Chase, SkillLuck, Superlatives, YourPeople, HeadToHead } from './SeasonBottom'

export function MySeasonTab({ userId }: { userId?: string }) {
  const { me, settings } = useLeague()
  const { picks } = useSeason()
  const who = userId ?? me
  const s = useMySeason(who)
  if (!s) return <div style={{ padding: 40, textAlign: 'center', color: theme.labelSecondary, fontSize: 13 }}>Loading…</div>
  if (!s.me || s.weekRecs.length === 0) {
    return <div style={{ padding: '48px 24px', textAlign: 'center', color: theme.labelSecondary, fontSize: 14 }}>Your season story starts after your first graded week.</div>
  }
  const required = settings?.picks_per_week ?? 5
  return (
    <div style={{ padding: '20px 16px 48px' }}>
      <section>
        <SectionHeader title="Your season" meta={`${s.weekRecs.length} ${s.weekRecs.length === 1 ? 'week' : 'weeks'} graded`} />
        <Group>
          <SeasonHero me={s.me} entrants={s.entrants} weekRecs={s.weekRecs} trajectory={s.trajectory} chase={s.chase} />
          {s.weekRecs.length >= 2 && <RecentStrip recs={s.weekRecs.slice(-5)} required={required} />}
        </Group>
      </section>
      <section><WeekByWeek recs={s.weekRecs} /></section>
      {s.gradedCount >= 8 && <section><YourTeams backed={s.backed} faded={s.faded} /></section>}
      {s.gradedCount >= 8 && <section><Splits splits={s.splits} graded={s.gradedCount} /></section>}
      {s.trajectory.length >= 2 && (
        <section>
          <SectionHeader title="Rank trajectory" meta={`${s.entrants} entrants`} />
          <Group><div style={{ background: '#EFEFF0', borderRadius: 14, boxShadow: theme.tileShadow, padding: '14px 14px 12px' }}>
            <RankChart points={s.trajectory} entrants={s.entrants} paidPlaces={s.paidPlaces} />
          </div></Group>
        </section>
      )}
      {s.chase && <section><Chase chase={s.chase} sim={s.sim} /></section>}
      {s.gradedCount >= 5 && <section><SkillLuck luck={s.luck} /></section>}
      {s.weekRecs.length >= 3 && <section><Superlatives recs={s.weekRecs} streak={s.streak} bestCall={s.bestCall} weekNumberOf={s.weekNumberOf} /></section>}
      <section><YourPeople people={s.people} rows={s.rows} me={who} gradedPicks={picks.filter(p => ['win', 'loss', 'push'].includes(p.result))} /></section>
      <section><HeadToHead me={who} rows={s.rows} picks={picks} /></section>
    </div>
  )
}
