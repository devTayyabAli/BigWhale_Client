import api from 'src/api/api'

const authHeaders = () => {
  const accessToken = typeof window !== 'undefined' ? window.localStorage.getItem('accessToken') : null

  return { headers: { Authorization: `Bearer ${accessToken}` } }
}

/** Remaining reward days, next daily amount, totals. */
export const getRewardDays = () => api.get('/plan-v3/reward-days', authHeaders())

/** Earning cap: staked, capacity, earned, remaining, capped, restakeAmount. */
export const getCapping = () => api.get('/plan-v3/capping', authHeaders())

/** Rank, share %, available Plan V3 income, salary available, locked old balance. */
export const getWithdrawalInfo = () => api.get('/plan-v3/withdrawal-info', authHeaders())

/** Before confirming: member share, salary pool part, network fee, paused flag. */
export const getWithdrawalPreview = amount =>
  api.get('/plan-v3/withdrawal-preview', { ...authHeaders(), params: { amount } })

/** Gross BW taken from income; the member receives their rank's share. */
export const createWithdrawal = (userId, amount) =>
  api.post('/withdrawal/', { userId, amount, fiatAmount: amount }, authHeaders())

/** Salary claim (paid in full). */
export const withdrawSalary = (userId, amount) => api.post('/withdrawal/salary', { userId, amount }, authHeaders())
