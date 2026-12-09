// ** BIGWHALE — Plan V3 withdrawal: rank share to the member, rest to salary
import { useCallback, useEffect, useMemo, useState } from 'react'
import { useSelector } from 'react-redux'
import { toast } from 'react-hot-toast'
import Card from '@mui/material/Card'
import CardHeader from '@mui/material/CardHeader'
import CardContent from '@mui/material/CardContent'
import Grid from '@mui/material/Grid'
import Box from '@mui/material/Box'
import Typography from '@mui/material/Typography'
import Button from '@mui/material/Button'
import Alert from '@mui/material/Alert'
import Divider from '@mui/material/Divider'
import Skeleton from '@mui/material/Skeleton'
import CircularProgress from '@mui/material/CircularProgress'
import Dialog from '@mui/material/Dialog'
import DialogTitle from '@mui/material/DialogTitle'
import DialogContent from '@mui/material/DialogContent'
import DialogActions from '@mui/material/DialogActions'
import CustomTextField from 'src/@core/components/mui/text-field'
import { getWithdrawalInfo, getWithdrawalPreview, createWithdrawal, withdrawSalary } from 'src/api/planV3'

const bodyText = { fontFamily: '"Space Grotesk", sans-serif' }
const fmt = n => Number(Number(n || 0).toFixed(6)).toLocaleString()
const round8 = n => Number(Number(n).toFixed(8))

const Row = ({ label, value, strong }) => (
  <Box sx={{ display: 'flex', justifyContent: 'space-between', py: 1 }}>
    <Typography variant='body2' sx={{ ...bodyText, color: 'text.secondary' }}>
      {label}
    </Typography>
    <Typography variant='body2' sx={{ ...bodyText, fontWeight: strong ? 700 : 500 }}>
      {value}
    </Typography>
  </Box>
)

