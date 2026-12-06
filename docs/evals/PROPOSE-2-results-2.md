# Propose check 2: results

Written by `npm run eval -- propose2`. The ideas, the bar and the token cap are in `docs/evals/PROPOSE-2.md`, written before the run. Names, domains and reasons are the AI's or the App Store's; each proposal was then checked by code. No page texts are kept here.

Search candidates (Tavily): not used (no key was set, or the search failed).

## Pass bars

| Idea | Country | Proposals | Passed all checks | Bar: at least 5 pass | Name that had to be among them | Found |
|---|---|---|---|---|---|---|
| 1 | US | 16 | 14 | PASS | Apollo or ZoomInfo | PASS |
| 2 | India | 16 | 15 | PASS | Splitwise | PASS |
| 3 | UK | 16 | 16 | PASS | none | - |
| 4 | India | 16 | 11 | PASS | Vyapar or myBillBook | PASS |

## Tokens and time

| Idea | Tokens | Seconds | Times the AI was asked | App Store candidates found |
|---|---|---|---|---|
| 1 | 856 | 22.5 | 1 | 15 |
| 2 | 1058 | 17.8 | 1 | 15 |
| 3 | 880 | 17.5 | 1 | 15 |
| 4 | 780 | 32.1 | 1 | 15 |
| all | 3574 of 15000 allowed | 89.8 | | |

openai/gpt-oss-120b: 4 calls, 1461 prompt + 2113 completion = 3574 tokens.

## Idea 1 (US)

Idea: An AI tool that finds and ranks B2B leads for small sales teams.

Where the proposals came from: 8 named by the AI (0 of them also found in the App Store) and 8 found only in the App Store. Of the 14 that passed, 8 were found only in the App Store, 0 used a product page found from a link and 2 used the home page.

Name that had to be among the passing proposals (Apollo or ZoomInfo): found, ZoomInfo Platform (zoominfo.com).

### Top 5 for the owner to judge

Are at least 4 of these 5 ones you would name? [ ] yes  [ ] no

1. **ZoomInfo Platform** by ZoomInfo, zoominfo.com. Product page: https://zoominfo.com/. AI. Provides AI‑driven B2B contact and company data for lead generation. (home page used as product page)
2. **Apollo** by Apollo.io, apollo.io. Product page: https://www.apollo.io/. AI. Offers a searchable database and automated outreach for B2B sales teams.
3. **Clearbit Reveal** by Clearbit, clearbit.com. Product page: https://clearbit.com/reveal. AI. Enriches leads with firmographic data and ranks prospects for small sales teams.
4. **LeadIQ** by LeadIQ, leadiq.com. Product page: https://leadiq.com/. AI. Captures and organizes prospect data, integrating with CRMs for lead ranking.
5. **Seamless.AI** by Seamless.AI, seamless.ai. Product page: https://www.seamless.ai/. AI. AI‑powered search engine that discovers and scores B2B contacts.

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

Where the proposals came from: 7 named by the AI (1 of them also found in the App Store) and 9 found only in the App Store. Of the 15 that passed, 9 were found only in the App Store, 0 used a product page found from a link and 1 used the home page.

Note: The AI named 7 competitors, not 8.

Name that had to be among the passing proposals (Splitwise): found, Splitwise (splitwise.com).

### Top 5 for the owner to judge

Are at least 4 of these 5 ones you would name? [ ] yes  [ ] no

1. **Splitwise** by Splitwise, splitwise.com. Product page: https://www.splitwise.com/. AI and App Store, 13,908 ratings. Provides expense splitting for roommates and groups, a core function of the UPI app.
2. **PhonePe Split Bills** by PhonePe, phonepe.com. Product page: https://phonepe.com/. AI. Offers a bill‑splitting feature integrated with UPI payments in India. (home page used as product page)
3. **Google Pay – Split Bill** by Google, pay.google.com. Product page: https://pay.google.com/about/. AI. Includes a peer‑to‑peer UPI payment and bill‑splitting tool for Indian users.
4. **Paytm Split** by Paytm, paytm.com. Product page: https://paytm.com/split. AI. Allows users to split expenses and settle via UPI within the Paytm ecosystem.
5. **BHIM UPI – Group Payments** by BHIM, bhimupi.org.in. Product page: https://www.bhimupi.org.in/. AI. Supports group UPI transactions that can be used for shared rent and bills.

