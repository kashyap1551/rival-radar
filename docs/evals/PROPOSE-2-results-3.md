# Propose check 2: results

Written by `npm run eval -- propose2`. The ideas, the bar and the token cap are in `docs/evals/PROPOSE-2.md`, written before the run. Names, domains and reasons are the AI's or the App Store's; each proposal was then checked by code. No page texts are kept here.

Search candidates (Tavily): not used (no key was set, or the search failed).

## Pass bars

| Idea | Country | Proposals | Passed all checks | Bar: at least 5 pass | Name that had to be among them | Found |
|---|---|---|---|---|---|---|
| 1 | US | 16 | 14 | PASS | Apollo or ZoomInfo | PASS |
| 2 | India | 16 | 15 | PASS | Splitwise | PASS |
| 3 | UK | 16 | 16 | PASS | none | - |
| 4 | India | 16 | 12 | PASS | Vyapar or myBillBook | PASS |

## Tokens and time

| Idea | Tokens | Seconds | Times the AI was asked | App Store candidates found |
|---|---|---|---|---|
| 1 | 853 | 23.4 | 1 | 15 |
| 2 | 999 | 13.4 | 1 | 15 |
| 3 | 889 | 19.0 | 1 | 15 |
| 4 | 793 | 19.3 | 1 | 15 |
| all | 3534 of 15000 allowed | 75.1 | | |

openai/gpt-oss-120b: 4 calls, 1461 prompt + 2073 completion = 3534 tokens.

## Idea 1 (US)

Idea: An AI tool that finds and ranks B2B leads for small sales teams.

Where the proposals came from: 8 named by the AI (0 of them also found in the App Store) and 8 found only in the App Store. Of the 14 that passed, 8 were found only in the App Store, 0 used a product page found from a link and 2 used the home page.

Name that had to be among the passing proposals (Apollo or ZoomInfo): found, ZoomInfo Platform (zoominfo.com).

### Top 5 for the owner to judge

Are at least 4 of these 5 ones you would name? [ ] yes  [ ] no

1. **ZoomInfo Platform** by ZoomInfo, zoominfo.com. Product page: https://zoominfo.com/. AI. Provides AI‑driven B2B contact and company data for lead generation. (home page used as product page)
2. **Apollo** by Apollo.io, apollo.io. Product page: https://www.apollo.io/. AI. Offers a searchable database and automated outreach for B2B sales teams.
3. **Clearbit Reveal** by Clearbit, clearbit.com. Product page: https://clearbit.com/reveal. AI. Enriches leads with firmographic data and ranks prospects for small teams.
4. **Seamless.AI Platform** by Seamless.AI, seamless.ai. Product page: https://www.seamless.ai/. AI. AI‑powered prospecting tool that discovers and ranks leads in real time.
5. **LeadIQ** by LeadIQ, leadiq.com. Product page: https://leadiq.com/. AI. Captures and organizes B2B leads with enrichment and ranking features.

### The other proposals

| Product | Company | Domain | From | Product page tried | Result |
|---|---|---|---|---|---|
| Sales Navigator | LinkedIn | linkedin.com | AI | https://business.linkedin.com/sales-solutions/sales-navigator | home page: its robots.txt asks us not to read it |
| Lusha Business | Lusha | lusha.com | AI | https://www.lusha.com/business/ | product page: its robots.txt asks us not to read it |
| Hunter Business | Hunter | hunter.io | AI | https://hunter.io/ | passed (home page used as product page) (Product page not found; the home page is used.) |
| Perplexity | Perplexity AI Inc. | perplexity.ai | App Store only | https://www.perplexity.ai/iphone | passed (The site turned our reader away. We will try its archived copy.) |
| LinkedIn Sales Navigator | LinkedIn Corporation | business.linkedin.com | App Store only | http://business.linkedin.com/sales-solutions | passed |
| You.com | SuSea, Inc. | you.com | App Store only | https://you.com/about | passed |
| Genspark AI Workspace | genspark inc | genspark.ai | App Store only | https://www.genspark.ai/ | passed |
| Coursiv | Coursiv Limited | coursiv.io | App Store only | https://coursiv.io/courses/ai-certificate-program | passed |
| IndiaMART B2B Marketplace App | IndiaMART InterMESH Ltd. | indiamart.com | App Store only | http://www.indiamart.com/ | passed |
| Sintra | PlayOS, Inc. | sintra.ai | App Store only | https://sintra.ai/ | passed |
| Zendesk Sell | Future Simple | getbase.com | App Store only | http://getbase.com/ | passed |

## Idea 2 (India)

