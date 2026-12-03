// ** BIGWHALE — Plan V3 stake page
// After the $5 registration the member stakes 50 BW from their own wallet to
// activate earning (joining stake, locked for life). Later they stake again
// only after reaching the earning cap. The server accepts either stake only
// once the on-chain Stake event confirms it.
import { useCallback, useEffect, useState } from 'react'
import { useSelector } from 'react-redux'
import { useAccount, useContractWrite, useWaitForTransaction } from 'wagmi'
import { ethers } from 'ethers'
import { toast } from 'react-hot-toast'
import Card from '@mui/material/Card'
import CardHeader from '@mui/material/CardHeader'
import CardContent from '@mui/material/CardContent'
import Box from '@mui/material/Box'
import Typography from '@mui/material/Typography'
import Button from '@mui/material/Button'
import Alert from '@mui/material/Alert'
import Chip from '@mui/material/Chip'
import Divider from '@mui/material/Divider'
import Skeleton from '@mui/material/Skeleton'
import CircularProgress from '@mui/material/CircularProgress'
import Icon from 'src/@core/components/icon'
import api from 'src/api/api'
import { CONTRACT_INFO } from 'src/contract'
import { getCapping } from 'src/api/planV3'

const bodyText = { fontFamily: '"Space Grotesk", sans-serif' }
const fmt = n => Number(Number(n || 0).toFixed(4)).toLocaleString()

