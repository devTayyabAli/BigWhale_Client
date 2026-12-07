import { isPlanV3 } from "src/configs/planV3";
import PlanV3Withdrawal from "src/views/plan-v3/PlanV3Withdrawal";
// ** MUI Imports
import Card from "@mui/material/Card";
import Grid from "@mui/material/Grid";
import Button from "@mui/material/Button";
import Divider from "@mui/material/Divider";
import CardHeader from "@mui/material/CardHeader";
import Typography from "@mui/material/Typography";
import Box from "@mui/material/Box";
import CardContent from "@mui/material/CardContent";
import CardActions from "@mui/material/CardActions";
import Dialog from "@mui/material/Dialog";
import DialogContent from "@mui/material/DialogContent";
import CircularProgress from "@mui/material/CircularProgress";
import Fade from "@mui/material/Fade";

// ** React Imports
import { useDispatch, useSelector } from "react-redux";
import { useEffect, useState, useContext, useCallback, useRef } from "react";

// ** Custom Component Import
import CustomTextField from "src/@core/components/mui/text-field";
import { useAccount } from "wagmi";

// ** Redux — Withdrawal
import {
  fundsWithdrawal,
  withdrawSalary,
  fundsWithdrawalAmount,
} from "src/store/apps/withdrawal/withdrawalSlice";
import { completeFundsWithdrawal } from "src/store/apps/withdrawal/completeWithdrawalSlice";
import { completeWithdraw } from "src/store/apps/transaction/completeTransactionEvents";
import { getCurrentUser } from "src/store/apps/auth/currentUserSlice";

// ** Redux — Social Verification
import {
  fetchSocialStatus,
  confirmWhatsAppJoined,
  clearConfirmError,
  markWhatsAppVerified,
} from "src/store/apps/auth/socialConfirmSlice";

// ** Web3
import useContractWithdrawal from "src/hooks/useContractWithdrawal";
import { ethers } from "ethers";
import useGetKGCLiveTokens from "src/hooks/useGetKGCLiveTokens";
import { useSwitchNetwork } from "wagmi";
import useValidateAccount from "src/hooks/useValidateAccount";

// ** Socket
import SocketContext from "src/context/Socket";
import { toast } from "react-hot-toast";
import useGetUSDCTokens from "src/hooks/useGetUSDCTokens";
import { ENV } from "src/configs/env";
import { createTxLog } from "src/store/apps/transaction/transactionLogsSlice";
import useGetMinWithdrawalAmountInKgc from "src/hooks/useGetMinWithdrawalAmountInKgc";
import { usePendingTx } from "src/hooks/usePendingTx";
import Icon from "src/@core/components/icon";

