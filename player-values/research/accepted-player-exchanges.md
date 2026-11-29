# What Sleeper managers received for Williams, Gibbs and Nabers

## Public Sleeper transaction check

We checked both existing public league lists, covering 157 candidate league IDs. The repository's `league_eligible` function selected 145 league seasons. For transaction periods 0 through 12 we retained completed two-team trades with reciprocal player/pick ownership and no FAAB, using the `exchange` function. We deduplicated by Sleeper transaction ID and included completion dates through November 27 UTC, including preseason. That produced 2,630 trades from 141 leagues. Gibbs appeared in 12, Nabers in 26 and Williams in 45. These are transactions marked complete at retrieval. Subsequent reversals and off-platform consideration were not independently audited. [Discovery league IDs](market-leagues-2026.txt) · [Additional league IDs](market-leagues-independent-2026.txt) · [Format and transaction filters](sleeper_exchanges.py)

The table shows full exchanges. The source for each row is the original league’s public transaction-period response. Search that response for the transaction ID. The panel had zero Gibbs-versus-Nabers trades and zero trades of Williams alone for exactly two seconds. Player or pick add-ons change the exchange.

| Completed (UTC) | One manager received | Other manager received | Sleeper transaction |
| --- | --- | --- | --- |
| Nov 24, 2026 | Jameson Williams | 2027 first | [1430790015884992512](https://api.sleeper.app/v1/league/1312703687855988736/transactions/11) |
| Nov 23, 2026 | Jahmyr Gibbs | Tee Higgins + 2027 first + 2027 second | [1430459731377401856](https://api.sleeper.app/v1/league/1312131553995804672/transactions/11) |
| Nov 10, 2026 | Malik Nabers | Garrett Wilson + 2027 first | [1425920351656738816](https://api.sleeper.app/v1/league/1347025909739184129/transactions/9) |
| Oct 8, 2026 | Malik Nabers | Makai Lemon + 2028 first + 2028 second | [1413786429921775616](https://api.sleeper.app/v1/league/1312150470713688064/transactions/5) |
| Oct 4, 2026 | Jameson Williams | Rashee Rice | [1411846767296688128](https://api.sleeper.app/v1/league/1312091618483916800/transactions/4) |
| Aug 13, 2026 | Jameson Williams | 2028 first | [1392761040231493632](https://api.sleeper.app/v1/league/1313782177804087296/transactions/1) |
