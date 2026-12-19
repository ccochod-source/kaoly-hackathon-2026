# BREVAN OS — The €1 million turnaround

Open Brevan.html in Chrome and select Play pitch. Space pauses or resumes. The arrow keys change slides. F toggles full screen. The closing film plays automatically. Total runtime is 3 minutes.

## 00:00–00:14 · The turnaround · Speaker 1

“We’re keeping all 150 people. No layoffs. No new hires. If sending prices sooner helps us win 105 more jobs, we could earn an extra 230 thousand euros after costs in year one.”

## 00:14–00:54 · Product walkthrough · Speaker 2

Speak over the music. Each line starts on the next cut.

| Pitch time | Screen | What to say |
|---|---|---|
| 00:14 | Lyon restaurant | “Lunch starts at noon. The restaurant’s cooler just stopped working.” |
| 00:19 | Customer | “The chef opens Brevan and sends a repair request.” |
| 00:24 | Dispatch | “The dispatcher assigns the job to an available technician.” |
| 00:29 | Route | “Here’s a sample route across Lyon. Eighteen minutes without traffic.” |
| 00:34 | Report | “Cooling is back. The technician flags a thermostat replacement.” |
| 00:39 | Price | “The office offers to replace the thermostat for 450 euros.” |
| 00:44 | Approval | “The customer approves on their phone. The decision stays on file.” |
| 00:49 | Finance | “Across the business, finance can spot bills that need follow-up.” |

The map is a separate example. The last screen is a portfolio view. The approved quote is not a paid invoice. Screens use English translations of the live French interface.

## 00:54–01:04 · One report · Speaker 2

“Why was that so quick? The office saw the technician’s report immediately. Nobody had to wait for paperwork or call back for details.”

## 01:04–01:16 · Cash · Speaker 2

“Now look at the whole business. Nearly 668 thousand euros are overdue. Brevan shows the team where to check payments and which customers may need a reminder.”

## 01:16–01:28 · New sales · Speaker 1

“Each square is an offer. Six more acceptances per hundred is a scenario to test. Applied to the 1,756 late quotes in the dataset, that’s about 105 extra jobs.”

## 01:28–01:45 · Economics · Speaker 1

“Those jobs could bring in 1.16 million euros in sales. At a 25 percent margin, that leaves 290 thousand euros. After a 60 thousand euro budget, we keep nearly 230 thousand. That’s a 383 percent return.”

## 01:45–01:57 · Break-even · Speaker 1

“Do we need all 105 jobs to cover our costs? No. At the average margin, the twenty-second job pays for the entire year.”

## 01:57–02:15 · Revenue model · Speaker 1

“Brevan bills repairs, parts and installations. Maintenance brings in recurring revenue through three annual plans, starting at 480 euros plus a fee per unit. In the case data, 1,323 active contracts are worth 1.82 million euros a year.”

## 02:15–02:24 · Close · Speaker 1

“Same 150 people. Over a million in potential sales. Nearly 230 thousand after costs. Let’s prove it.”

## 02:24–03:00 · Closing film

Let the film play with sound. No commentary.

## Investor questions

- Maintenance list prices, excluding VAT, are €480 plus €60 per unit for Essentiel, €890 plus €110 per unit for Confort, and €1,450 plus €190 per unit for Premium. Existing contracts can use older prices or negotiated discounts. Essentiel bills labor and parts. Confort includes labor. Premium includes both. [Contract terms](../data/context-en/documents/conditions_contrats_2026.md)
- The €990 per month subscription in the ROI is the proposed cost of BREVAN OS in the pilot. The three maintenance plans are what Brevan sells to its customers. A performance fee tied to verified gains is a proposed option outside the ROI. [Business case](../DEBRIEF-BUSINESS.md)

- In the app, “quote” means the price Brevan offers before the customer agrees. An invoice is a bill for work already sold. The €450 repair illustrates the steps. The €11,036 average also includes much larger jobs.

- Why did the original case show €17,280? It only modeled 400 late equipment replacements at +3 points and €9,720 per win, after €11,880 subscription alone. This wider case replaces it. Do not add them together.
- The CFO forecasts a €660,000 net loss. A €1 million improvement would imply €340,000 net income, all else equal. Modeled contribution is a preliminary bridge before taxes, financing and other changes. The €770,305 balance is unproven.
- The 12-month cohort spans November 2025 through October 2026. November responses are included. 274/660 versus 542/1,756 implies a 10.65-point observed difference. Timing, complexity, customer mix and deal size can all affect acceptance. The six-point lift is a stretch assumption and requires coverage across all quote types.
- Average value of a late win was €11,036.37 excluding VAT, rounded to €11,036. Model 105 extra completed jobs at 25% incremental contribution, without displacing existing work. That yields €1,158,780 in sales and €289,695 in contribution. Deduct €60,000 to get €229,695 or 383% modeled ROI. The cost envelope is proposed for sensitivity testing, not a supplier quote. It includes €11,880 subscription and €48,120 allowance for implementation, training, AI, calls and support. Validate actual costs and delivery capacity before signing.
- At zero lift, loss is €60,000. At +1 point, 18 additional jobs yield a €10,338 loss. At +3 points, 53 jobs yield €86,227. At +6 points, 105 jobs yield €229,695. Round job counts to the nearest whole job.
- Pilot subscription is €2,970 excluding VAT. Estimate other pilot costs before commitment. Randomly assign eligible requests within branch and deal size to standard or accelerated handling. At 45 days compare acceptance. Check delivered margin, collections, disputes, urgent response times and displaced work. Extend if volume is insufficient.
- Cash and profit are separate. €667,758.21 includes VAT. No collection rate is assumed. Reconcile payments and disputes first. Missing reminder counts are excluded.
- Operational tests. Paris-region follow-up visits for parts consumed 1,530 hours of travel. At 25% avoidance, 383 hours could be redeployed. The median invoicing gap on matched repairs is 14 days. The 111 lapsed customer references represent €144,380 at previous prices. Validate renewals and actual costs. None of these enter the modeled ROI.
- Sources in the parent folder include DEBRIEF-BUSINESS.md, data/documents/comptes_simplifies_2024-2026.md, evidence/pitch.py and data/commerce/devis.csv. Run python3 case.py from the pitch folder to reproduce the sales scenario.