### The other proposals

| Product | Company | Domain | From | Product page tried | Result |
|---|---|---|---|---|---|
| Splitwise India | Splitwise India | splitwise.in | AI | https://www.splitwise.in/ | home page: the site could not be reached |
| MobiKwik Split | MobiKwik | mobikwik.com | AI | https://www.mobikwik.com/split | passed |
| WhatsApp | WhatsApp Inc. | whatsapp.com | App Store only | http://www.whatsapp.com/ | passed (The site turned our reader away. We will try its archived copy.) |
| Yandex Go | Mikromobilnost doo | go.yandex | App Store only | https://go.yandex/ | passed |
| Airbnb | Airbnb, Inc. | airbnb.com | App Store only | https://airbnb.com/ | passed |
| Splitkaro | Splitkaro Private Limited | splitkaro.com | App Store only | https://www.splitkaro.com/ | passed |
| tricount | Tricount SA | tricount.com | App Store only | https://www.tricount.com/ | passed |
| RentCafe Resident | Yardi Systems, Inc. | rentcafe.com | App Store only | http://www.rentcafe.com/apartmentsforrent/homeaboutus.aspx | passed (The site turned our reader away. We will try its archived copy.) |
| Zillow Rentals | Zillow, Inc. | zillow.com | App Store only | https://www.zillow.com/mobile/rentals/ | passed |
| Split Money | Anil Meena | splitmoney.in | App Store only | https://splitmoney.in/ | passed |
| Fave UPI | PINE LABS PRIVATE LIMITED | fave.money | App Store only | https://www.fave.money/ | passed |

## Idea 3 (UK)

Idea: Invoicing and tax returns for UK sole traders under Making Tax Digital.

Where the proposals came from: 8 named by the AI (1 of them also found in the App Store) and 8 found only in the App Store. Of the 16 that passed, 8 were found only in the App Store, 3 used a product page found from a link and 0 used the home page.

### Top 5 for the owner to judge

Are at least 4 of these 5 ones you would name? [ ] yes  [ ] no

1. **FreeAgent Accounting** by FreeAgent, freeagent.com. Product page: https://www.freeagent.com/glossary/. AI. Offers invoicing and automatic MTD tax filing for UK sole traders (product page found from a link)
2. **QuickBooks Self-Employed** by Intuit, quickbooks.intuit.com. Product page: https://quickbooks.intuit.com/uk/self-employed/. AI. Specifically targets UK freelancers with invoicing and MTD tax return automation
3. **Xero Accounting** by Xero, xero.com. Product page: https://www.xero.com/uk/. AI. Provides invoicing, expense tracking and integrates with HMRC for MTD compliance
4. **Sage Business Cloud Accounting** by Sage, sage.com. Product page: https://www.sage.com/en-gb/products/sage-business-cloud-accounting/. AI. Offers UK‑focused invoicing and MTD‑ready tax filing for sole traders
5. **KashFlow Accounting** by KashFlow, kashflow.com. Product page: https://www.kashflow.com/accounting-terms/. AI. UK‑based accounting software with invoicing and HMRC MTD integration (product page found from a link)

### The other proposals

