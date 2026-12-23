# Audit of the original paper

Reviewed December 2026. The original chapters are unchanged. [PLAN.md](PLAN.md) is the corrected short version, and the website follows it.

**Verdict:** the core idea is clear and worth arguing for: keep principal, end compounding, compensate creditors with something other than money. The paper hides it behind equations that don't support it, and it leaves out how creditors are repaid.

## Must fix

| # | Where | Problem | In PLAN.md |
|---|---|---|---|
| 1 | 1.3, 2.1 | "More money is owed than exists, so repayment is impossible" compares a stock with a flow. Interest that is paid gets spent and can be earned again, so the same dollar can pay many debts. Even critics of bank money [reject this argument](https://positivemoney.org/2017/02/interest/). An economist will stop reading here. | Replaced with interest growing faster than the economy, which is well supported |
| 2 | 3.1.2 | `PRINCE = max(0, principal paid − original principal)` is always zero. Nobody repays more principal than they borrowed. | Uses total paid, including interest |
| 3 | 3.2 | TIME equals the cancelled interest. If it can be cashed in, the debt has only been renamed. | A credit that can't be cashed, earns nothing, and is used up through attention, trade or markets |
| 4 | Whole paper | Attention, tariff relief, the business platform and the games are missing. They answer the first question any creditor will ask. | Added |
| 5 | Whole paper | It never says whose debt is covered. Most government debt is held at home, often by pension funds. Foreign holders own about $9.3 trillion of roughly $41 trillion in US debt. | First stage covers debt between nations only |
| 6 | Folder | There is no chapter 6. | One document |

## Claims that need correcting

- **1.1:** the $307 trillion figure is from the Institute of International Finance, not the BIS. It is now $372 trillion.
- **1.2:** Executive Order 6102 required people to hand in gold. It wasn't a debt restructuring. The step that changed debts was the June 1933 resolution cancelling gold clauses.
- **3.3.3:** the tokens are said to add up to the original money supply, but TIME grows every year, so the total can't stay fixed.
- **7.1:** says the design "successfully" works and is "technically feasible". Nothing in the paper tests that.
- **Appendix B:** the stability "proof" assumes the result it sets out to prove.
- **Appendix C:** parameter values cite "empirical testing" and "model calibration" that aren't shown, and the sensitivity analysis is a placeholder.

## Cut for length

Most formulas in chapters 4 and 5 are standard textbook equations with a token term added. None is solved or used later. The sample code, contracts and system diagrams describe software before the deal is settled. PLAN.md drops them and is about a sixth of the length.

## Not checked

I didn't verify every academic citation. Check each one before publishing the long paper, especially the claims credited to Keen and Binswanger.
