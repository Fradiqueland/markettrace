# Web 3.0 • source notes

| Panel | Source | Data and scope |
|---|---|---|
| Technical analysis | [Kraken](https://docs.kraken.com/api-reference/market-data/get-ohlc-data) / [Binance public data](https://developers.binance.com/docs/binance-spot-api-docs/faqs/market_data_only) | USD or USDT. 15 minutes, 1 hour, 4 hours or daily. Most recent closed candles only; gaps reject the calculation. |
| Token radar | [GeckoTerminal](https://api.geckoterminal.com/docs/index.html) | Ethereum new pools, first page. Hourly turnover ratio is 1h volume divided by (24h volume − 1h volume) / 23 after at least a day. A flag is a heuristic, not evidence of manipulation. |
| Contract checks | [GoPlus](https://docs.gopluslabs.io/reference/tokensecurityusingget_1) / [Etherscan](https://docs.etherscan.io/api-reference/endpoint/getsourcecode) | Ethereum only. Flags reflect reported properties, not a safety score. Holder share covers up to ten returned entries, possibly including contracts. Etherscan requires ETHERSCAN_API_KEY. Source publication does not certify safety. |
| DeFi | [DefiLlama](https://docs.llama.fi/) | Chain TVL and the circulating amounts of USD-pegged assets are separate lists. |
| Perpetuals | [Hyperliquid](https://hyperliquid.gitbook.io/hyperliquid-docs/for-developers/api/info-endpoint/perpetuals) | Public market context, funding, open interest in base units and daily volume. No orders. |
| Alternative quotes | [CoinPaprika](https://docs.coinpaprika.com/api-reference/tickers/get-ticker-for-a-specific-coin) | One ticker per request. |
| Macro | [FRED](https://fred.stlouisfed.org/series/FEDFUNDS) | Monthly effective federal funds rate, percent. Requires FRED_API_KEY. This product uses the FRED API but is not endorsed or certified by the Federal Reserve Bank of St. Louis. |
| Whale alerts | Blockscout / DEX Screener | Only indexed ERC-20 events with a log index and matching current quote. User labels and explicit exchange tags are indicative. No inference from amounts or wallet names. On selected upstream failures of the network page only, a separate USDC-only sample is explicitly identified. No substitution for address queries. |

**Calculations.** EMA is seeded with the arithmetic mean. RSI uses Wilder smoothing over 14 changes. MACD subtracts EMA 26 from EMA 12, with a 9-period signal. Bollinger uses 20 closes ± two population standard deviations. The prior 20 candles determine the high and low references. Dashboard outliers require at least five changes and a median deviation of at least max(5 percentage points, 4.4478 × median absolute deviation).

**Privacy and controls.** Use public addresses only. Monitoring requires the panel to be visible; closing the tab ends the session. Settings and holdings use local browser storage, with no cross-device sync. Manual positions may overlap wallet positions. USD values are indicative, not accounting records. If a provider is unavailable, wait before retrying. Never commit local configuration.

**Updating.** Make a private backup of the existing site outside the document root. Extract the web bundle into the site root while retaining api/config.local.php. Check the version and sample queries before removing the backup.