const PlanV3Stake = () => {
  const { address } = useAccount()
  const userId = useSelector(state => state?.getCurrentUser?.user?.data?._id)
  const [cap, setCap] = useState(null)
  const [loading, setLoading] = useState(true)
  const [stakeId, setStakeId] = useState(null)
  const [step, setStep] = useState('idle') // idle | approving | staking | saving | done

  const load = useCallback(async () => {
    try {
      const { data } = await getCapping()
      setCap(data?.data || null)
    } catch (_) {
      toast.error('Could not load your stake details')
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    load()
  }, [load])

  const amountWei = cap?.restakeAmount ? ethers.utils.parseEther(String(cap.restakeAmount)) : null

  const { data: approveTx, write: approve, error: approveError } = useContractWrite({
    address: CONTRACT_INFO.kgc.address,
    abi: CONTRACT_INFO.kgc.abi,
    functionName: 'approve',
    mode: 'recklesslyUnprepared'
  })
  const { isSuccess: approved, isError: approveFailed } = useWaitForTransaction({ hash: approveTx?.hash })

  const { data: stakeTx, write: stakeTokens, error: stakeError } = useContractWrite({
    address: CONTRACT_INFO.main.address,
    abi: CONTRACT_INFO.main.abi,
    functionName: 'stakeTokens',
    mode: 'recklesslyUnprepared'
  })
  const { isSuccess: staked, isError: stakeFailed } = useWaitForTransaction({ hash: stakeTx?.hash })

  useEffect(() => {
    if (approveError || approveFailed || stakeError || stakeFailed) {
      toast.error('Transaction was not completed')
      setStep('idle')
    }
  }, [approveError, approveFailed, stakeError, stakeFailed])

  // 2. approval mined → stake on-chain
  useEffect(() => {
    if (approved && step === 'approving' && amountWei) {
      setStep('staking')
      stakeTokens({ args: [amountWei], from: address })
    }
  }, [approved]) // eslint-disable-line react-hooks/exhaustive-deps

  // 3. stake tx sent → tell the server (it verifies the tx on-chain)
  useEffect(() => {
    const save = async () => {
      if (!stakeTx?.hash || !stakeId) return
      setStep('saving')
      try {
        await api.post(`/stake/complete/${stakeId}`, {
          userId,
          txHash: stakeTx.hash,
          fiatAmount: cap?.restakeAmount,
          cryptoAmount: cap?.restakeAmount
        })
      } catch (_) {
        // the server also picks the stake up from the chain event
      }
    }
    save()
  }, [stakeTx?.hash]) // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    if (staked) {
      setStep('done')
      toast.success('Stake sent. It will be confirmed on the blockchain in a few minutes.')
      setTimeout(load, 5000)
    }
  }, [staked, load])

  // 1. register the restake with the server, then approve the tokens
  const startRestake = async () => {
    if (!address) {
      toast.error('Connect your wallet first')

      return
    }
    try {
      const { data } = await api.post('/stake', {
        userId,
        amount: cap.restakeAmount,
        fiatAmount: cap.restakeAmount
      })
      if (data?.success === false) {
        toast.error(data?.message || 'Stake rejected')

        return
      }
      setStakeId(data?.data?._id)
      setStep('approving')
      approve({ args: [CONTRACT_INFO.main.address, amountWei], from: address })
    } catch (err) {
      toast.error(err?.response?.data?.message || 'Stake rejected')
    }
  }

  if (loading) return <Skeleton variant='rounded' height={320} />

  const busy = ['approving', 'staking', 'saving'].includes(step)
  const stepLabel = {
    approving: 'Approve BW in your wallet…',
    staking: 'Confirm the stake in your wallet…',
    saving: 'Waiting for confirmation…'
  }[step]

  return (
    <Card>
      <CardHeader
        title='Stake'
        subheader='Your stake is locked for life and sets how much you can earn'
        action={<Chip size='small' icon={<Icon icon='tabler:lock' fontSize={14} />} label='Locked for life' />}
      />
      <Divider sx={{ m: '0 !important' }} />
      <CardContent>
        <Box sx={{ display: 'grid', gridTemplateColumns: { xs: '1fr', sm: 'repeat(3, 1fr)' }, gap: 4, mb: 4 }}>
          <Box>
            <Typography variant='body2' sx={{ ...bodyText, color: 'text.secondary' }}>
              Total staked
            </Typography>
            <Typography variant='h5' sx={{ fontWeight: 700 }}>
              {fmt(cap?.staked)} BW
            </Typography>
          </Box>
          <Box>
            <Typography variant='body2' sx={{ ...bodyText, color: 'text.secondary' }}>
              Earning cap ({cap?.cappingPercentage}%)
            </Typography>
            <Typography variant='h5' sx={{ fontWeight: 700 }}>
              {fmt(cap?.capacity)} BW
            </Typography>
          </Box>
          <Box>
            <Typography variant='body2' sx={{ ...bodyText, color: 'text.secondary' }}>
              Room left
            </Typography>
            <Typography variant='h5' sx={{ fontWeight: 700 }}>
              {fmt(cap?.remaining)} BW
            </Typography>
          </Box>
        </Box>

        {cap?.needsJoiningStake ? (
          <>
            <Alert severity='info' sx={{ mb: 4 }}>
              Stake {fmt(cap.restakeAmount)} BW from your wallet to activate your account. You and your sponsor then
              each get your earning days. Your stake stays locked for life.
            </Alert>
            <Button
              fullWidth
              variant='contained'
              onClick={startRestake}
              disabled={busy || step === 'done'}
              startIcon={busy ? <CircularProgress size={18} color='inherit' /> : null}
            >
              {busy ? stepLabel : step === 'done' ? 'Stake sent' : `Stake ${fmt(cap.restakeAmount)} BW to activate`}
            </Button>
          </>
        ) : cap?.capped ? (
          <>
            <Alert severity='warning' sx={{ mb: 4 }}>
              You have reached your earning cap. Stake {fmt(cap.restakeAmount)} BW from your wallet to continue earning.
            </Alert>
            <Button
              fullWidth
              variant='contained'
              onClick={startRestake}
              disabled={busy || step === 'done'}
              startIcon={busy ? <CircularProgress size={18} color='inherit' /> : null}
            >
              {busy ? stepLabel : step === 'done' ? 'Stake sent' : `Stake ${fmt(cap.restakeAmount)} BW`}
            </Button>
          </>
        ) : (
          <Alert severity='info'>
            You can stake again once you reach your earning cap. You have {fmt(cap?.remaining)} BW of room left.
          </Alert>
        )}
      </CardContent>
    </Card>
  )
}

export default PlanV3Stake