const PlanV3Withdrawal = () => {
  const userId = useSelector(state => state?.getCurrentUser?.user?.data?._id)
  const [info, setInfo] = useState(null)
  const [loading, setLoading] = useState(true)
  const [amount, setAmount] = useState('')
  const [salaryAmount, setSalaryAmount] = useState('')
  const [busy, setBusy] = useState(false)
  const [salaryBusy, setSalaryBusy] = useState(false)
  // Confirmation step: what the member gets and what goes to the salary pool
  const [preview, setPreview] = useState(null)
  const [previewLoading, setPreviewLoading] = useState(false)

  const load = useCallback(async () => {
    try {
      const { data } = await getWithdrawalInfo()
      setInfo(data?.data || null)
    } catch (_) {
      toast.error('Could not load your withdrawal details')
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    load()
  }, [load])

  const split = useMemo(() => {
    const gross = Number(amount) || 0
    const pct = Number(info?.userPercentage) || 0
    const user = round8((gross * pct) / 100)

    return { user, pool: round8(gross - user) }
  }, [amount, info])

  const blockReason = (() => {
    if (!info) return null
    if (info.directs < 1) return 'Add at least 1 direct referral to unlock withdrawals.'
    if (info.rank < 1) return 'Reach Rank 1 to unlock withdrawals.'

    return null
  })()

  // 1. Click "Withdraw": check the amount and show the breakdown first.
  const openConfirm = async () => {
    const gross = Number(amount)
    if (!Number.isFinite(gross) || gross < (info?.minWithdrawal || 1)) {
      toast.error(`Minimum withdrawal is ${info?.minWithdrawal || 1} BW`)

      return
    }
    if (gross > Number(info?.available || 0)) {
      toast.error('Amount is higher than your available balance')

      return
    }
    setPreviewLoading(true)
    try {
      const { data } = await getWithdrawalPreview(gross)
      const p = data?.data
      if (p?.paused) {
        toast.error(p.pausedMessage || 'Withdrawals are paused right now. Please try again later.', { duration: 7000 })

        return
      }
      setPreview(p || { grossAmount: gross, userAmount: split.user, poolAmount: split.pool, userPercentage: info?.userPercentage, salaryPercentage: info?.salaryPercentage, networkFee: 0, netToWallet: split.user })
    } catch (_) {
      // preview unavailable: still show the split worked out here
      setPreview({ grossAmount: gross, userAmount: split.user, poolAmount: split.pool, userPercentage: info?.userPercentage, salaryPercentage: info?.salaryPercentage, networkFee: null, netToWallet: null })
    } finally {
      setPreviewLoading(false)
    }
  }

  // 2. Member confirms: send the withdrawal.
  const submit = async () => {
    const gross = Number(preview?.grossAmount ?? amount)
    setPreview(null)
    setBusy(true)
    try {
      const { data } = await createWithdrawal(userId, gross)
      if (data?.success === false) {
        toast.error(data?.message || 'Withdrawal failed', { duration: 7000 })
      } else {
        toast.success(data?.message || 'Withdrawal sent', { duration: 7000 })
        setAmount('')
      }
    } catch (err) {
      toast.error(err?.response?.data?.message || 'Withdrawal failed', { duration: 7000 })
    } finally {
      setBusy(false)
      load()
    }
  }

  const submitSalary = async () => {
    const value = Number(salaryAmount)
    if (!Number.isFinite(value) || value <= 0) {
      toast.error('Enter the salary amount to withdraw')

      return
    }
    if (value > Number(info?.salaryAvailable || 0)) {
      toast.error('Amount is higher than your available salary')

      return
    }
    setSalaryBusy(true)
    try {
      const { data } = await withdrawSalary(userId, value)
      toast.success(data?.message || 'Salary withdrawn')
      setSalaryAmount('')
    } catch (err) {
      toast.error(err?.response?.data?.message || 'Salary withdrawal failed')
    } finally {
      setSalaryBusy(false)
      load()
    }
  }

  if (loading) {
    return <Skeleton variant='rounded' height={360} />
  }

  return (
    <Grid container spacing={4}>
      <Dialog open={Boolean(preview)} onClose={() => setPreview(null)} maxWidth='xs' fullWidth>
        <DialogTitle>Confirm withdrawal</DialogTitle>
        <DialogContent>
          <Row label='Withdraw from income' value={`${fmt(preview?.grossAmount)} BW`} strong />
          <Divider sx={{ my: 2 }} />
          <Row label={`You receive (${preview?.userPercentage ?? 0}%)`} value={`${fmt(preview?.userAmount)} BW`} />
          {preview?.networkFee != null && (
            <Row label='Network fee (from your part)' value={`− ${fmt(preview?.networkFee)} BW`} />
          )}
          {preview?.netToWallet != null && (
            <Row label='Sent to your wallet' value={`≈ ${fmt(preview?.netToWallet)} BW`} strong />
          )}
          <Divider sx={{ my: 2 }} />
          <Row label={`To salary pool (${preview?.salaryPercentage ?? 0}%)`} value={`${fmt(preview?.poolAmount)} BW`} strong />
          <Typography variant='caption' sx={{ ...bodyText, display: 'block', mt: 2, color: 'text.secondary' }}>
            The salary pool is shared among salary rank holders. It is not added to your own salary.
          </Typography>
        </DialogContent>
        <DialogActions>
          <Button variant='outlined' onClick={() => setPreview(null)}>
            Cancel
          </Button>
          <Button variant='contained' onClick={submit}>
            Confirm
          </Button>
        </DialogActions>
      </Dialog>

      <Grid item xs={12} md={7}>
        <Card>
          <CardHeader title='Withdraw Income' subheader='Your share depends on your rank; the rest goes to the salary pool' />
          <Divider sx={{ m: '0 !important' }} />
          <CardContent>
            {blockReason && (
              <Alert severity='warning' sx={{ mb: 4 }}>
                {blockReason}
              </Alert>
            )}
            <Row label='Available to withdraw' value={`${fmt(info?.available)} BW`} strong />
            <Row label='Your rank' value={info?.rank ? `Rank ${info.rank}` : 'No rank yet'} />
            <Row label='You receive' value={`${info?.userPercentage ?? 0}%`} />
            <Row label='To salary pool' value={`${info?.salaryPercentage ?? 0}%`} />
            <Box sx={{ display: 'flex', gap: 2, mt: 4, alignItems: 'flex-start', flexWrap: 'wrap' }}>
              <CustomTextField
                type='number'
                label='Amount (BW)'
                value={amount}
                onChange={e => setAmount(e.target.value)}
                disabled={Boolean(blockReason) || busy}
                inputProps={{ min: info?.minWithdrawal || 1, step: 'any' }}
                sx={{ flex: '1 1 200px' }}
              />
              <Button
                variant='outlined'
                sx={{ mt: 5 }}
                disabled={Boolean(blockReason) || busy}
                onClick={() => setAmount(String(info?.available || 0))}
              >
                Max
              </Button>
            </Box>
            {Number(amount) > 0 && (
              <Typography variant='body2' sx={{ ...bodyText, mt: 2, color: 'text.secondary' }}>
                You receive {fmt(split.user)} BW · {fmt(split.pool)} BW goes to the salary pool. A small network fee is
                deducted from your part.
              </Typography>
            )}
            <Button
              fullWidth
              variant='contained'
              sx={{ mt: 4 }}
              onClick={openConfirm}
              disabled={Boolean(blockReason) || busy || previewLoading || !(Number(amount) > 0)}
              startIcon={busy || previewLoading ? <CircularProgress size={18} color='inherit' /> : null}
            >
              {busy ? 'Processing…' : previewLoading ? 'Checking…' : 'Withdraw'}
            </Button>
            <Typography variant='caption' sx={{ ...bodyText, display: 'block', mt: 2, color: 'text.secondary' }}>
              Minimum {info?.minWithdrawal || 1} BW.
            </Typography>
          </CardContent>
        </Card>
      </Grid>

      <Grid item xs={12} md={5}>
        <Card sx={{ mb: 4 }}>
          <CardHeader title='Salary' subheader='Paid in full to your wallet' />
          <Divider sx={{ m: '0 !important' }} />
          <CardContent>
            <Row label='Salary available' value={`${fmt(info?.salaryAvailable)} BW`} strong />
            <CustomTextField
              fullWidth
              type='number'
              label='Amount (BW)'
              value={salaryAmount}
              onChange={e => setSalaryAmount(e.target.value)}
              disabled={salaryBusy || !(info?.salaryAvailable > 0)}
              sx={{ mt: 3 }}
            />
            <Button
              fullWidth
              variant='contained'
              sx={{ mt: 4 }}
              onClick={submitSalary}
              disabled={salaryBusy || !(Number(salaryAmount) > 0)}
            >
              {salaryBusy ? 'Processing…' : 'Withdraw Salary'}
            </Button>
          </CardContent>
        </Card>

        {(info?.lockedIncome > 0 || info?.lockedSalary > 0) && (
          <Card>
            <CardHeader title='Locked Balance' subheader='From before the new plan' />
            <Divider sx={{ m: '0 !important' }} />
            <CardContent>
              <Row label='Locked income' value={`${fmt(info?.lockedIncome)} BW`} />
              <Row label='Locked salary' value={`${fmt(info?.lockedSalary)} BW`} />
              <Typography variant='caption' sx={{ ...bodyText, display: 'block', mt: 2, color: 'text.secondary' }}>
                This balance is shown for your records and cannot be withdrawn.
              </Typography>
            </CardContent>
          </Card>
        )}
      </Grid>
    </Grid>
  )
}

export default PlanV3Withdrawal
