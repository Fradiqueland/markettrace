<div align="center">

<img src="docs/markettrace.svg" alt="MarketTrace — Web research workspace" width="100%">

[**Open MarketTrace**](https://markettrace.antoniofradique.net/) · [**Download the tutorial**](https://github.com/Fradiqueland/markettrace/releases/latest/download/MarketTrace-Tutorial.pdf) · [**Browse the PDF**](docs/MarketTrace-Tutorial.pdf)

![Web application](https://img.shields.io/badge/Web-3.0.0-0ca7a9) ![PHP](https://img.shields.io/badge/PHP-8.1%2B-7563cd) ![10 languages](https://img.shields.io/badge/Languages-10-197597) ![License](https://img.shields.io/badge/Code-MIT-187461)

</div>

MarketTrace is a free, browser-based workspace for crypto research. Compare an asset with Bitcoin, inspect a public address, explore market data and preserve the evidence behind a finding. **Read-only.** No wallet connection, signing or order entry.

### Explore the workspace

| Workspace | What to try |
| --- | --- |
| [My dashboard](https://markettrace.antoniofradique.net/#/pulse) | Choose a heatmap, unusual moves and headline counts. Keep collection manual or opt into visible-panel refresh. |
| [Technical analysis](https://markettrace.antoniofradique.net/#/charts) | Explore closed candles across four intervals. Inspect EMA, RSI, MACD, Bollinger bands and prior ranges. |
| [Token radar](https://markettrace.antoniofradique.net/#/radar) | Explore new Ethereum pools, compare turnover with liquidity and inspect contract metadata. |
| [Portfolio](https://markettrace.antoniofradique.net/#/fund) | Enter holdings, add public addresses, compare against BTC and simulate a price scenario. |
| [Whale alerts](https://markettrace.antoniofradique.net/#/monitor) | Select a chain and threshold. Inspect sampled transfers and labelled exchange flows. |
| [DeFi & macro](https://markettrace.antoniofradique.net/#/economy) | Explore TVL, stablecoins, perpetual market data, alternative quotes and the federal funds rate. |
| [Research Desk](https://markettrace.antoniofradique.net/#/research) | Assemble market observations, price history and headlines into an exportable dossier. |

**Languages:** English (default) · Português · Español · Français · हिन्दी · العربية · 中文 · বাংলা · Русский · Bahasa Indonesia. Some advanced explanations and provider records retain their original wording.

### Using the data

- **Timing:** source timestamps, collection times and cached responses are different. Check the source before comparing values. A Kraken UTC-day change is not a rolling 24-hour return.
- **Alerts:** opt in per visible panel. No background service runs when the tab is closed. The first transfer sample establishes a baseline. Each poll covers one indexed page (up to 50 events and 30 token quotes), not every network transfer. USD estimates use available current quotes. A transfer is not proof of a trade.
- **Privacy:** never enter private keys or recovery phrases. Public addresses are sent to the appropriate provider. Local positions and labels are separate from the legacy browser backup. Exports can contain addresses.
- **Optional AI:** the browser assistant requires an explicit model download and compatible hardware. It selects observations from supplied evidence. Statistical indicators and headline counts do not require a model.

### Run locally

Use Node.js 24+ for building and testing. The web server needs PHP 8.1+, cURL, TLS certificates and a writable cache outside the document root.

```sh
npm run verify
php test/php-test.php
php test/lab.php
npm start
```

Open [the local demo](http://127.0.0.1:4173/#/overview?mode=demo). The Node preview serves static files only. For local PHP testing, run the following in a separate terminal with a loopback-only listener:

```sh
PRIVATE_HOST_AUTH_REQUIRED=0 DATA_USE=public php -S 127.0.0.1:8080 -t dist
```

### Deploy on PHP hosting

1. Download the [web bundle](https://github.com/Fradiqueland/markettrace/releases/latest/download/MarketTrace-Web.zip) or build it with `npm run build`. Upload **only the contents of dist/** to the web root.
2. Keep any existing `api/config.local.php`. On a new installation copy `api/config.example.php` to that name and follow its settings. Default access requires server authentication. Respect provider terms and use only sources authorized for your deployment.
3. Keep secrets server-side. Block direct access to private configuration and helper files. Use HTTPS. Check [Sources](https://markettrace.antoniofradique.net/#/sources) and verify the version via `api/index.php?action=status`.

CoinGecko, Blockscout, FRED and Etherscan support optional server keys. Unconfigured sources report their status. Availability, free quotas and regional access depend on providers. No paid fallback is enabled. [Source guide](docs/WEB.md)

### Publish a new tutorial

Update the translated guide sources, regenerate the PDF with `python guide/build_manual.py` and `node guide/render_pdf.mjs` (Chrome and the required fonts), and commit `docs/MarketTrace-Tutorial.pdf`. Keep the release asset name unchanged. The publication workflow tests the build before publishing the web ZIP and PDF.

```text
https://github.com/Fradiqueland/markettrace/releases/latest/download/MarketTrace-Tutorial.pdf
```

---

<img src="src/antonio-fradique.webp" width="78" alt="Antonio Fradique">

Created by **[Antonio Fradique](https://AntonioFradique.net)** · [More products](https://AntonioFradique.net) · [Report an issue](https://github.com/Fradiqueland/markettrace/issues)

[MIT license](LICENSE) for source code. The author portrait, branding and third-party data are not included in the code license.
