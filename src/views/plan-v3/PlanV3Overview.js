// ** BIGWHALE — Plan V3 dashboard card: reward days + earning cap
import { useCallback, useEffect, useState } from 'react'
import Link from 'next/link'
import Card from '@mui/material/Card'
import CardContent from '@mui/material/CardContent'
import Grid from '@mui/material/Grid'
import Box from '@mui/material/Box'
import Typography from '@mui/material/Typography'
import Button from '@mui/material/Button'
import Chip from '@mui/material/Chip'
import LinearProgress from '@mui/material/LinearProgress'
import Skeleton from '@mui/material/Skeleton'
import Icon from 'src/@core/components/icon'
import { getRewardDays, getCapping } from 'src/api/planV3'

const bodyText = { fontFamily: '"Space Grotesk", sans-serif' }
const fmt = n => Number(Number(n || 0).toFixed(4)).toLocaleString()

const Stat = ({ label, value, hint }) => (
  <Box>
    <Typography variant='body2' sx={{ ...bodyText, color: 'text.secondary' }}>
      {label}
    </Typography>
    <Typography variant='h4' sx={{ fontWeight: 700, mt: 0.5 }}>
      {value}
    </Typography>
    {hint && (
      <Typography variant='caption' sx={{ ...bodyText, color: 'text.secondary' }}>
        {hint}
      </Typography>
    )}
  </Box>
)

// bannerOnly: the dashboard shows earning days in the BW Fast-Track card and
// the cap in the Capping Status card, so only the activation banner is shown.
const PlanV3Overview = ({ bannerOnly = false }) => {
  const [days, setDays] = useState(null)
  const [cap, setCap] = useState(null)
  const [loading, setLoading] = useState(true)

  const load = useCallback(async () => {
    setLoading(true)
    try {
      const [d, c] = await Promise.all([getRewardDays(), getCapping()])
      setDays(d?.data?.data || null)
      setCap(c?.data?.data || null)
    } catch (_) {
      // keep the previous values; the card shows placeholders
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    load()
  }, [load])

  const capPct = cap?.capacity > 0 ? Math.min(100, (cap.earned / cap.capacity) * 100) : 0

  return (
    <Grid container spacing={4}>
      {cap?.needsJoiningStake && (
        <Grid item xs={12}>
          <Card sx={{ border: theme => `1px solid ${theme.palette.primary.main}` }}>
            <CardContent sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 3, flexWrap: 'wrap' }}>
              <Box>
                <Typography variant='h6' sx={{ fontWeight: 600 }}>
                  Activate your account
                </Typography>
                <Typography variant='body2' sx={{ ...bodyText, color: 'text.secondary' }}>
                  Stake {fmt(cap.restakeAmount)} BW from your wallet. You and your sponsor then each get earning days.
                </Typography>
              </Box>
              <Button component={Link} href='/stake' variant='contained'>
                Stake {fmt(cap.restakeAmount)} BW
              </Button>
            </CardContent>
          </Card>
        </Grid>
      )}
      {!bannerOnly && (
      <Grid item xs={12} md={6}>
        <Card sx={{ height: '100%' }}>
          <CardContent>
            <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', mb: 4 }}>
              <Box sx={{ display: 'flex', alignItems: 'center', gap: 2 }}>
                <Icon icon='tabler:calendar-dollar' fontSize={24} />
                <Typography variant='h6' sx={{ fontWeight: 600 }}>
                  Earning Days
                </Typography>
              </Box>
              {days?.paidToday && <Chip size='small' color='success' label='Paid today' />}
            </Box>
            {loading ? (
              <Skeleton variant='rounded' height={96} />
            ) : (
              <Grid container spacing={4}>
                <Grid item xs={6}>
                  <Stat label='Days remaining' value={days?.remainingDays ?? 0} hint={`${fmt(days?.remainingAmount)} BW to come`} />
                </Grid>
                <Grid item xs={6}>
                  <Stat label='Next daily reward' value={`${fmt(days?.nextDailyAmount)} BW`} />
                </Grid>
                <Grid item xs={6}>
                  <Stat label='Total earned' value={`${fmt(days?.totalEarned)} BW`} hint={`${days?.daysEarned ?? 0} days paid`} />
                </Grid>
                <Grid item xs={6}>
                  <Stat label='Active joinings' value={days?.activeJoinings ?? 0} />
                </Grid>
              </Grid>
            )}
            <Typography variant='body2' sx={{ ...bodyText, color: 'text.secondary', mt: 4 }}>
              Your own joining and every new direct joining add earning days. Each day pays once, starting the day
              after the joining. Withdrawals open after your first direct referral.
            </Typography>
          </CardContent>
        </Card>
      </Grid>
      )}

      {!bannerOnly && (
      <Grid item xs={12} md={6}>
        <Card sx={{ height: '100%' }}>
          <CardContent>
            <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', mb: 4 }}>
              <Box sx={{ display: 'flex', alignItems: 'center', gap: 2 }}>
                <Icon icon='tabler:gauge' fontSize={24} />
                <Typography variant='h6' sx={{ fontWeight: 600 }}>
                  Earning Cap
                </Typography>
              </Box>
              {cap && (
                <Chip
                  size='small'
                  color={cap.capped ? 'error' : 'primary'}
                  label={cap.capped ? 'Cap reached' : `${cap.cappingPercentage}% of stake`}
                />
              )}
            </Box>
            {loading ? (
              <Skeleton variant='rounded' height={96} />
            ) : (
              <>
                <Box sx={{ display: 'flex', justifyContent: 'space-between', mb: 1.5 }}>
                  <Typography variant='body2' sx={bodyText}>
                    {fmt(cap?.earned)} / {fmt(cap?.capacity)} BW
                  </Typography>
                  <Typography variant='body2' sx={{ ...bodyText, fontWeight: 600 }}>
                    {capPct.toFixed(1)}%
                  </Typography>
                </Box>
                <LinearProgress
                  variant='determinate'
                  value={capPct}
                  color={cap?.capped ? 'error' : 'primary'}
                  sx={{ height: 10, borderRadius: 5 }}
                />
                <Grid container spacing={4} sx={{ mt: 1 }}>
                  <Grid item xs={6}>
                    <Stat label='Staked' value={`${fmt(cap?.staked)} BW`} />
                  </Grid>
                  <Grid item xs={6}>
                    <Stat label='Room left' value={`${fmt(cap?.remaining)} BW`} />
                  </Grid>
                </Grid>
                {cap?.capped && (
                  <Box sx={{ mt: 4, display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 2, flexWrap: 'wrap' }}>
                    <Typography variant='body2' sx={{ ...bodyText, color: 'error.main' }}>
                      Earnings are paused. Stake {fmt(cap.restakeAmount)} BW to continue.
                    </Typography>
                    <Button component={Link} href='/stake' variant='contained' size='small'>
                      Stake {fmt(cap.restakeAmount)} BW
                    </Button>
                  </Box>
                )}
              </>
            )}
          </CardContent>
        </Card>
      </Grid>
      )}
    </Grid>
  )
}

export default PlanV3Overview