// ── WhatsApp Channel Verification Modal ─────────────────────────────
//
// Flow:
//  1. User clicks "Follow WhatsApp Channel" → channel link opens in new tab
//  2. "I've Joined" button appears → user taps it to self-attest
//  3. POST /auth/verify-whatsapp marks whatsappJoined=true in DB
//  4. Modal auto-closes, withdrawal proceeds
//
// Real-time re-check: background poll (60s) + server 24h re-verify window
// ensures users who unfollow are asked to re-confirm on the next withdrawal.
// ─────────────────────────────────────────────────────────────────────
const WhatsAppVerifyModal = ({ open, onClose, onVerified, userId }) => {
  const dispatch = useDispatch();
  const socket   = useContext(SocketContext);

  const whatsappJoined     = useSelector(s => s.socialConfirm.whatsappJoined);
  const whatsappVerifiedAt = useSelector(s => s.socialConfirm.whatsappVerifiedAt);
  const confirmStatus      = useSelector(s => s.socialConfirm.confirmStatus);
  const confirmError       = useSelector(s => s.socialConfirm.confirmError);

  const [hasClickedFollow, setHasClickedFollow] = useState(false);

  const CHANNEL_URL = process.env.NEXT_PUBLIC_WHATSAPP_CHANNEL_URL;

  // ── Reset state whenever the modal opens ─────────────────────────
  useEffect(() => {
    if (open) {
      setHasClickedFollow(false);
      // Clear any previous confirmation error so user gets a clean slate
      if (confirmStatus === "failed") dispatch(clearConfirmError());
    }
  }, [open]); // eslint-disable-line react-hooks/exhaustive-deps

  // ── Socket: instant update when admin/webhook marks user verified ─
  useEffect(() => {
    if (!socket || !userId) return;
    const handleVerified = () => dispatch(markWhatsAppVerified());
    socket.on("whatsappVerified", handleVerified);
    return () => socket.off("whatsappVerified", handleVerified);
  }, [socket, userId, dispatch]);

  // ── Auto-proceed 1.2s after verified ────────────────────────────
  useEffect(() => {
    if (whatsappJoined && open) {
      const t = setTimeout(() => onVerified(), 1200);
      return () => clearTimeout(t);
    }
  }, [whatsappJoined, open, onVerified]);

  // ── Step 1: open the channel in a new tab ───────────────────────
  const handleFollowChannel = useCallback(() => {
    if (CHANNEL_URL) {
      window.open(CHANNEL_URL, "_blank", "noopener,noreferrer");
    }
    setHasClickedFollow(true);
  }, [CHANNEL_URL]);

  // ── Step 2: user confirms they joined → self-attestation ────────
  const handleConfirmJoined = useCallback(() => {
    if (userId) dispatch(confirmWhatsAppJoined(userId));
  }, [userId, dispatch]);

  return (
    <Dialog
      open={open}
      onClose={onClose}
      maxWidth="xs"
      fullWidth
      TransitionComponent={Fade}
      transitionDuration={300}
      PaperProps={{
        sx: {
          background: "rgba(13,18,36,0.97)",
          backdropFilter: "blur(24px)",
          border: "1px solid rgba(37,211,102,0.25)",
          borderRadius: "20px",
          boxShadow: "0 24px 64px rgba(0,0,0,0.6), 0 0 40px rgba(37,211,102,0.08)",
          overflow: "hidden",
          "&::before": {
            content: '""', position: "absolute",
            top: 0, left: 0, right: 0, height: "2px",
            background: "linear-gradient(90deg, #128C7E, #25D366, #128C7E)",
          },
        },
      }}
    >
      <DialogContent sx={{ p: 4 }}>

        {/* ── Header ─────────────────────────────────────────────── */}
        <Box sx={{ textAlign: "center", mb: 3 }}>
          <Box sx={{
            width: 68, height: 68, borderRadius: "50%",
            background: "linear-gradient(135deg, #128C7E 0%, #25D366 100%)",
            display: "flex", alignItems: "center", justifyContent: "center",
            margin: "0 auto 14px",
            boxShadow: "0 0 24px rgba(37,211,102,0.45)",
            animation: whatsappJoined ? "none" : "waPulse 2s ease-in-out infinite",
            "@keyframes waPulse": {
              "0%, 100%": { boxShadow: "0 0 24px rgba(37,211,102,0.45)" },
              "50%":      { boxShadow: "0 0 40px rgba(37,211,102,0.75)" },
            },
          }}>
            <Icon icon="tabler:brand-whatsapp" style={{ color: "#fff", fontSize: "2rem" }} />
          </Box>

          <Typography sx={{
            fontFamily: '"Orbitron", sans-serif',
            fontWeight: 800, fontSize: "1.05rem", letterSpacing: "0.06em",
            background: "linear-gradient(135deg, #25D366, #128C7E)",
            WebkitBackgroundClip: "text", WebkitTextFillColor: "transparent",
            backgroundClip: "text", mb: 0.75,
          }}>
            Join Our WhatsApp Channel
          </Typography>

          <Typography sx={{
            color: "rgba(200,215,245,0.5)", fontSize: "0.82rem",
            fontFamily: '"Space Grotesk", sans-serif', lineHeight: 1.6,
          }}>
            Follow our official channel to unlock withdrawals.
          </Typography>

          <Box sx={{ height: "1px", background: "linear-gradient(90deg, transparent, rgba(37,211,102,0.3), transparent)", mt: 2.5 }} />
        </Box>

        {/* ── Verified state ─────────────────────────────────────── */}
        {whatsappJoined ? (
          <Box sx={{
            p: 3, borderRadius: "14px",
            background: "rgba(16,185,129,0.1)",
            border: "1px solid rgba(16,185,129,0.3)",
            animation: "fadeIn 0.4s ease",
            "@keyframes fadeIn": { from: { opacity: 0, transform: "translateY(8px)" }, to: { opacity: 1, transform: "translateY(0)" } },
          }}>
            <Box sx={{ display: "flex", alignItems: "center", gap: 1.5, mb: 1 }}>
              <Icon icon="tabler:circle-check-filled" style={{ color: "#10B981", fontSize: "1.5rem", flexShrink: 0 }} />
              <Typography sx={{ color: "#10B981", fontWeight: 700, fontSize: "0.95rem", fontFamily: '"Space Grotesk", sans-serif' }}>
                Channel Membership Confirmed ✓
              </Typography>
            </Box>
            {whatsappVerifiedAt && (
              <Typography sx={{ color: "rgba(16,185,129,0.6)", fontSize: "0.72rem", fontFamily: '"Space Grotesk", sans-serif', mb: 1.5 }}>
                Verified on {new Date(whatsappVerifiedAt).toLocaleString()}
              </Typography>
            )}
            <Box sx={{ display: "flex", alignItems: "center", gap: 1.5 }}>
              <CircularProgress size={14} sx={{ color: "#10B981" }} />
              <Typography sx={{ color: "#10B981", fontWeight: 600, fontSize: "0.82rem", fontFamily: '"Space Grotesk", sans-serif' }}>
                Proceeding to withdrawal...
              </Typography>
            </Box>
          </Box>

        ) : confirmStatus === "loading" ? (
          /* ── Confirming spinner ──────────────────────────────────── */
          <Box sx={{ display: "flex", flexDirection: "column", alignItems: "center", gap: 2, py: 3 }}>
            <CircularProgress size={32} sx={{ color: "#25D366" }} />
            <Typography sx={{ color: "rgba(200,215,245,0.5)", fontSize: "0.82rem", fontFamily: '"Space Grotesk", sans-serif' }}>
              Confirming your membership...
            </Typography>
          </Box>

        ) : (
          /* ── Main flow: Follow → Confirm ─────────────────────────── */
          <Box>

            {/* Step indicators */}
            {[
              { num: "1", label: "Open our WhatsApp Channel and tap Follow.", done: hasClickedFollow },
              { num: "2", label: "Return here and tap \"I\u2019ve Joined\" to confirm.", done: false },
            ].map(step => (
              <Box key={step.num} sx={{ display: "flex", gap: 1.5, mb: 1.5 }}>
                <Box sx={{
                  width: 22, height: 22, borderRadius: "50%", flexShrink: 0,
                  background: step.done ? "rgba(37,211,102,0.25)" : "rgba(37,211,102,0.12)",
                  border: `1px solid ${step.done ? "rgba(37,211,102,0.6)" : "rgba(37,211,102,0.3)"}`,
                  display: "flex", alignItems: "center", justifyContent: "center",
                  fontSize: "0.7rem", fontWeight: 700, color: "#25D366",
                  fontFamily: '"Orbitron", sans-serif',
                  transition: "all 0.3s ease",
                }}>
                  {step.done ? "✓" : step.num}
                </Box>
                <Typography sx={{
                  color: step.done ? "rgba(37,211,102,0.8)" : "rgba(200,215,245,0.65)",
                  fontSize: "0.82rem", fontFamily: '"Space Grotesk", sans-serif', lineHeight: 1.6,
                  transition: "color 0.3s ease",
                }}>
                  {step.label}
                </Typography>
              </Box>
            ))}

            {/* ── Step 1: Follow Channel button ───────────────────── */}
            <Button
              id="wa-follow-channel-btn"
              fullWidth
              onClick={handleFollowChannel}
              startIcon={<Icon icon="tabler:brand-whatsapp" style={{ fontSize: "1.1rem" }} />}
              endIcon={<Icon icon="tabler:external-link" style={{ fontSize: "0.85rem" }} />}
              sx={{
                background: "linear-gradient(135deg, #128C7E, #25D366)",
                color: "#fff", fontFamily: '"Space Grotesk", sans-serif',
                fontWeight: 700, fontSize: "0.9rem",
                borderRadius: "12px", py: 1.3, mb: 2,
                transition: "all 0.2s ease",
                "&:hover": { boxShadow: "0 0 20px rgba(37,211,102,0.5)", transform: "translateY(-1px)" },
              }}
            >
              {hasClickedFollow ? "Open Channel Again" : "Follow WhatsApp Channel"}
            </Button>

            {/* ── Step 2: I've Joined — appears after clicking Follow ─ */}
            {hasClickedFollow && (
              <Button
                id="wa-confirm-joined-btn"
                fullWidth
                onClick={handleConfirmJoined}
                startIcon={<Icon icon="tabler:circle-check" style={{ fontSize: "1.1rem" }} />}
                sx={{
                  background: "rgba(37,211,102,0.1)",
                  color: "#25D366",
                  border: "1px solid rgba(37,211,102,0.4)",
                  fontFamily: '"Space Grotesk", sans-serif',
                  fontWeight: 700, fontSize: "0.9rem",
                  borderRadius: "12px", py: 1.3, mb: 2,
                  transition: "all 0.2s ease",
                  "&:hover": {
                    background: "rgba(37,211,102,0.2)",
                    boxShadow: "0 0 16px rgba(37,211,102,0.3)",
                    transform: "translateY(-1px)",
                  },
                }}
              >
                I&apos;ve Joined the Channel ✓
              </Button>
            )}

            {/* ── Error message ───────────────────────────────────── */}
            {confirmError && (
              <Box sx={{
                mb: 2, p: 1.5, borderRadius: "8px",
                background: "rgba(255,46,159,0.08)",
                border: "1px solid rgba(255,46,159,0.2)",
              }}>
                <Typography sx={{ color: "#FF2E9F", fontSize: "0.78rem", fontFamily: '"Space Grotesk", sans-serif' }}>
                  {confirmError}
                </Typography>
              </Box>
            )}

            {/* ── Hint before user clicks Follow ──────────────────── */}
            {!hasClickedFollow && (
              <Box sx={{
                p: 2, borderRadius: "10px",
                background: "rgba(37,211,102,0.04)",
                border: "1px solid rgba(37,211,102,0.12)",
                display: "flex", alignItems: "flex-start", gap: 1.5,
              }}>
                <Icon
                  icon="tabler:info-circle"
                  style={{ color: "rgba(37,211,102,0.5)", fontSize: "1rem", flexShrink: 0, marginTop: 2 }}
                />
                <Typography sx={{ color: "rgba(200,215,245,0.5)", fontSize: "0.78rem", fontFamily: '"Space Grotesk", sans-serif', lineHeight: 1.55 }}>
                  Tap the button above to open the channel, then return here and confirm your membership.
                </Typography>
              </Box>
            )}

          </Box>
        )}

        {/* ── Footer ─────────────────────────────────────────────── */}
        {!whatsappJoined && (
          <Typography sx={{
            mt: 2.5, textAlign: "center",
            color: "rgba(200,215,245,0.22)", fontSize: "0.7rem",
            fontFamily: '"Space Grotesk", sans-serif', lineHeight: 1.5,
          }}>
            Following our channel is required to enable withdrawals.
            Re-confirmation may be needed periodically to verify continued membership.
          </Typography>
        )}

      </DialogContent>
    </Dialog>
  );
};

