// Human labels for the wallet ledger's transaction types.
export const TRANSACTION_TYPES = {
  fund_request: "Deposit",
  withdraw_request: "Withdrawal",
  winning_amount: "Winnings",
  bet_amount: "Bet",
  referal: "Referral reward",
  fund_bonus: "Deposit bonus",
  bonus: "Sign-up bonus",
  withdraw_reject_refund: "Withdrawal refund",
  bet_refund: "Bet refund",
  game_refund: "Game refund",
  bet_void: "Bet voided",
  bet_commission: "Bet commission",
  fund_commission: "Deposit commission",
  winning_commission: "Winning commission",
  direct_credit: "Admin credit",
  direct_debit: "Admin debit",
  loss_amount: "Loss",
  purchase_chip: "Chip purchase",
  sell_chip: "Chip sale",
};

export const transactionLabel = (type) => TRANSACTION_TYPES[type] ?? type;