Idea: A UPI app for flatmates to split rent, bills and groceries.

Where the proposals came from: 5 named by the AI (1 of them also found in the App Store) and 11 found only in the App Store. Of the 15 that passed, 11 were found only in the App Store, 0 used a product page found from a link and 2 used the home page.

Note: The AI named 5 competitors, not 8.

Name that had to be among the passing proposals (Splitwise): found, Splitwise (splitwise.com).

### Top 5 for the owner to judge

Are at least 4 of these 5 ones you would name? [ ] yes  [ ] no

1. **Splitwise** by Splitwise, splitwise.com. Product page: https://www.splitwise.com/. AI and App Store, 13,908 ratings. Enables roommates to track and split rent, bills and groceries
2. **Google Pay Split Bill** by Google Pay, pay.google.com. Product page: https://pay.google.com/. AI. Offers UPI-based bill splitting for groups (home page used as product page)
3. **PhonePe Group Split** by PhonePe, phonepe.com. Product page: https://phonepe.com/. AI. Provides UPI group payments to share expenses among flatmates (home page used as product page)
4. **Paytm Splitwise** by Paytm, paytm.com. Product page: https://paytm.com/splitwise. AI. Allows users to create expense groups and settle via UPI
5. **Splitkaro** by Splitkaro Private Limited, splitkaro.com. Product page: https://www.splitkaro.com/. App Store only, 3,793 ratings. Found in the App Store (3,793 ratings).

### The other proposals

| Product | Company | Domain | From | Product page tried | Result |
|---|---|---|---|---|---|
| Splitwise India | Splitwise India | splitwise.in | AI | https://www.splitwise.in/ | home page: the site could not be reached |
| Settle Up | Step Up Labs, Inc. | settleup.io | App Store only | https://settleup.io/ | passed |
| tricount | Tricount SA | tricount.com | App Store only | https://www.tricount.com/ | passed |
| WeXpense | ExpenseCount Inc. | expensecount.com | App Store only | https://expensecount.com/ | passed |
| Splittr | RWichmann GmbH | splittr.io | App Store only | https://splittr.io/ | passed |
| Sesterce | Naiane | sesterce.io | App Store only | https://sesterce.io/ | passed |
| Fincurry | TAILWEBS TECHNOLOGY PRIVATE LIMITED | fincurry.com | App Store only | https://fincurry.com/ | passed |
| Ruply | MBDesign Studio Private Limited | ruply.in | App Store only | https://ruply.in/ | passed |
| Fave UPI | PINE LABS PRIVATE LIMITED | fave.money | App Store only | https://www.fave.money/ | passed |
| Call It Even | Nexverta LLC | calliteven.app | App Store only | https://calliteven.app/ | passed |
| Hisaab | Krishan Agarwal | thehisaab.com | App Store only | https://thehisaab.com/ | passed |

## Idea 3 (UK)

Idea: Invoicing and tax returns for UK sole traders under Making Tax Digital.

Where the proposals came from: 8 named by the AI (3 of them also found in the App Store) and 8 found only in the App Store. Of the 16 that passed, 8 were found only in the App Store, 0 used a product page found from a link and 1 used the home page.

### Top 5 for the owner to judge

Are at least 4 of these 5 ones you would name? [ ] yes  [ ] no

1. **QuickBooks Online** by Intuit, quickbooks.intuit.com. Product page: https://quickbooks.intuit.com/uk/. AI. Offers invoicing and automatic tax filing for UK sole traders.
2. **Xero Accounting** by Xero Ltd, xero.com. Product page: https://www.xero.com/uk/. AI and App Store, 22,672 ratings. Provides invoicing, expense tracking and MTD‑compatible tax returns.
3. **FreeAgent** by FreeAgent, freeagent.com. Product page: https://www.freeagent.com/. AI and App Store, 13,987 ratings. Tailored for freelancers and sole traders with integrated HMRC filing.
4. **Sage Business Cloud Accounting** by Sage Group plc, sage.com. Product page: https://www.sage.com/en-gb/products/sage-business-cloud/accounting/. AI. Cloud accounting with invoicing and Making Tax Digital support.
5. **KashFlow Accounting** by KashFlow Ltd, kashflow.com. Product page: https://www.kashflow.com/. AI. UK‑focused invoicing and automatic VAT/MTD submissions.

### The other proposals