| Product | Company | Domain | From | Product page tried | Result |
|---|---|---|---|---|---|
| Clear Books Accounting | Clear Books | clearbooks.co.uk | AI | https://www.clearbooks.co.uk/ | passed |
| Zoho Books | Zoho | zoho.com | AI and App Store | https://www.zoho.com/uk/books/ | passed |
| Wave Accounting | Wave | waveapps.com | AI | https://www.waveapps.com/accounting | passed (product page found from a link) (The product page was found from a link on the home page.) |
| Invoice 2go | Invoice2Go, LLC | invoice.2go.com | App Store only | https://invoice.2go.com/ | passed |
| Billdu | BILLDU LTD | billdu.com | App Store only | http://www.billdu.com/ | passed |
| Invoice Maker & Estimate App | Bookipi Pty Ltd | bookipi.com | App Store only | https://bookipi.com/ | passed |
| 1tap receipts | 1TAP APP LIMITED | 1tapreceipts.com | App Store only | http://1tapreceipts.com/ | passed |
| Invoice Maker | Labhouse Mobile SL | invoicefly.com | App Store only | https://invoicefly.com/ | passed |
| Coconut | @Coconut Platform Ltd | getcoconut.com | App Store only | https://getcoconut.com/ | passed |
| Square Invoices | Block, Inc. | squareup.com | App Store only | http://squareup.com/uk/en/invoices | passed |
| ANNA Business Account & Tax | ABSOLUTELY NO NONSENSE ADMIN LTD | anna.money | App Store only | https://anna.money/ | passed |

## Idea 4 (India)

Idea: A GST billing and invoicing app for small shops in India.

Where the proposals came from: 8 named by the AI (0 of them also found in the App Store) and 8 found only in the App Store. Of the 11 that passed, 5 were found only in the App Store, 2 used a product page found from a link and 2 used the home page.

Name that had to be among the passing proposals (Vyapar or myBillBook): found, myBillBook GST (mybillbook.com).

### Top 5 for the owner to judge

Are at least 4 of these 5 ones you would name? [ ] yes  [ ] no

1. **ClearTax GST Billing** by ClearTax, cleartax.in. Product page: https://cleartax.in/gst-billing-software. AI. Provides GST-compliant invoicing for Indian small businesses
2. **Zoho Books** by Zoho, zoho.com. Product page: https://www.zoho.com/de-de/books/?ireft=nhome&src=fa. AI. Offers GST-enabled accounting and invoicing tailored for Indian SMEs (product page found from a link)
3. **TallyPrime** by Tally Solutions, tallysolutions.com. Product page: https://tallysolutions.com/tallyprime-cloud-access/. AI. Widely used accounting software with integrated GST invoicing (product page found from a link)
4. **Busy GST Billing** by Busy Accounting Software, busy.in. Product page: https://busy.in/gst-billing-software. AI. Cloud-based GST invoicing designed for Indian small shops
5. **myBillBook GST** by myBillBook, mybillbook.com. Product page: https://mybillbook.com/. AI. Mobile-first GST invoicing app for Indian micro businesses (home page used as product page)

### The other proposals

| Product | Company | Domain | From | Product page tried | Result |
|---|---|---|---|---|---|
| Marg GST Billing Software | Marg ERP | margerp.com | AI | https://margerp.com/gst-billing-software | home page: no answer within 10 seconds |
| ProfitBooks GST | ProfitBooks | profitbooks.com | AI | https://profitbooks.com/gst-invoicing | home page: its robots.txt asks us not to read it |
| Khatabook GST Invoicing | Khatabook | khatabook.com | AI | https://khatabook.com/ | passed (home page used as product page) (Product page not found; the home page is used.) |
| PhonePe UPI, Payment, Recharge | PHONEPE LIMITED | phonepe.com | App Store only | https://www.phonepe.com/en/index.html | passed |
| YouTube | Google LLC | youtube.com | App Store only | https://www.youtube.com/ | passed |
| WhatsApp | WhatsApp Inc. | whatsapp.com | App Store only | http://www.whatsapp.com/ | passed (The site turned our reader away. We will try its archived copy.) |
| Instagram | Instagram, Inc. | instagram.com | App Store only | http://instagram.com/ | home page: its robots.txt asks us not to read it |
| Facebook | Meta Platforms, Inc. | facebook.com | App Store only | http://www.facebook.com/mobile | home page: its robots.txt asks us not to read it |
| ChatGPT | OpenAI OpCo, LLC | openai.com | App Store only | https://openai.com/chatgpt | passed |
| Google Maps | Google LLC | maps.google.com | App Store only | http://maps.google.com/about | home page: its robots.txt asks us not to read it |
| Snapchat | Snap, Inc. | snapchat.com | App Store only | http://www.snapchat.com/ | passed |
