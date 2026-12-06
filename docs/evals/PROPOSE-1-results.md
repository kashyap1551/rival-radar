# Propose check 1: results

Written by `npm run eval -- propose`. The ideas, the bar and the token cap are in `docs/evals/PROPOSE-1.md`, written before the run. Names, domains and reasons are the AI's; each proposal was then checked by code. No page texts are kept here.

Search candidates (Tavily): not used (no key was set, or the search failed).

## Pass bars

| Idea | Country | Proposals | Passed all checks | Bar 1: at least 5 pass | Bar 2: product page on its own domain |
|---|---|---|---|---|---|
| 1 | US | 8 | 2 | FAIL | PASS |
| 2 | India | 4 | 4 | FAIL | PASS |
| 3 | UK | 8 | 8 | PASS | PASS |

## Tokens and time

| Idea | Tokens | Seconds |
|---|---|---|
| 1 | 794 | 9.1 |
| 2 | 1023 | 9.0 |
| 3 | 820 | 10.1 |
| all | 2637 of 20000 allowed | 28.3 |

openai/gpt-oss-120b: 3 calls, 981 prompt + 1656 completion = 2637 tokens.

## Idea 1 (US)

Idea: An AI tool that finds and ranks B2B leads for small sales teams.

### Top 5 for the owner to judge

Are at least 4 of these 5 ones you would name? [ ] yes  [ ] no

1. **Clearbit Reveal & Enrichment** by Clearbit, clearbit.com. Product page: https://clearbit.com/enrichment. Offers real‑time company and contact enrichment that can be used to prioritize B2B leads.
2. **LeadIQ** by LeadIQ, leadiq.com. Product page: https://leadiq.com/. Provides lead capture, enrichment, and scoring tools tailored for small sales teams.

### The other proposals

| Product | Company | Domain | Result |
|---|---|---|---|
| ZoomInfo Platform | ZoomInfo | zoominfo.com | product page: the page was not found |
| Apollo | Apollo.io | apollo.io | product page: the page was not found |
| Sales Navigator | LinkedIn | linkedin.com | home page: its robots.txt asks us not to read it |
| Seamless.AI Platform | Seamless.AI | seamless.ai | product page: the page was not found |
| Lusha Business Finder | Lusha | lusha.com | product page: the page was not found |
| Hunter Business Finder | Hunter | hunter.io | product page: the page was not found |

## Idea 2 (India)

Idea: A UPI app for flatmates to split rent, bills and groceries.

Note: The AI named 4 competitors, not 8.

### Top 5 for the owner to judge

Are at least 4 of these 5 ones you would name? [ ] yes  [ ] no

1. **Splitwise** by Splitwise, splitwise.com. Product page: https://www.splitwise.com/. Provides expense splitting for roommates and integrates with Indian payment methods.
2. **Google Pay** by Google, pay.google.com. Product page: https://pay.google.com/about/. Allows UPI transfers and can be used to settle shared expenses among flatmates.
3. **PhonePe** by PhonePe, phonepe.com. Product page: https://www.phonepe.com/en/. Popular UPI app in India that supports group payments for shared bills.
4. **Paytm UPI** by Paytm, paytm.com. Product page: https://paytm.com/upibank. Offers UPI-based payments and group payment features for splitting rent and utilities.

## Idea 3 (UK)

Idea: Invoicing and tax returns for UK sole traders under Making Tax Digital.

### Top 5 for the owner to judge

Are at least 4 of these 5 ones you would name? [ ] yes  [ ] no

1. **FreeAgent Accounting** by FreeAgent, freeagent.com. Product page: https://www.freeagent.com/. Provides invoicing and automatic tax filing for UK sole traders.
2. **Xero Accounting** by Xero, xero.com. Product page: https://www.xero.com/uk/. Offers invoicing, expense tracking and MTD‑compatible VAT returns for UK businesses.
3. **QuickBooks Online UK** by QuickBooks Online, quickbooks.intuit.com. Product page: https://quickbooks.intuit.com/uk/. Integrates invoicing with Making Tax Digital VAT submissions for UK sole traders.
4. **Sage Accounting** by Sage Business Cloud Accounting, sage.com. Product page: https://www.sage.com/en-gb/products/sage-business-cloud-accounting/. Provides invoicing and MTD‑ready tax filing for UK self‑employed users. (The site turned our reader away. We will try its archived copy.)
5. **KashFlow Accounting** by KashFlow, kashflow.com. Product page: https://www.kashflow.com/. UK‑focused accounting software with invoicing and Making Tax Digital VAT returns.

### The other proposals

| Product | Company | Domain | Result |
|---|---|---|---|
| Clear Books Accounting | Clear Books | clearbooks.co.uk | passed |
| Zoho Books UK | Zoho Books | zoho.com | passed |
| Wave | Wave Accounting | waveapps.com | passed |
