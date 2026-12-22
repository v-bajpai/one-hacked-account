# One Hacked Account

Hack one employee at a made-up company, watch how far it spreads, then take away the access nobody needs.

![The project page after hacking one marketing account, with every system turned red](docs/cover.jpg)

**[Try it](https://v-bajpai.github.io/one-hacked-account/)**

## What it shows

Rosa works in marketing. Her stolen password exposes **all 271,550 records**, because of one permission she used once and never gave back:

> Rosa → Cloud servers → Backup robot → Account directory → everyone

After an access review, the same stolen password exposes **8,500**.

This idea is called least privilege: give each account only what its job needs.

## How it works

1. A stolen account opens every system it has access to.
2. Admin access to some systems hands over more accounts, such as by resetting their passwords.
3. Repeat until there's nowhere left to go.

`access.py` does this with a breadth-first search. The page has its own copy in `docs/access.js`, and a test checks that both agree for every account. That test is skipped if Node.js isn't installed.

## Run it

It only needs Python 3.11 or newer.

```bash
python3 access.py
```

```text
Average share of records exposed: 64% now, 32% after removing 13 unneeded permissions
```

To try your own setup, edit `docs/company.json`.

## Tests

```bash
python3 -m unittest discover -s tests
```

## What it leaves out

Real attacks are messier. This doesn't model two-step login, monitoring, or how long each step takes. It also treats every record as equally important.
