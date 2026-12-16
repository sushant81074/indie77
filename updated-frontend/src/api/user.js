import { http } from "@/api/client";

// Authenticated user endpoints (backend: /api/v1/user)
export const userApi = {
  getProfile: () => http.get("user/profile"),
  getWalletBalance: () => http.get("user/wallet-balance"),
  updateProfile: (formData) => http.postForm("user/update-profile", formData),

  getSettings: () => http.get("user/setting"),
  getWalletTransactions: () => http.get("user/wallet-transactions", { sort: "-createdAt", limit: 100 }),
  // Every wallet entry with its game, debit/credit and voids (filters: kind, game, from, to).
  getStatement: (params) => http.get("user/statement", params),

  addFundRequest: (formData) => http.postForm("user/add-fund-request", formData),
  getFundRequests: () => http.get("user/fund-requests"),
  addWithdrawRequest: ({ amount }) => http.post("user/add-withdraw-request", { amount }),
  // The bank account alone ({ bank, ifsc_code, ac_no, ac_holder_name }), from the withdraw page.
  saveBankDetails: (body) => http.put("user/bank-details", body, { silent: true }),
  getWithdrawRequests: () => http.get("user/withdraw-requests"),
  getPaymentStatus: ({ transaction_id }) => http.post("user/paymentStatus", { transaction_id }),

  getReferHistory: () => http.get("user/fetch-refer-history"),
  getTeamDetails: () => http.get("user/fetch-team-details"),
  getCommission: () => http.get("user/fetch-user-commission"),
};
