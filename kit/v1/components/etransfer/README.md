# e-Transfer pay card (shared component, kit 1.14.0, DRAFT)

**Draft, held for Levi's review.** It's a pay screen, so the trust-UI rule applies (memory `trust-ui-payments.md`): no
site uses it live until he has looked at it. Not wired into any site.

One card that the driving site (lesson packages) and Hangout (cost split, "your share") both use, from Levi's 12-19
decision in `~/.claude/project-ideas.md` ("Shared e-Transfer payment piece"). It never takes a cut and never touches
money: it copies text to the clipboard and opens the payer's own bank. No Stripe, no payment provider.

Levels, one at a time:
1. **Your bank.** Pick from 10 banks (brand-coloured tiles). The pick is remembered on this device (`localStorage`,
   only the bank's id, like `"td"`); after that the card shows just that bank with Change.
2. **Paste these in your bank.** Shows once a bank is picked. Send to (the email), Amount, Message, each with a Copy
   button that turns green with a check and "Copied", plus a spoken status line.
3. **Actions, bottom right.** Primary: "Copy email, open TD" copies the email in the same tap and opens the bank's
   sign-in page in a new tab. Secondary to its left: "Copy all details" (three lines of text).

Always shown: a trust line ("We never see your bank info. This page only copies text and opens your bank's own site or
app.") and a folded "What happens next" (three short steps). There is no dialog, so there is no Esc key. No hotkeys.

## Use it

```html
<link rel="stylesheet" href="/kit/v1/components/etransfer/etransfer.css">
<script src="/kit/v1/components/kit.js"></script>
<script src="/kit/v1/components/etransfer/etransfer.js"></script>
<div id="pay"></div>
<script>
  Kit.etransfer(document.getElementById('pay'), {
    to_name: 'Sam', to_email: 'sam.sample@example.com', amount: 23.5, memo: 'Hangout: Friday ramen, your share' });
</script>
```

Options: `to_email` (required; without it the card says payment isn't set up), `to_name`, `amount` (dollars),
`memo`, `title`, `storageKey` (default `kit.etransfer.bank`; give each site its own if you like), `banks` (a list
replaces the directory; `{only: ['td','rbc']}` narrows it; `{add: [{id, name, short, color, web, app}]}` adds a bank,
https links only). Returns `{el, pick(id), copy('email'|'amount'|'memo'|'all'), problems}`.

Pure helpers, tested without a page: `KitEtransfer.BANKS`, `resolveBanks`, `linkFor(bank, userAgent)`,
`formatAmount`, `validate`, `detailsText`.

For callers: Hangout passes each person's share as `amount` and the plan name as `memo`, and keeps its own "paid"
tap (this card can't know whether money was sent). The driving site passes the package total and `GY-xxxx name` as
`memo`, and the Autodeposit note can go in its own copy above the card.

## Bank links

How a tap opens the bank: on a laptop it opens `web`, the bank's online-banking sign-in page. On a phone it opens
`app` if the bank has one listed, else `web`. `app` is always an https address (a "universal link" / "app link"): if
the bank's app is installed, the phone opens the app; if not, the same address opens the website. So the fallback
is built in and there are no custom `bank://` schemes.

| Bank | web (sign-in page) | app link | Where it comes from |
|---|---|---|---|
| RBC Royal Bank | secure.royalbank.com sign-in | none known | web: driving site list (`~/driving-site/site.js`), loaded 12-19. RBC's `apple-app-site-association` (AASA) was not found at secure.royalbank.com or rbcroyalbank.com (404) |
| TD | easyweb.td.com | none used | web: driving site list. td.com's AASA lists app paths (`/ul/mb/*`, verifiedme) but none is documented as a plain sign-in page |
| Scotiabank | auth.scotiaonline.scotiabank.com/online | none used | web: driving site list. Its AASA covers only `/api/nova/sso` |
| BMO | www1.bmo.com/banking/digital/login | `https://www1.bmo.com/launch-app` | web: driving site list. app: BMO's AASA lists `/launch-app` for its app (`com.bmo.mbanking`), and in a browser it redirects to the sign-in page (HTTP 302 to /banking/digital/login). assetlinks.json lists the Android app `com.bmo.mobile` |
| CIBC | cibconline.cibc.com sign-in | none used | web: driving site list. Its AASA excludes the sign-in page from the app |
| National Bank | app.bnc.ca | none used | web: driving site list. Its AASA has `/onboarding/login` and Interac receive/request paths, not a send or plain launch page |
| Desjardins | accweb.mouv.desjardins.com sign-in | none used | web: driving site list. Its AASA covers only e-Transfer deposit pages |
| Tangerine | tangerine.ca/app/#/login | none used | web: driving site list. Its AASA lists `/deeplink` and `/applink/*` with no public meaning |
| Simplii Financial | online.simplii.com sign-in | none used | web: driving site list. Its AASA excludes the sign-in page |
| EQ Bank | secure.eqbank.ca/login | `https://secure.eqbank.ca/login` | web: driving site list. app: EQ's AASA lists `/login` for its app (`com.eqbank.eqbank`), so the sign-in address is also the app link. assetlinks.json lists `com.eqbank.eqbank` |

How these were read. The `web` addresses are the driving site's list, which that session checked to load on 12-19.
The app-link rows come from each bank's own published association files (`/.well-known/apple-app-site-association`
and `/.well-known/assetlinks.json`), fetched with curl on 12-22 before a stop order. Then Levi asked why BMO was being
opened and the coordinator said no bank sites, so nothing more was opened. One BMO page had already opened in the
built-in browser, and that tab was closed. None of these banks publicly documents a deep link that opens Interac
e-Transfer "send" with an email filled in. Interac has no public link for that either (`reports/2026-12-19-google-reviews-etransfer.md`).

**Not confirmed:**
- No app link has been tried on a real phone. iOS only opens an app from a universal link when someone taps it on a
  different domain, which is our case, but this hasn't been seen working. Android depends on the app's own intent
  filters, which aren't public.
- Wealthsimple and credit unions (Meridian, Vancity, Coast Capital, Servus, Alterna, FirstOntario) are **not in the
  directory**. Their sign-in addresses weren't checked, and bank sites were off-limits after the stop. Their payers use
  "Bank not listed?", or a caller adds them with `banks: {add: [...]}` once the addresses are checked.
- Tile colours are close to each brand's colour, picked by eye, and the marks are initials, not the banks' logos.
  Using real logos is a trademark question for Levi's review. Memory says "real bank marks" help trust.

## Same steps by hand

Copy the email from the page, open your bank's app or website, go to Interac e-Transfer, add the person with that
email, then type the amount and message. The card only does the copying and opens the bank's page for you.

Demo: `index.html` in this folder (made-up names, example.com emails). Tests: `tests/etransfer_test.js` (jsc, in
`scripts/test`). Pictures: `screenshots/etransfer-1512.png`, `etransfer-390.png`, `etransfer-390-copied.png`.