// ── Main Withdrawal Component ────────────────────────────────────────
const Withdrawal = () => {
  const [withdrawalAmount, setWithdrawalAmount] = useState("");
  const [error, setError]   = useState(false);
  const [userId, setUserId] = useState(null);
  const [loader, setLoader] = useState(false);
  const [salaryLoader, setSalaryLoader] = useState(false);
  const salaryIntent = useRef(false);
  const [socialGateOpen, setSocialGateOpen] = useState(false);
  const [contractWithdrawAmount, setContractWithdrawAmount] = useState(0);

  const dispatch    = useDispatch();
  const user        = useSelector(state => state?.getCurrentUser?.user);
  const { address } = useAccount();

  const { savePendingTx, clearPendingTx } = usePendingTx("withdrawal");

  const bothConfirmed = useSelector(s => s.socialConfirm.bothConfirmed);
  const fetchStatus   = useSelector(s => s.socialConfirm.fetchStatus);

  const { data }                          = useSelector(state => state?.withdrawal?.fundsWithdrawalAmount || {});
  const { fundsWithdrawal: withdrawResp } = useSelector(state => state.withdrawal);

  // Network fee (in KGC) returned by the server — deducted from the partial
  // (other-reward) transfer leg so the UI shows the real net amount.
  const networkFeeKgc = Number(data?.networkFeeKgc || 0);

  // Platform withdrawal deduction percentage (e.g. 5 = 5%).
  // Used as fallback only if the on-chain gas estimate is unavailable.
  const deductionPct = Number(data?.withdrawalDeductionPercentage || 0);

  const socket = useContext(SocketContext);
  const { accError, chain } = useValidateAccount();
  const { switchNetwork }   = useSwitchNetwork({ onSuccess() { withdrawAmount(); } });

  const {
    withdrawFunds, withdrawSentTx,
    isWithdrawUsdcTxInProgress, isWithdrawalTokensWaiting,
    isWithdrawalCompleted, isWithdrawSentError, isWithdrawalError,
    withdrawSentError, withdrawTxError,
  } = useContractWithdrawal(setLoader);

  const { tokenBlnc: totalStakedAmountInUSDC, isSuccess } = useGetUSDCTokens(data?.combinedTotalAmount);
  const salaryBw = Number(data?.salaryAvailable || 0);
  const { tokenBlnc: salaryUsd } = useGetUSDCTokens(salaryBw);
  const { kgcTokens: withdrawalAmountInKgc }              = useGetKGCLiveTokens(withdrawalAmount);
  const { minWithdrawalAmountInUSDC, isMinWithdrawalUsdcFetched } = useGetMinWithdrawalAmountInKgc();

  const WITHDRAWAL_CHUNK = 10; // minimum withdrawal (BW)
  // Rank-based limit and split come from the server (fallbacks match rank 0).
  const ft = data?.fastTrack || {};
  const withdrawalLimit = WITHDRAWAL_CHUNK; // every withdrawal is exactly 10 BW
  const restakePct = Number(ft.restakePct ?? 50);
  const salaryPct = Number(ft.salaryPct ?? 20);
  const userPct = Number(ft.userPct ?? 100 - restakePct - salaryPct);

  // Use live gas fee if available, otherwise fall back to the fixed deduction %.
  const feeKgc = networkFeeKgc > 0
    ? networkFeeKgc
    : (deductionPct > 0 ? Number(withdrawalAmountInKgc) * (userPct / 100) * (deductionPct / 100) : 0);

  const bwPriceInUsd = withdrawalAmountInKgc > 0 ? Number(withdrawalAmount) / Number(withdrawalAmountInKgc) : 0;
  const networkFeeInUsd = feeKgc * bwPriceInUsd;
  const userReceivesBw = Number(withdrawalAmountInKgc) * (userPct / 100);
  const userReceivesUsd = Number(withdrawalAmount) * (userPct / 100);
  const actualReceiveBw = Math.max(0, userReceivesBw - feeKgc);
  const actualReceiveUsd = Math.max(0, userReceivesUsd - networkFeeInUsd);

  // ── WhatsApp channel follow status — disabled (gate removed) ─────
  // useEffect(() => {
  //   if (userId && fetchStatus === "idle") dispatch(fetchSocialStatus(userId));
  // }, [userId, fetchStatus, dispatch]);
  //
  // useEffect(() => {
  //   if (!userId) return;
  //   const interval = setInterval(() => dispatch(fetchSocialStatus(userId)), 60_000);
  //   return () => clearInterval(interval);
  // }, [userId, dispatch]);

  useEffect(() => {
    if (isSuccess && isMinWithdrawalUsdcFetched && totalStakedAmountInUSDC > 0 && totalStakedAmountInUSDC < minWithdrawalAmountInUSDC) {
      setError(`Minimum withdrawal allowed=${minWithdrawalAmountInUSDC || 0}`);
    } else {
      setError(false);
    }
  }, [isSuccess, totalStakedAmountInUSDC, minWithdrawalAmountInUSDC]);

  useEffect(() => {
    if (isWithdrawSentError || isWithdrawalError) {
      const err = withdrawSentError || withdrawTxError;
      dispatch(createTxLog({
        walletAddress: address,
        ...(withdrawSentTx?.hash && { txHash: withdrawSentTx?.hash }),
        error: JSON.stringify(err?.message),
      }));
      toast.error(err.message, { duration: 2000 });
      setLoader(false);
      clearPendingTx();
    }
  }, [isWithdrawSentError, isWithdrawalError]);

  useEffect(() => {
    if (userId) dispatch(fundsWithdrawalAmount(userId));
  }, [userId]);

  useEffect(() => {
    if (isWithdrawalError) toast.error(withdrawTxError.message, { duration: 2000 });
  }, [isWithdrawalError]);

  useEffect(() => {
    if (isWithdrawalCompleted) {
      dispatch(completeWithdraw(withdrawSentTx?.hash));
      clearPendingTx();
    }
  }, [isWithdrawalCompleted]);

  const truncateDecimals = (number, digits) => {
    const power = Math.pow(10, digits);
    return Math.floor(number * power) / power;
  };

  const withdrawAmount = async () => {
    try {
      setLoader(true);
      // `amount` = token quantity sent on-chain; `fiatAmount` = the USD value the
      // user typed. The server validates the 10 BW chunk rule on fiatAmount so a
      // non-1:1 token price can never cause a false "chunks of 10" rejection.
      const response = await dispatch(fundsWithdrawal({
        userId,
        amount: Number(Number(withdrawalAmountInKgc).toFixed(6)),
        fiatAmount: Number(withdrawalAmount),
      }));
      if (response?.meta?.requestStatus === "fulfilled") {
        if (response?.payload?.success === false) {
          toast.error(response?.payload?.message || "Something went wrong please try again later", { duration: 3000 });
          setLoader(false);
          return;
        }

        const withdrawalAmountFromContract = response?.payload?.data?.withdrawalAmountFromContract;
        if (withdrawalAmountFromContract) {
          const amount = withdrawalAmountFromContract > data?.stakingAmount
            ? data?.stakingAmount
            : withdrawalAmountFromContract;
          setContractWithdrawAmount(amount);
          savePendingTx("withdraw-sent");
          withdrawFunds({
            args: [Number(ethers.utils.parseEther(`${truncateDecimals(amount, 7)}`))],
            from: address,
          });
        } else {
          // If no contract withdrawal is required (e.g. partial withdrawal processed entirely on server)
          toast.success(response?.payload?.message || "Tokens Withdrawal Successfully done!", { duration: 3000 });
          setWithdrawalAmount("");
          setLoader(false);
          dispatch(fundsWithdrawalAmount(userId));
          // refresh fast-track counters (unusedDirectCount / lastWithdrawalAt)
          dispatch(getCurrentUser(userId));
        }
        return;
      }
      setLoader(false);
    } catch (err) {
      setLoader(false);
      console.error("Error while withdraw the amount!", err.message);
    }
  };

  const handleSubmit = async () => {
    // WhatsApp channel follow gate — disabled
    // if (!bothConfirmed) {
    //   setSocialGateOpen(true);
    //   return;
    // }
    if (chain?.id !== ENV.chainId) return switchNetwork?.(ENV.chainId);
    withdrawAmount();
  };

  const withdrawSalaryNow = async () => {
    if (!(salaryBw > 0) || !userId) return;
    setSalaryLoader(true);
    try {
      const response = await dispatch(withdrawSalary({
        userId,
        amount: Number(salaryBw.toFixed(8)),
      }));
      if (response?.meta?.requestStatus === "fulfilled" && response?.payload?.success) {
        toast.success(response?.payload?.message || "Salary withdrawn. No fee was charged.", { duration: 3000 });
        dispatch(fundsWithdrawalAmount(userId));
        dispatch(getCurrentUser(userId));
      } else {
        const message = response?.payload?.message || "Salary withdrawal failed";
        toast.error(message, { duration: 3000 });
      }
    } catch (err) {
      toast.error(err?.response?.data?.message || err?.message || "Salary withdrawal failed", { duration: 3000 });
    } finally {
      setSalaryLoader(false);
    }
  };

  const handleSalaryClick = () => {
    // WhatsApp channel follow gate — disabled
    // if (!bothConfirmed) {
    //   salaryIntent.current = true;
    //   setSocialGateOpen(true);
    //   return;
    // }
    withdrawSalaryNow();
  };

  const handleVerified = () => {
    setSocialGateOpen(false);
    if (salaryIntent.current) {
      salaryIntent.current = false;
      withdrawSalaryNow();
      return;
    }
    if (chain?.id !== ENV.chainId) { switchNetwork?.(ENV.chainId); return; }
    withdrawAmount();
  };

  useEffect(() => {
    if (withdrawSentTx?.hash) {
      const usdRate = Number(withdrawalAmount) / Number(withdrawalAmountInKgc);
      const fiatPortion = contractWithdrawAmount * usdRate;
      dispatch(completeFundsWithdrawal({
        id: withdrawResp.data._id,
        data: {
          txHash: withdrawSentTx?.hash,
          userId,
          fiatAmount: truncateDecimals(fiatPortion, 2),
          cryptoAmount: contractWithdrawAmount,
        },
      }));
    }
  }, [withdrawSentTx?.hash]);

  useEffect(() => { if (user) setUserId(user?.data?._id); }, [user]);

  useEffect(() => {
    if (socket && userId) {
      socket.emit("join", userId);
      const handleWithdrawal = () => {
        toast.success("Tokens Withdrawal Successfully done!", { duration: 2000 });
        setWithdrawalAmount("");
        setLoader(false);
        dispatch(fundsWithdrawalAmount(userId));
        // quota is consumed on confirmation → pull fresh counters
        dispatch(getCurrentUser(userId));
      };
      socket.on("Withdraw", handleWithdrawal);
      return () => { socket.off("Withdraw", handleWithdrawal); socket.emit("leave", userId); };
    }
  }, [socket, userId]);

  useEffect(() => {
    if (socket && userId) {
      const handleWithdrawAmount = () => { if (userId) dispatch(fundsWithdrawalAmount(userId)); };
      socket.on("withdrawAmount", handleWithdrawAmount);
      return () => { socket.off("withdrawAmount", handleWithdrawAmount); };
    }
  }, [socket, userId]);

  useEffect(() => {
    if (user?.data?.isWithdrawInactive === true) {
      setError(`We're experiencing a technical issue. Our team is currently working to resolve it.`);
    } else if (user?.data?.totalStakeAmount < 5) {
      setError(`Minimum 5 BW stake required for withdrawal.`);
    }
  }, [totalStakedAmountInUSDC, withdrawalAmount, user?.data?.totalStakeAmount]);

  const unusedDirectsCount = Number(user?.data?.unusedDirectCount || 0);

  // ── Rolling 24h window since the last CONFIRMED withdrawal ──────────
  const WITHDRAWAL_WINDOW_MS = 24 * 60 * 60 * 1000;
  const withdrawalWindowRemainingMs = (() => {
    if (!user?.data?.lastWithdrawalAt) return 0;
    const elapsed = Date.now() - new Date(user.data.lastWithdrawalAt).getTime();
    return Math.max(0, WITHDRAWAL_WINDOW_MS - elapsed);
  })();
  const isWithdrawalUsedToday = false; // unlimited withdrawals, no 24h window
  const isUnlocked = Boolean(user?.data?.is2XDailyUnlocked);
  const windowRemainingLabel = (() => {
    const h = Math.floor(withdrawalWindowRemainingMs / 3600000);
    const m = Math.ceil((withdrawalWindowRemainingMs % 3600000) / 60000);
    return `${h}h ${m}m`;
  })();

  return (
    <>
      {/* WhatsApp channel follow popup — disabled
      <WhatsAppVerifyModal
        open={socialGateOpen}
        onClose={() => setSocialGateOpen(false)}
        onVerified={handleVerified}
        userId={userId}
      /> */}

      <Card sx={{ p: 8 }}>
        <Card sx={{ border: 1 }}>
          <CardHeader
            sx={{ textAlign: "center", py: 8, fontSize: 24 }}
            title={`Available Balance : $${totalStakedAmountInUSDC || 0}`}
          />
          <Divider sx={{ m: "0 !important" }} />
          <Box sx={{ px: 5, pt: 5 }}>
            <Box
              sx={{
                p: 3,
                borderRadius: "14px",
                background: "linear-gradient(135deg, rgba(255,215,0,0.08), rgba(16,185,129,0.08))",
                border: "1px solid rgba(255,215,0,0.35)",
                display: "flex",
                alignItems: "center",
                justifyContent: "space-between",
                flexWrap: "wrap",
                gap: 2,
              }}
            >
              <Box>
                <Typography sx={{ fontFamily: '"Orbitron", sans-serif', fontWeight: 700, fontSize: "0.95rem", color: "#FFD700" }}>
                  Lifetime Salary
                </Typography>
                <Typography sx={{ fontFamily: '"Space Grotesk", sans-serif', color: "#FFFFFF", fontWeight: 700, fontSize: "1.15rem", mt: 0.5 }}>
                  ${Number(salaryUsd || 0).toFixed(2)} ({salaryBw.toFixed(4)} BW)
                </Typography>
                <Typography sx={{ fontFamily: '"Space Grotesk", sans-serif', color: "rgba(200,215,245,0.65)", fontSize: "0.78rem", mt: 0.5 }}>
                  Paid in full. No fee, no withdrawal limit, and no new direct required.
                </Typography>
              </Box>
              <Button
                variant="contained"
                onClick={handleSalaryClick}
                disabled={salaryLoader || !(salaryBw > 0)}
                sx={{
                  fontFamily: '"Space Grotesk", sans-serif',
                  fontWeight: 700,
                  borderRadius: "10px",
                  background: "linear-gradient(135deg, #FFD700, #10B981)",
                  color: "#0B1220",
                  "&:hover": { background: "linear-gradient(135deg, #FFE566, #34D399)" },
                }}
              >
                {salaryLoader ? "Sending salary..." : "Withdraw Salary"}
              </Button>
            </Box>
          </Box>
          <form onSubmit={e => e.preventDefault()}>
            <CardContent>
              <Grid container spacing={5}>
                {/* ── 2X Fast-Track Universal Withdrawal Status Banner ── */}
                <Grid item xs={12}>
                  <Box
                    sx={{
                      p: 3,
                      borderRadius: "14px",
                      background: "linear-gradient(135deg, rgba(0,229,255,0.08), rgba(168,85,247,0.08))",
                      border: "1px solid rgba(0,229,255,0.25)",
                      display: "flex",
                      flexDirection: "column",
                      gap: 1.5,
                    }}
                  >
                    <Box sx={{ display: "flex", alignItems: "center", justifyContent: "space-between", flexWrap: "wrap", gap: 1 }}>
                      <Box sx={{ display: "flex", alignItems: "center", gap: 1 }}>
                        <Icon icon="tabler:shield-check" style={{ color: "#00E5FF", fontSize: "1.2rem" }} />
                        <Typography sx={{ fontWeight: 700, fontSize: "0.9rem", color: "#FFFFFF", fontFamily: '"Orbitron", sans-serif' }}>
                          BW FAST-TRACK WITHDRAWAL RULES
                        </Typography>
                      </Box>
                      <Box
                        sx={{
                          display: "flex",
                          alignItems: "center",
                          gap: 1,
                          px: 2,
                          py: 0.5,
                          borderRadius: "20px",
                          background: isWithdrawalUsedToday ? "rgba(255,159,67,0.15)" : "rgba(16,185,129,0.15)",
                          border: `1px solid ${isWithdrawalUsedToday ? "rgba(255,159,67,0.3)" : "rgba(16,185,129,0.3)"}`,
                        }}
                      >
                        <Icon icon={isWithdrawalUsedToday ? "tabler:clock" : "tabler:check"} style={{ fontSize: "0.85rem", color: isWithdrawalUsedToday ? "#FF9F43" : "#10B981" }} />
                        <Typography sx={{ fontWeight: 700, fontSize: "0.75rem", color: isWithdrawalUsedToday ? "#FF9F43" : "#10B981" }}>
                          {isWithdrawalUsedToday ? `Limit Used — next in ${windowRemainingLabel}` : `Unlimited withdrawals — ${withdrawalLimit} BW each`}
                        </Typography>
                      </Box>
                    </Box>

                    <Box sx={{ display: "flex", alignItems: "center", justifyContent: "space-between", flexWrap: "wrap", gap: 1, pt: 1, borderTop: "1px solid rgba(255,255,255,0.06)" }}>
                      <Box sx={{ display: "flex", alignItems: "center", gap: 1 }}>
                        <Icon icon="tabler:circle-check" style={{ color: "#10B981", fontSize: "1rem" }} />
                        <Typography sx={{ fontSize: "0.8rem", color: "#10B981" }}>
                          No new joining required to withdraw
                        </Typography>
                      </Box>
                      <Button
                        size="small"
                        variant="outlined"
                        onClick={() => {
                          setWithdrawalAmount(String(withdrawalLimit));
                          setError(false);
                        }}
                        sx={{
                          borderColor: "rgba(0,229,255,0.5)",
                          color: "#00E5FF",
                          fontSize: "0.75rem",
                          fontWeight: 700,
                          py: 0.5,
                          px: 2,
                          borderRadius: "8px",
                          "&:hover": { background: "rgba(0,229,255,0.1)" },
                        }}
                      >
                        Quick {withdrawalLimit} BW
                      </Button>
                    </Box>
                  </Box>
                </Grid>

                <Grid item xs={12}>
                  <Typography variant="body2" sx={{ fontWeight: 600 }}>
                    Enter Amount ($) — (Exactly {WITHDRAWAL_CHUNK} BW each, unlimited times)*
                  </Typography>
                </Grid>
                <Grid item xs={12}>
                  <CustomTextField
                    fullWidth
                    label=""
                    placeholder={`Enter Withdrawal amount (${WITHDRAWAL_CHUNK})`}
                    onChange={e => {
                      let value = e?.target?.value;
                      value = value?.replace(/^0+(?=\d)/, "");
                      value = value?.replace(/(\.[^.]*\.)+/g, ".");
                      value = value?.replace(/(\..*)\./g, "$1");
                      const parts = value?.split(".");
                      if (parts?.length > 1) value = `${parts[0]}.${parts[1]?.slice(0, 10)}`;
                      if (value == 0.0000001) return;
                      const blncError = +value > totalStakedAmountInUSDC;
                      const minWithdrawalLimitError = +value < minWithdrawalAmountInUSDC;
                      if (blncError) { return setError(`Available balance is ${totalStakedAmountInUSDC || 0}`); }
                      else { setError(false); }
                      if (user?.data?.isWithdrawInactive === true) setError(`We're experiencing a technical issue. Our team is currently working to resolve it.`);
                      if (minWithdrawalLimitError) setError(`Minimum withdrawal allowed=${minWithdrawalAmountInUSDC || 0}`);
                      if (user?.data?.totalStakeAmount < 5) setError(`Minimum 5 BW stake required`);
                      if (value && +value !== WITHDRAWAL_CHUNK) setError(`Each withdrawal must be exactly ${WITHDRAWAL_CHUNK} BW.`);
                      if (value && !isUnlocked) setError(`Withdrawal unlocks after you have 5 directs.`);
                      setWithdrawalAmount(value);
                    }}
                    value={withdrawalAmount}
                    onKeyPress={e => {
                      if (!/^\d*\.?\d*$/.test(e.key) && e.key !== "Backspace" && e.key !== "Delete") e.preventDefault();
                    }}
                  />
                </Grid>
                {withdrawalAmount && !error && (
                  <Grid item xs={12}>
                    <Box sx={{ p: 4, borderRadius: "12px", background: "rgba(255,255,255,0.03)", border: "1px solid rgba(255,255,255,0.08)" }}>
                      <Typography variant="subtitle2" sx={{ mb: 2, fontWeight: 700, letterSpacing: "0.05em", color: "rgba(200,215,245,0.8)" }}>
                        WITHDRAWAL BREAKDOWN
                      </Typography>
                      <Typography variant="caption" sx={{ display: "block", mb: 2, color: "rgba(200,215,245,0.6)" }}>
                        {restakePct}% is auto-restaked and {salaryPct}% goes to the Salary pool. You receive cash by claiming your Salary.
                      </Typography>
                      {userPct > 0 && (
                      <Box sx={{ display: "flex", justifyContent: "space-between", mb: 1.5 }}>
                        <Typography variant="body2" sx={{ color: "rgba(200,215,245,0.5)" }}>User Receives ({userPct}%)</Typography>
                        <Typography variant="body2" sx={{ fontWeight: 600, color: "#25D366" }}>
                          ${userReceivesUsd.toFixed(2)} ({userReceivesBw.toFixed(4)} BW)
                        </Typography>
                      </Box>
                      )}
                      <Box sx={{ display: "flex", justifyContent: "space-between", mb: 1.5 }}>
                        <Typography variant="body2" sx={{ color: "rgba(200,215,245,0.5)" }}>Auto-Restake ({restakePct}%)</Typography>
                        <Typography variant="body2" sx={{ fontWeight: 600, color: "#00E5FF" }}>
                          ${(Number(withdrawalAmount) * (restakePct / 100)).toFixed(2)}
                        </Typography>
                      </Box>
                      <Box sx={{ display: "flex", justifyContent: "space-between", mb: 1.5 }}>
                        <Typography variant="body2" sx={{ color: "rgba(200,215,245,0.5)" }}>Salary Rank ({salaryPct}%)</Typography>
                        <Typography variant="body2" sx={{ fontWeight: 600, color: "#FF2E9F" }}>
                          ${(Number(withdrawalAmount) * (salaryPct / 100)).toFixed(2)}
                        </Typography>
                      </Box>
                      {userPct > 0 && feeKgc > 0 && (
                        <Box sx={{ display: "flex", justifyContent: "space-between" }}>
                          <Typography variant="body2" sx={{ color: "rgba(200,215,245,0.5)" }}>Fee</Typography>
                          <Typography variant="body2" sx={{ fontWeight: 600, color: "#FF9F43" }}>
                            ${networkFeeInUsd.toFixed(2)} ({feeKgc.toFixed(4)} BW)
                          </Typography>
                        </Box>
                      )}
                    </Box>
                  </Grid>
                )}
                {error && (
                  <Typography variant="body2" style={{ color: "#C9A84C" }} sx={{ fontWeight: 600, marginLeft: "1.5rem" }}>
                    {error}
                  </Typography>
                )}
              </Grid>
            </CardContent>
            <Divider sx={{ m: "0 !important" }} />
            <CardActions>
              <Button
                fullWidth
                type="submit"
                sx={{ mr: 2 }}
                variant="contained"
                onClick={handleSubmit}
                disabled={
                  isWithdrawUsdcTxInProgress || isWithdrawalTokensWaiting ||
                  !withdrawalAmount || error || loader || accError ||
                  fetchStatus === "loading" || isWithdrawalUsedToday
                }
              >
                {user?.data?.totalStakeAmount < 5
                  ? "Minimum 5 BW Stake Required"
                  : isWithdrawalUsedToday
                    ? `Limit Reached — Next Withdrawal in ${windowRemainingLabel}`
                    : accError
                        ? `Please connect with ${user?.data?.walletAddress?.slice(0, 6) + "..." + user?.data?.walletAddress?.slice(-6)} wallet address`
                        : isWithdrawUsdcTxInProgress
                          ? "Approve Transaction!"
                          : isWithdrawalTokensWaiting || loader
                            ? "Transaction is in Progress, Please Wait!"
                            : fetchStatus === "loading"
                              ? "Loading..."
                              : "Submit"}
              </Button>
            </CardActions>
          </form>
        </Card>
      </Card>
    </>
  );
};

// Plan V3: rank-share withdrawal + salary + locked old balance.
const WithdrawalPage = () => (isPlanV3 ? <PlanV3Withdrawal /> : <Withdrawal />);

export default WithdrawalPage;