| Product | Company | Domain | From | Product page tried | Result |
|---|---|---|---|---|---|
| Clear Books | Clear Books Ltd | clearbooks.co.uk | AI | https://www.clearbooks.co.uk/ | passed |
| Zoho Books | Zoho Corporation | zoho.com | AI and App Store | https://www.zoho.com/uk/books/ | passed |
| Making Tax Digital (MTD) portal | HM Revenue & Customs | gov.uk | AI | https://gov.uk/ | passed (home page used as product page) (Product page not found; the home page is used.) |
| Invoice 2go | Invoice2Go, LLC | invoice.2go.com | App Store only | https://invoice.2go.com/ | passed |
| Billdu | BILLDU LTD | billdu.com | App Store only | http://www.billdu.com/ | passed |
| Invoice Maker & Estimate App | Bookipi Pty Ltd | bookipi.com | App Store only | https://bookipi.com/ | passed |
| 1tap receipts | 1TAP APP LIMITED | 1tapreceipts.com | App Store only | http://1tapreceipts.com/ | passed |
| Invoice Maker | Labhouse Mobile SL | invoicefly.com | App Store only | https://invoicefly.com/ | passed |
| Coconut | @Coconut Platform Ltd | getcoconut.com | App Store only | https://getcoconut.com/ | passed |
| Square Invoices | Block, Inc. | squareup.com | App Store only | http://squareup.com/uk/en/invoices | passed |
| Invoice Zip | NEO PIXEL LABS PTE. LTD | invoicezip.com | App Store only | https://www.invoicezip.com/ | passed |

## Idea 4 (India)

Idea: A GST billing and invoicing app for small shops in India.

Where the proposals came from: 8 named by the AI (0 of them also found in the App Store) and 8 found only in the App Store. Of the 12 that passed, 6 were found only in the App Store, 2 used a product page found from a link and 2 used the home page.

Name that had to be among the passing proposals (Vyapar or myBillBook): found, myBillBook GST Billing (mybillbook.com).

### Top 5 for the owner to judge

Are at least 4 of these 5 ones you would name? [ ] yes  [ ] no

1. **Zoho Books** by Zoho, zoho.com. Product page: https://www.zoho.com/books/. AI. Comprehensive invoicing and GST compliance for Indian SMEs
2. **ClearTax GST Invoicing** by ClearTax, cleartax.in. Product page: https://cleartax.in/. AI. Focused GST invoicing solution for Indian merchants (home page used as product page)
3. **TallyPrime** by Tally Solutions, tallysolutions.com. Product page: https://tallysolutions.com/tallyprime-cloud-access/. AI. Popular accounting software with GST invoicing features (product page found from a link)
4. **Busy ERP** by Busy Accounting Software, busy.in. Product page: https://busy.in/. AI. ERP with GST-compliant invoicing tailored for Indian businesses
5. **Khatabook GST Invoicing** by Khatabook, khatabook.com. Product page: https://khatabook.com/. AI. Mobile‑first GST invoicing app for small traders (home page used as product page)

### The other proposals

| Product | Company | Domain | From | Product page tried | Result |
|---|---|---|---|---|---|
| Marg POS & GST Billing | Marg ERP | marg erp.com | AI | https://www.margerp.com/solutions/pos-gst-billing/ | domain: not a usable domain |
| ProfitBooks GST Billing | ProfitBooks | profitbooks.com | AI | https://www.profitbooks.com/gst-billing-software | home page: its robots.txt asks us not to read it |
| myBillBook GST Billing | myBillBook | mybillbook.com | AI | https://mybillbook.in/free/invoicing-software/ | passed (product page found from a link) (The product page was found from a link on the home page.) |
| PhonePe UPI, Payment, Recharge | PHONEPE LIMITED | phonepe.com | App Store only | https://www.phonepe.com/en/index.html | passed |
| YouTube | Google LLC | youtube.com | App Store only | https://www.youtube.com/ | passed |
| WhatsApp | WhatsApp Inc. | whatsapp.com | App Store only | http://www.whatsapp.com/ | passed (The site turned our reader away. We will try its archived copy.) |
| Blinkit | BLINK COMMERCE PRIVATE LIMITED | blinkit.com | App Store only | https://blinkit.com/mobile | passed (The site turned our reader away. We will try its archived copy.) |
| Facebook | Meta Platforms, Inc. | facebook.com | App Store only | http://www.facebook.com/mobile | home page: its robots.txt asks us not to read it |
| Paytm | PayTM Mobile Solutions Private Limited | paytm.com | App Store only | http://www.paytm.com/ | passed |
| Google Pay | Google LLC | pay.google.com | App Store only | https://pay.google.com/about/ | passed |
| JioHotstar | JIOSTAR INDIA PRIVATE LIMITED | hotstar.com | App Store only | http://www.hotstar.com/ | product page: the site could not be reached |
