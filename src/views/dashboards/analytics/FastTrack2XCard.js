// ** BIGWHALE — 2X Fast-Track & Lifetime Salary Card
import Card from '@mui/material/Card'
import CardContent from '@mui/material/CardContent'
import Typography from '@mui/material/Typography'
import Box from '@mui/material/Box'
import Button from '@mui/material/Button'
import LinearProgress from '@mui/material/LinearProgress'
import Chip from '@mui/material/Chip'
import Grid from '@mui/material/Grid'
import Link from 'next/link'
import { useEffect, useState } from 'react'
import { useSelector } from 'react-redux'
import { getRewardDays, getWithdrawalInfo } from 'src/api/planV3'
import Icon from 'src/@core/components/icon'

const bodyText = {
  fontFamily: '"Space Grotesk", sans-serif',
}

const FastTrack2XCard = () => {
  const currentUser = useSelector(state => state?.getCurrentUser?.user?.data)
  const referralStats = useSelector(state => state?.levelBonus?.referralStats)


  // Earning days still to be paid: grows with each joining, goes down by one
  // every day a reward is paid.
  const [availableDays, setAvailableDays] = useState(null)
  // Rank shares of each withdrawal (admin-editable in Plan Settings).
  const [rankShares, setRankShares] = useState(null)
  useEffect(() => {
    let alive = true
    getRewardDays()
      .then(res => {
        if (alive) setAvailableDays(res?.data?.data || null)
      })
      .catch(() => {})
    getWithdrawalInfo()
      .then(res => {
        if (alive) setRankShares(res?.data?.data?.rankUserPercentages || null)
      })
      .catch(() => {})

    return () => {
      alive = false
    }
  }, [currentUser?._id])
  // Directs that have STAKED (drives ranks only).
  const stakedDirectCount = Number(referralStats?.fastTrackDirectCount ?? 0)
  // Registered directs, staked or not — this is what unlocks 2X, so the
  // counter, progress bar and "more needed" text all use this one number.
  // Falls back to active directs for older API responses.
  const directCount = Number(
    referralStats?.unlockDirectCount ?? referralStats?.activeDirectReferrals ?? 0
  )
  const withdrawalLimit = 10 // every withdrawal is exactly 10 BW
  const isWithdrawalUsedToday = false // unlimited withdrawals, no 24h window
  const windowRemainingLabel = ''
  const currentRank = currentUser?.userRankId || null

  // Progress towards 5 directs to unlock 2X
  // New plan: 1 direct qualifies (withdrawals open, Rank 1).
  const unlockTarget = 1
  const is2XUnlocked = directCount >= unlockTarget
  const unlockProgress = is2XUnlocked
    ? 100
    : Math.min(100, Math.round((directCount / unlockTarget) * 100))

  // Rank Info Helper
  const getRankInfo = (rankId) => {
    switch (rankId) {
      case 7: return { title: 'Rank 7: BigWhale Legend', pct: '100%', next: null }
      case 6: return { title: 'Rank 6: Crown Leader', pct: '75%', next: '78,125' }
      case 5: return { title: 'Rank 5: Diamond Leader', pct: '57.5%', next: '15,625' }
      case 4: return { title: 'Rank 4: Platinum Leader', pct: '42.5%', next: '3,125' }
      case 3: return { title: 'Rank 3: Gold Leader', pct: '30%', next: '625' }
      case 2: return { title: 'Rank 2: Silver Leader', pct: '20%', next: '125' }
      case 1: return { title: 'Rank 1: Bronze Leader', pct: '10%', next: '25' }
      default: return { title: 'No Rank Yet', pct: '0%', next: '5' }
    }
  }

  const rankInfo = getRankInfo(currentRank)

  // New plan: directs needed for Rank 1..7, and the member's share of each
  // withdrawal per rank (the rest goes to the salary pool).
  const RANK_DIRECT_TARGETS = [1, 6, 31, 156, 781, 3906, 19531]
  const DEFAULT_USER_SHARES = [40, 50, 60, 70, 80, 90, 100]
  const rankIndex = Number(currentRank) || 0
  const nextTierTarget = rankIndex < 7 ? RANK_DIRECT_TARGETS[rankIndex] : null
  const userShare = rankIndex > 0
    ? Number((Array.isArray(rankShares) && rankShares[rankIndex - 1]) ?? DEFAULT_USER_SHARES[rankIndex - 1])
    : 0


  return (
    <Card
      sx={{
        background: 'linear-gradient(135deg, rgba(13,18,36,0.95), rgba(22,30,58,0.9))',
        backdropFilter: 'blur(20px)',
        border: '1px solid rgba(0,229,255,0.25)',
        boxShadow: '0 8px 32px 0 rgba(0, 229, 255, 0.12)',
        borderRadius: '16px',
        overflow: 'hidden',
        position: 'relative',
        '&::before': {
          content: '""',
          position: 'absolute',
          top: 0, left: 0, right: 0,
          height: '3px',
          background: 'linear-gradient(90deg, #00E5FF, #A855F7, #10B981)',
        },
      }}
    >
      <CardContent sx={{ p: 4 }}>
        {/* Salary claim: the main way to get cash, so it leads the card */}
        <Button
          component={Link}
          href='/withdrawal'
          fullWidth
          variant='contained'
          startIcon={<Icon icon='tabler:crown' style={{ fontSize: '1.8rem' }} />}
          sx={{
            mb: 4,
            py: 4,
            borderRadius: '14px',
            ...bodyText,
            fontSize: '1.25rem',
            fontWeight: 800,
            letterSpacing: '0.04em',
            color: '#1A1300',
            background: 'linear-gradient(135deg, #FFD700, #FFB300)',
            boxShadow: '0 6px 22px 0 rgba(255, 215, 0, 0.35)',
            '&:hover': {
              background: 'linear-gradient(135deg, #FFE24D, #FFC107)',
              boxShadow: '0 8px 26px 0 rgba(255, 215, 0, 0.5)',
            },
          }}
        >
          Withdraw Salary
        </Button>

        {/* Header Row */}
        <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: 2, mb: 3 }}>
          <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.5, minWidth: 0, flex: '1 1 260px' }}>
            <Box
              sx={{
                width: 44,
                height: 44,
                borderRadius: '12px',
                background: 'rgba(0,229,255,0.12)',
                border: '1px solid rgba(0,229,255,0.3)',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
              }}
            >
              <Icon icon='tabler:bolt' style={{ color: '#00E5FF', fontSize: '1.5rem' }} />
            </Box>
            <Box sx={{ minWidth: 0 }}>
              <Typography
                sx={{
                  fontFamily: '"Orbitron", sans-serif',
                  fontWeight: 700,
                  fontSize: '1.05rem',
                  color: '#FFFFFF',
                  letterSpacing: '0.04em',
                  lineHeight: 1.3,
                }}
              >
                BW FAST-TRACK VIRAL ENGINE
              </Typography>
              <Typography
                sx={{
                  ...bodyText,
                  color: 'rgba(200,215,245,0.72)',
                  fontSize: '0.78rem',
                  fontWeight: 500,
                  lineHeight: 1.45,
                  mt: 0.4,
                }}
              >
                50 BW stake pays 10 BW daily, 24h later.
              </Typography>
            </Box>
          </Box>

          {/* Status Badge + Available Days */}
          <Box sx={{ display: 'flex', alignItems: 'center', gap: 2, flexWrap: 'wrap' }}>
          <Chip
            icon={<Icon icon={is2XUnlocked ? 'tabler:check' : 'tabler:lock'} style={{ fontSize: '1rem', color: is2XUnlocked ? '#10B981' : '#FF9F43' }} />}
            label={is2XUnlocked ? '2000X UNLOCK' : '2000X LOCKED'}
            sx={{
              fontWeight: 700,
              fontFamily: '"Space Grotesk", sans-serif',
              fontSize: '0.8rem',
              background: is2XUnlocked ? 'rgba(16,185,129,0.15)' : 'rgba(255,159,67,0.15)',
              border: `1px solid ${is2XUnlocked ? 'rgba(16,185,129,0.4)' : 'rgba(255,159,67,0.4)'}`,
              color: is2XUnlocked ? '#10B981' : '#FF9F43',
              py: 0.5,
            }}
          />
          <Box
            sx={{
              display: 'flex',
              alignItems: 'center',
              gap: 1.5,
              px: 2,
              py: 0.75,
              borderRadius: '12px',
              background: 'rgba(0,229,255,0.08)',
              border: '1px solid rgba(0,229,255,0.35)',
            }}
          >
            <Icon icon='tabler:calendar-dollar' style={{ color: '#00E5FF', fontSize: '1.2rem' }} />
            <Box>
              <Typography sx={{ ...bodyText, color: 'rgba(200,215,245,0.6)', fontSize: '0.68rem', fontWeight: 600, lineHeight: 1.2 }}>
                AVAILABLE DAYS
              </Typography>
              <Typography sx={{ fontFamily: '"Orbitron", sans-serif', fontWeight: 700, fontSize: '1rem', color: '#00E5FF', lineHeight: 1.3 }}>
                {availableDays?.remainingDays ?? 0}
                <Typography component='span' sx={{ ...bodyText, color: 'rgba(200,215,245,0.6)', fontSize: '0.72rem', fontWeight: 500, ml: 1 }}>
                  ({Number(availableDays?.remainingAmount || 0).toLocaleString()} BW)
                </Typography>
              </Typography>
            </Box>
          </Box>
          </Box>
        </Box>

        {/* 3 Metric Cards Grid */}
        <Grid container spacing={3} sx={{ mb: 3 }}>
          {/* Box 1: 2X Unlock Progress */}
          <Grid item xs={12} sm={4}>
            <Box
              sx={{
                p: 3,
                borderRadius: '12px',
                background: 'rgba(255,255,255,0.03)',
                border: '1px solid rgba(255,255,255,0.08)',
                height: '100%',
              }}
            >
              <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', mb: 1 }}>
                <Typography sx={{ ...bodyText, color: 'rgba(200,215,245,0.6)', fontSize: '0.75rem', fontWeight: 600 }}>
                  1 DIRECT QUALIFICATION
                </Typography>
                <Icon icon='tabler:users' style={{ color: '#00E5FF', fontSize: '1.1rem' }} />
              </Box>
              <Typography
                sx={{
                  fontFamily: '"Orbitron", sans-serif',
                  fontWeight: 700,
                  fontSize: '1.2rem',
                  color: is2XUnlocked ? '#10B981' : '#00E5FF',
                  mb: 1,
                }}
              >
                {directCount >= unlockTarget ? `${directCount} Directs` : `${directCount} / ${unlockTarget} Directs`}
              </Typography>
              <LinearProgress
                variant='determinate'
                value={unlockProgress}
                sx={{
                  height: 6,
                  borderRadius: 3,
                  // The theme sets overflow: visible on LinearProgress, which lets the
                  // determinate bar slide out past the left edge of its track.
                  overflow: 'hidden',
                  backgroundColor: 'rgba(255,255,255,0.08)',
                  '& .MuiLinearProgress-bar': {
                    background: is2XUnlocked
                      ? 'linear-gradient(90deg, #10B981, #00E5FF)'
                      : 'linear-gradient(90deg, #FF9F43, #A855F7)',
                  },
                  mb: 1,
                }}
              />
              <Typography sx={{ ...bodyText, color: 'rgba(200,215,245,0.45)', fontSize: '0.7rem' }}>
                {is2XUnlocked
                  ? 'Qualified. Each 50 BW stake pays 10 BW after 24h'
                  : 'Get 1 direct referral to qualify'}
              </Typography>
            </Box>
          </Grid>

          {/* Box 2: Withdrawal Limit (rank based) */}
          <Grid item xs={12} sm={4}>
            <Box
              sx={{
                p: 3,
                borderRadius: '12px',
                background: 'rgba(255,255,255,0.03)',
                border: '1px solid rgba(255,255,255,0.08)',
                height: '100%',
              }}
            >
              <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', mb: 1 }}>
                <Typography sx={{ ...bodyText, color: 'rgba(200,215,245,0.6)', fontSize: '0.75rem', fontWeight: 600 }}>
                  WITHDRAWAL LIMIT
                </Typography>
                <Icon icon='tabler:credit-card' style={{ color: '#A855F7', fontSize: '1.1rem' }} />
              </Box>
              <Typography
                sx={{
                  fontFamily: '"Orbitron", sans-serif',
                  fontWeight: 700,
                  fontSize: '1.2rem',
                  color: isWithdrawalUsedToday ? '#FF9F43' : '#10B981',
                  mb: 1,
                }}
              >
                {withdrawalLimit} BW each
              </Typography>
              <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, mb: 0.5 }}>
                <Icon
                  icon='tabler:circle-check'
                  style={{ color: '#10B981', fontSize: '0.9rem' }}
                />
                <Typography sx={{ ...bodyText, color: '#10B981', fontSize: '0.72rem', fontWeight: 600 }}>
                  No new joining needed
                </Typography>
              </Box>
              <Typography sx={{ ...bodyText, color: 'rgba(200,215,245,0.45)', fontSize: '0.7rem' }}>
                Quota: {isWithdrawalUsedToday ? `Used — next in ${windowRemainingLabel}` : `Unlimited withdrawals, ${withdrawalLimit} BW each`}
              </Typography>
            </Box>
          </Grid>

          {/* Box 3: Lifetime Salary Rank */}
          <Grid item xs={12} sm={4}>
            <Box
              sx={{
                p: 3,
                borderRadius: '12px',
                background: 'rgba(255,255,255,0.03)',
                border: '1px solid rgba(255,255,255,0.08)',
                height: '100%',
              }}
            >
              <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', mb: 1 }}>
                <Typography sx={{ ...bodyText, color: 'rgba(200,215,245,0.6)', fontSize: '0.75rem', fontWeight: 600 }}>
                  LIFETIME SALARY RANK
                </Typography>
                <Icon icon='tabler:crown' style={{ color: '#FFD700', fontSize: '1.1rem' }} />
              </Box>
              <Typography
                sx={{
                  fontFamily: '"Orbitron", sans-serif',
                  fontWeight: 700,
                  fontSize: '1.1rem',
                  color: '#FFD700',
                  mb: 0.5,
                }}
              >
                {rankInfo.title}
              </Typography>
              <Typography sx={{ ...bodyText, color: '#10B981', fontSize: '0.8rem', fontWeight: 600, mb: 0.5 }}>
                User Received: {userShare}% of the daily income
              </Typography>
              <Typography sx={{ ...bodyText, color: '#00E5FF', fontSize: '0.8rem', fontWeight: 600, mb: 1 }}>
                Salary share: {rankInfo.pct} of the salary pool
              </Typography>
              <Typography sx={{ ...bodyText, color: 'rgba(200,215,245,0.45)', fontSize: '0.7rem' }}>
                {nextTierTarget
                  ? `Next Tier Target: ${nextTierTarget.toLocaleString()} Staked Direct Members`
                  : '🏆 Maximum Rank Achieved!'}
              </Typography>
            </Box>
          </Grid>
        </Grid>

      </CardContent>
    </Card>
  )
}

export default FastTrack2XCard
